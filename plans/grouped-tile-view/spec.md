# Spec: Grouped Tiles view

**Plan**: grouped-tile-view
**Created**: 2026-12-01
**Features**: tiles, views, settings, groups, notes, diff, surfaces, actions
**Touches**: focus, shortcuts, launch
**Status**: Approved

## Goal

Make Tiles the place to run several Claude Code sessions at once without losing what Focus offers.
Today Tiles drops most of Focus — no groups, no session menu, no model or effort, no diff, no note
editing — so the developer goes back to Focus to do anything but type. Tiles becomes a view
organised by group: a tab per group, a grid of that group's live sessions, and every tile carrying
the session controls Focus has. Picked from three mockups (option C, group workspaces) and worked
through a prototype on 2026-12-01. It also covers the `TODO.md` Enhancements entry "Tiles per
group".

## Background & Context

- Tiles and Focus are peer views under one masthead (kb:adr/views-focus-and-tiles-peers). Tiles
  today: the top N sessions by attention in a 2×2 or 3×2 grid, the rest as snapshot cards in a
  strip, the grid ignoring groups (kb:spec/tiles, kb:adr/tiles-live-top-n-snapshot-rest).
- Membership after view entry changes only by the developer's action, so a terminal never
  vanishes mid-keystroke (kb:adr/tiles-sticky-live-membership); the grid never re-sorts itself
  (kb:adr/tiles-slot-stable-grid-never-self-sorts); tiles reorder by dragging the header
  (kb:adr/tiles-drag-reorder-header-handle-insert-shift). These hold within a tab.
- Groups are daemon rows, membership is each session's group (kb:adr/rail-groups-daemon-rows-whole-list-broadcast);
  Move to is the one menu for changing it (kb:adr/web-menu-component-single-builder).
- Attention order decides what "waiting on you" means (kb:adr/rail-attention-order-your-turn-before-active).
- A session is live on one surface at a time (kb:adr/surfaces-one-live-client-per-session).
- Accepted ADRs this supersedes, which `/plan-work` records as new ADRs:
  kb:adr/tiles-live-top-n-snapshot-rest (the tab decides the grid, not the top N),
  kb:adr/surfaces-shell-control-in-tile-footer (the switch moves to the header),
  kb:adr/diff-entry-button-in-size-row and kb:adr/diff-counts-polled-for-focused-session (tiles
  show the diff too), and the "hidden in Tiles" clause of kb:adr/notes-popout-per-session-anywhere-in-window.
  The density preference stays but changes meaning and place: it is the per-tab tile limit,
  2×2 or 3×3, set in Settings instead of a Tiles toolbar (kb:spec/views, kb:spec/settings).

## Scope

**In Scope:**
- The tab bar: tabs, state dots, +, the inbox.
- What a tab's grid holds, its cap, its size, and the off-screen row.
- The tile: header, second line, footer, maximise; note, diff, group, location panel and session
  menu reached from a tile.
- Moving a session to a group by dragging its tile onto a tab.
- Moving the tile limit to Settings as 2×2 or 3×3, and removing the Tiles density control.

**Out of Scope:**
- Focus: its rail, header and pane are unchanged.
- An in-tile note panel of its own — rejected in the prototype (round 5) for reinventing the Focus
  note; the tile uses the Focus note panel.
- Esc closing an edited note in one press — rejected (round 4); it is two steps, as in Focus.
- Pagination of a tab's tiles (‹ 1/2 ›) — the prototype chose a cap plus swapping instead.
- Snapshot cards in the strip — replaced by a one-line row of titles (round 2).
- A Stop button on the tile — Stop is in the tile's ⋯ (round 1).
- The Monitor view (`TODO.md` § Tweaks) and the "Let an agent drive Muster" work.

## Requirements

**Journeys** (the developer acts, across the live daemon):

1. Switching to Tiles shows a tab bar under the masthead: All, one tab per group in the rail's
   group order, then Ungrouped while any session has no group. Clicking a tab shows that tab's
   sessions; the chosen tab is still chosen after a reload.
2. A tab's grid holds the tab's live sessions, up to the tile limit (4 at 2×2, 9 at 3×3), in the
   order the developer arranged them. Live sessions past the limit wait in the off-screen row under
   the grid.
3. Clicking a tile makes it the active tile (outlined). Clicking a live session in the off-screen
   row swaps it into the active tile, or adds it while the grid is under the limit; the session it
   replaced moves to the off-screen row.
4. Clicking an ended session in the off-screen row opens its menu with Resume and Remove.
5. ⤢ on a tile, or double-clicking its header, fills the grid with that tile; ⤡, or double-clicking
   again, puts the grid back exactly as it was.
6. ⋯ on a tile opens the same session menu as a rail card (Stop, Resume, Remove, Pin, Mark as read,
   Move to, Restart…).
