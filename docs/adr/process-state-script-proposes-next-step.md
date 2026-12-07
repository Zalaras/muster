---
id: process-state-script-proposes-next-step
type: decision
status: accepted
date: 2026-12-07
summary: orch-state.py proposes the next action and closes a review cycle in one command; the orchestrator decides, and an overridden next step is logged.
features: []
tags: [pipeline, user-decision]
files: [.claude/skills/orchestrate/scripts/orch-state.py, .claude/skills/orchestrate/scripts/orch_state_test.py, .claude/skills/orchestrate/SKILL.md, .claude/skills/fix-batch/SKILL.md]
tests: []
refs: [kb:adr/process-minors-verified-not-re-reviewed, kb:adr/process-doc-reconcile-after-review, plan:first-pass]
supersedes: []
---
**Context.** The orchestrator worked out by reading which step comes next, how much of a budget
is left, which reviewers a delta cycle needs and which wave each tagged issue belongs to, then
ran three or more state commands to close a review cycle. Each was got wrong in some run: a
retry counted twice, a part file left unarchived, a doc issue treated as a blocker. Pipeline and
bookkeeping slips were 23% of the rework since 2026-11-04. A fully scripted orchestrator was
proposed in November and the developer declined it again here: its judgement has rescued runs.

**Options.** (A) More prose in the skill. (B) A script that drives the run. (C) A script that
proposes, and does the clerical part in one step, with the orchestrator free to depart from it.

**Decision.** C. `next` is read-only: from the state, the verdict files and the plan headers it
prints the action the skill's tables give — the fix attempt and its budget, the reviewers a delta
re-review needs, the fix waves with their agents and issue counts, the open decision items and
unchecked Minors of an approved review. `close-cycle` archives `review.md` and every part and
counts the cycle once, with `retry review`'s refusals. `done <step>` moves to the pipeline's next
step for the plan's Work Type, E2E Scope and criteria; a different `--next` needs `--reason`,
recorded under `overrides`. A small-track plan orders its own steps and still names `--next`.

**Consequences.** Diagnosis, prompts, wave shaping and recovery stay the orchestrator's. `done
review --next completed` is now refused without a reason, so doc-reconcile cannot be skipped by
habit.
