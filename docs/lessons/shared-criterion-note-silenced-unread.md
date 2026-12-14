---
id: shared-criterion-note-silenced-unread
type: lesson
status: active
date: 2026-12-14
summary: A planner marked an edge case "shared with" a criterion to quiet plan-lint's note without re-reading it; the shared test never reached the case.
features: []
tags: [pipeline]
roles: [retro]
files: [.claude/skills/orchestrate/scripts/plan-lint.sh]
tests: []
refs: [plan:sweep-2026-12-13-b-2]
---
**What happened.** Batch 2's plan routed edge case 3 (a render tick re-places the open restart panel) to `→ E1 (shared with edge case 5)`. plan-lint's note asks the planner to re-read the criterion against each case first; it was not re-read. E1's keyboard journey never changes the panel's content, so `Popover.reposition()` ran in no test until code review Minor 1 caught it. It rode a fix wave the cycle already needed, costing one render-tests pass.

**The lesson.** The parenthesis is an attestation, not a formality: before writing "shared with", open the shared criterion's test and confirm it drives the state the edge case names. No check can read a spec for this.
