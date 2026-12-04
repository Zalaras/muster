---
id: rail-hide-ended-saved-pref-both-views
type: decision
status: accepted
date: 2026-12-04
summary: A saved hideEnded pref hides ended sessions from the rail and Tiles, switched from a ⋯ menu item in each view, with a reveal line where they were.
features: [rail, tiles, groups, settings]
tags: [ux, user-decision]
files: [internal/server/prefs.go, web/src/features/rail.ts, web/src/features/tiles.ts, web/src/features/railmenuitems.ts]
tests: []
refs: [plan:grouped-tile-view, "#134", kb:adr/rail-filter-and-selection-are-window-state, plans/grouped-tile-view/mockups/opt-a-menu-and-tabbar.html]
supersedes: []
---
**Context.** #134 asked for an easy way to hide ended sessions in Tiles and the rail, possibly as a global setting.

**Options.** Persistence: a per-window toggle like the group filter, or a saved pref. Placement (three mockups): (A) a ⋯ menu item in each view; (B) a visible button in the rail head and tab bar; (C) a Settings switch plus a reveal line.

**Decision.** A saved pref, `hideEnded`, off by default, reaching both views: rail cards, section summaries, tab dots and counts, the off-screen row, Select's All, the number chords and default focus. Placement A — the rail ⋯ menu and a Tiles ⋯ menu after the inbox — with C's `N ended hidden · Show` line at the rail foot and the end of the off-screen row. The rail count reads `n of m` while any are hidden.

**Consequences.** A new prefs field on the wire. Hiding is bounded by kb:adr/tiles-ended-tile-stays-until-swapped.
