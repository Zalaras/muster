---
id: shortcuts
type: spec
status: active
date: 2026-09-12
summary: Keyboard chords routed to views, focus and tiles.
features: [shortcuts]
tags: [ux]
go: []
web: [web/src/features/shortcuts.ts, web/src/shortcuts*.ts, web/src/render/chords*.ts, web/render/shortcuts.spec.ts, web/render/helpers/shortcuts.ts]
e2e: [web/e2e/shortcuts.spec.ts]
protocol: []
refs: [kb:adr/shortcuts-option-command-family-off-reserved-chords, kb:adr/shortcuts-cmd-n-follows-rail-order, kb:adr/shortcuts-jump-to-neediest-option-command-zero, kb:adr/shortcuts-match-event-code-in-pure-module, docs/design/design-system.md]
---
One binding table, matched on the keyboard event's physical code in a pure module, drives
every chord (kb:adr/shortcuts-match-event-code-in-pure-module). Session chords use the
Option-Command family (kb:adr/shortcuts-option-command-family-off-reserved-chords):

- Option-Command-N opens the launch dialog; Command-Up goes to the parent directory inside
  it (kb:spec/launch).
- Command-Backslash toggles Focus and Tiles; from the Terminal view it returns to the persisted
  view (kb:spec/views).
- Command-F opens the find bar of the reader holding keyboard focus (Focus, tile or pop-out)
  and is otherwise left to the browser (kb:spec/reader-find).
- Option-Command-G opens a new group in the rail (kb:spec/groups) and is inert in Tiles and in the Terminal view.
- Option-Command-1 to 9 select the nth card as displayed, manual or attention, skipping a
  collapsed or filtered-out card; in Tiles they bring the session on screen in a tab holding it, skipping hidden ended sessions
  (kb:adr/shortcuts-cmd-n-follows-rail-order).
- Option-Command-0 selects the neediest live session by attention priority, ignoring the
  rail's sort mode and pinned block, expanding the section it lands in and resetting a filter that
  hides it; with no live session it does nothing
  (kb:adr/shortcuts-jump-to-neediest-option-command-zero).

Every chord the dashboard shows (the rail menu's New group hint, the launch dialog's heading and
breadcrumb, the empty-view lines) is derived from the binding table, so rebinding a chord relabels it.

Session-focusing chords are inert while a modal dialog other than the launch dialog is open.
Selection by chord does not move keyboard focus into the terminal; only a pointer click does
(kb:spec/focus). The keyboard model beyond these chords is not designed
(docs/design/design-system.md "Switching").
