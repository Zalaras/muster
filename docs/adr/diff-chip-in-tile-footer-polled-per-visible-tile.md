---
id: diff-chip-in-tile-footer-polled-per-visible-tile
type: decision
status: accepted
date: 2026-12-04
summary: Each tile's footer ends in the diff chip, polled every 5 s for every tile on screen as the Focus button is; it opens the viewer inside the tile.
features: [diff, tiles]
tags: [ux]
files: [web/src/features/diff.ts, web/src/features/diffviewer.ts, web/src/render/tiles.ts]
tests: []
refs: [plan:grouped-tile-view, kb:adr/diff-counts-polled-for-focused-session, kb:adr/diff-entry-button-in-size-row]
supersedes: [diff-counts-polled-for-focused-session]
---
**Context.** The diff was reachable only from Focus, and counts were polled for the focused session alone while in Focus.

**Options.** (A) Leave diff Focus-only. (B) A chip per tile, polled per on-screen tile, opening the viewer in that tile.

**Decision.** B. The chip sits at the right end of the tile footer (prototype round 2 moved it from the top); counts are polled for the focused session in Focus and for every on-screen tile in Tiles, every 5 s while the page is visible.

**Consequences.** Up to six summary polls every 5 s in Tiles. The Focus size-row button (kb:adr/diff-entry-button-in-size-row) is unchanged.
