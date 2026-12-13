#!/usr/bin/env python3
"""Test cost signal: what this branch adds to each test tier, and where the suite's time goes.
Prints only; always exits 0 (kb:adr/process-tests-grow-by-rows-and-shrink-by-replacement).

Usage (from anywhere; paths resolve from the repo root):
    test-cost.py [--base REF]      default base: the merge-base of main and HEAD
    make test-cost

Run by gates.sh after the render and e2e sweeps, and by hand. It prints:

1. Per tier, the number of tests at the base and in the working tree, from a static count —
   `func Test` in Go, `it(`/`test(` (and their `.each`) in Vitest, `test(` in render and E2E —
   with their `test.step(` counted on a separate line, since merging tests into one journey's
   steps is the cheap way to grow there. A static count needs no report for main and reads both sides the same
   way; a table row or a `t.Run` is not counted, which is the point: rows are the cheap way to
   grow (docs/conventions.md § Writing tests).
2. The lines that declare a test added and removed on the branch, per tier (git diff against
   the base), so a fix wave that adds a sibling test instead of a row shows up.
3. The 10 slowest tests across the latest Playwright JSON reports
   (web/playwright-report/e2e.json and render.json, written by both Playwright configs),
   marking `new` the ones whose declaring line was added on the branch. A missing report is
   named, not an error; a report older than the branch's last commit is flagged stale.
"""
import json, os, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[4]
REPORTS = {"e2e": ROOT / "web/playwright-report/e2e.json", "render": ROOT / "web/playwright-report/render.json"}

# tier -> (pathspecs, a regex matching a line that declares one test); a `steps` tier counts the
# test.step lines of the tier before it.
STEP = r"^\s*(await\s+)?test\.step\("
TIERS = [
    ("go", ["*_test.go"], r"^func Test[A-Za-z0-9_]*\("),
    ("vitest", ["web/src/*.test.ts", "web/src/**/*.test.ts"], r"^\s*(it|test)(\.each\(.*\))?(\.(skip|only))?\("),
    ("render", ["web/render/*.spec.ts", "web/render/**/*.spec.ts"], r"^\s*test\("),
    ("  steps", ["web/render/*.spec.ts", "web/render/**/*.spec.ts"], STEP),
    ("e2e", ["web/e2e/*.spec.ts", "web/e2e/**/*.spec.ts"], r"^\s*test\("),
    ("  steps", ["web/e2e/*.spec.ts", "web/e2e/**/*.spec.ts"], STEP),
]


def git(*args):
    r = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True)
    return r.stdout if r.returncode in (0, 1) else ""


def count(pattern, specs, rev=None):
    """Lines matching pattern across specs, at rev (None = working tree incl. untracked files)."""
    args = ["grep", "-h", "-c"] + ([] if rev else ["--untracked"])
    args += ["-E", pattern.replace(r"\s", "[[:space:]]")] + ([rev] if rev else [])
    out = git(*args, "--", *specs)
    return sum(int(n.rsplit(":", 1)[-1]) for n in out.split() if n.rsplit(":", 1)[-1].isdigit())


def diff_lines(base, specs):
    """{path: set(added line numbers)}, plus added/removed counts per regex, against the working tree."""
    out = git("diff", "-U0", "--no-color", base, "--", *specs)
    added, path, ln = {}, None, 0
    plus, minus = [], []
    for line in out.splitlines():
        if line.startswith("+++ "):
            path = line[6:] if line.startswith("+++ b/") else None
        elif line.startswith("@@"):
            m = re.search(r"\+(\d+)", line)
            ln = int(m.group(1)) if m else 0
        elif line.startswith("+") and path:
            added.setdefault(path, set()).add(ln)
            plus.append(line[1:])
            ln += 1
        elif line.startswith("-") and not line.startswith("---"):
            minus.append(line[1:])
    for rel in git("ls-files", "--others", "--exclude-standard", "--", *specs).split():
        try:
            lines = (ROOT / rel).read_text().splitlines()
        except OSError:
            continue
        added[rel] = set(range(1, len(lines) + 1))
        plus.extend(lines)
    return added, plus, minus


def walk(suite, root_dir, tier, out):
    for spec in suite.get("specs", []):
        for t in spec.get("tests", []):
            dur = sum(r.get("duration", 0) for r in t.get("results", []))
            rel = os.path.relpath(os.path.join(root_dir, spec.get("file", suite.get("file", ""))), ROOT)
            out.append((dur, tier, rel, spec.get("line", 0), spec.get("title", "")))
    for child in suite.get("suites", []):
        walk(child, root_dir, tier, out)


def main(argv):
    base = None
    if "--base" in argv:
        i = argv.index("--base")
        base = argv[i + 1] if i + 1 < len(argv) else None
    base = base or git("merge-base", "main", "HEAD").strip()
    if not base:
        print("test-cost: no merge-base with main — nothing to compare")
        return
    short = git("rev-parse", "--short", base).strip()

    print(f"== tests per tier (static count; base {short} → working tree)")
    added_by_file = {}
    for tier, specs, pattern in TIERS:
        before, after = count(pattern, specs, base), count(pattern, specs)
        added, plus, minus = diff_lines(base, specs)
        added_by_file.update(added)
        rx = re.compile(pattern)
        a = sum(1 for ln in plus if rx.search(ln))
        r = sum(1 for ln in minus if rx.search(ln))
        print(f"  {tier:7s} {before:5d} → {after:5d}  ({after - before:+d}; declarations +{a} −{r} on the branch)")

    print("\n== 10 slowest tests in the latest Playwright reports (new = declared on this branch)")
    rows, head_time = [], float(git("log", "-1", "--format=%ct").strip() or 0)
    for tier, path in REPORTS.items():
        if not path.exists():
            print(f"  ({tier}: no report at {path.relative_to(ROOT)} — run make {'e2e' if tier == 'e2e' else 'render-test'})")
            continue
        try:
            report = json.loads(path.read_text())
        except (OSError, ValueError) as e:
            print(f"  ({tier}: unreadable report: {e})")
            continue
        stats = report.get("stats", {})
        stale = " — STALE: older than HEAD's commit" if path.stat().st_mtime < head_time else ""
        print(f"  ({tier}: {stats.get('expected', 0) + stats.get('unexpected', 0) + stats.get('flaky', 0)} tests, "
              f"{stats.get('duration', 0) / 1000:.0f}s wall, from {stats.get('startTime', '?')}{stale})")
        root_dir = report.get("config", {}).get("rootDir", str(path.parent))
        for s in report.get("suites", []):
            walk(s, root_dir, tier, rows)
    for dur, tier, rel, line, title in sorted(rows, reverse=True)[:10]:
        new = "new" if line in added_by_file.get(rel, ()) else "   "
        print(f"  {dur / 1000:7.1f}s  {new}  {tier:6s} {rel}:{line}  {title[:90]}")


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except Exception as e:  # a cost signal never fails a gate
        print(f"test-cost: skipped ({type(e).__name__}: {e})")
    sys.exit(0)
