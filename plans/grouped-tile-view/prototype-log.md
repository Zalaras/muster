# grouped-tile-view — prototype log

Started 2026-12-01. Weekly usage at start: 31%.

Description: the Tiles view redesigned as option C of the tiles-redesign mockups
(`plans/tiles-redesign/mockups/opt-c-group-workspaces.html`): a tab per group under the masthead
(plus All), each tab showing its sessions' state dots; a grid that fits the tab's live sessions,
with no rail; an inbox of sessions that need you, across tabs; every tile carries the Focus header
(two lines); note, docs and diff open inside the tile; maximise a tile in place. The goal: manage
several Claude Code sessions in one window without losing what Focus offers.

### Round 0 — 2026-12-01
- Built: Tiles shows a tab bar under the masthead — All, one tab per group, Ungrouped — each with
  its sessions as state dots (hollow = ended) and a count; the chosen tab is remembered. The grid
  holds every live session in the tab and sizes itself (1, 2, 2×2, 3×2, 3×3); the 2×2/3×2 density
  control is gone; ended sessions sit in the strip. An inbox at the right of the tab bar lists
  sessions waiting on you or failed that are not on screen; picking one switches to its tab. Each
  tile header gains ⤢ (maximise; double-click the header too; ⤡ returns) and ⋯ (the card menu),
  and a second line with the model and effort, the group (on All) and the state. The last tile
  clicked is outlined.

### Round 1 — 2026-12-01
- Asked: where is the + to add a group; limit how many tiles are on screen (about 6 is already a
  lot on their screen, more is too small) — and if limited, how do you get to the others; drop the
  footer Stop button since ⋯ has it; there is no diff in this view; do a pass for what else a tile
  is missing.
- Changed: a + at the end of the tabs opens the New group dialog. A tab shows at most 6 tiles; the
  other live sessions wait in the strip below, and clicking one swaps it into the active (outlined)
  tile — or adds it while there is room. Maximise then ⤡ puts the grid back as it was. The footer
  Stop button is gone. Each tile's second line shows the diff chip (files, +/−, View diff) when the
  checkout has changes; clicking it opens the diff viewer inside that tile, and again closes it. A
  model whose effort came up different from the one asked for shows in the warning colour; hover
  says what happened, click dismisses it.

### Round 2 — 2026-12-01
- Asked: the + dialog says "New group from 0 sessions" and the new group is empty with no way to
  act on it — either let sessions be added to it or don't offer it; why is the diff chip at the top
  of the tile, not the bottom; the strip takes too much space — at most a row of titles; build the
  four gaps from the gap pass (note, location panel, group control / drag to a tab, the surface
  switch in the header) to see how they would be handled.
- Changed: the dialog reads "New group". An empty tab says how to fill it. Dragging a tile's header
  onto a group tab (or Ungrouped) moves the session to that group; the tab outlines while you hover
  it. Each tile's second line has a group control (group name ▾, or "No group") opening Move to.
  The diff chip moved to the right end of the tile footer. The strip is now one thin row headed
  "off-screen": a chip per session (state dot + title) — a live one swaps into the outlined tile,
  an ended one (dashed) opens Resume / Remove. A note glyph sits before the title (bright when
  the session has a note); it opens the note in a panel on the right side of that tile, rendered,
  with Edit/Save, ⌘↩ or Esc to save; an empty note opens straight into editing. Hovering the repo
  readout opens the same location panel as Focus. The claude | shell | ▾ | docs switch moved from
  the footer into the header, before ⤢ and ⋯.

### Round 3 — 2026-12-01
- Asked: the tile's repo readout has no `+N` for added directories; Esc does not close the note
  panel.
- Changed: the readout shows the folder with `+N` while directories are added (as `muster+2 /
  main`), the same as the Focus header. Opening a note puts focus in its panel; Esc anywhere in the
  panel saves any edit, closes it, and returns focus to the tile's terminal. ⌘↩ saves and stays.

### Round 4 — 2026-12-01
- Asked: while typing in the note, Esc should save and show the note; a second Esc closes it —
  the same as the Focus note.
- Changed: Esc while editing saves and switches the panel back to the rendered note (focus stays
  in the panel); Esc again closes it and returns focus to the terminal.
- Changed mind: round 3's "Esc saves and closes in one press" → two steps, save then close,
  matching how the Focus note already behaves.

### Round 5 — 2026-12-01
- Asked: notes should work exactly as they do in Focus — so pop-out and the rest come along —
  rather than a second note in the tile; placement may differ, behaviour the same.
- Changed: a tile's note glyph opens the Focus note panel itself, anchored under that tile's glyph:
  same rendering, editing, Esc behaviour, pop-out (dragged/resized anywhere, remembered per
  session), copy and own-window buttons. Clicking the glyph again closes it; opening another tile's
  note closes the first. The in-tile note drawer is gone.
- Changed mind: rounds 2–4's note drawer inside the tile → the one shared Focus note panel; the
  in-tile drawer reinvented behaviour the Focus note already has.

## Accepted — 2026-12-01
The developer called round 5 "a decent pass for now". Screenshots of each state are in
`prototype/`. Weekly usage at the end: 35% (31% at start).