7. The group control on a tile's second line opens Move to; choosing a group moves the session.
8. Dragging a tile by its header onto a group tab, or Ungrouped, moves the session to that group;
   the tab is outlined while the tile is over it. Dropping on All changes nothing.
9. + at the end of the tabs opens a dialog titled "New group"; naming it adds its tab.
10. A tile's note glyph opens the Focus note panel under that glyph, with all of its behaviour:
    rendering, editing, saving, Esc (first Esc ends editing, the next closes), pop out, open in
    window. The glyph again closes it; opening another tile's note closes the first.
11. A tile's diff chip opens the diff viewer inside that tile; the chip again, or the viewer's
    close, returns the tile to its surface.
12. Clicking a tile's model while it shows the effort warning dismisses the warning, as Dismiss
    does in Focus.
13. Hovering a tile's repo readout opens the same location panel as the Focus header.
14. Settings offers the tile limit as 2×2 or 3×3, defaulting to 2×2; changing it applies to the
    grid at once, every window following, and survives reloads and daemon restarts. Lowering it
    moves the tiles past the new limit to the off-screen row, keeping the rest in place.
15. The inbox at the right of the tab bar reads `● N need you ▾` while sessions not on screen are
    waiting on the developer, and `nothing waiting elsewhere` otherwise; picking one switches to its
    tab and makes its tile active.

**Properties** (what the display shows for a state):

16. Each tab shows its name, one dot per session in its state's colour (hollow for an ended
    session), in attention order, and the session count.
17. The grid sizes itself to its tiles: one fills it, two sit side by side, three or four 2×2, five
    or six 3×2, seven to nine 3×3.
18. A tile's header reads: state dot, note glyph (muted while the note is empty), title with inline
    rename, bypass chip, repo readout (folder with `+N` while directories are added, then branch),
    `↳` while Claude works elsewhere, context, timer, the `claude | shell | ▾ | docs` switch, ⤢, ⋯.
19. A tile's second line reads: model with its effort in brackets — in the warning colour while the
    effort came up different from the one asked for, its hover naming both — the group control
    (group name ▾, or `No group ▾`), and the state word.
20. A tile's footer reads its geometry and `live`, and at its right end the diff chip with the same
    text as the Focus diff button, shown under the same conditions.
21. The off-screen row is one line headed `off-screen`: a chip per session with its state dot and
    title, live ones first, ended ones dashed. It is absent when nothing is off-screen.
22. An empty tab says there are no sessions in it yet and how to add one (drag a tile onto the tab,
    or a tile's group control).
23. Tiles has no density control of its own; the limit lives in Settings.

## Edge Cases & Considerations

From the prototype, settled:
- A session moved to another group while its tile shows leaves this tab's grid (and appears in
  its new tab).
- Deleting the group whose tab is chosen returns to All.
- A maximised tile whose session ends returns the grid.

Decided at approval (left open by the prototype):
- **Launching while in a tab:** the new session's tab becomes the chosen one and the session takes
  a free slot, or replaces the active tile when the tab is at its limit
  (kb:adr/tiles-launched-session-promoted-into-grid, kb:adr/launch-opens-launched-session).
- **What the inbox counts:** needs input and failed; unread idle (finished, not yet looked at)
  stays out.
