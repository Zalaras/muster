# Plan: first-pass

**Status**: in progress
**Shape**: chore
**Work Type**: tools
**Features**: none
**Description**: Checks move to the earliest point a script can run them, the plan shrinks to decisions, and each run records what its findings cost.

## Symptom

The developer, 2026-12-06: orchestration runs use too many cycles, and the plan causes trouble in
more than one of them.

## Findings

`plans/_audit/first-pass-improvements.md` is the record; its raw data is in
`plans/_audit/first-pass-2026-12-06/`. In short: feature runs since 2026-11-04 take a median of
three review cycles; a third of the blocking findings trace to the plan; scripts and plan
structure could have caught 56% of the rework items, which removes 6 to 10 of 21 extra cycles.

## Change

One commit per item, in this order; the status table in the audit file is ticked by each.

1. Gate doc checks.
2. Gate on the merged tree, one rerun of a failing suite.
3. Hand-back hook runs the fast checks.
4. Every acceptance criterion has a test.
5. Impact report at the plan stop.
6. State table and one outcome per requirement clause, as a two-plan trial.
7. Plan holds decisions only.
8. Diagrams move to doc-reconcile.
9. Decisions reach agents by file.
10. State script proposes the next step and owns the counters.
11. Planner lessons land as a check or not at all; the skill's template is de-duplicated.
12. Finding ledger.
13. Time split per run.
14. Fixes after landing.
15. Derived numbers on the runs page.

## Out of scope

A plan-critic agent (rejected). Scripting the orchestrator's judgement: diagnosing failures,
shaping fix waves, recovering from surprises. The comment pass. Review itself: 46% of the rework
items need a reviewer.

## Automated Checks

- `make hooks-test`.
- `make check-kb`.
- `go test ./tools/runs/`.
