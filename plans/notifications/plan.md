# Plan: Notifications

**Created**: 2026-12-01
**Status**: completed
**Work Type**: full-stack
**E2E Scope**: new-specs
**Fixture plan**: notifications.spec.ts daemon (asserts prefs and usage, daemon-global state); notifications-restart.spec.ts startDaemon (restarts the daemon with a session killed while it is down)
**Render fixtures**: new: notifications (default prefs; one idle session titled `fix-tests`; usage 5-hour 81 %, weekly 40 %), new: notifications-custom (notifications.enabled false, channel `inpage`, fiveHour event off, sevenDayAt 95, sound off; otherwise as notifications), new: notifications-light (notifications with `prefs.theme` light)
**Features**: notifications, settings, connection
**Touches**: lifecycle, usage, focus, theme, update, rail, cli, notes, actions, groups, tiles, surfaces, views
**Description**: Browser and in-page notifications for session, usage and Claude Code events, decided by the daemon and delivered by one dashboard tab; Settings gains General and Notifications tabs.

## Overview

The developer is told when something in Muster needs them while the dashboard is not in front:
a session waiting for permission, a turn that finished or failed, a session that ended, usage
passing a threshold or a limit resetting, and Claude Code changing version. This reverses the
recorded non-goal kb:adr/nongoal-macos-notifications (the approved spec, `plans/notifications/spec.md`).

