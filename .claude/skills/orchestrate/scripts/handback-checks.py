#!/usr/bin/env python3
"""Hand-back checks for a finishing pipeline agent (subagent-stop-hook.sh): the fast gate lines a
role can fix itself, run before it hands back and reported only for the files that role owns.

Why (first-pass review, 2026-12-06): a red lint, an unregistered features module, a route with no
CLI entry and a dead reference were nine rework items across six runs since 2026-11-04. Each was a
seconds-long check the gate ran after the agent had gone, so the orchestrator read the red and
spawned the agent again. A line in another role's file is never reported here: a parallel agent's
half-written work must not block this one, and a file a role may not edit goes in its verdict.

Usage (from the tree's root):
  handback-checks.py <role>                 exit 1 with the lines to fix, else 0
  handback-checks.py --features-inventory   the gate's features-inventory line (gates.sh calls this)
Nothing applies off a `plan/<name>` branch, and a tool that is not installed is skipped.
"""
import pathlib, re, subprocess, sys

TEST = re.compile(r"(_test\.go|\.test\.ts)$")
OWNS = {
    "daemon-impl": lambda p: p.startswith(("cmd/", "internal/")) and not TEST.search(p),
    "web-impl": lambda p: (p.startswith("web/src/") or p == "web/index.html") and not TEST.search(p),
    "daemon-tests": lambda p: p.startswith(("cmd/", "internal/")) and p.endswith("_test.go"),
    "web-tests": lambda p: p.startswith("web/src/") and p.endswith(".test.ts"),
    "render-tests": lambda p: p.startswith("web/render/"),
    "e2e-specs": lambda p: p.startswith("web/e2e/"),
}
IMPL = ("daemon-impl", "web-impl")
NOBODYS = ("plans/", "docs/", ".claude/")


def owns(role, path):
    """A role's own file kind; an implementer also answers for a file no role's kind covers
    (README.md, a Makefile), since only an implementer may write one."""
    if OWNS[role](path):
        return True
    return role in IMPL and not path.startswith(NOBODYS) and not any(f(path) for f in OWNS.values())


def run(cmd, cwd=None):
    """(exit code, combined output), or (None, "") when the tool is not installed."""
    try:
        r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    except FileNotFoundError:
        return None, ""
    return r.returncode, r.stdout + r.stderr


def changed_files(run=run):
    base = run(["git", "merge-base", "main", "HEAD"])[1].strip()
    out = set(run(["git", "diff", "--name-only", base, "HEAD"])[1].split("\n")) if base else set()
    for line in run(["git", "status", "--porcelain"])[1].split("\n"):
        if len(line) > 3:
            out.add(line[3:].split(" -> ")[-1])
    return sorted(p for p in out if p)


def go_lint(role, changed, run):
    """golangci-lint's lines in the role's files. For an implementer, a typecheck line from a `.test`
    build is a test file it may not edit, reported at a source file of the package: lint again with
    tests off and report only that. Why (sweep-2026-12-13-b-1 and -6 retros): the hook blocked
    daemon-impl twice on a test break the plan sanctioned, which the wave-1 gate already tolerates."""
    code, out = run(["golangci-lint", "run"])
    if not code:
        return []
    mine = lint_lines(role, out)
    if role in IMPL and any(TEST_BUILD.search(l) for l in mine):
        code, out = run(["golangci-lint", "run", "--tests=false"])
        return lint_lines(role, out) if code else []
    return mine


TEST_BUILD = re.compile(r"\[[^\s\]]+\.test\]")


def lint_lines(role, out):
    return [l for l in out.splitlines()
            if (m := re.match(r"^([^\s:]+\.go):\d+(?::\d+)?: ", l)) and owns(role, m.group(1))]


def tsc(role, changed, run):
    code, out = run(["npx", "tsc", "--noEmit"], "web")
    if not code:
        return []
    return ["web/" + l for l in out.splitlines()
            if (m := re.match(r"^([^\s(]+\.tsx?)\(\d+,\d+\): error ", l)) and owns(role, "web/" + m.group(1))]


