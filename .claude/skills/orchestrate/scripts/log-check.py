#!/usr/bin/env python3
"""Run-log check for a finishing pipeline agent (subagent-stop-hook.sh): a role whose own files have a
commit on this plan branch newer than its last commit to its log must record that change in its log.

Why (notifications retro, 2026-12-02): in two runs the same day (global-terminal, notifications) a
fix-wave agent reported a `## Fix Attempt` it never wrote — daemon-impl both times, daemon-tests once —
and the orchestrator rebuilt the entries from the diff. The rule was in the agent files; nothing
checked it. It checks the log was touched after the code, that it has a body, for an impl fix attempt
that it gained a heading, and for a tester that every pin it marks was shown red.

Exits 0 when nothing applies: no `plan/<name>` branch, no `plans/<name>/` directory, no commit of
the role's files on the branch. Usage: log-check.py <role> (run from the tree's root).
"""
import json, pathlib, re, subprocess, sys

# role -> (log file in plans/<plan>/, git pathspecs for the files the role owns)
ROLES = {
    "daemon-impl": ("daemon-implementation.md", ["cmd", "internal", ":(exclude,glob)**/*_test.go"]),
    "web-impl": ("web-implementation.md", ["web/src", "web/index.html", ":(exclude,glob)web/src/**/*.test.ts"]),
    "daemon-tests": ("daemon-tests.md", [":(glob)cmd/**/*_test.go", ":(glob)internal/**/*_test.go"]),
    "web-tests": ("web-tests.md", [":(glob)web/src/**/*.test.ts"]),
    "render-tests": ("render-tests.md", ["web/render"]),
    "e2e-specs": ("test-specs.md", ["web/e2e"]),
    # Why (sweep-2026-12-13-b retros 2 and 5): doc-reconcile twice reported `reconciled` with its
    # commits made and no log written, so `orch-state.py next` read the step as not run.
    "doc-reconcile": ("doc-reconcile.md", ["docs/features", "docs/protocol.md", "docs/diagrams"]),
}

# The line a role's Output section always writes: a log at HEAD without it has no body. Why
# (sweep-2026-12-13-b-5 retro 1): web-impl passed with a log holding only `## Fix Attempt 1`.
# The impl roles' Output carries no `**Verdict**`, so their body is `## Changes`.
BODY = {"daemon-impl": "## Changes", "web-impl": "## Changes"}
VERDICT = "**Verdict**:"

TESTERS = ("daemon-tests", "web-tests", "render-tests", "e2e-specs")


def git(*args, ok=False):
    r = subprocess.run(["git", *args], capture_output=True, text=True)
    if ok:
        return r.returncode == 0
    return r.stdout.strip() if r.returncode == 0 else ""


FIX_ROLES = ("daemon-impl", "web-impl")


def fix_sections(rev, log_path):
    text = git("show", f"{rev}:{log_path}") if rev else ""
    return sum(1 for line in text.splitlines() if line.startswith("## Fix Attempt"))


def retry_start(role, plan):
    """The start of the role's open attempt when it is not its first (orchestration-state.json), else None."""
    try:
        state = json.loads(pathlib.Path("plans", plan, "orchestration-state.json").read_text())
    except (OSError, ValueError):
        return None
    attempts = (state.get("step_attempts") or {}).get(role) or []
    if len(attempts) < 2 or attempts[-1].get("finish") or not attempts[-1].get("start"):
        return None
    return attempts[-1]["start"]


def fix_section_missing(role, plan, log_path):
    """An impl role's fix attempt (any attempt after its first, per orchestration-state.json) must
    add a `## Fix Attempt` heading. Why (muster-plugin-harness retro, 2026-12-08): three fix
    attempts in one run reported a section never written, the write refused by the shell; one
    passed the touched-after-code check above on a commit that added a stray paragraph instead."""
    start = retry_start(role, plan) if role in FIX_ROLES else None
    if not start:
        return None
    before = git("rev-list", "-1", f"--before={start}", "HEAD")
    if fix_sections("HEAD", log_path) > fix_sections(before, log_path):
        return None
    return (f"{log_path} has no new `## Fix Attempt` section since this {role} attempt started "
            f"({start}). Add it with the Edit tool (what changed, why, every "
            f"`design:`/`size:`/`doc-delta:` line), commit it by pathspec, check it with "
            f"`grep -n '^## Fix Attempt' {log_path}`, then finish.")


