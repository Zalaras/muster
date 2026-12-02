---
id: process-e2e-full-sweep-once-after-approval
type: decision
status: accepted
date: 2026-12-02
summary: Cycle gates never run the whole E2E suite; the one full sweep starts when the review is approved, Final Validation reuses it, and /land re-asks on main.
features: []
tags: [pipeline, testing, user-decision]
files: [.claude/skills/orchestrate/scripts/gates.sh, .claude/skills/orchestrate/scripts/gates_test.py, .claude/skills/orchestrate/SKILL.md, .claude/skills/land/SKILL.md, docs/conventions.md]
tests: []
refs: [kb:adr/process-gate-suite-passes-keyed-on-code, kb:adr/process-gates-run-once-by-orchestrator-before-review, kb:adr/process-playwright-runs-exclusive-on-machine, kb:lesson/sweep-ran-on-a-main-two-lands-left-red, plan:gate-run-cost]
supersedes: [process-e2e-gates-scoped-full-sweep-once-at-completion]
---
**Context.** Cycle gates ran E2E scoped to a plan's specs but fell back to the whole suite when
a harness-wide file or an everywhere-imported helper changed. The global-terminal run
(2026-12-01) hit that in both cycles and at Final Validation: three sweeps of about
19 minutes, each holding the gate lock, the last pure waiting. The same night
two lands left `main` red: no run sees the merged tree.

**Options.** The full sweep before the first review (fix waves void it); at the end of the run;
at approval, beside the doc steps; at `/land` (the latest discovery).

**Decision.** A cycle gate's E2E line is always scoped: specs owned by a Features or Touches
feature or a changed file's owner, specs the branch changed or the Fixture plan names, and the
importers of a changed helper, unless those are every spec file, when they add none. The full
sweep starts once the code is final: the verdict is `approved` and any Minor wave has passed its
gate. The orchestrator starts `gates.sh <plan> --full-e2e --all` in the background and carries on
with the Minor check, doc reconcile and Completion. Final Validation stays the only run
that completes a plan; its suites are a reuse, since a suite PASS is keyed on the code. `/land`
runs `gates.sh <plan> --main` on `main` after the squash and before the push: the baseline without
the plan-bound lines, with the whole suite unless the plan's E2E Scope is `none`, reusing the
branch's passes for a day.

**Consequences.** A run pays one full sweep, beside its doc steps, and a second only when another
plan landed first. A break only the whole suite shows surfaces after approval and costs a fix
wave and a delta re-review. `main` is not pushed red in a line the gates run.