**Changed from the spec during planning (2026-12-01, developer's decisions):**
- **No Muster app.** The spec's "Muster app" channel needs a macOS app bundle beside the single
  musterd binary. This plan ships two channels only — **Browser** (the browser's own
  notification, which macOS shows under the browser's name) and **In page** — plus **Auto**.
  Consequence: with no dashboard tab open anywhere, nothing notifies. Journey 6 of the spec
  (a click with no tab open opens the dashboard) and requirements 9, 15's Muster-app half and 16
  drop. A native app is backlog (Out of scope).
- **Needs input and Permission prompt are one event, "Waiting for permission"**: `needs_input`
  is entered only by a permission prompt since kb:adr/lifecycle-idle-prompt-ends-turn-never-attention.
- **Turn failed is its own event** (a turn ending in `failed`), separate from Turn finished.
- **Usage limit resets** fires only for a window that reached 100 %.
- **Weekly** means the seven-day all-models window (`usage.sevenDay`), never a per-model one.
- **Clicking a browser notification switches the browser to the dashboard tab** (a browser
  notification's own click can, in every browser — prototype round 5), so the spec's "→" tab
  title marker is not needed.

The daemon decides every notification (it sees every transition, keeps the once-only memory
across restarts, and is the only party that can guarantee one notification per event across
several tabs); exactly one dashboard tab delivers it, as a browser notification or an in-page
card. Tabs tell the daemon whether they are visible and focused and what the browser allows.

## Requirements

### Must Have
- [ ] REQ-1 (journey): With notifications on and no dashboard tab visible and focused, a session entering `needs_input` produces one notification titled `Waiting for permission` naming the session, within a few seconds.
- [ ] REQ-2 (journey): The same holds for Turn finished (a turn closing into `idle`), Turn failed (a turn closing into `failed`) and Session ended (`alive` going false), each only while its event is on.
- [ ] REQ-3 (journey): When the 5-hour or weekly usage window reaches its threshold, one notification names the window, the threshold and when it resets; it is not repeated in that window.
- [ ] REQ-4 (journey): With Usage limit resets on, a window that reached 100 % produces one notification when it resets, saying sessions can run again.
- [ ] REQ-5 (journey): When the installed Claude Code version changes, one notification gives the old and new versions and whether Muster has verified the new one.
- [ ] REQ-6 (journey): Clicking a session notification (browser or in page) brings its dashboard tab forward and brings that session forward (Focus: focused; Tiles: promoted — kb:spec/focus); clicking a usage or Claude Code notification brings the tab forward without changing focus. No tab is opened.
- [ ] REQ-7 (journey): An event switched off, or Notify me off, produces nothing on any channel; switching it back on restores it.
- [ ] REQ-8 (journey): Every notification setting persists across a daemon restart and shows the same in every open window (the prefs echo, kb:anchor/prefs.put).
- [ ] REQ-9 (journey): While any dashboard tab is visible and focused, a session event produces nothing; usage and Claude Code events notify either way.
- [ ] REQ-10 (journey): With several dashboard tabs open, each event produces exactly one notification.
- [ ] REQ-11 (journey): Auto delivers through the browser when the delivering tab's browser has allowed notifications, else in page.
- [ ] REQ-12 (journey): Send test notification delivers a test notification through the channel the current choice resolves to, to the tab that asked, and reports the channel used or why nothing was sent.
- [ ] REQ-13 (journey): A daemon restart re-sends no notification already sent or suppressed, and sends one Session ended for a session whose pane died while the daemon was down.
- [ ] REQ-14: Remembered notification state is bounded: at most one row per existing session, deleted with the session; nothing is written per hook.
- [ ] REQ-15 (property): Settings has two tabs, General (Theme, Rail card shows, Updates — unchanged) and Notifications; the dialog reopens on the tab last used in that browser.
- [ ] REQ-16 (property): The Notifications tab shows the controls in UI Specifications, with the defaults of REQ-17; the two threshold pickers are disabled while their event is off.
- [ ] REQ-17: Defaults: Notify me on; Auto; Waiting for permission, Turn failed, Session ended, 5-hour (80 %), Weekly (90 %) and Claude Code updated on; Turn finished and Usage limit resets off; Play a sound on.
- [ ] REQ-18 (property): The Permission section names the browser in use (its macOS application name — Waterfox, not Firefox — or `Browser` when unknown), shows its state (Allowed / Not asked yet / Blocked), an Allow button while not allowed and not blocked, how to unblock while blocked, and while allowed a note that the browser itself may still be off in macOS settings.
- [ ] REQ-19 (journey): An in-page card waits while its tab is hidden, the tab title counts waiting cards, and the card clears 8 s after the developer can see it; Play a sound plays a short chime with it.
  *Amended (review cycle 1, browser Minor 5, `decisions/cards-under-modals`, kb:adr/notifications-card-clock-held-while-a-modal-is-open):* "can see it" means the tab is visible **and no modal dialog is open**; a card under an open modal stays drawn and its 8 s (and chime) start when the modal closes. The stack stays below modals.
- [ ] REQ-20: A notification never carries prompt text, Claude's reply or any hook payload content — only the session's displayed name, the event, and for Turn failed the failure's error token.

### Should Have
- [ ] REQ-21: A session re-entering the same notifying event within 5 s of the last one recorded for it does not notify again; after 5 s it does.
- [ ] REQ-22: An event raised while no tab can take it waits up to 10 s for one (a reload, a daemon restart's reconnect), then is dropped.

## Protocol Contract

Delta against `docs/protocol.md`. On approval it merges under the anchors listed; the new
`notifications` feature spec's `protocol:` list is `[notify.presence, notify.test, ws.notify]`
and settings keeps `[prefs.put]`.

### `/ws` upgrade (kb:anchor/transport — changed)

The `/ws` upgrade URL accepts an optional query parameter `tab` — a client-generated id, 8–64
characters of `[A-Za-z0-9-]`, fresh per page load (never stored). It names the socket for
notification delivery. A socket opened without `tab` (or with an invalid one, which is ignored,
never refused) still receives every broadcast but is never a notification target. The socket
remains server→client only; nothing else about `/ws` changes. Two sockets with the same `tab`:
the later one replaces the earlier as that tab's socket.

### HTTP: PUT /api/notify/presence  (`kb:anchor/notify.presence`, new)
**Auth**: UI cookie (401 `unauthorized` without it).
**Request:**
```json
{ "tab": "string — the id this page passed as /ws?tab=",
  "visible": "boolean — document.visibilityState is \"visible\"",
  "focused": "boolean — the document has focus",
  "permission": "\"granted\" | \"denied\" | \"default\" | \"unsupported\" — Notification.permission, unsupported when the API is absent" }
```
All four fields are required. Sent after every `hello` on that socket, and again whenever one
of the three values changes. The presence lives with the tab's socket and is forgotten when
that socket closes.
**Response 200:**
```json
{ "browser": "string | null — the macOS application name of the process on the other end of this request's connection (e.g. \"Waterfox\", \"Google Chrome\"); null when it cannot be told" }
```
**Errors:**
- 400: `{"error": {"code": "invalid_request", "message": "permission must be one of granted, denied, default, unsupported"}}` — body not JSON, a field missing or of the wrong type, a value outside its enum (the message names the field).
- 404: `{"error": {"code": "unknown_tab", "message": "no open /ws socket carries this tab id"}}` — the client re-sends after its next `hello`.

### HTTP: POST /api/notify/test  (`kb:anchor/notify.test`, new)
**Auth**: UI cookie (401 `unauthorized` without it).
**Request:**
```json
{ "tab": "string — the asking tab's id" }
```
**Response 200:**
```json
{ "channel": "\"browser\" | \"inpage\" | null — where the test notification went",
  "reason": "null | \"off\" | \"browser-not-allowed\" — why nothing was sent; non-null iff channel is null" }
```
The test honours Notify me and the delivery choice, ignores the per-event switches and the
while-looking quiet rule, and is always delivered to the asking tab. With `channel` non-null the
daemon has sent that tab a `notify` message with `event: "test"` before responding.
`browser-not-allowed`: the choice is Browser and the asking tab's `permission` is not `granted`.
**Errors:**
- 400: `{"error": {"code": "invalid_request", "message": "tab is required"}}`
- 404: `{"error": {"code": "unknown_tab", "message": "no open /ws socket carries this tab id"}}` — also when the tab has not yet reported presence.

### WS: daemon→UI `notify`  (`kb:anchor/ws.notify`, new)
```json
{ "type": "notify",
  "id": "string — unique per notification for this daemon run",
  "event": "\"permission\" | \"turnFinished\" | \"turnFailed\" | \"sessionEnded\" | \"fiveHour\" | \"sevenDay\" | \"limitReset\" | \"claudeUpdated\" | \"test\"",
  "channel": "\"browser\" | \"inpage\"",
  "sound": "boolean — prefs.notifications.sound at send time",
  "sessionId": "number | null — non-null iff event is a session event (permission, turnFinished, turnFailed, sessionEnded)",
  "error": "string | null — the failure's raw error token; non-null iff event is turnFailed",
  "usage": "{ \"window\": \"fiveHour\" | \"sevenDay\", \"threshold\": number | null, \"resetsAt\": \"ISO8601\" } | null — non-null iff event is fiveHour, sevenDay or limitReset; threshold null iff limitReset; resetsAt is the window's reset (the new window's for limitReset)",
  "claudeCode": "{ \"from\": \"string\", \"to\": \"string\", \"status\": \"verified\" | \"below\" | \"above\" } | null — non-null iff event is claudeUpdated; status is kb:anchor/ws.hello's classification of `to`" }
```
Sent to **exactly one** socket per notification (never broadcast). For a session event it is
sent after the `sessionUpsert` carrying the transition, on the same socket, so the client can
name the session from its own state. The client composes the text (UI Specifications → Copy).
`channel` is the daemon's resolved choice; the client never re-decides it.

**Target choice**, at send time: candidate tabs are those with an open socket and a presence.
If the resolved channel needs the browser (Browser, or Auto), candidates whose `permission` is
`granted` are preferred; among candidates, the one whose presence most recently reported
`focused: true`, else the most recently connected. Auto resolves to `browser` when the chosen
tab's permission is `granted`, else `inpage`. Browser with no `granted` candidate drops the
event. In page targets the most recently focused candidate.

### PUT /api/prefs and `prefs` (`kb:anchor/prefs.put`, `kb:anchor/ws.prefs` — changed)

New optional request field `notifications`, an object merged **field by field** into the stored
one (and `events` key by key); unknown keys ignored; an empty object is a valid no-op field:
```json
{ "notifications": {
    "enabled": "boolean — Notify me",
    "channel": "\"auto\" | \"browser\" | \"inpage\"",
    "sound": "boolean — Play a sound",
    "fiveHourAt": "50 | 75 | 80 | 90 | 95 | 100 — the 5-hour threshold, percent",
    "sevenDayAt": "50 | 75 | 80 | 90 | 95 | 100 — the weekly threshold, percent",
    "events": { "permission": "boolean", "turnFinished": "boolean", "turnFailed": "boolean", "sessionEnded": "boolean",
                "fiveHour": "boolean", "sevenDay": "boolean", "limitReset": "boolean", "claudeUpdated": "boolean" } } }
```
The `prefs` echo (and `snapshot.prefs`) always carries the full `notifications` object with
every key. Defaults before any PUT:
`"notifications":{"enabled":true,"channel":"auto","sound":true,"fiveHourAt":80,"sevenDayAt":90,"events":{"permission":true,"turnFinished":false,"turnFailed":true,"sessionEnded":true,"fiveHour":true,"sevenDay":true,"limitReset":false,"claudeUpdated":true}}`.
**Errors (added):** 400 `invalid_request` when a `notifications` value is outside its enum or
of the wrong type, the message naming the dotted field, e.g.
`{"error": {"code": "invalid_request", "message": "notifications.fiveHourAt must be one of 50, 75, 80, 90, 95, 100"}}`.
A persisted blob with no `notifications` key, or with a key missing or invalid inside it, loads
that key's default without disturbing any other pref.

## Schema Changes

Migration `0022_notify.sql` (forward-only), per kb:adr/lifecycle-migrations-add-tables-when-written:

```sql
CREATE TABLE notify_session (
  session_id INTEGER PRIMARY KEY REFERENCES session(id) ON DELETE CASCADE,
  event      TEXT NOT NULL,   -- permission | turnFinished | turnFailed | sessionEnded
  at         TEXT NOT NULL    -- RFC 3339 UTC, when the event was recorded
);
```

One row per session at most (the primary key), removed with its session by the cascade
(`PRAGMA foreign_keys = ON` is already set, `internal/store/store.go:47`). Usage and Claude Code
memory are two kv keys, each one small JSON value: `notify.usage`
(per window `fiveHour`/`sevenDay`: the `resetsAt` last notified, the threshold last notified,
and whether that window reached 100 %) and `notify.claudeCode` (the last installed version
recorded). The kv keys are overwritten, never appended.

## UI Specifications

Design authority: `docs/design/design-system.md` §1 (tokens), §3 (state hues), Modal,
Segmented control, Form fields, Buttons; the reference renders are the prototype screenshots
`plans/notifications/prototype/settings-general-tab.png`, `settings-notifications-tab.png` and
`in-page-notification.png` — **minus** everything this plan drops: the Muster app option and its
description, the Muster app permission row and macOS settings button, the Icon section, the Stay
quiet switch, the per-event Fire buttons, the delay control and the log. The browser reviewer
compares against those screenshots with those removals.

### Views
- **Settings dialog** — gains a tab row under its title: `General`, `Notifications`. General holds
  today's Theme, Rail card shows and Updates sections unchanged (`settings-general-tab.png`).
  The dialog is one fixed width on both tabs — 920px, capped at the viewport less 32px — so
  switching tabs never resizes it (it was 440px). Notifications lays out two columns as in
  `settings-notifications-tab.png` when the dialog is at least 760px wide, one column otherwise
  (*Amended (review cycle 1, correctness Note 5, measured by R2): 800px — at an 800px viewport the
  dialog is 768px and R2 requires one column there; shipped as a container query on the dialog*);
  General keeps its sections' layout inside the wider dialog. The dialog opens on the tab last used
  in this browser (a per-viewer convenience in `localStorage` — default General when unread).
- **Notifications tab** — left column: `Notify me` switch with the hint "Off silences every
  notification below."; `Deliver through` segmented control Auto · Browser · In page, each with a
  one-line description beneath (Browser: "Your browser's own notification. Needs an open
  dashboard tab, and the browser allowed here and in macOS." In page: "A card inside the
  dashboard. Needs an open tab; waits there if the tab is in the background." Auto: "Browser if
  it is allowed, else in page."); `Play a sound` switch; `Permission` section (REQ-18). Right
  column: `Notify me when`, grouped **Sessions** (Waiting for permission, Turn finished, Turn
  failed, Session ended), **Usage** (5-hour usage passes [threshold], Weekly usage passes
  [threshold], Usage limit resets), **Claude Code** (Claude Code is updated), one row per event
  with its switch; then `Send test notification` and its status line.
- **Switch** (new component, recorded in design-system.md): a native checkbox with
  `role="switch"`, drawn as a track and knob; on = `--fg-muted` track, never `--amber` (amber is
  the Needs-Input state hue and the one filled primary — §3); focus-visible as Segmented control.
  The prototype's amber switches are not carried.
- **In-page stack** — fixed top-right below the masthead, newest on top, as `in-page-notification.png`.
  *Amended (review cycle 1, browser Minor 4, `decisions/card-stack-placement`, kb:adr/notifications-card-stack-below-the-view-header):*
  the stack sits below the view's own header — in Focus top right of the main slot below the mainhead
  (and below the effort strip when shown), in Tiles below the density toolbar — and open menus,
  popovers and the daemon-down banner paint above it.
  Each card: a 3px left stripe in the event's state token (permission `--amber`, turnFailed
  `--rose`, turnFinished and sessionEnded `--idle`, usage, limitReset, claudeUpdated and test
  `--fg-muted`), the title line, the body line, and a dismiss `×`. No icon (Muster has none yet).

### Copy (title / body, composed by the client from `notify`)
| event | title | body |
|---|---|---|
| permission | `Waiting for permission` | the session's name |
| turnFinished | `Turn finished` | the session's name |
| turnFailed | `Turn failed` | `<name> · <error>` |
| sessionEnded | `Session ended` | the session's name |
| fiveHour | `5-hour usage at <threshold>%` | `Resets at <reset>` |
| sevenDay | `Weekly usage at <threshold>%` | `Resets at <reset>` |
| limitReset | `5-hour limit reset` / `Weekly limit reset` | `Sessions can run again` |
| claudeUpdated | `Claude Code updated` | `<from> → <to> · verified` when status is `verified`, else `<from> → <to> · not verified by Muster yet` |
| test | `Test notification` | `Muster notifications are working` |

"The session's name" is the name its rail card shows (title, else its fallback — kb:spec/rail);
`a session` when the session is no longer in the client's state. `<reset>` is the masthead's reset
format without brackets: `HH:MM` today, `HH:MM Ddd` otherwise (kb:spec/usage).

### User Flows
1. Browser channel: the tab constructs a browser `Notification` (title, body, `silent` = not
   `sound`). Its click focuses the window and, for a session event, brings that session forward;
   the notification closes.
2. In-page channel: a card is added to the stack. While the tab is hidden the card waits and the
   tab title is prefixed `(<n>) ` with the number of waiting cards; once the tab is visible the
   prefix goes and the card clears 8 s later unless dismissed first. With `sound` true a short
   chime plays when the card first becomes visible. Clicking the card body brings the session
   forward (session events) and removes the card; `×` removes it.
3. Settings → Notifications: every control applies on change through `PUT /api/prefs` and moves
   only from the `prefs` echo (kb:spec/settings). Allow calls the browser's permission request,
   then re-reports presence. Send test notification posts `/api/notify/test` and writes the
   result in the status line.

### States
- No data yet: before `snapshot.prefs` arrives the Notifications controls are not shown (the
  dialog cannot open before the first snapshot, as today). The Permission row shows `Browser`
  until the presence response names it.
- Daemon down: the Settings dialog closes as today; no notifications arrive (the socket is the
  delivery path); in-page cards already shown stay until they time out or are dismissed.
- Data: as Views.

### Testable UI Elements

| Element | Role | Name / Text Pattern | Notes |
|---------|------|---------------------|-------|
| Settings tab row | `tablist` | `Settings sections` | `role="tablist"` + `aria-label` mandated |
| General tab | `tab` | `General` | `role="tab"` on a `<button>`, `aria-selected` |
| Notifications tab | `tab` | `Notifications` | as General |
| Notifications panel | `tabpanel` | `Notifications` | `role="tabpanel"`, `aria-labelledby` the tab |
| Notify me | `switch` | `Notify me` | `<input type="checkbox" role="switch">` with a `<label>` |
| Deliver through choices | `radio` | `Auto`, `Browser`, `In page` | segmented control radios in a fieldset legend `Deliver through` |
| Event switches | `switch` | `Waiting for permission`, `Turn finished`, `Turn failed`, `Session ended`, `5-hour usage passes`, `Weekly usage passes`, `Usage limit resets`, `Claude Code is updated` | one each |
| 5-hour threshold | `combobox` | `5-hour threshold` | `<select>`, options `50%` `75%` `80%` `90%` `95%` `100%`; `disabled` while its event is off |
| Weekly threshold | `combobox` | `Weekly threshold` | as 5-hour |
| Play a sound | `switch` | `Play a sound` | — |
| Browser permission state | — | `^(Allowed|Not asked yet|Blocked)$` | beside the browser's name (`Waterfox`, `Google Chrome`, … or `Browser`) |
| Allow | `button` | `Allow` | shown only while permission is `default` |
| Send test notification | `button` | `Send test notification` | — |
| Test result | `status` | `^(Sent through the browser|Shown in page|Not sent — notifications are off|Not sent — the browser has not allowed notifications)$` | `role="status"` mandated |
| In-page stack | `region` | `Notifications` | `<section aria-label="Notifications">` |
| In-page card body | `button` | contains the title text, e.g. `Waiting for permission` | title and body are sibling spans — no space between them in `textContent` |
| In-page dismiss | `button` | `Dismiss notification` | `aria-label`, visible text `×` |
| Tab title | — | `^\(\d+\) ` prefix | only while in-page cards wait in a hidden tab |

### Invariants
- **INV-N1**: per notification, exactly one socket receives a `notify` — with any number of tabs.
- **INV-N2**: while any tab's presence is visible and focused, no session event is delivered.
- **INV-N3**: with Notify me off, or the event's switch off, nothing is delivered for it.
- **INV-N4**: `notify_session` holds at most one row per existing session; none for a removed one.
- **INV-N5**: no notification is sent twice for the same recorded transition, across restarts.
- **INV-N6**: a `notify` message never carries prompt or reply text.

Source states to assert from (D/E criteria): zero, one and two tabs; each tab visible+focused,
visible-unfocused, hidden; each permission value; each of the six lifecycle states plus
`alive` false; with other sessions present (a bystander's transitions and memory row unaffected).

## Affected Files

### Daemon (daemon-impl)
- new under `internal/server/notify*.go` — REQ-1–5, 9–14, 20–22: deciding events from session transitions, liveness, usage adoption and the Claude Code check; target choice and channel resolution; the 10 s hold; the 5 s flap rule; the restart scan; presence and test endpoints; browser naming from the request's connection. Logic is unit-testable without a socket or a clock.
- `internal/server/ws.go` — the `tab` query on upgrade names the socket.
- `internal/server/prefs.go` — the `notifications` field: validation, merge, defaults, tolerant load.
- `internal/server/server.go` — one-line registration of the notify feature and its routes.
- new under `internal/store/notify*.go` and `internal/store/migrations/0022_notify.sql` — REQ-13, 14: the memory table and kv keys.
- new render scenarios in `internal/server/renderfix_scenarios_notify.go` — the three fixtures in the header.
- `cmd/musterd/CLAUDE.md` / `internal/server/CLAUDE.md` hand-written part — only if a new seam needs a note.

### Web (web-impl)
- `web/index.html` — Settings dialog tab row, General panel (today's sections moved in), Notifications panel; the in-page stack container.
- `web/src/features/settings.ts`, `web/src/render/settings.ts` — REQ-15, 16, 18: tabs, last-tab memory, the Notifications controls, Allow, Send test.
- new under `web/src/features/notify*.ts` and `web/src/render/notify*.ts` — REQ-6, 11, 12, 19: the tab id, presence reports, handling `notify`, browser notification and in-page card, click-to-focus, title count, chime.
- `web/src/ws.ts` — pass `tab` on the `/ws` URL.
- `web/src/protocol/prefs.ts`, `web/src/protocol/messages.ts` and new `web/src/protocol/notify*.ts` — decoding the `notifications` prefs and `notify`.
- `web/src/api/prefs.ts` and new `web/src/api/notify*.ts` — the PUTs/POST.
- `web/src/main.ts` — one-line registration of the notify feature.
- `web/src/style.css` — tabs, switch, in-page stack.
- `docs/design/design-system.md` — Modal (Settings tabs, 920px), new Switch and In-page notification entries.
- `web/src/protocol/wirefixtures.ts` / `testfixtures.ts` — prefs fixtures gain `notifications`.

### Existing tests this breaks
- daemon-tests: `internal/server/*prefs*_test.go` and any test asserting the exact default prefs object or `prefs` echo — the object gains `notifications`.
- web-tests: `web/src/protocol/prefs.test.ts`, `web/src/render/settings.test.ts` — prefs shape and Settings dialog structure.
- render-tests: `web/render/update.spec.ts`, `web/render/theme.spec.ts` and `web/render/helpers/update.ts`, `helpers/theme.ts` — Settings sections now sit inside the General tab.
- e2e-specs: `web/e2e/update.spec.ts`, `web/e2e/theme.spec.ts`, `web/e2e/rail-activity.spec.ts`, `web/e2e/masthead-update-dot.spec.ts` and `web/e2e/helpers/update.ts`, `helpers/theme.ts` — only if they reach Settings controls in a way the tab row changes (General is the default tab, so most should hold).

## Edge Cases

1. Hook lost for a transition → no notification; nothing reconstructs it. → untested: absence of an input is not drivable as an assertion beyond "no notify", which D4 covers.
2. Duplicate `PermissionRequest` + `Notification permission_prompt` for one wait (`needs_input → needs_input`) → one notification. → D4
3. `/clear` rebind (`clear_rebind` → `started`) and `bind` → no event. → D5
4. `/clear` pair late arrival: the old id's `Stop` arriving after the rebind is a straggler (no transition) → no Turn finished. → D5 (shared with edge case 3)
5. `/clear` pair late arrival: `SessionStart(clear)` after the new id's first turn activity → the rebind lands `started`, no event. → D5 (shared with edge case 3)
6. A straggler `Notification permission_prompt` for a closed prompt → no transition, no event. → D5 (shared with edge case 3)
7. Resume (`resume_bind` → `idle`) of a session dead in `needs_input` → no Turn finished. → D5 (shared with edge case 3)
8. A subagent's permission wait past the parent's `Stop` (`needs_input` kept by the exception row) → the main `Stop` produces no Turn finished. → D5 (shared with edge case 3)
9. Session killed through Muster's End or kill-shutdown → `alive` false: End notifies like any death (suppressed when looking); shutdown never notifies (liveness writes stop at shutdown). → D6
10. Pane dies while the daemon is down → reconcile marks it ended → one Session ended after restart, delivered once a tab reconnects within 10 s. → E11
11. Daemon restart with nothing changed → nothing sent (memory matches). → D14
12. First start after upgrading (no memory rows, no kv) → current states are recorded silently; the current Claude Code version is recorded silently. → D14 (shared with edge case 11)
13. Flap: permission → working → permission within 5 s → one notification. → D7
14. Usage arrives after restart from the start-up fetch already above threshold, same `resetsAt` as remembered → nothing. → D8
15. Threshold raised above current usage mid-window, then reached → fires again; lowered below an already-notified value → nothing new. → D8 (shared with edge case 14)
16. Usage `resetsAt` already past on arrival (never adopted — kb:spec/usage) → no event. → D8 (shared with edge case 14)
17. A window reaches 100 % with limitReset off → reaching is still remembered; turning limitReset on before the reset → it fires at reset. → D9
18. Claude Code check returns `unknown` (installed null) → no event, memory untouched. → D10
19. Several tabs, one focused → the focused one is the target; two tabs in different browsers with different permission → Auto targets the `granted` one. → D11
20. Browser chosen, no tab `granted` → dropped; Test reports `browser-not-allowed`. → D16
21. Tab reload → socket closes, presence forgotten; an event in that gap waits up to 10 s for the new socket. → D13
22. Presence PUT racing the socket (before upgrade completes) → 404 `unknown_tab`; client re-sends after `hello`. → D17
23. Session removed before its notification is clicked → click brings the tab forward and focuses nothing; card body names `a session` when gone from state. → W2
24. Browser notification shown while the browser is off in macOS → nothing visible; the daemon cannot know; the Permission section's note explains. → untested: macOS setting not drivable from Playwright
25. `notifications` prefs blob partly corrupt → bad keys load defaults, other prefs intact. → D3
26. Two windows: a change in one moves the other's switches through the echo. → E4

## Acceptance Criteria

### Daemon
- **D1**: `PUT /api/prefs` with a partial `notifications` object changes only the named keys and echoes the full object to every socket.
- **D2**: An invalid `notifications` value is refused with 400 `invalid_request` naming the dotted field.
- **D3**: A persisted prefs blob without `notifications`, or with invalid keys inside it, loads those keys' defaults and leaves every other pref as stored.
- **D4**: A table of every lifecycle input from every source state yields exactly: `permission` on entering `needs_input` from a state other than `needs_input`; `turnFinished` on a turn closing into `idle` from `working`, `planning` or `needs_input`; `turnFailed` on entering `failed`; nothing otherwise.
- **D5**: `bind`, `clear_rebind`, `resume_bind`, stragglers and the subagent-wait `Stop` exception never yield an event.
- **D6**: `alive` true→false yields one `sessionEnded`; no event is produced once shutdown has begun.
- **D7**: The same event for the same session within 5 s of its recorded `at` is not delivered; after 5 s it is.
- **D8**: A usage threshold event fires once per `resetsAt`, again only on a new `resetsAt` or a raised threshold being reached.
- **D9**: `limitReset` fires only when a new `resetsAt` arrives for a window remembered as having reached 100 %.
- **D10**: `claudeUpdated` fires once per change of `installed` between two non-null values; the first known version is recorded without firing.
- **D11**: Each `notify` goes to exactly one socket, chosen and channel-resolved per the contract's Target choice, from every presence combination of zero, one and two tabs.
- **D12**: While any presence is visible and focused, session events are not delivered and usage and Claude Code events are.
- **D13**: An event with no candidate tab is delivered if a candidate appears within 10 s and dropped after.
- **D14**: The restart scan sends only where a session's current event differs from its memory row and records silently where no row exists.
- **D15**: Removing a session deletes its `notify_session` row; recording a bystander's event leaves other rows untouched.
- **D16**: `POST /api/notify/test` returns the channel or reason per the contract for each prefs and permission combination.
- **D17**: Presence for an unknown tab returns 404 `unknown_tab`, and a tab's presence is forgotten when its socket closes.

### Web
- **W1**: The copy table renders each event's title and body exactly, including the null-name fallback and both reset formats.
- **W2**: A browser-channel `notify` constructs one `Notification` with `silent` equal to not `sound`, and its click focuses the window and brings the session forward only for a session event still in state.
- **W3**: The tab title prefix counts in-page cards waiting in a hidden tab and is removed once visible.
- **W4**: The last Settings tab is remembered per browser and the dialog opens on General when storage is empty or throws.
- **W5**: Presence is reported after every `hello` and on each change of visibility, focus or permission, and never otherwise.

### Render
- **R1**: In fixture `notifications`, the Settings dialog opens on General showing Theme, Rail card shows and Updates as before.
- **R2**: In fixture `notifications`, the Notifications tab shows every control of the Testable UI table in two columns at a 1440px viewport and one column at 800px, with no horizontal scroll.
- **R3**: In fixture `notifications`, the switches reflect the defaults of REQ-17 and the thresholds read `80%` and `90%`.
- **R4**: In fixture `notifications-custom`, the 5-hour threshold is disabled, Notify me and Play a sound are off, and In page is the checked choice.
- **R5**: In fixtures `notifications` and `notifications-light`, a switch that is on uses the `--fg-muted` track and no switch uses `--amber`.
- **R6**: In fixture `notifications`, an in-page `notify` for the session renders a card in the `Notifications` region with the `--amber` stripe, its title and the session's name.
- **R7**: In fixture `notifications` at a 1440px viewport, the Settings dialog is 920px wide on both tabs.

### E2E
- **E1**: A permission hook for a session, with the tab reporting not focused and browser permission granted, produces one browser notification titled `Waiting for permission` naming the session.
- **E2**: The same hook while the tab is visible and focused produces no notification.
- **E3**: With Waiting for permission switched off in Settings, the hook produces no notification.
- **E4**: With Notify me off, the hook produces no notification on any channel.
- **E5**: A notification setting changed in one window shows in a second window and survives a daemon restart.
- **E6**: A status post taking 5-hour usage past 80 % produces one `5-hour usage at 80%` notification, and a later higher post in the same window produces none.
- **E7**: A Claude Code version change produces one `Claude Code updated` notification giving both versions.
- **E8**: Clicking a session's browser notification brings that session forward in the dashboard.
- **E9**: With In page chosen and the tab hidden, the card waits, the title reads `(1) `-prefixed, and the card shows once the tab is visible.
- **E10**: With two dashboard tabs open, one hook produces exactly one notification across both.
- **E11**: A session whose pane is killed while the daemon is down produces one `Session ended` after restart, and a second restart produces none.
- **E12**: With browser permission denied and Auto chosen, the hook produces an in-page card.
- **E13**: Send test notification shows `Sent through the browser` with permission granted, and `Not sent — notifications are off` with Notify me off.

### Automated Checks

```checks
D1 make test
D2 go build ./...
D3 make lint
D4 make check-render-fixtures
W1 make web-build
W2 make web-test
R1 make render-test
E1 make e2e
```

No grep check guards INV-N6: the banned words are ordinary vocabulary in this plan and its
neighbours, so V2 carries it by reading.

### Reviewer-Verified

- **V1**: no `any` types in new web code.
- **V2**: no `notify` message or notification body can carry prompt text, Claude's reply or hook payload content (INV-N6).
- **V3**: The Notifications tab matches `settings-notifications-tab.png` with this plan's removals; General matches `settings-general-tab.png`; the in-page stack matches `in-page-notification.png` without the icon.
- **V4**: Notification decisions are made only from lifecycle state, liveness, adopted usage and the Claude Code check — never terminal output (CLAUDE.md hard rules).
- **V5**: `design-system.md` records the Switch, the Settings tabs at 920px, and the In-page notification.

## Doc Delta

**notifications** — new spec `docs/features/notifications/spec.md` (stub created at approval with its frontmatter; body promoted by doc-reconcile) — becomes true:
- Muster notifies the developer of eight events: Waiting for permission, Turn finished, Turn failed and Session ended (Sessions); 5-hour and weekly usage passing a threshold and a limit that reached 100 % resetting (Usage); Claude Code updated.
- The daemon decides every notification from lifecycle transitions, liveness, adopted usage and the Claude Code check, and sends it to exactly one dashboard tab, which shows it as a browser notification or an in-page card (kb:anchor/ws.notify).
- Auto delivers through the browser when that tab's browser has allowed notifications, else in page; nothing notifies when no dashboard tab is open.
- Session events are quiet while any dashboard tab is visible and focused; usage and Claude Code events are not.
- A session's last recorded event is remembered across restarts in one row deleted with the session; usage and Claude Code memory are two kv values; a restart sends only what changed while the daemon was down.
- Tabs report visibility, focus and browser permission through kb:anchor/notify.presence; Send test notification uses kb:anchor/notify.test.

**settings** — becomes true:
- The Settings dialog has two tabs, General and Notifications, and reopens on the tab last used in that browser.
- General holds the Theme, Rail card shows and Updates sections.
- Notifications holds the notification preferences (kb:spec/notifications).
- The fields are view, density, usage model, rail sort, rail density, rail activity, theme, update check and notifications, each with a daemon default.

**settings** — stops being true:
- "The Settings dialog, opened from the masthead, holds three sections."
- "The fields are view, density, usage model, rail sort, rail density, rail activity, theme and update check, each with a daemon default."

**SPEC.md** (orchestrator, Completion) — stops being true:
- §1: "There are no notifications by design — the point is to be working *in* the dashboard."
- §2: the "Notifications (macOS banners etc.)" non-goal line.

## Out of scope

- Native macOS notifications from a Muster app embedded in the binary — revisit in its own plan. Backlog entry, verbatim, for `TODO.md` § Tweaks:
  `- [ ] **Native notifications through a Muster app** — notifications arrive under Muster's own name even with no dashboard tab open, and clicking one with no tab open opens the dashboard at that session.`
- The Muster icon — a separate piece of work; notifications carry no icon.
- Notifications with no dashboard tab open (needs the native app above).
- Switching to an existing background tab from outside the browser.
- Notification history, per-session or per-group rules, quiet hours, other platforms.
- The prototype's Fire buttons, delay, log, Stay quiet switch and icon picker.

## Implementation Notes

**Hints (non-binding):**
- `session.Manager`'s `OnUpsert` callback (`internal/server/server.go:193`) sees every session change; transitions need the prior state, which the notify feature can keep per session in memory.
- The prototype found the browser app from a loopback request's remote port with `lsof -nP -iTCP:<port> -sTCP:ESTABLISHED -Fp`, then `ps -o comm=` walked out to the outermost `.app` (`git show proto/notifications:internal/server/notifyproto.go`, `clientApp`) — reading only, never carried as shape. It must not block the request for long; a short timeout and `null` on failure suffice.
- The render harness already has `dashboard.send(frame)` (`web/render/helpers/harness.ts`) to push a `notify` frame; unmocked `/api/**` answer 404, so the presence PUT fails there and the Permission row shows `Browser`.
- E2E can observe browser notifications by replacing `window.Notification` in an init script and granting permission on the context; visibility and focus can be stubbed the same way — e2e-specs' call.
- Usage memory must compare `resetsAt`, never wall time, so the start-up fetch after a restart (no hydration — kb:adr/usage-no-hydration-across-restart) does not re-fire.

**Carried-over measurements**: the prototype's "a browser notification's own click switches to its tab in every browser" was measured in Waterfox and Chrome on macOS with the browser allowed — the same configuration this plan uses; still valid. "A page cannot detect the browser being off in macOS" is why REQ-18's note exists.

**Decisions** (each a `proposed` ADR at approval, `refs: [plan:notifications]`):
- `notifications-browser-and-in-page-channels` — reverses the rejected kb:adr/nongoal-macos-notifications (a rejected record cannot be superseded; it is cited): notifications ship through the browser and in page; a native Muster app is deferred.
- `notifications-daemon-decides-one-tab-delivers` — the daemon decides and targets exactly one tab, named by `/ws?tab=`; tabs report presence over HTTP (the socket stays server→client).
- `notifications-session-events-quiet-while-looking` — no "stay quiet" switch; session events are quiet while any tab is visible and focused.
- `notifications-memory-recorded-per-transition` — memory is written on every notifying transition, sent or not (the spec said "only when sent", which would re-send suppressed events after a restart); one row per session, cascaded on delete.
- `notifications-held-ten-seconds-without-a-tab` — an event with no tab waits 10 s, then is dropped.
- `notifications-permission-is-needs-input` — Waiting for permission is the only needs-input event; Turn failed is separate.
- `notifications-limit-reset-only-after-full` — Usage limit resets fires only for a window that reached 100 %.
- `settings-dialog-general-and-notifications-tabs` — Settings splits into two tabs at one fixed 920px width; last tab per browser.
- `notifications-switch-neutral-not-amber` — switches use `--fg-muted`, never the Needs-Input hue.

**Doc upkeep (orchestrator)**: `SPEC.md` §1 and §2 lines above; the `TODO.md` backlog entry from Out of scope; the new feature spec stub and its `protocol:` list; `docs/protocol.md` merge at approval; diagrams — `kb:diagram/store-schema` gains `notify_session` (delta: one table, FK to `session` with cascade) and `kb:diagram/domain-model` may gain "Notification memory" (orchestrator's judgement at Completion).
