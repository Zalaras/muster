---
id: notifications
type: spec
status: active
date: 2026-12-01
summary: Browser and in-page notifications for session, usage and Claude Code events, decided by the daemon and delivered by one dashboard tab.
features: [notifications]
tags: [ux]
go: [internal/server/notify*.go, internal/store/notify*.go]
web: [web/src/features/notify*.ts, web/src/render/notify*.ts, web/render/notifications*.spec.ts, web/render/helpers/notifications.ts]
e2e: [web/e2e/notifications*.spec.ts, web/e2e/helpers/notifications.ts]
protocol: [notify.presence, notify.test, ws.notify]
refs: [kb:adr/notifications-browser-and-in-page-channels, kb:adr/notifications-daemon-decides-one-tab-delivers, kb:adr/notifications-session-events-quiet-while-looking, kb:adr/notifications-memory-recorded-per-transition, kb:adr/notifications-held-ten-seconds-without-a-tab, kb:adr/notifications-permission-is-needs-input, kb:adr/notifications-limit-reset-only-after-full, kb:adr/notifications-switch-neutral-not-amber, kb:adr/notifications-card-stack-below-the-view-header, kb:adr/notifications-card-clock-held-while-a-modal-is-open, kb:adr/settings-dialog-general-and-notifications-tabs]
---
Muster tells the developer when a session, usage or Claude Code needs them while the dashboard
is not in front (kb:adr/notifications-browser-and-in-page-channels).

## Events

Eight events: Waiting for permission, Turn finished, Turn failed and Session ended
(kb:spec/lifecycle); the 5-hour and weekly usage windows passing a threshold, and a limit that
reached 100 % resetting (kb:spec/usage); and Claude Code updated (kb:spec/connection). Each has
its own switch in the Notifications tab of Settings (kb:spec/settings).

## Who decides and who delivers

The daemon decides every notification, from lifecycle transitions, liveness, adopted usage and
the Claude Code check, and sends it to exactly one dashboard tab as a `notify` message
(`kb:anchor/ws.notify`; kb:adr/notifications-daemon-decides-one-tab-delivers). That tab shows
it as a browser notification or an in-page card. The client composes all text and never
re-decides the channel. A failed turn carries the session's `Failure.Error` token as the
notify's `error`.

Auto delivers through the browser when the chosen tab's browser has allowed notifications, else
in page. Nothing notifies when no dashboard tab is open: an event with no tab waits up to 10 s
for one, then is dropped (kb:adr/notifications-held-ten-seconds-without-a-tab).

Tabs report visibility, focus and browser permission through `kb:anchor/notify.presence`, after
every `hello` and whenever one changes; the target is the tab that most recently reported
focus, preferring one whose browser has allowed notifications. Send test notification uses
`kb:anchor/notify.test`, honours Notify me and the delivery choice, ignores the per-event
switches and always goes to the asking tab. Presence 400s name the field (`tab is required`,
`visible is required`, `focused is required`, `permission must be one of …`).

## Quiet while looking

Session events are quiet while any dashboard tab is visible and focused; usage and Claude Code
events are not (kb:adr/notifications-session-events-quiet-while-looking). Waiting for
permission is the `needs_input` state (kb:adr/notifications-permission-is-needs-input).

## Memory

A session's last recorded event is remembered across restarts in one row, deleted with the
session; usage and Claude Code memory are two kv values. A restart sends only what changed
while the daemon was down (kb:adr/notifications-memory-recorded-per-transition). A limit reset
is announced only after a window had reached 100 %
(kb:adr/notifications-limit-reset-only-after-full).

## In-page cards

Cards stack top right, newest on top, below the view's own header: in Focus below the mainhead
and the effort strip when shown, in Tiles below the density toolbar, and below the daemon-down
banner. Open menus, popovers and the banner paint above the stack; the stack is bounded by the
viewport and scrolls (kb:adr/notifications-card-stack-below-the-view-header).

A card clears 8 s after it is first drawn in a visible tab, and its chime plays once, then. A
card that arrives while the tab is hidden or under an open modal dialog starts its 8 s, and
chimes, when it is first seen. A card already showing when a modal opens gets a fresh 8 s when
the modal closes, with no second chime. A card already showing when the tab is hidden keeps
counting: it clears as the tab becomes visible again if its 8 s have passed
(kb:adr/notifications-card-clock-held-while-a-modal-is-open). While the tab is hidden the title
carries a `(N)` count of cards waiting.
