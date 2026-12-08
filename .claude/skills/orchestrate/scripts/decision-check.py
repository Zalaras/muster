#!/usr/bin/env python3
"""A finishing worker's log names every decision in force for its plan.

A decision made mid-run (the `decide` skill, or the developer) is recorded once, in
plans/<plan>/decisions/<slug>/decision.md. Workers read those files themselves
(worker-rules.md § Decisions) and name each slug in their log; this check, run by the hand-back
hook, refuses a log that leaves one out. The orchestrator's prompt names the file and is no longer
the only carrier of what was decided.

Why (first-pass review, 2026-12-06): notifications' orchestrator relayed a settled decision to the
testers in its own words, the tests were written to the paraphrase, and review cycles 2 and 3 were
spent finding and undoing it.

Usage (from the tree's root): decision-check.py <plan> <role>
Exit 1 with one line per decision the role's log does not name; 0 otherwise, or when the role has
no log yet. A decision file with no `**Outcome**:` line (an aborted debate) is not in force.
"""
import pathlib, sys

LOGS = {"daemon-impl": "daemon-implementation.md", "web-impl": "web-implementation.md",
        "daemon-tests": "daemon-tests.md", "web-tests": "web-tests.md",
        "render-tests": "render-tests.md", "e2e-specs": "test-specs.md"}


def in_force(plan_dir):
    return sorted(d.parent.name for d in plan_dir.glob("decisions/*/decision.md")
                  if "**Outcome**:" in d.read_text())


def roles(plan_dir, slug):
    """The roles a decision binds: its `**Roles**:` line, or every worker when it has none. Why
    (muster-plugin-harness retro, 2026-12-08): a decision changing only the command-line client
    blocked web-impl and render-tests six times, a turn each, for a file they had no reason to read."""
    for line in (plan_dir / "decisions" / slug / "decision.md").read_text().splitlines():
        if line.startswith("**Roles**:"):
            return {r.strip(" `.") for r in line.split(":", 1)[1].split(",") if r.strip(" `.")}
    return set(LOGS)


def check(plan, role):
    plan_dir = pathlib.Path("plans", plan)
    log = plan_dir / LOGS.get(role, "")
    if role not in LOGS or not log.is_file():
        return []
    text = log.read_text()
    return [f"{plan_dir}/decisions/{slug}/decision.md is in force and {log} does not name it — read the file, "
            f"check your work against its Outcome and its Dissent to honour, then add `{slug}` to a "
            f"`**Decisions read**:` line in your log"
            for slug in in_force(plan_dir) if slug not in text and role in roles(plan_dir, slug)]


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit("usage: decision-check.py <plan> <role>")
    lines = check(sys.argv[1], sys.argv[2])
    if lines:
        print("\n".join(lines))
        sys.exit(1)
