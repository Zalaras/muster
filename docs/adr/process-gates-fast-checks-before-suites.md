---
id: process-gates-fast-checks-before-suites
type: decision
status: accepted
date: 2026-12-01
summary: A gate run reports every fast check first and starts the slow suites only when all of them passed; --all runs the suites regardless.
features: []
tags: [pipeline, testing, user-decision]
files: [.claude/skills/orchestrate/scripts/gates.sh, .claude/skills/orchestrate/scripts/gates_test.py, .claude/skills/orchestrate/SKILL.md]
tests: []
refs: [kb:adr/process-gate-suite-passes-keyed-on-code, kb:adr/process-gates-run-once-by-orchestrator-before-review, plan:gate-run-cost]
supersedes: []
---
**Context.** `gates.sh` ran its gates in a fixed order, suites first, and reported every failure
at the end. In the global-terminal run a wave-2 gate spent twelve minutes on the Go tests and
the render sweep before the kb check, ten seconds long, failed on a stale file pattern; the
rerun paid the suites again.

**Options.** (A) Keep the order. (B) Stop at the first failure. (C) Two phases: every fast check
runs and reports, and the slow suites start only when all of them passed.

**Decision.** C. The fast checks are the builds, the lints, the web unit tests, the kb, comment
and inventory checks and any authored check that runs no suite. The slow suites are the Go
tests, the render fixtures, the render and E2E sweeps and an authored test command. A red fast
check prints `NOTE  slow suites not run` and the run exits red. `--all` runs the suites anyway,
for a pre-review gate whose red is an agent's to fix, so the reviewers still read the suites'
results. B was rejected because one run should name every fast failure.

**Consequences.** A stale glob or a lint error costs about a minute, not a suite run. A tree
red in both a fast check and a suite needs two runs to show both; the second reuses every
unchanged PASS.
