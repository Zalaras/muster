---
id: views
type: spec
status: active
date: 2026-09-12
summary: Focus and Tiles switch, view containers.
features: [views]
tags: [ux]
go: []
web: [web/src/features/views.ts, web/src/features/viewstate*.ts]
e2e: [web/e2e/views.spec.ts]
protocol: [prefs.put, ws.prefs]
refs: [kb:adr/global-terminal-view-per-window-not-persisted, kb:adr/views-focus-and-tiles-peers, kb:adr/views-active-segment-click-commits-rename, kb:adr/surfaces-one-live-client-per-session, kb:adr/launch-new-session-button-in-masthead, docs/design/ux-flows.md, docs/design/design-system.md, kb:adr/views-tile-limit-set-in-settings]
---
The dashboard has two persisted peer views, Focus (kb:spec/focus) and Tiles (kb:spec/tiles),
plus the per-window Terminal view (kb:spec/global-terminal). The masthead switcher has three
segments (Focus, Tiles, Terminal); the toggle chord (kb:spec/shortcuts) switches Focus and Tiles
(kb:adr/views-focus-and-tiles-peers, docs/design/design-system.md "The two views"). The
masthead, state colours, attention ordering and degraded states are identical in both.

Terminal is never persisted: choosing Focus or Tiles from it sends a prefs change only when the
choice differs from the persisted view, and the toggle chord from Terminal returns to the
persisted view. The Focus/Tiles choice is a preference: the switch sends `kb:anchor/prefs.put`
and the view changes only when the `kb:anchor/ws.prefs` echo arrives, never optimistically,
so a second window stays in sync and a reconnect echoing identical prefs changes nothing.
It persists across reloads and daemon restarts (docs/design/ux-flows.md "Switching
views"). Switching moves geometry ownership between the pane and the tiles and never
duplicates it (kb:adr/surfaces-one-live-client-per-session). Switching cancels an open
rename; clicking the already-active segment commits it
(kb:adr/views-active-segment-click-commits-rename). The Tiles density is the per-tab tile limit, 2×2
or 3×2, set in Settings (kb:adr/views-tile-limit-set-in-settings); Tiles has no density control of its own. One New session button sits in the
masthead beside the view switcher and is visible in both views
(kb:adr/launch-new-session-button-in-masthead, kb:spec/launch).
