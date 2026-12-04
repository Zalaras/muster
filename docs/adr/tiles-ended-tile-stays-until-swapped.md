---
id: tiles-ended-tile-stays-until-swapped
type: decision
status: accepted
date: 2026-12-04
summary: What is on screen never disappears under the developer: an ended session keeps its tile until swapped or a tab change, and the focused card stays while hidden.
features: [tiles, rail, focus]
tags: [ux, user-decision]
files: [web/src/features/tiles.ts, web/src/features/rail.ts]
tests: []
refs: [plan:grouped-tile-view, kb:adr/tiles-sticky-live-membership, kb:adr/actions-pane-snapshot-display-only, kb:adr/rail-hide-ended-saved-pref-both-views]
supersedes: []
---
**Context.** The grid holds live sessions only. The prototype dropped a tile the moment its session ended, so its last screen and Resume were never seen; with ended sessions hidden, a focused card would also vanish from the rail.

**Options.** (A) Drop on end. (B) Keep what is on screen until the developer moves away from it.

**Decision.** B, one rule in both views. A session that ends while its tile shows keeps its tile as the dead surface with Resume until the developer swaps it out, changes tab or leaves Tiles; an ended session never enters a grid. While ended sessions are hidden, the focused session's rail card stays until focus moves.

**Consequences.** A grid can hold an ended tile; it counts toward the limit until it leaves. Hiding never closes a tile.
