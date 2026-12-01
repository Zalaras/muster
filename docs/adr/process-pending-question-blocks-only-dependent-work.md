---
id: process-pending-question-blocks-only-dependent-work
type: decision
status: accepted
date: 2026-12-01
summary: A question to the developer holds only the work its answer decides; the run starts everything else first and proceeds on an option that changes no code.
features: []
tags: [pipeline, user-decision]
files: [.claude/skills/orchestrate/SKILL.md]
tests: []
refs: [kb:adr/process-gate-suite-passes-keyed-on-code, kb:lesson/decision-made-inside-a-fix-wave, plan:gate-run-cost]
supersedes: []
---
**Context.** In the global-terminal run both cycle-2 reviewers had approved when the orchestrator
asked whether to keep the tmux 3.2 floor and document a limit, or raise the floor. The run then
sat for 84 minutes with the Minor check, doc reconcile and Final Validation still to do, none of
which the documented option would have changed.

**Options.** (A) Settle every decision item before any other work, as before. (B) A question
holds only the work its answer decides.

**Decision.** B. Before asking, the orchestrator starts everything the answer cannot change and
keeps going while the question is open. When an option changes no code it carries on as if that
option were chosen, through doc reconcile and Final Validation. An answer that only edits docs
leaves both standing, because a suite PASS is keyed on the code; an answer that changes code
takes the ordinary fix waves, their gates and a delta re-review. Completion waits for the answer.

**Consequences.** A run is finished and waiting when a docs-only question is answered. A full
sweep is wasted when the answer changes code, which the run would have paid after the answer
anyway. The decision itself is still the developer's: nothing is recorded as decided early.
