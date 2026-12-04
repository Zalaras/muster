---
id: tiles-empty-grid-points-at-chips
type: decision
status: accepted
date: 2026-12-04
summary: An empty grid over chips says `Nothing on screen in <tab> — click a chip below`; with no chips it keeps `No sessions in <tab> yet`.
features: [tiles]
tags: [ux, consensus]
files: [web/src/features/tiles.ts, web/src/sessions/livetabs.ts]
tests: [web/render/tiles-review.spec.ts]
refs: [plan:grouped-tile-view, plans/grouped-tile-view/decisions/tiles-all-ended-tab-message/decision.md, kb:adr/tiles-group-tabs-capped-grid-off-screen-row, kb:adr/tiles-emptied-grid-stays-empty]
supersedes: []
---
**Context.** A group whose members have all ended has an empty grid over a row of ended chips, and the first build showed nothing above the row. Every finished group reaches that state, and an emptied grid (kb:adr/tiles-emptied-grid-stays-empty) sits over live chips the same way.

**Options.** (A) Show nothing; the chips are the tab's content. (B) Show a line whenever the grid is empty.

**Decision.** B. With chips present the line points at them, which is true over ended and live chips alike. With no chips (all hidden, or no members) the tab keeps `No sessions in <tab> yet` and how to add one. The add-a-session hint never shows over chips, since the tab already has members.

**Consequences.** One more message string; no tile-less tab state is blank.
