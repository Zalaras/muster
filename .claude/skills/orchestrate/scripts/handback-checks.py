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
    code, out = run(["golangci-lint", "run"])
    if not code:
        return []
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


def tail(label, out, n=30):
    lines = out.strip().splitlines()
    return [f"{label} failed:"] + ["  " + l for l in lines[-n:]]


ROUTE_GUARD = whole("the CLI route guard (go test -run Route ./internal/cli/)",
                    ["go", "test", "-count=1", "-run", "Route", "./internal/cli/"])
CHECKS = {
    "daemon-impl": [go_lint, ROUTE_GUARD, kb],
    "web-impl": [tsc, biome, features_inventory, kb],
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
