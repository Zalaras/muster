---
id: process-handback-runs-fast-checks
type: decision
status: accepted
date: 2026-12-07
summary: The SubagentStop hook runs each role's fast gate lines before it hands back and blocks once on a line in a file that role owns.
features: []
tags: [pipeline, testing, user-decision]
files: [.claude/skills/orchestrate/scripts/handback-checks.py, .claude/skills/orchestrate/scripts/handback_checks_test.py, .claude/skills/orchestrate/scripts/subagent-stop-hook.sh, .claude/skills/orchestrate/worker-rules.md, .claude/settings.json]
tests: []
refs: [kb:adr/process-boundaries-enforced-by-hooks, kb:adr/process-gates-fast-checks-before-suites, plan:first-pass]
supersedes: []
---
**Context.** A wave gate runs after its agent has gone. A red lint, a features module missing from
its guide, a route with no CLI entry and a dead reference were nine rework items across six runs
since 2026-11-04; each cost a gate read, a re-spawn and the agent's context rebuilt, for a check
that takes seconds (`plans/_audit/first-pass-improvements.md`).

**Options.** (A) Leave them to the wave gate. (B) Run the wave gate inside the hook. (C) Run a
per-role subset in the hook, reported for the role's own files only.

**Decision.** C. `handback-checks.py` runs, by role: Go lint (the daemon roles), the type check and
Biome over the role's changed files (the web roles), the features inventory (web-impl), the CLI
route guard (daemon-impl), the render or E2E lint (their testers), and `kb check` lines naming a
changed file the role answers for. A line in another role's file is dropped, so a parallel agent's
half-written work and a sanctioned test-file break never block. An unowned-file line is dropped
too: its fix is a spec glob, which is the orchestrator's. The hook blocks once, as before. B was
rejected: the wave gate takes the gate lock, runs suites and widens `**Touches**` in `plan.md`.

**Consequences.** The hook's timeout rises from 60 to 300 seconds; a warm run is under ten. The
wave gate stays the authority and repeats these lines. `gates.sh` takes its features inventory
from the same script.