def body_missing(role, log_path):
    """The log at HEAD must carry the line its definition's Output section always writes."""
    marker = BODY.get(role, VERDICT)
    if any(line.startswith(marker) for line in git("show", f"HEAD:{log_path}").splitlines()):
        return None
    return (f"{log_path} has no body: it carries no `{marker}` line. Write the log as "
            f"`.claude/agents/{role}.md` § Output shows it, commit it by pathspec, then finish.")


PIN = re.compile(r"\bpin\b|ran-green-at-authoring", re.I)


def pins_not_shown_red(role, log_path):
    """Every Tests-table row a tester marks as a pin needs a `shown red:` line naming its test file,
    the source line removed and the assertion that failed. Why (sweep-2026-12-13-b-4 retro 2): a
    pin that could not fail reached review, the third time this class has
    (kb:lesson/rehomed-guard-claim-shown-red-first)."""
    if role not in TESTERS:
        return None
    lines = git("show", f"HEAD:{log_path}").splitlines()
    shown = [l for l in lines if l.lstrip("-* ").lower().startswith("shown red:")]
    pins = {}
    for l in lines:
        cells = [c.strip() for c in l.strip().strip("|").split("|")] if l.lstrip().startswith("|") else []
        if len(cells) >= 2 and PIN.search(cells[-1]):
            name = cells[0].strip("` ").rsplit("/", 1)[-1]
            pins[name] = pins.get(name, 0) + 1
    short = [f"{name} ({n} pin{'s' if n > 1 else ''}, {have} `shown red:` line{'s' if have != 1 else ''})"
             for name, n in pins.items() if (have := sum(name in l for l in shown)) < n]
    if not short:
        return None
    return (f"{log_path} marks pins not shown red: {'; '.join(short)}. A pin counts once it has failed: "
            f"remove the source line it guards in a throwaway copy, run it red, restore, and add one line per "
            f"pin — `shown red: <test file> \"<test name>\" — removed <source file:line>, failed <assertion>` — "
            f"commit it by pathspec, then finish.")


def check(role):
    """Return the block message, or None when the role's log is current or nothing applies."""
    if role not in ROLES:
        return None
    branch = git("rev-parse", "--abbrev-ref", "HEAD")
    if not branch.startswith("plan/"):
        return None
    plan = branch[len("plan/"):]
    if not pathlib.Path("plans", plan).is_dir():
        return None
    log, paths = ROLES[role]
    log_path = f"plans/{plan}/{log}"
    base = git("merge-base", "HEAD", "main") or git("merge-base", "HEAD", "origin/main")
    rng = f"{base}..HEAD" if base else "HEAD"
    src = git("log", "-1", "--format=%H", rng, "--", *paths)
    if not src:
        return None
    last_log = git("log", "-1", "--format=%H", rng, "--", log_path)
    if last_log and git("merge-base", "--is-ancestor", src, last_log, ok=True):
        return (body_missing(role, log_path) or fix_section_missing(role, plan, log_path)
                or pins_not_shown_red(role, log_path))
    subject = git("log", "-1", "--format=%h %s", src)
    if role in FIX_ROLES and retry_start(role, plan):
        how = ("Record that change in your log (a `## Fix Attempt <N>` section: what changed, "
               "why, every `design:`/`size:`/`doc-delta:` line it needs)")
    else:
        how = f"Write your log as `.claude/agents/{role}.md` § Output shows it"
    return (f"{log_path} has no commit since your last change to the files you own ({subject}). "
            f"{how}, commit it by pathspec, then finish.")


if __name__ == "__main__":
    msg = check(sys.argv[1] if len(sys.argv) > 1 else "")
    if msg:
        print(msg)
        sys.exit(1)
