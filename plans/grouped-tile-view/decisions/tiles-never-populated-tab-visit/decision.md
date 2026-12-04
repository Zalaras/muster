# Decision: tiles-never-populated-tab-visit

**Outcome**: B — any visit after the first snapshot records the grid (for example `visited = input.grids.has(key) || input.snapshotSeen`): no arrival ever opens a socket by itself, which matches the ADR's Decision text "fills only on its first visit". Sessions dragged onto a tab already visited while empty come back as chips, one click each.
**Reached by**: user decision (2026-12-04, after review cycle 3; a third decision item, past the run's two-debate budget)
**Decisive argument**: The developer: "Do B. We'll release with B and I'll use it and see if it's fine after some use." B keeps kb:adr/tiles-emptied-grid-stays-empty without an exception: no arrival opens a terminal socket in a window by itself.
**Dissent to honour**: Option A's case stands as the thing to watch in use: REQ-28's hint flow (drag tiles onto an empty tab, come back) now shows chips, not tiles. The developer will judge it after some use.
**Source**: review.cycle3 (correctness, `[orchestrator:decision]` 1, id `web/src/sessions/liveview.ts:keepGrid:never-populated-tab-fills-on-arrival`)
**Landed in**: plans/grouped-tile-view/plan.md (REQ-2 *Amended* note), docs/adr/tiles-visited-empty-tab-records-grid.md
