---
id: process-criteria-named-in-test-logs
type: decision
status: accepted
date: 2026-12-07
summary: Each D, W, R and E acceptance criterion must be named in its tester's log; the hand-back hook and the pre-review gate fail on an id the log never names.
features: []
tags: [pipeline, testing, user-decision]
files: [.claude/skills/orchestrate/scripts/criteria-check.py, .claude/skills/orchestrate/scripts/criteria_check_test.py, .claude/skills/orchestrate/scripts/subagent-stop-hook.sh, .claude/skills/orchestrate/scripts/gates.sh, .claude/agents/daemon-tests.md, .claude/agents/web-tests.md, .claude/agents/render-tests.md, .claude/agents/e2e-specs.md]
tests: []
refs: [kb:adr/process-test-levels-journey-property-logic, kb:lesson/conditional-test-routing-resolves-to-nobody, plan:first-pass]
supersedes: []
---
**Context.** A criterion's id carries its test level, so its owner is known, but nothing checked
that the owner wrote the test. diff-viewer's testers left D10 and W4 with none and the reviewer
found it; a requirement clause with no proof recurred in four runs since 2026-11-04. Only
render-tests recorded criterion ids; the daemon and web logs had no column for them.

**Options.** (A) The id in every test's title. (B) The id in the tester's log, against the test or
against the reason there is none. (C) Leave coverage to the reviewer's reading.

**Decision.** B. `criteria-check.py` reads the prose criteria under `## Acceptance Criteria` and
fails on any `D*`, `W*`, `R*` or `E*` id its owner's log never names. It runs for the finishing
tester in the SubagentStop hook and for every level in the baseline gate. The Tests tables of
daemon-tests and web-tests gain a Criterion column; e2e-specs names the `E*` id beside the REQ. A
criterion the tester did not test is still named, with the existing test that covers it or the
implementation bug that stops it. A was rejected because a Go test name cannot carry an id
naturally and a comment would be stripped by the comment pass.

**Consequences.** The check finds a criterion skipped whole, not one half-tested; the reviewer
still reads the tests. `V*` criteria, a harness-only plan's `E*` and a small-track plan (no prose
criteria) are outside it.