- **The limit:** a setting, 2×2 or 3×3 (replacing the prototype's fixed six).
- **The ⌥⌘1–9 / ⌥⌘0 chords in Tiles:** they bring that session onscreen — its tab, then the active
  tile — the same as clicking it in the off-screen row.
- **The inbox was never exercised** in the prototype (no session was waiting); its behaviour above
  is as built, not as tried.
- Daemon down: tabs, tiles and the off-screen row keep their last state; Move to, drag to a tab and
  + are disabled as Move to is in the rail today.

## Acceptance Criteria

- [ ] In Tiles, the tabs read All, each group in rail order, then Ungrouped; each shows its dots and count.
- [ ] Choosing a tab shows only its live sessions in the grid, at most the limit (4 at 2×2, 9 at 3×3); the rest are chips in the off-screen row.
- [ ] Settings switches the limit between 2×2 and 3×3; the grid follows at once, in every window, and after a restart.
- [ ] Clicking an off-screen live chip swaps it into the active tile; the replaced one becomes a chip.
- [ ] Clicking an ended chip offers Resume and Remove.
- [ ] Maximise then restore returns the same tiles in the same order.
- [ ] Dragging a tile onto another group's tab moves the session; it leaves the current tab's grid.
- [ ] The tile's group control moves a session via Move to.
- [ ] + opens "New group" and the new group gets a tab; an empty tab explains how to fill it.
- [ ] A tile's note glyph opens the Focus note panel; editing, two-step Esc, pop out and open in window all work from a tile.
- [ ] A tile with changes shows the diff chip in its footer; clicking it shows the viewer in the tile and again closes it.
- [ ] A tile shows the model and effort, the warning colour for a mismatch, and clicking it dismisses the warning.
- [ ] Hovering a tile's repo readout opens the location panel; the readout shows `+N` with added directories.
- [ ] ⋯ on a tile opens the rail card's session menu; the tile has no Stop button.
- [ ] A session waiting on the developer in another tab shows in the inbox; picking it switches tab and activates its tile.
- [ ] The chosen tab survives a reload.
- [ ] Tiles has no density control of its own.
- [ ] A launch from Tiles shows the new session in its tab's grid, replacing the active tile when the tab is full.
- [ ] ⌥⌘1–9 in Tiles brings that session onscreen in its tab.

## Feature Spec Delta

**tiles** — becomes true:
- Tiles shows a tab bar under the masthead: All, each group in the rail's order, then Ungrouped while any session has none; each tab shows a state dot per session (hollow when ended) in attention order and a count; the chosen tab is per-window and survives a reload.
- A tab's grid holds its live sessions, up to the tile limit from Settings (2×2: four, 3×3: nine), in the developer's order, sized 1, 2 across, 2×2, 3×2 or 3×3; live sessions past the limit and ended sessions are title chips in a one-line off-screen row.
- Clicking a tile makes it active; a live off-screen chip swaps into the active tile or fills a free slot; an ended chip opens its menu.
- ⤢ or a header double-click maximises a tile; ⤡ restores the grid as it was.
- A tile's header carries the state dot, note glyph, title, bypass chip, repo readout with `+N`, `↳`, context, timer, the surface switch, ⤢ and ⋯; its second line the model with effort, the group control and the state word; its footer the geometry, `live` and the diff chip.
- Dragging a tile's header onto a group tab moves the session to that group.
- The inbox lists sessions waiting on the developer that are not on screen and switches to the one picked.

**tiles** — stops being true:
- "The live grid holds the top N sessions by attention, filled at view entry and when the grid grows; every other session is a snapshot card in the strip, in the rail's order"
- "The grid and strip ignore groups and render the flat list."
- "Clicking a strip card promotes it."
- "Density (`prefs.density`, 2×2 or 3×2) sets N and every tile's geometry; each tile states its real geometry."
- "a footer action row with Stop, Resume, Remove and the surface switch"
- "Snapshot cards render static state only"

**views** — becomes true:
- The Tiles density is the per-tab tile limit, 2×2 or 3×3, set in Settings; Tiles has no density control of its own.

**views** — stops being true:
- Tiles density as a 2×2 or 3×2 choice made from the Tiles toolbar.

**settings** — becomes true:
- Settings offers the Tiles tile limit, 2×2 or 3×3, defaulting to 2×2.

**settings** — stops being true:
- The view and density controls as the place the Tiles density is set (the density part).

**groups** — becomes true:
- Each group, and Ungrouped, is a tab in Tiles; a tile dropped on a group tab joins that group, and + in the tab bar opens the New group dialog, titled "New group".

**groups** — stops being true:
- "The Tiles grid and strip ignore groups and render the flat list (kb:spec/tiles)."

**notes** — becomes true:
- A tile's note glyph opens the same panel, anchored under that glyph, with the same behaviour; opening another session's note closes the open one.

**notes** — stops being true:
- "It is hidden in Tiles and returns to the same place in Focus." (a note opened from a tile, popped out, shows in Tiles)

**diff** — becomes true:
- Each tile's footer ends in the diff chip, read and polled as the Focus button is for every tile on screen; it opens the viewer inside the tile.

**diff** — stops being true:
- "No tile shows it; a session left on the viewer shows its terminal in its tile and the viewer again back in Focus."
- "while the page is visible and in Focus" — the poll also runs for on-screen tiles.

**surfaces** — becomes true:
- The `claude | shell | ▾ | docs` segment sits in the mainhead and in a tile's header.

**surfaces** — stops being true:
- "in a tile's footer (kb:adr/surfaces-shell-control-in-tile-footer)"; "or a tile footer"

**actions** — becomes true:
- A tile reaches Stop, Resume and Remove through its ⋯; an ended session's chip in Tiles opens its menu.

**actions** — stops being true:
- "Tile footers have separate buttons."

## References

- Prototype log: `plans/grouped-tile-view/prototype-log.md` (rounds 0–5, accepted 2026-12-01).
- Prototype screenshots: `plans/grouped-tile-view/prototype/` — `01-all-tab-grid-with-off-screen-strip.png`,
  `02-group-tab.png`, `03-empty-group-tab.png`, `04-tile-maximised.png`, `05-note-panel-from-tile.png`,
  `06-tile-group-control-move-to.png`, `07-tile-session-menu.png`, `08-diff-viewer-in-tile.png`,
  `09-location-panel-hover.png`, `10-new-group-dialog.png`.
- Mockups: `plans/tiles-redesign/mockups/` (option C chosen).
- `TODO.md` Enhancements: "Tiles per group".
- Prototype branch `proto/grouped-tile-view` (commit 912e394e) — for reading only; never landed.
