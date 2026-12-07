#!/usr/bin/env python3
"""Doc checks for a plan branch, run by gates.sh: the three doc defects a reviewer kept finding
that a script can find first.

  deviation   every `deviation:` line in an implementation log cites a `kb:adr/<slug>` whose record
              exists — none is left at `ADR: pending`
  doc-delta   every `doc-delta:` line in an implementation log (bar `doc-delta: none`) carries a
              disposition, `→ delta: folded` or `→ delta: none — <why>`, and a folded line means
              plans/<plan>/doc-delta.md exists
  diagrams    every `kb:diagram/` record `go tool kb for <path>` names for a changed file is either
              changed on this branch or waived in plans/<plan>/doc-delta.md by a line
              `kb:diagram/<slug>: unchanged — <why>`

Why (first-pass review, 2026-12-06): stale diagrams, pending ADRs and unfolded `doc-delta:` lines
were 17 rework items across seven runs since 2026-11-04, each found by a reviewer or by nobody.
The checks prove each line was dealt with, not that the dealing is right: the reviewer and
doc-reconcile still read the claims.

Usage (from the tree's root): doc-checks.py <plan> [--skip-diagrams]
Exit 0 when every check passes or nothing applies; 1 with one FAIL line per defect, each saying
what to do.
"""
import concurrent.futures, pathlib, re, subprocess, sys

LOGS = ("daemon-implementation.md", "web-implementation.md")
ADR = re.compile(r"kb:adr/([a-z0-9-]+)")
DIAGRAM = re.compile(r"^\s+diagram\s+kb:diagram/(\S+)\s.*\((docs/diagrams/[^)]+)\)\s*$")


def git(*args):
    r = subprocess.run(["git", *args], capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else ""


def changed_files():
    """The branch's committed range from main plus the working tree, as gates.sh computes it."""
    base = git("merge-base", "main", "HEAD").strip()
    out = set(git("diff", "--name-only", base, "HEAD").split("\n")) if base else set()
    for line in git("status", "--porcelain").split("\n"):
        if len(line) > 3:
            out.add(line[3:].split(" -> ")[-1])
    return sorted(p for p in out if p)


def tagged_lines(plan_dir, tag):
    """(log name, line number, text) of every log line that opens with `<tag>:`, list marker aside."""
    hits = []
    for name in LOGS:
        f = plan_dir / name
        if not f.exists():
            continue
        for i, line in enumerate(f.read_text().splitlines(), 1):
            body = line.lstrip().lstrip("-*").lstrip()
            if body.startswith(tag + ":"):
                hits.append((name, i, body))
    return hits


def check_deviations(plan_dir):
    fails = []
    for name, i, body in tagged_lines(plan_dir, "deviation"):
        slugs = ADR.findall(body)
        if not slugs:
            fails.append(f"{plan_dir}/{name}:{i} deviation has no ADR — write the record "
                         f"(doc-upkeep.md § docs/adr) and end the line `→ kb:adr/<slug>`")
            continue
        for slug in slugs:
            if not pathlib.Path("docs/adr", slug + ".md").exists():
                fails.append(f"{plan_dir}/{name}:{i} cites kb:adr/{slug}, and docs/adr/{slug}.md does not exist")
    return fails


def check_doc_delta(plan_dir):
    fails, folded = [], False
    for name, i, body in tagged_lines(plan_dir, "doc-delta"):
        claim = body[len("doc-delta:"):].strip()
        if re.match(r"none\b", claim, re.I):
            continue
        m = re.search(r"→\s*delta:\s*(folded|none\s*[—-]\s*\S)", body)
        if not m:
            fails.append(f"{plan_dir}/{name}:{i} doc-delta line has no disposition — fold the claim into "
                         f"{plan_dir}/doc-delta.md and end the line `→ delta: folded`, or end it "
                         f"`→ delta: none — <why no document changes>`")
        elif m.group(1) == "folded":
            folded = True
    if folded and not (plan_dir / "doc-delta.md").exists():
        fails.append(f"a doc-delta line says folded and {plan_dir}/doc-delta.md does not exist")
    return fails


def kb_for(path):
    """The (slug, record path) of every diagram record kb names for a path."""
    r = subprocess.run(["go", "tool", "kb", "for", path], capture_output=True, text=True)
    return [m.groups() for m in map(DIAGRAM.match, r.stdout.splitlines()) if m]


def check_diagrams(plan_dir, changed, lookup=kb_for):
    code = [p for p in changed if not p.startswith(("plans/", "docs/"))]
    if not code:
        return []
    depicts = {}   # slug -> (record path, [changed files it depicts])
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for path, found in zip(code, pool.map(lookup, code)):
            for slug, record in found:
                depicts.setdefault(slug, (record, []))[1].append(path)
    delta = plan_dir / "doc-delta.md"
    waivers = delta.read_text() if delta.exists() else ""
    fails = []
    for slug, (record, files) in sorted(depicts.items()):
        if record in changed:
            continue
        if re.search(rf"kb:diagram/{re.escape(slug)}\s*:\s*unchanged\s*[—-]\s*\S", waivers):
            continue
        shown = ", ".join(files[:3]) + (f" and {len(files) - 3} more" if len(files) > 3 else "")
        fails.append(f"kb:diagram/{slug} depicts {shown}, which this branch changed — update {record}, or add "
                     f"`kb:diagram/{slug}: unchanged — <why it is still true>` to {delta}")
    return fails


def main(argv):
    if not argv or argv[0].startswith("-"):
        sys.exit("usage: doc-checks.py <plan> [--skip-diagrams]")
    plan_dir = pathlib.Path("plans", argv[0])
    fails = check_deviations(plan_dir) + check_doc_delta(plan_dir)
    if "--skip-diagrams" not in argv:
        fails += check_diagrams(plan_dir, changed_files())
    for f in fails:
        print("FAIL  " + f)
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
