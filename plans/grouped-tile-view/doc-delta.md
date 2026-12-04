## Doc Delta

**tiles** — becomes true:
- Tiles shows a tab bar under the masthead: All, each group in the rail's order, then Ungrouped while any session has none, then `+`, the inbox and a Tiles ⋯ menu; each tab shows a state dot per session (hollow when ended) in attention order and a count; the chosen tab is per-window and survives a reload.
- A tab's grid holds its live sessions, up to the tile limit (`prefs.density`: 2×2 four, 3×2 six), filled in attention order on a tab's first visit and changed after that only by the developer, sized 1, 2 across, 2×2 or 3×2; live sessions past the limit and ended sessions are title chips in a one-line off-screen row. A session that ends on screen keeps its tile until swapped out, a tab change or leaving Tiles.
- Clicking a tile makes it active; a session brought on screen (a chip, the inbox, a chord, a launch) takes a free slot or the active tile's.
- ⤢ or a header double-click maximises a tile; ⤡ restores the grid as it was.
- A tile's header carries the state dot, note glyph, title, bypass chip, repo readout with `+N`, `↳`, context, timer, the surface switch, ⤢ and ⋯; its second line the model with effort, the group control and the state word; its footer the geometry, `live` and the diff chip.
- Dragging a tile's header onto a group tab moves the session to that group.
- The inbox lists sessions in needs input or failed that are not in the grid, each with its state word as the item hint, and brings the picked one on screen.
- A tab whose grid is empty says `Nothing on screen in <tab> — click a chip below` while chips show, else `No sessions in <tab> yet` with a one-line hint on adding sessions (kb:adr/tiles-empty-grid-points-at-chips).
- A grid that empties after a tab's first visit, or a tab first visited while it had no members, stays empty until the developer brings a session on; an arriving session is a chip (kb:adr/tiles-emptied-grid-stays-empty, kb:adr/tiles-visited-empty-tab-records-grid).
- An off-screen chip's state dot carries its state word on hover (kb:adr/tiles-chip-state-word-on-hover); a tile header narrower than 540 px wraps its switch, ⤢ and ⋯ to a second line (kb:adr/tiles-header-wraps-below-540).
- Hovering a tile's repo readout opens the location panel (launch path, `↳` checkout, added directories).
- While ended sessions are hidden, the tab dots, counts and off-screen row leave them out, and the row ends in `N ended hidden · Show`.

**tiles** — stops being true:
- "a grid of live terminal tiles over a snapshot strip"
- "The live grid holds the top N sessions by attention, filled at view entry and when the grid grows; every other session is a snapshot card in the strip, in the rail's order"
- "The grid and strip ignore groups and render the flat list."
- "Clicking a strip card promotes it."
- "A session launched from Tiles is promoted into the grid, demoting the lowest-priority tile when full"
- "A tile with a note shows the note marker before its context readout"
- "Density (`prefs.density`, 2×2 or 3×2) sets N and every tile's geometry"
- "a footer action row with Stop, Resume, Remove and the surface switch"
- "Snapshot cards render static state only"
- "with the full launch path and branch as hover text" (the repo readout opens the location panel instead, REQ-15 — review cycle 1, correctness Major 6)

**views** — becomes true:
- The Tiles density is the per-tab tile limit, 2×2 or 3×2, set in Settings; Tiles has no density control of its own.

**views** — stops being true:
- The density control as part of the view switcher's controls.

**settings** — becomes true:
- General holds a Tiles section offering the tile limit, 2×2 or 3×2, defaulting to 2×2.
- Hide ended sessions is a preference, off by default, switched from the rail's ⋯ and the Tiles ⋯.

**settings** — stops being true:
- "and the view and density controls (kb:spec/views)" — the density part.

**rail** — becomes true:
- The rail's ⋯ menu offers Hide ended sessions, or Show ended sessions with the number hidden; while hidden, ended cards and their summary dots and counts are absent except the focused session's, the count reads `n of m`, the rail ends in `N ended hidden · Show`, and Select's All, the number chords and the default focus skip them.
- The focused-card exception holds in Focus only: in Tiles no ended session is kept, so the chords and Select's pruning skip a focused ended session there too.

**rail** — stops being true:
- nothing.

**groups** — becomes true:
- Each group, and Ungrouped, is a tab in Tiles; a tile dropped on a group tab joins that group, and `+` in the tab bar opens the New group dialog.
- While ended sessions are hidden, a section's summary leaves them out.

**groups** — stops being true:
- "The Tiles grid and strip ignore groups and render the flat list (kb:spec/tiles)."

**notes** — becomes true:
- A tile's note glyph opens the same panel, anchored under that glyph, with the same behaviour; in Tiles the active tile's session is the one whose popped-out panel shows.

**notes** — stops being true:
- "It is hidden in Tiles and returns to the same place in Focus."
- "its Tiles strip card" and "A tile's header carries the same marker before its context readout."

**diff** — becomes true:
- Each tile's footer ends in the diff chip, polled as the Focus button is for every tile on screen; it opens the viewer inside the tile.

**diff** — stops being true:
- "No tile shows it; a session left on the viewer shows its terminal in its tile and the viewer again back in Focus."
- "while the page is visible and in Focus" (the poll also runs for on-screen tiles).

**surfaces** — becomes true:
- The `claude | shell | ▾ | docs` segment sits in the mainhead and in a tile's header.

**surfaces** — stops being true:
- "in a tile's footer (kb:adr/surfaces-shell-control-in-tile-footer)"; "or a tile footer"; "or strip card".

**actions** — becomes true:
- A tile reaches Stop, Resume and Remove through its ⋯; an ended session's chip in Tiles opens its menu.

**actions** — stops being true:
- "from tile footers"; "Tile footers have separate buttons."; "strip" in the card menu's list of hosts.

**shortcuts** — becomes true:
- In Tiles, ⌥⌘1–9 and ⌥⌘0 bring the session on screen in a tab holding it; hidden ended sessions are skipped.

**shortcuts** — stops being true:
- "in Tiles this promotes the session into the grid".

**launch** — becomes true:
- A Tiles launch brings the new session on screen: a free slot in the chosen tab's grid, else the active tile's slot (kb:adr/tiles-bring-on-screen-free-slot-else-active-tile).

**launch** — stops being true:
- "A Tiles launch promotes the new session into the grid (kb:adr/tiles-launched-session-promoted-into-grid)."

**notifications** — becomes true:
- In Tiles the in-page stack sits below the tab bar.

**notifications** — stops being true:
- "in Tiles below the density toolbar"

**card-location** — becomes true:
- A tile renders `+N` after its repo readout and lists the added directories in its location panel.

**card-location** — stops being true:
- "the Focus header alone renders `addedDirs`"

File ownership (no spec sentence): `web/src/sessions/livetabs.ts` and `liveview.ts` sit under the lifecycle glob `web/src/sessions/live*.ts`; `sessions/hiddenended.ts` and `features/hideended.ts` are rail's (registered in review cycle 1).

`docs/protocol.md`'s `railDensity` "and the Tiles strip" wording rides the Protocol Contract merge.

