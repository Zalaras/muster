---
id: tiles-chosen-tab-per-window-session-storage
type: decision
status: accepted
date: 2026-12-04
summary: The chosen Tiles tab is per-window state kept in session storage through the guarded accessor, restored on reload and falling back to All.
features: [tiles]
tags: [ux]
files: [web/src/features/tiles.ts]
tests: []
refs: [plan:grouped-tile-view, kb:adr/connection-storage-accessor-resolves-per-call, kb:adr/rail-filter-and-selection-are-window-state]
supersedes: []
---
**Context.** The spec requires the chosen tab to survive a reload. Two windows may want different tabs.

**Options.** (A) A daemon pref shared by every window. (B) Per-window, in session storage.

**Decision.** B, through the guarded storage accessor. A stored group that no longer exists, or unavailable storage, falls back to All.

**Consequences.** No protocol change; grid membership per tab stays in memory only (kb:adr/tiles-order-ephemeral-per-window).
