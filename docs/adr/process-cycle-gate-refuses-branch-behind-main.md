---
id: process-cycle-gate-refuses-branch-behind-main
type: decision
status: accepted
date: 2026-12-07
summary: A cycle gate fails as a fast check while main holds code the plan branch lacks; Final Validation only notes it, since /land gates the merged tree.
features: []
tags: [pipeline, testing, user-decision]
files: [.claude/skills/orchestrate/scripts/gates.sh, .claude/skills/orchestrate/scripts/gates_test.py, .claude/skills/orchestrate/SKILL.md, .claude/skills/fix-batch/SKILL.md]
tests: []
refs: [kb:lesson/sweep-ran-on-a-main-two-lands-left-red, kb:adr/process-e2e-full-sweep-once-after-approval, kb:adr/process-e2e-no-playwright-retries, plan:first-pass]
supersedes: []
---
**Context.** A plan branch is gated as it forked. diff-viewer's second cycle was a rig flake `main`
had already fixed, and three reds in sweep-2026-12-01 were `main`'s own state. `/land` has gated
the merged tree since 2026-12-02, which is the latest point to learn of it: the run is over and the
developer is the one waiting.

**Options.** (A) Leave it to `/land`. (B) Fail every gate on a branch behind `main`. (C) Fail the
cycle gate only, before its suites start.

**Decision.** C. In a cycle gate, `behind-main` is a fast check: it fails, naming the files, when
`main` has changed anything a suite can read since the merge base (the suite fingerprint's
paths; docs and tooling do not count). The orchestrator merges `main` and reruns; the suites have
not run yet, so the merge costs no repeat. Final Validation prints a NOTE instead, because its
suites are the sweep started at approval and `/land` runs them on the merged tree. B was rejected
for that repeat: each parallel batch of a sweep would re-sweep after every earlier land.

The proposal also carried one automatic rerun of a failing suite. It was not built:
kb:adr/process-e2e-no-playwright-retries rejects a retry and stands.

**Consequences.** A run that overlaps another's land pays one merge per cycle in which `main`
moved. A generated-file conflict in that merge is resolved by `make gen-kb`.
