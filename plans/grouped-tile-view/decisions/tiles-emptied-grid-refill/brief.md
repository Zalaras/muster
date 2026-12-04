# Decision brief: tiles-emptied-grid-refill

**Question**: After a tab's first visit, does a tab whose grid has emptied out refill itself from the tab's live sessions, or stay empty until the developer brings a session on?
**Source**: review.md, Correctness review issue `[orchestrator:decision]` 1, cycle 1 (id `web/src/sessions/liveview.ts:settleGrid:refill-when-empty`)
**Option A**: Keep refill-when-empty. Record it as a deviation and amend `kb:adr/tiles-group-tabs-capped-grid-off-screen-row`. Trade-off: no empty grid sits over a row of live chips. A tile can appear without a developer action, but only where no tile was on screen, so INV-2 (never removing a tile) holds.
**Option B**: Fill only on a tab's first visit and on a raised limit; an emptied grid stays empty with its chips until the developer brings one on. Trade-off: REQ-2 holds literally. The developer sees an empty grid after removing the last tile and must click a chip.

## Pinned reading list (both advocates read all of it before turn 1)
- plans/grouped-tile-view/review.md — Correctness review § Issues, the `[orchestrator:decision]` item (quoted below); also Browser review § Issues `[orchestrator:decision]` 2 (a related all-ended-tab blank view, debated separately — do not settle it here)
- plans/grouped-tile-view/plan.md — REQ-2, REQ-3, REQ-16, REQ-28, INV-2, Edge Cases, Testable UI Elements
- plans/grouped-tile-view/spec.md (the approved spec) and plans/grouped-tile-view/prototype-log.md, prototype/03-empty-group-tab.png
- plans/grouped-tile-view/web-implementation.md — Decisions (the "REQ-2 reading"; "a session that newly arrives in an already-visited tab becomes a chip")
- web/src/sessions/liveview.ts (`settleGrid`, `fillGrid`), web/src/sessions/liveview.test.ts:56 and :68
- docs/adr/tiles-group-tabs-capped-grid-off-screen-row.md, docs/adr/tiles-bring-on-screen-free-slot-else-active-tile.md, docs/adr/tiles-ended-tile-stays-until-swapped.md, and kb:adr/tiles-sticky-live-membership (`go tool kb show adr/tiles-sticky-live-membership`)
- docs/design/ux-flows.md "Shape — Tiles"

## The issue, verbatim
**[orchestrator:decision]** Whether a tab's emptied grid fills by itself. REQ-2 says after a tab's first visit "only the developer changes it". `liveview.ts` `settleGrid` refills whenever the held grid prunes to empty (`if (ids.length === 0) return fillGrid(...)`), and `liveview.test.ts:68` pins "refills when the held grid emptied out". So a session that another window moves into a visited, empty group tab becomes a tile, though `liveview.test.ts:56` and the web log say a newly arrived session is a chip. The same path refills after the developer removes or moves away the last tile, and after a tab change drops a grid that held only ended tiles. The web log calls this a "REQ-2 reading" without a `deviation:` line.
- A: Keep refill-when-empty. Record it as a deviation and amend `kb:adr/tiles-group-tabs-capped-grid-off-screen-row`. Trade-off: no empty grid sits over a row of live chips. A tile can appear without a developer action, but only where no tile was on screen, so INV-2 (never removing a tile) holds.
- B: Fill only on a tab's first visit and on a raised limit; an emptied grid stays empty with its chips until the developer brings one on. Trade-off: REQ-2 holds literally. The developer sees an empty grid after removing the last tile and must click a chip.

## Rules
Up to 3 turns each, ≤400 words per turn, advocate-a-refill opens. Argue from the pinned docs and
measurable consequences; cite file:line; steelman before rebutting; concede when convinced.
Append each turn to debate.md before sending it. The ending turn's author reports once to
`main`. Agent names: advocate-a-refill (Option A), advocate-b-refill (Option B).
