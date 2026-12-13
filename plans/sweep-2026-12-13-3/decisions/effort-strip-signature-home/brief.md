# Decision brief: effort-strip-signature-home

**Question**: Where does the extracted effort-strip signature function `effortStripSignature` live — beside its DOM builder in `web/src/render/effortstrip.ts`, or in `web/src/sessions/effort.ts` as the plan's REQ-2 states?
**Source**: plans/sweep-2026-12-13-3/review.md issue (correctness part, Decisions item 1), cycle 2
**Option A**: Keep it as shipped: `render/effortstrip.ts` (exported), table test in `render/effortstrip.test.ts` — matching the three other memo keys that sit beside their builders in `render/`.
**Option B**: Move it back to `sessions/effort.ts` with its table in `sessions/effort.test.ts` — following the plan as written, making it the only memo key outside `render/`.

## Pinned reading list (both advocates read all of it before turn 1)
- plans/sweep-2026-12-13-3/review.md — the decision item (quoted below)
- plans/sweep-2026-12-13-3/review.maintainability.cycle1.md — Minor 3 (the reason it moved back)
- plans/sweep-2026-12-13-3/plan.md — REQ-2 and ## Affected Files
- plans/sweep-2026-12-13-3/web-implementation.md — § Fix Attempt 1 Decisions
- web/src/render/effortstrip.ts, web/src/sessions/effort.ts, web/src/render/tilestabs.ts:56, web/src/render/railsections.ts:120, web/src/render/restartpanel.ts:54
- web/src/sessions/CLAUDE.md and web/src/render/CLAUDE.md (directory scope rules)
- docs/conventions.md § Design
- plans/_audit/test-audit-2026-12-12/fake-dom-triage/fakedom-c.md § Extractions (c) (where the home was first proposed)

## The issue, verbatim
1. **[orchestrator:decision]** Where `effortStripSignature` lives. The plan's REQ-2 and its Affected Files place it in `src/sessions/effort.ts` ("moved from render/effortstrip.ts's private `stripSignature`"), with its table in `sessions/effort.test.ts`. To answer maintainability Minor 3, this diff moved it back to `render/effortstrip.ts:13` and its table to the new `render/effortstrip.test.ts`. The log records this as a `design:` line, not a `deviation:` against the plan. The function is the same, it is still plain, exported and table-tested, and W1 and W3 pass either way.

## Rules
Up to 3 turns each, ≤400 words per turn, advocate-a opens. Argue from the pinned docs and
measurable consequences; cite file:line; steelman before rebutting; concede when convinced.
Append each turn to debate.md before sending it. The ending turn's author reports once to
`main`. Agent names: advocate-a (Option A), advocate-b (Option B).
