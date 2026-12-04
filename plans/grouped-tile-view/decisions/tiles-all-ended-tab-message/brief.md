# Decision brief: tiles-all-ended-tab-message

**Question**: When a group tab's members have all ended (hideEnded off), so its grid is empty and only dashed ended chips show, does the view show the empty-tab message or stay as built?
**Source**: review.md, Browser review issue `[orchestrator:decision]` 2, cycle 1 (id `web/src/features/tiles.ts:empty tab:all ended blank grid`)
**Option A**: keep it as built. The chips are the tab's content and the blank area is honest. No change.
**Option B**: show the empty-tab host above the row whenever the grid is empty (for example `No live sessions in <tab>` and how to add one). The view never shows a blank grid area, at the cost of one more message string and a REQ-28 amendment.

## Pinned reading list (both advocates read all of it before turn 1)
- plans/grouped-tile-view/review.md — Browser review § Issues, `[orchestrator:decision]` 2 (quoted below); also Correctness review `[orchestrator:decision]` 1 (whether an emptied grid refills itself — debated separately at the same time; its outcome may make an empty grid with live chips possible too, so argue for both cases, an empty grid over ended chips and over live chips)
- plans/grouped-tile-view/plan.md — REQ-2, REQ-3, REQ-18, REQ-27, REQ-28, Testable UI Elements, States
- plans/grouped-tile-view/spec.md (the approved spec), plans/grouped-tile-view/prototype-log.md, prototype/03-empty-group-tab.png
- web/src/features/tiles.ts (empty-tab host logic), web/src/render/tilestabs.ts, web/index.html (the empty-tab host)
- docs/adr/tiles-group-tabs-capped-grid-off-screen-row.md, docs/adr/tiles-ended-tile-stays-until-swapped.md, docs/adr/rail-hide-ended-saved-pref-both-views.md
- docs/design/design-system.md (empty states), docs/design/ux-flows.md "Shape — Tiles"
- The reviewer's measurement: gamma tab at 1280×800, grid hidden, off-screen row at y 78–110, rest of view blank.

## The issue, verbatim
**[orchestrator:decision]** A group tab whose members have all ended (hideEnded off) shows no message. The grid is hidden, the off-screen row sits directly under the tab bar (y 78–110) holding the dashed chips, and the rest of the view is blank (gamma tab, 1280×800). REQ-28 shows the message only for a tab "with no sessions it shows", and chips count as shown.
- Option A: keep it as built. The chips are the tab's content and the blank area is honest. No change.
- Option B: show the empty-tab host above the row whenever the grid is empty (for example `No live sessions in <tab>` and how to add one). The view never shows a blank grid area, at the cost of one more message string and a REQ-28 amendment.

## Rules
Up to 3 turns each, ≤400 words per turn, advocate-a-ended opens. Argue from the pinned docs and
measurable consequences; cite file:line; steelman before rebutting; concede when convinced.
Append each turn to debate.md before sending it. The ending turn's author reports once to
`main`. Agent names: advocate-a-ended (Option A), advocate-b-ended (Option B).
