---
id: tiles
type: spec
status: active
date: 2026-09-12
summary: Tiles view: a tab per group over a capped grid of live tiles, off-screen chip row, tab bar, inbox, tile drag.
features: [tiles]
tags: [ux]
go: []
web: [web/src/features/tiles*.ts, web/render/tiles-groups.spec.ts, web/render/tiles-review.spec.ts, web/render/helpers/tiles-groups.ts, web/src/render/tiles*.ts, web/render/tiles.spec.ts, web/render/helpers/tiles.ts]
e2e: [web/e2e/tiles.spec.ts, web/e2e/tiles-tabs.spec.ts, web/e2e/tiles-controls.spec.ts, web/e2e/helpers/tiles-tabs.ts]
protocol: []
refs: [kb:adr/tiles-group-tabs-capped-grid-off-screen-row, kb:adr/tiles-sticky-live-membership, kb:adr/tiles-slot-stable-grid-never-self-sorts, kb:adr/tiles-drag-reorder-header-handle-insert-shift, kb:adr/tiles-order-ephemeral-per-window, kb:adr/tiles-bring-on-screen-free-slot-else-active-tile, kb:adr/tiles-chosen-tab-per-window-session-storage, kb:adr/tiles-ended-tile-stays-until-swapped, kb:adr/tiles-empty-grid-points-at-chips, kb:adr/tiles-emptied-grid-stays-empty, kb:adr/tiles-visited-empty-tab-records-grid, kb:adr/tiles-chip-state-word-on-hover, kb:adr/tiles-header-wraps-below-540, kb:adr/tiles-inbox-counts-needs-input-and-failed, kb:adr/launch-new-session-button-in-masthead, kb:adr/launch-opens-launched-session, kb:adr/surfaces-one-live-client-per-session, kb:adr/launch-bypass-offered-with-danger-guardrails, docs/design/ux-flows.md]
---
Tiles is the peer view to Focus (kb:spec/views): a tab per group over a capped grid of that
tab's live sessions, under the same masthead (docs/design/ux-flows.md "Shape — Tiles").

**Tabs.** A tab bar under the masthead lists All, each group in the rail's order, then
Ungrouped while any session has none, then `+` (the New group dialog, kb:spec/groups), the
inbox and a Tiles ⋯ menu. Each tab shows a state dot per session (hollow when ended) in
attention order and a count. The chosen tab is per-window and survives a reload
(kb:adr/tiles-chosen-tab-per-window-session-storage). Dragging a tile's header onto a group tab
moves the session to that group.

**Grid.** A tab's grid holds its live sessions, up to the tile limit (`prefs.density`: 2×2 four,
3×2 six, set in Settings, kb:spec/settings), filled in attention order on the tab's first visit
and changed after that only by the developer, sized 1, 2 across, 2×2 or 3×2
(kb:adr/tiles-group-tabs-capped-grid-off-screen-row, kb:adr/tiles-sticky-live-membership). The
grid never re-sorts itself by attention (kb:adr/tiles-slot-stable-grid-never-self-sorts). A
session that ends on screen keeps its tile until swapped out, a tab change or leaving Tiles
(kb:adr/tiles-ended-tile-stays-until-swapped). Live sessions past the limit and ended sessions
are title chips in a one-line off-screen row; a chip's state dot carries its state word on
hover (kb:adr/tiles-chip-state-word-on-hover), and an ended session's chip opens its menu
(kb:spec/actions). While ended sessions are hidden (kb:spec/rail), the tab dots, counts and the
row leave them out, and the row ends in `N ended hidden · Show`.

**Bringing on screen.** Clicking a tile makes it active. A session brought on screen (a chip,
the inbox, a chord, a launch) takes a free slot or the active tile's
(kb:adr/tiles-bring-on-screen-free-slot-else-active-tile, kb:adr/launch-opens-launched-session),
and keyboard focus moves to its terminal. The inbox lists live sessions in needs input or
failed that are not in the grid, each with its state word as the item hint, and brings the
picked one on screen (kb:adr/tiles-inbox-counts-needs-input-and-failed). Sessions are launched
from the masthead's New session button, shared with Focus
(kb:adr/launch-new-session-button-in-masthead, kb:spec/launch).

**Empty states.** A tab whose grid is empty says `Nothing on screen in <tab> — click a chip
below` while chips show, else `No sessions in <tab> yet` with a one-line hint on adding
sessions (kb:adr/tiles-empty-grid-points-at-chips). A grid that empties after a tab's first
visit, or a tab first visited while it had no members, stays empty until the developer brings a
session on; an arriving session is a chip (kb:adr/tiles-emptied-grid-stays-empty,
kb:adr/tiles-visited-empty-tab-records-grid).

**Tiles.** Tiles reorder by dragging the header onto another tile, which inserts and shifts,
never swaps, with no daemon involvement (kb:adr/tiles-drag-reorder-header-handle-insert-shift).
Order, membership and the maximised tile are per-window, client-only state, never persisted
(kb:adr/tiles-order-ephemeral-per-window). ⤢ or a header double-click maximises a tile; ⤡
restores the grid as it was. A tile's header carries the state dot, note glyph (kb:spec/notes),
title (with inline rename), a danger `bypass` chip while the session's last-known permission mode
is bypass (kb:adr/launch-bypass-offered-with-danger-guardrails), the repo readout with `+N`,
`↳` while Claude works in another checkout, context, timer, the surface switch
(kb:spec/surfaces), ⤢ and ⋯ (Stop, Resume and Remove, kb:spec/actions); a header narrower than
540 px wraps its switch, ⤢ and ⋯ to a second line (kb:adr/tiles-header-wraps-below-540). Its
second line holds the model with effort, the group control and the state word; its footer the
geometry, `live` and the diff chip (kb:spec/diff). Hovering the repo readout opens the
location panel: launch path, `↳` checkout, added directories (kb:spec/card-location). A tile
shows a dead surface when its session is not alive. A session is live on exactly one surface
(kb:adr/surfaces-one-live-client-per-session).
