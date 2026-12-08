---
id: settings
type: spec
status: active
date: 2026-09-12
summary: Settings dialog and the prefs it edits.
features: [settings]
tags: [ux]
go: [internal/server/prefs*.go, internal/server/*prefs*_test.go]
web: [web/src/features/settings.ts, web/src/features/settingstab*.ts, web/src/render/settings*.ts]
e2e: []
protocol: [prefs.put]
refs: [kb:adr/theme-pref-follows-claude-until-picked, kb:adr/theme-pref-enum-follow-not-nullable, kb:adr/update-check-pref-governs-automatic-checking-only, kb:adr/rail-user-owned-manual-order-default, kb:adr/usage-masthead-one-selectable-model-window, kb:adr/rail-activity-line-turn-aware-default-with-pref, kb:adr/rail-card-title-leads-and-density-ramp-corrected, kb:adr/settings-dialog-general-and-notifications-tabs, kb:adr/views-tile-limit-set-in-settings, kb:adr/rail-hide-ended-saved-pref-both-views]
---
Preferences are one JSON object in the daemon's kv table, edited through
`kb:anchor/prefs.put` and echoed to every window as a full `prefs` message; the broadcast
is the only thing that moves a control, never its own click. The fields are view, density (the Tiles tile limit), hide ended,
usage model, rail sort, rail density, rail activity, theme, update check and notifications,
each with a daemon default.

The Settings dialog, opened from the masthead, has two tabs, General and Notifications, and
reopens on the tab last used in that browser
(kb:adr/settings-dialog-general-and-notifications-tabs). General holds four sections. Theme offers Follow
Claude Code, Instrument, Dark and Light as radios; until the user picks, the dashboard
follows Claude Code's family (kb:adr/theme-pref-follows-claude-until-picked,
kb:adr/theme-pref-enum-follow-not-nullable, kb:spec/theme). Its Rail card shows fieldset
offers Turn-aware, Your prompt, Claude's reply and Both as radios, governing which text a
rail card's activity line renders
(kb:adr/rail-activity-line-turn-aware-default-with-pref, kb:spec/rail). Tiles offers the tile limit, 2×2 or 3×2, defaulting to 2×2 (kb:adr/views-tile-limit-set-in-settings). Updates shows the
running and available versions, a Check now button beside a "Check for updates daily"
toggle that governs automatic checking only, and Update and Update-and-restart buttons
(kb:adr/update-check-pref-governs-automatic-checking-only, kb:spec/update). Changes apply
immediately; there is no Save. Notifications holds the notification preferences
(kb:spec/notifications); it lays out two columns when the dialog is at least 800px wide. The dialog keeps the taller tab's height on both tabs
(kb:adr/settings-and-launch-dialogs-one-height-across-tabs).

The other preferences are edited where they are used: the rail sort toggle and the rail
density control in the rail head (kb:adr/rail-user-owned-manual-order-default,
kb:adr/rail-card-title-leads-and-density-ramp-corrected), the model selector in the masthead
(kb:adr/usage-masthead-one-selectable-model-window), the view switcher (kb:spec/views), and Hide ended sessions (off by default) from the rail's ⋯ and
the Tiles ⋯ (kb:adr/rail-hide-ended-saved-pref-both-views).
