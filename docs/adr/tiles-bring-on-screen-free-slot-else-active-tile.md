---
id: tiles-bring-on-screen-free-slot-else-active-tile
type: decision
status: accepted
date: 2026-12-04
summary: A session brought on screen in Tiles — chip, inbox, chord or launch — goes to a tab holding it and takes a free slot, else the active tile's slot.
features: [tiles, shortcuts, launch]
tags: [ux]
files: [web/src/features/tiles.ts, web/src/features/shortcuts.ts, web/src/features/launch.ts]
tests: []
refs: [plan:grouped-tile-view, kb:adr/tiles-launched-session-promoted-into-grid, kb:adr/tiles-sticky-live-membership, kb:adr/tiles-slot-stable-grid-never-self-sorts]
supersedes: [tiles-launched-session-promoted-into-grid]
---
**Context.** With per-group tabs and a cap, "promote into the grid, demoting the lowest-priority tile" no longer says which tab, and demoting by priority can drop the tile the developer was just working in.

**Options.** (A) Demote the lowest-priority tile, as before. (B) Replace the active (last clicked, outlined) tile. Tab choice: (i) always the session's group tab; (ii) stay on the chosen tab when it holds the session, else its group tab.

**Decision.** B with (ii). Every path that brings a session on screen — a live chip, an inbox pick, ⌥⌘1–9/⌥⌘0, a launch from Tiles — uses it; a free slot is taken first. The brought session becomes the active tile; only a launch also moves keyboard focus into it.

**Consequences.** The developer chooses what gets replaced by choosing the active tile. Sticky membership holds: membership is now also set on a tab's first visit, and otherwise changes only by these actions, a swap, Move to, Remove or a limit change.
