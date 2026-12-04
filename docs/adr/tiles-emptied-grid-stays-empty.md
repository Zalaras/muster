---
id: tiles-emptied-grid-stays-empty
type: decision
status: accepted
date: 2026-12-04
summary: A tab's grid fills only on its first visit and on a raised limit; a grid that empties stays empty with its chips until the developer brings a session on.
features: [tiles]
tags: [ux, consensus]
files: [web/src/sessions/liveview.ts]
tests: [web/e2e/tiles-tabs.spec.ts]
refs: [plan:grouped-tile-view, plans/grouped-tile-view/decisions/tiles-emptied-grid-refill/decision.md, kb:adr/tiles-sticky-live-membership, kb:adr/tiles-group-tabs-capped-grid-off-screen-row, kb:adr/tiles-bring-on-screen-free-slot-else-active-tile, kb:adr/surfaces-one-live-client-per-session]
supersedes: []
---
**Context.** The first build refilled a visited tab's grid whenever it pruned to empty: after the developer removed or moved its last tile, after a tab change dropped ended-only tiles, or when another window moved a session into the emptied group.

**Options.** (A) Refill an emptied grid as on a first visit. (B) Fill only on a tab's first visit and on a raised limit.

**Decision.** B. Every tile is a live terminal socket and the daemon keeps one live client per target, so a refill in one window, caused by nothing done there, supersedes the terminal the developer is typing in from another window.

**Consequences.** An emptied grid shows its chips and the empty-grid line (kb:adr/tiles-empty-grid-points-at-chips) until the developer picks one.
