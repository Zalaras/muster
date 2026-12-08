#!/usr/bin/env python3
"""Run-log check for a finishing pipeline agent (subagent-stop-hook.sh): a role whose own files have a
commit on this plan branch newer than its last commit to its log must record that change in its log.

Why (notifications retro, 2026-12-02): in two runs the same day (global-terminal, notifications) a
fix-wave agent reported a `## Fix Attempt` it never wrote — daemon-impl both times, daemon-tests once —
and the orchestrator rebuilt the entries from the diff. The rule was in the agent files; nothing
checked it. It checks the log was touched after the code and, for an impl fix attempt, that it gained a heading.

Exits 0 when nothing applies: no `plan/<name>` branch, no `plans/<name>/` directory, no commit of
the role's files on the branch. Usage: log-check.py <role> (run from the tree's root).
"""
import json, subprocess, sys, pathlib

# role -> (log file in plans/<plan>/, git pathspecs for the files the role owns)
ROLES = {
    "daemon-impl": ("daemon-implementation.md", ["cmd", "internal", ":(exclude,glob)**/*_test.go"]),
    "web-impl": ("web-implementation.md", ["web/src", "web/index.html", ":(exclude,glob)web/src/**/*.test.ts"]),
    "daemon-tests": ("daemon-tests.md", [":(glob)cmd/**/*_test.go", ":(glob)internal/**/*_test.go"]),
    "web-tests": ("web-tests.md", [":(glob)web/src/**/*.test.ts"]),
    "render-tests": ("render-tests.md", ["web/render"]),
    "e2e-specs": ("test-specs.md", ["web/e2e"]),
}


def git(*args, ok=False):
    r = subprocess.run(["git", *args], capture_output=True, text=True)
    if ok:
        return r.returncode == 0
    return r.stdout.strip() if r.returncode == 0 else ""


FIX_ROLES = ("daemon-impl", "web-impl")


def fix_sections(rev, log_path):
    text = git("show", f"{rev}:{log_path}") if rev else ""
    return sum(1 for line in text.splitlines() if line.startswith("## Fix Attempt"))


def fix_section_missing(role, plan, log_path):
    """An impl role's fix attempt (any attempt after its first, per orchestration-state.json) must
    add a `## Fix Attempt` heading. Why (muster-plugin-harness retro, 2026-12-08): three fix
    attempts in one run reported a section never written, the write refused by the shell; one
    passed the touched-after-code check above on a commit that added a stray paragraph instead."""
    if role not in FIX_ROLES:
        return None
    try:
        state = json.loads(pathlib.Path("plans", plan, "orchestration-state.json").read_text())
    except (OSError, ValueError):
        return None
    attempts = (state.get("step_attempts") or {}).get(role) or []
    if len(attempts) < 2 or attempts[-1].get("finish") or not attempts[-1].get("start"):
        return None
    before = git("rev-list", "-1", f"--before={attempts[-1]['start']}", "HEAD")
    if fix_sections("HEAD", log_path) > fix_sections(before, log_path):
        return None
    return (f"{log_path} has no new `## Fix Attempt` section since this {role} attempt started "
            f"({attempts[-1]['start']}). Add it with the Edit tool (what changed, why, every "
            f"`design:`/`size:`/`doc-delta:` line), commit it by pathspec, check it with "
            f"`grep -n '^## Fix Attempt' {log_path}`, then finish.")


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
        return fix_section_missing(role, plan, log_path)
    subject = git("log", "-1", "--format=%h %s", src)
    return (f"{log_path} has no commit since your last change to the files you own ({subject}). "
            f"Record that change in your log (a `## Fix Attempt <N>` section in fix mode: what changed, "
            f"why, every `design:`/`size:`/`doc-delta:` line it needs), commit it by pathspec, then finish.")


if __name__ == "__main__":
    msg = check(sys.argv[1] if len(sys.argv) > 1 else "")
    if msg:
        print(msg)
        sys.exit(1)