BIOME_SUFFIXES = (".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".jsonc", ".css")


def biome(role, changed, run):
    """Biome over the role's changed web files it can check; given only a `.sh` it exits non-zero
    with "no files processed" (sweep-2026-12-13-4 retro)."""
    mine = [p[len("web/"):] for p in changed if p.startswith("web/") and p.endswith(BIOME_SUFFIXES)
            and owns(role, p) and pathlib.Path(p).is_file()]
    if not mine:
        return []
    code, out = run(["npx", "biome", "check", *mine], "web")
    return tail("biome check", out) if code else []


def whole(label, cmd, cwd=None):
    """A check over a directory only this role writes: any failure is the role's."""
    def check(role, changed, run):
        code, out = run(cmd, cwd)
        return tail(label, out) if code else []
    return check


def features_inventory(role=None, changed=None, run=None):
    """Every non-test web/src/features module is named in that directory's CLAUDE.md, as a `file.ts`
    or a **feature** trailer entry; web-impl twice left a new module out (groups,
    masthead-indicators retros)."""
    guide = pathlib.Path("web/src/features/CLAUDE.md")
    text = guide.read_text() if guide.exists() else ""
    return [f"{f} is not named in {guide}" for f in sorted(pathlib.Path("web/src/features").glob("*.ts"))
            if not f.name.endswith(".test.ts") and f"`{f.name}`" not in text and f"**{f.stem}**" not in text]


def kb(role, changed, run):
    """kb check's lines for the role's changed files. An unowned file is left out: its fix is a
    feature spec's glob, which is the orchestrator's to edit."""
    code, out = run(["go", "tool", "kb", "check"])
    if not code:
        return []
    return [l for l in out.splitlines() if "owned by no feature" not in l
            and (m := re.match(r"^([^\s:]+):", l)) and m.group(1) in changed and owns(role, m.group(1))]


IMPL_LOG = {"daemon-impl": "daemon-implementation.md", "web-impl": "web-implementation.md"}
SIZE_HIT = re.compile(r"^WARN\s+([^\s:]+):\d+")
SIZE_REASON = re.compile(r"^\s*(?:[-*]\s*)?size:", re.I)


def size_reasons(role, changed, run):
    """Each `size-warn.sh --changed` hit on a file the implementer changed needs a `Size:` line
    naming that file (its path or its name) in the log's `## Decisions` or a later Fix Attempt.
    Why (sweep-2026-12-13-b-6 retro): two files already over on main, shortened by the batch, went
    without a reason, and review-maintainability's missing-reason Minor cost a wave and a gate."""
    if role not in IMPL_LOG:
        return []
    code, out = run(["bash", ".claude/skills/orchestrate/scripts/size-warn.sh", "--changed"])
    if code is None:
        return []
    hits = [l.strip() for l in out.splitlines()
            if (m := SIZE_HIT.match(l)) and m.group(1) in changed and owns(role, m.group(1))]
    if not hits:
        return []
    branch = run(["git", "rev-parse", "--abbrev-ref", "HEAD"])[1].strip()
    log = pathlib.Path("plans", branch[len("plan/"):], IMPL_LOG[role])
    text = "\n" + log.read_text() if log.exists() else ""
    after = text.split("\n## Decisions", 1)[1] if "\n## Decisions" in text else ""
    reasons = [l for l in after.splitlines() if SIZE_REASON.match(l)]
    missing = [h for h in hits if not any(pathlib.PurePath(SIZE_HIT.match(h).group(1)).name in r for r in reasons)]
    if not missing:
        return []
    return [f"A size warning on a file you touched has no reason in {log}: add a `Size:` line naming "
            "the file to `## Decisions` with the reason it holds, or restructure where that is "
            "clearer — never a split that only silences the line; review-maintainability counts a "
            "hit with no reason as a Minor (kb:adr/process-size-linters-warn-never-fail)."] + ["  " + h for h in missing]


def tail(label, out, n=30):
    lines = out.strip().splitlines()
    return [f"{label} failed:"] + ["  " + l for l in lines[-n:]]


ROUTE_GUARD = whole("the CLI route guard (go test -run Route ./internal/cli/)",
                    ["go", "test", "-count=1", "-run", "Route", "./internal/cli/"])
CHECKS = {
    "daemon-impl": [go_lint, ROUTE_GUARD, kb, size_reasons],
    "web-impl": [tsc, biome, features_inventory, kb, size_reasons],
    "daemon-tests": [go_lint, kb],
    "web-tests": [tsc, biome, kb],
    "render-tests": [whole("make render-lint", ["sh", "scripts/render-lint.sh"], "web"), kb],
    "e2e-specs": [whole("make e2e-lint", ["sh", "scripts/e2e-lint.sh"], "web"), biome, kb],
}


def check(role, run=run):
    """The lines the role must fix before it hands back, or [] when clean or nothing applies."""
    if role not in CHECKS:
        return []
    branch = run(["git", "rev-parse", "--abbrev-ref", "HEAD"])[1].strip()
    if not branch.startswith("plan/") or not pathlib.Path("plans", branch[len("plan/"):]).is_dir():
        return []
    changed = changed_files(run)
    if not any(owns(role, p) for p in changed):
        return []
    lines = []
    for c in CHECKS[role]:
        lines += c(role, changed, run)
    return lines


if __name__ == "__main__":
    arg = sys.argv[1] if len(sys.argv) > 1 else ""
    found = features_inventory() if arg == "--features-inventory" else check(arg)
    if found:
        print("\n".join(found))
        sys.exit(1)
