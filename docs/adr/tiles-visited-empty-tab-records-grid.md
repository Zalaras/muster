---
id: tiles-visited-empty-tab-records-grid
type: decision
status: accepted
date: 2026-12-04
summary: Any visit to a tab after the first snapshot records its grid, even an empty one, so a session arriving later is a chip and opens no terminal here.
features: [tiles]
tags: [ux, user-decision]
files: [web/src/sessions/liveview.ts]
tests: [web/e2e/tiles-tabs.spec.ts]
refs: [plan:grouped-tile-view, plans/grouped-tile-view/decisions/tiles-never-populated-tab-visit/decision.md, kb:adr/tiles-emptied-grid-stays-empty, kb:adr/surfaces-one-live-client-per-session]
supersedes: []
---
**Context.** After kb:adr/tiles-emptied-grid-stays-empty, a tab visited while it had no members still recorded no grid, so the first session to arrive, even one moved or launched from another window, became a tile and took that window's terminal.

**Options.** (A) Record a grid only once the tab has had members, so the empty-tab hint's drag-then-return flow shows tiles. (B) Record it on any visit after the first snapshot.

**Decision.** B, the developer's call, to be judged after some use. No arrival opens a terminal socket by itself.

**Consequences.** Sessions dragged onto a tab already visited while empty come back as chips, one click each.
