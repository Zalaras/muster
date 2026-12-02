# Review: notifications

**Plan**: notifications
**Verdict**: needs-changes
**Cycle**: 1
**Gates**: 2 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code needs-changes, browser needs-changes, maintainability needs-changes

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: Notifications

**Plan**: notifications
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 69841 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes — `notifydecide.go:eventBetween` (enter `needs_input`), `notify.go:dispatchLocked` | D4 table, `TestNotify_TransitionsDeliverToOneTabWithTheWireFields`; E1 | pass |
| REQ-2 | Yes — turnFinished / turnFailed / sessionEnded in `eventBetween`; per-event switch in `dispatchLocked` | D4–D6; E2E Turn finished, Turn failed, Session ended | pass (but see Major 1: the restart scan can also raise them for changes that are not these transitions) |
| REQ-3 | Yes — `judgeWindow` once per `resetsAt`, raised threshold re-fires | D8 `TestJudgeWindow_*`, `TestNotify_UsageThreshold…`; E6, weekly E2E | pass |
| REQ-4 | Yes — `Reached100` remembered even while off; fires on a newer `resetsAt` | D9; E2E limit reset | pass |
| REQ-5 | Yes — `onClaudeCode`, first version recorded silently, kv `notify.claudeCode` | D10; E7 ×2 (restart spec) | pass |
| REQ-6 | Yes — `notify.ts` browser `onclick` → `window.focus()` + `focus.bringForward`; card body → bringForward + remove | W2; E8 (Focus), E6 (usage click leaves focus), in-page click E2E | pass (Tiles "promoted" half not driven end to end — Note 1) |
| REQ-7 | Yes — `dispatchLocked` checks `Enabled` and the event switch | `TestNotify_SwitchedOffEventsAreRecordedButNotSent`; E3, E4 | pass |
| REQ-8 | Yes — prefs merge/echo/persist (`notifyprefs.go`, `prefs.go`) | D1–D3; E5 | pass |
| REQ-9 | Yes — `anyLooking` gates session events only | D12 `TestNotify_QuietWhileAnyTabIsLooking`; E2, E6, E7 | pass |
| REQ-10 | Yes — `chooseTab` + `sendTo` one socket | D11 `TestNotify_TwoTabsExactlyOneReceives`; E10 | pass |
| REQ-11 | Yes — `channelFor` / granted-preferred pool | `TestChooseTab`, `TestChannelFor`; E12, Auto-granted-tab E2E, Allow journey | pass |
| REQ-12 | Yes — `notify.go:test`, `handleTest`, `testResultText` | D16 `TestNotify_TestNotification*`; E13 ×2 | pass |
| REQ-13 | Partly — restart scan in `notify.go:Start` | D14 `TestNotify_RestartScan`; E11 | **fail — Major 1** (scan fires for deaths at kill-shutdown and for resumed-idle sessions) |
| REQ-14 | Yes — `notify_session` PK + cascade; writes only on notifying transitions | D15 store tests; REQ-14 E2E (sqlite oracle) | pass |
| REQ-15 | Yes — `render/settings.ts` tabs, `settingstab.ts` localStorage | W4 `settingstab.test.ts`, `render/settings.test.ts`; R1, R7, render "reopens on last tab" | pass |
| REQ-16 | Yes — `index.html` panel, `render/notifysettings.ts` (thresholds disabled with their event) | R2, R4 | pass |
| REQ-17 | Yes — `defaultNotificationPrefs()` and `NOTIFICATION_PREF_DEFAULTS` agree with the plan | `TestLoadPrefs_DefaultNotifications`; R3 | pass |
| REQ-18 | Yes — `permissionView`, presence `browser` from `notifybrowser.go` | `notifycopy.test.ts`; render REQ-18 ×2; Allow E2E | pass (naming the real app is review-browser's to measure) |
| REQ-19 | Yes — `notifycards.ts` stack/tick/title prefix, `playChime` | W3 `notifycards.test.ts`; R6; E9 | pass (chime only at model level — Note 2) |
| REQ-20 | Yes — `notifyMessage` carries ids, error token, usage, version only | `TestNotify_TurnFailedCarriesTheErrorTokenOnly`; E1 / Turn failed secrets checks | pass |
| REQ-21 | Yes — `sessionEventLocked` flap check | D7 ×2; flap E2E | pass |
| REQ-22 | Yes — `held` slice, flushed on presence, pruned at 10 s | D13 `TestNotify_Held*`; held / dropped E2E | pass |
| Protocol | `/ws?tab=`, `notify.presence`, `notify.test`, `ws.notify`, `prefs.put` — both sides match the contract byte for byte (explicit-null keys, no `omitempty`, full `notifications` echo) | daemon + web decoder tests | pass |
| DIAG | store-schema (updated, true); daemon-components, web-components (still true); **containers, context** (stale) | — | fail — Major 2 `[orchestrator]` |

## Build & Tests

E2E tests: **fail** (11 of 786 failed, 775 passed; scope full — `NOTE e2e scope: all`, a harness-wide helper changed) · Daemon tests (race): pass (`make test` over cmd/musterd, cli, server, session, store, usage; D1 `go test ./...` 31 packages ok) · Web tests: pass (3662 in 130 files) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues; web-lint clean) · Render: pass (580) · features-inventory: **FAIL** — all read from `$GATES_LOG_DIR`

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| build | `go build ./...` | pass |
| test | `make test PKG=…` | pass |
| lint | `make lint` | pass |
| web-build | `make web-build` | pass |
| web-test | `make web-test` | pass |
| renderfix-tag | `renderfix_tag` | pass |
| render-fixtures | `make check-render-fixtures` | pass |
| render-lint | `make render-lint` | pass |
| render-test | `make render-test` | pass |
| web-lint | `make web-lint` | pass |
| contrast | `make contrast` | pass |
| features-inventory | `features_inventory` | **FAIL** — five notify/settingstab modules unnamed in `web/src/features/CLAUDE.md` (Critical 3; fixed after the run in `5db14c77`) |
| versions | `make check-versions` | pass |
| e2e-honest | `! rg -n 'test\.(skip\|fixme\|only)\(' web/e2e` | pass |
| kb-check | `make check-kb` | pass |
| e2e-lint | `make e2e-lint` | pass |
| features | `go tool kb scope --plan notifications --touch` | pass (it edited `**Touches**` to add cli and notes; committed in `5db14c77`) |
| comments | `comment-checks.py --gates` | pass |
| comment-ledger | `commentpass verify notifications` | pass |
| size | `size-warn.sh --changed` | WARN (2 hits — review-maintainability's) |
| e2e-level | `e2e-lint.sh --census` | WARN (census; none of the warned files is this plan's) |
| e2e | `make e2e` | **FAIL** — 11 failed (Critical 1, Critical 2) |
| D1 | `make test` | pass |
| D2 | `go build ./...` | pass (deduped to the build line) |
| D3 | `make lint` | pass (deduped) |
| D4 | `make check-render-fixtures` | pass (deduped) |
| W1 | `make web-build` | pass (deduped) |
| W2 | `make web-test` | pass (deduped) |
| R1 | `make render-test` | pass (deduped) |
| E1 | `make e2e` | **FAIL** (deduped to the e2e line) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass — every Doc Delta line holds in the code (eight events; daemon decides, one tab delivers; Auto rule; nothing with no tab; quiet-while-looking for session events only; one memory row + two kv keys; presence/test anchors; Settings tabs, General contents, `notifications` field). SPEC.md §1/§2 edits and the native-app backlog entry landed; 9 ADRs `proposed` with `refs: plan:notifications`; no `deviation:` line in any log; both log `doc-delta:` lines are already true in `docs/protocol.md` / `design-system.md`. TODO tick: see Note 4. |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | no `any` in new web code | pass | `rg ':\s*any\b|<any>|as any|any\[\]'` over `features/notify*.ts`, `settingstab.ts`, `render/notify*.ts`, `protocol/notify*.ts`, `api/notify.ts`, e2e notify spec/helper → no match |
| V2 | no `notify` message or body carries prompt/reply/payload (INV-N6) | pass | `notify.go:notifyMessage` fields are id, event, channel, sound, sessionId, `Failure.Error` token, usage `{window,threshold,resetsAt}`, claudeCode `{from,to,status}`; `notifycopy.ts:composeNotice` builds text only from those plus `displayTitle(session)` |
| V3 | Notifications / General / in-page stack match the prototype screenshots minus the removals | deferred | visual — review-browser's part |
| V4 | decisions only from lifecycle state, liveness, adopted usage, Claude Code check | pass | `observe` (OnUpsert state/alive), `onUsage` (aggregator `OnChange`, adopted snapshot only), `onClaudeCode` (version-watch `onChanged`); no pane text read anywhere in `notify*.go` |
| V5 | design-system.md records Switch, Settings tabs at 920px, In-page notification | pass | `docs/design/design-system.md` Modal sentence (920px, tabs, `--fg` underline), new **Switch** and **In-page notification** entries |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — no Claude-Code field names in changed non-`claudecode` sources (`session_id` hits are the `notify_session` FK column to Muster's `session(id)`) |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass — ingest untouched; `observe` runs in the async worker's OnUpsert |
| 4 | Bare tmux | pass — no tmux invocation added |
| 5 | Payload logging | pass — four new `Warn` logs carry only errors and a session id |
| 6 | Empty-gauge dishonesty | pass — no gauge path changed; unknown browser renders `Browser` |
| 7 | Session identity on `session_id` | pass — memory keys on Muster `session.id` |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass — E7 uses the stub `claude` version |

## Issues

### Critical

1. **[e2e-specs]** Nine existing E2E tests route the dashboard socket with `page.routeWebSocket("**/ws", …)`, a glob that no longer matches the dashboard's `/ws?tab=<id>` URL, so the route never installs and each test dies at its "route active" guard or sees live frames it meant to withhold: `actions.spec.ts:663` (test :652), `helpers/groups.ts:388` (`groups-launch.spec.ts:275`, `rail-drag-groups.spec.ts:357` ×2), `masthead-indicators.spec.ts:292/324/384` (tests :283, :315, :379), `tiles.spec.ts:166` (test :150), `update.spec.ts:1495` (test :1427). Pasted: `Error: expected the dashboard's WebSocket route to be active` (actions:713, masthead:337/393), `Expected: "pending" Received: "ok"` (masthead:299), `Received array: ["No group", "New group…"]` (groups-launch:300), `Expected length: 1 Received length: 0` (tiles:243). The `?tab=` query is the plan's Protocol Contract (kb:anchor/transport delta), so no `web-impl` change can make these green — the stale pattern is the test's, hence `[e2e-specs]` despite the files predating this plan. The render tier got the identical repair in `dc27195f` (`harness.ts`, `notes-places.spec.ts` → `/\/ws(\?.*)?$/`) but it was never swept into `web/e2e`; E2E Validate ran only the plan's own two specs, so it could not see this. A fix must make every dashboard-socket route match `/ws` with or without the query, while the two `**/ws` routes on the `doc.html` pop-out (`resilience.spec.ts:202`, `update.spec.ts:1590`, which pass because the pop-out sends no `tab`) keep matching their socket — and no assertion in the nine tests changes.
   id: web/e2e/helpers/groups.ts:routeGroupsFrames:ws route misses tab query | confidence: 95

2. **[e2e-specs]** `shell.spec.ts:12` (whole empty-daemon `/api/state` snapshot) and `views.spec.ts:161` (whole prefs object) fail on the new `prefs.notifications` key: `- Expected -0 + Received +17 … "notifications": Object { "channel": "auto", "enabled": true, …}`. The received object is exactly the contract's defaults (kb:anchor/prefs.put), so the daemon is right and the literal pins are stale — the two whole-answer pins kb:lesson/wire-shape-change-owns-its-fixtures names. A fix must add the full default `notifications` object to both expected literals, unchanged otherwise.
   id: web/e2e/views.spec.ts:prefs snapshot full object:missing notifications key | confidence: 95

3. **[orchestrator]** Gate line `features-inventory` FAILed: `web/src/features/{notifycards,notifycopy,notifypresence,notifysettings,settingstab}.ts is not named in web/src/features/CLAUDE.md`. Already fixed after the gate run in `5db14c77` (the CLAUDE.md now names all five); the next gate run must show the line green.
   id: web/src/features/CLAUDE.md:features inventory:notify modules unnamed | confidence: 95

### Major

1. **[daemon-impl]** The restart scan (`internal/server/notify.go:Start`) sends an event whenever a session's current `eventOf` differs from its memory row, but two daemon-run changes alter `eventOf` without updating the row, so the next start notifies for something that did not happen while the daemon was down. (a) **Kill-shutdown**: `cmd/musterd/onexit.go:46` calls `StopLivenessPoll` (which now `quiesce`s notify) before `EndAllSessions` at :70; each `Manager.End` → `checkOneLiveness` → OnUpsert → `observe` returns at `!f.live()` without recording, so every session ended by `-on-exit=kill` keeps its old row (`permission`/`turnFinished`/…) and the next start's scan sees `eventOf(dead) = sessionEnded ≠ row` and sends one Session ended per session — against edge case 9 ("shutdown never notifies") and D6. (b) **Resume**: a dead session (row `sessionEnded`) resumed to `idle` gets `eventBetween(dead, idle) = ""`, so nothing is recorded; if the daemon restarts before that session's next turn closes, the scan sees `eventOf(idle) = turnFinished ≠ sessionEnded` and sends Turn finished (when switched on) for a turn that never closed — against REQ-2's "a turn closing into idle" and edge case 7. Both read end to end; `TestNotify_RestartScan` starts from neither state. A fix must keep the memory row equal to the session's current event after every change that moves `eventOf` without notifying (at least resume and deaths after quiesce), recorded silently, with a test crossing both doors into a restart (kb:lesson/fix-closed-one-cause-of-two, kb:lesson/invariant-missed-by-per-transition-tests).
   id: internal/server/notify.go:Start:scan fires unrecorded changes | confidence: 80

2. **[orchestrator]** DIAG: `kb:diagram/containers` ("the wire to each outside system") and `kb:diagram/context` ("every outside system it touches … three local command lines") are now false: `internal/server/notifybrowser.go` runs `lsof` and `ps` on every unidentified presence report to name the browser, and neither diagram shows them beside git, gh and mdfind. A fix must add the two command lines (or the relationship they serve) to both diagrams and the context summary's count. (`store-schema` is already updated and true; daemon-components and web-components still hold.)
   id: docs/diagrams/containers.md:command lines:lsof and ps missing | confidence: 80

### Minor

1. **[orchestrator]** Critical 1 and 2's repairs touch spec files owned by features absent from the header — `actions` (actions.spec.ts), `groups` (helpers/groups.ts, groups-launch.spec.ts), `tiles` (tiles.spec.ts), `surfaces` (shell.spec.ts), `views` (views.spec.ts) — so the features-scope gate will refuse the fix wave unless `**Touches**` is widened first (kb:adr/process-features-header-widens-for-forced-fixture-repairs). The plan's "Existing tests this breaks" also omitted these, though the lesson names `shell.spec.ts`/`views.spec.ts` for a new prefs key.
   id: plans/notifications/plan.md:Touches:missing fixture-repair features | confidence: 85

2. **[orchestrator]** `connection` is listed under `**Touches**` but this plan changed its territory: the `/ws` upgrade gained the `tab` query (`docs/protocol.md` Transport, now in `docs/features/connection/contract.md`) and `internal/server/ws.go`/`web/src/ws.ts` (connection's files) carry it — promote to Features.
   id: plans/notifications/plan.md:Touches:connection behaviour changed | confidence: 65

### Notes

1. **[note]** REQ-6's Tiles half ("promoted") is not driven end to end; W2 asserts the click calls `focus.bringForward`, the existing owner of promotion, and E8 covers Focus. test-specs.md's Handoff says so.
2. **[note]** REQ-19's chime is covered only at the stack-model level (`tick` reports `chime` once); `playChime` itself has no oracle.
3. **[note]** `notify.go:test` returns `reason: "off"` when the chosen socket's outbox is full (daemon log Decisions). The contract's `off` means Notify me is off, so the UI would say "Not sent — notifications are off"; the contract names no reason for this case — a contract gap for the planner, not a defect to route.
4. **[note]** `TODO.md:71` **Add notifications** (#131) stays open. The spec says no entry closes with this plan, and #131 asks for delivery "even when the browser is not open", which the deferred native app (new Tweaks entry) would give — whether #131 closes at `/land` is the developer's call.
5. **[note]** The plan's Views text ("two columns when the dialog is at least 760px") contradicts R2 (one column at an 800px viewport, a 768px dialog); web-impl shipped an 800px container query on the dialog. Nothing in the Doc Delta or design-system.md states 760, so no document is left false.
6. **[note]** `protocol/notify.ts:parseNotifyMessage` accepts an absent `error` key as null; the daemon always sends it explicit-null, so nothing disagrees today (kb:lesson/two-wire-shapes-accepted-hides-disagreement).
7. **[note]** The e2e log has 69 "did not exit within 5s of SIGTERM; escalating to SIGKILL" lines; the global-terminal gate runs today show 72 and 90, so it reads as machine load, not this plan.
8. **[note]** `kb:diagram/domain-model` "Notification memory" is left to the orchestrator's judgement at Completion, per the plan.

## Browser review

# Browser review: Notifications

**Plan**: notifications
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 13232 words (budget 30000)
**Rig**: `make web-build build` at 5db14c77; per-test scratch daemons from `web/e2e/helpers/fixtures.ts` (data dir `$TMPDIR/muster e2e-…`, space-bearing; private per-daemon tmux socket; stub `claude` `$TMPDIR/muster e2e-stub-953c0b15a8cc21d6`); a throwaway spec drove headless Chromium with the committed `helpers/notifications.ts` browser stub. The spec was deleted afterwards, no daemon or tmux server was left running, and `git status` shows nothing of mine.

Gates log: `e2e` had 11 failures, none in `notifications*.spec.ts`. They are in `actions`, `masthead-indicators`, `update`, `tiles`, `groups-launch`, `rail-drag-groups`, `shell` and `views`. Most come from `**/ws` routes in other specs that no longer match `/ws?tab=…`, plus exact assertions on the prefs or snapshot object, which now carries `notifications`. That is `review-work`'s area. The app I drove is the build those gates ran on.

## Matrix

Hosts: the **Settings dialog** is a modal, so it looks the same over Focus and Tiles. I measured it at three viewport widths (1440, 800 and 390), and the 390 run used the light theme. The **in-page stack** sits fixed over **focus** and **tiles**. The **pop-out** (`/doc.html`) does not host notifications.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-15 | dialog 1440 | data | opens on General when storage is empty; General sections unchanged | pass | General `aria-selected=true`; `#settings-form` display grid, Notifications panel display none; screenshot matches `settings-general-tab.png` |
| REQ-15 | dialog 1440 | data | reopens on the last tab used | pass | Notifications chosen, Esc, reopened → Notifications `aria-selected=true`; also true after a daemon restart |
| REQ-15 / W4 | dialog 800 | storage throws (`localStorage` getter throws) | opens on General; tabs still switch | pass | General selected on open; clicking Notifications selected it |
| REQ-15 | dialog 1440 | data | tablist is keyboard-operable | pass | focus on Notifications tab + ArrowLeft → `activeElement` `settings-tab-general`, selected |
| UI Views (920px) / R7 | dialog 1440 | data | same width on both tabs | pass | General 260–1180 (w 920); Notifications 260–1180 (w 920); height 504 → 599 |
| UI Views | dialog 800 | data | capped at the viewport less 32px; one column | pass | dialog 16–784 (w 768); columns stacked at y 97 and y 439 (w 766); doc `scrollWidth` 800 = `clientWidth` |
| UI Views | dialog 800×700 | data | Send test and Close reachable | pass | dialog `overflow-y: auto`, `scrollHeight` 939 > `clientHeight` 662; Send test reached at y 593, foot 632–681 inside the dialog |
| UI Views | dialog 390 (light) | data | no horizontal overflow | pass | dialog 16–374; no descendant extends past its edges; doc `scrollWidth` 390 = `clientWidth`; `scrollHeight` 1044 / `clientHeight` 762, scrolls |
| UI Views / R2 | dialog 1440 | data | two columns | pass | columns 261–720 and 720–1179, both 470 px tall |
| REQ-16 / REQ-17 | dialog 1440 | data | controls and defaults | pass | enabled on, sound on, `auto` checked; permission, turnFailed, sessionEnded, fiveHour, sevenDay and claudeUpdated on; turnFinished and limitReset off; selects show 80% and 90% |
| REQ-16 | dialog 1440 | data | threshold disabled while its event is off (pointer) | pass | clicking the "5-hour usage passes" label → daemon `events.fiveHour` false, select `disabled`, colour rgb(90,96,112) |
| REQ-16 | dialog 1440 | data | threshold operable by keys | pass | Weekly select focused, typed `5` → value 50, daemon `sevenDayAt` 50, the second window shows 50; focus kept |
| REQ-16 | dialog 1440 | data | switch keyboard round trip and kept focus | pass | Tab from the Notifications tab reaches `notify-enabled` first; focus held across 1.2 s; Space → unchecked, daemon `enabled` false, focus still `notify-enabled` 1.2 s after the echo |
| Switch (UI Views) / R5 | dialog 1440 dark | data | on track `--fg-muted`, never `--amber` | pass | every checked switch background rgb(178,182,195) = `--fg-muted`; `--amber` is rgb(242,163,60); focus-visible outline is amber, the same as `.seg-track` |
| Switch / R5 | dialog 390 light | data | on track `--fg-muted` | pass | rgb(65,69,79) = light `--fg-muted` |
| V3 | dialog 1440 | data | Notifications matches the prototype minus its removals | FAIL | threshold selects are native white boxes on the dark dialog (Minor 1); the Deliver-through track stretches across the column (Minor 2) |
| REQ-18 | dialog 1440 | data, permission default | `Not asked yet` plus Allow | pass | state `Not asked yet`, Allow display block |
| REQ-18 | dialog 1440 | data | Allow (pointer) → Allowed, the macOS note, Allow hidden | pass | state `Allowed`; Allow display none; note "The browser itself may still be off in macOS settings."; presence re-reported `permission: granted` |
| REQ-18 | dialog 800 | data, denied | Blocked plus how to unblock, no Allow | pass | `Blocked`, Allow display none, note "Unblock notifications from the icon left of the address bar." |
| REQ-18 | dialog | data | browser named (Waterfox, Google Chrome, …) | not measured | Note 1 |
| UI States | dialog 390 | no data yet (presence response held) | Permission row shows `Browser` | pass | `#notify-browser` reads `Browser` while the PUT is held |
| UI States | dialog | daemon-down | dialog closes as today | pass | dialog `open` false 1.2 s after SIGTERM |
| REQ-12 | dialog 1440 | data | Send test, In page | pass (see Minor 5) | status `Shown in page`, one card in the stack |
| REQ-12 / E13 | dialog 1440 | data | Send test, Notify me off | pass | `Not sent — notifications are off` |
| REQ-12 | dialog 1440 | data | Send test, Browser, granted | pass | `Sent through the browser`; recorded Notification "Test notification" / "Muster notifications are working", `silent` false |
| REQ-8 / E5 | dialog, two windows | data | change in one window moves the other | pass | Turn finished clicked in window 1 → checked in both; Weekly 50 shown in window 2 |
| UI Views (stack) | focus 1440 | data | below the masthead, top right, inside the viewport | pass | masthead bottom 46; card 1104–1424 × 52–100 |
| UI Views (stack) | focus 1440 | data | what the card covers | FAIL | under the card: `#mainhead`, `.acts`, `.termsopen`, `.btn.icon.more` (Minor 4) |
| UI Views (stack) | tiles 1440 | data | placement | pass / FAIL | card 1104–1424 × 52–100, the same box; it covers `#density-toolbar` and a tile `.thead` (Minor 4) |
| UI Views (stack) | focus 390 | data | card inside the viewport | pass | card 54–374 × 52–113, no horizontal scroll |
| UI Views (stack) | focus 1440 | data, 20 waiting cards | every card reachable | FAIL | stack 52–1164 in a 900 px viewport, `overflow` visible; the last card starts at y 1116 (Minor 3) |
| Card stripe | focus | data | permission `--amber`, turnFailed `--rose`, sessionEnded `--idle`, test `--fg-muted` | pass | rgb(242,163,60) / rgb(231,127,127) / rgb(152,157,177) / rgb(178,182,195), each equal to its token |
| Copy table / REQ-20 | focus | data | title and body per the copy table; no prompt or reply | pass | `Waiting for permission`+`fix-tests`; `Turn failed`+`other-one · server_error`; `Session ended`+`fix-tests`; nothing from SECRET-PROMPT or SECRET-REPLY |
| REQ-6 | focus | data | clicking the card body brings the session forward | pass | `other-one` focused; clicked the `fix-tests` card → mainhead `fix-tests`; card removed |
| REQ-6 | tiles | data, in page | card click promotes the session | pass | grid [1,2,3,4] strip [5] → after clicking session 5's card: grid [1,2,3,5] strip [4] |
| REQ-6 / E8 | tiles | data, browser | notification click promotes the session and focuses the window | pass | grid [1,2,3,4]/[5] → [1,2,3,5]/[4]; notification `closed` true; `window.focus` called once |
| REQ-19 | focus | data, visible | card clears 8 s after it is visible (settled) | pass | turnFailed card gone 8.85 s after it appeared |
| REQ-19 / W3 | focus | data, hidden | cards wait; title counts them; prefix goes once visible | pass | hidden: `(2) Muster`, 2 cards, still 2 after 9 s; visible: `Muster`, both shown, then cleared |
| In-page dismiss | focus | data | × operable by keyboard | pass | focus + Enter → 2 cards became 1 |
| REQ-9 | focus | data, visible and focused | session event produces nothing | pass | failed turn while focused: no new browser notification, 0 cards after 2 s |
| UI States (stack) | focus 1440 / 1000 / 390 | daemon-down | cards already shown stay until timeout; banner unobstructed | FAIL | card stayed and cleared 8.3 s later (pass); at 1000 px the card (664–984 × 52–100) covers the banner text run 16–731 × 54–69; at 390 px it covers all three banner text lines (Major 1) |
| §6.7 | focus | daemon-down | daemon-down surfaced prominently | FAIL | same measurement as above (Major 1) |
| Reconnect | focus | daemon-down → up | presence re-reported after the new hello | pass | count of accepted presence reports went up after the restart (6 in total) |
| REQ-19 chime | focus | data | chime plays with the card | not measured | Note 2 |
| All stack rows | pop-out | — | — | N/A — the pop-out has no `#notify-stack`, opens no `/api/notify/*` request, and is never a target | `/doc.html`: 0 stack elements, 0 notify requests |
| §7 terminal rules | focus / tiles | data | one live client; scrollback; pane styling | N/A — the plan touches no terminal surface | |
| §6.1–6.6 | all | all | unknown gauge, bare %, permission_mode, Done, cost | pass | no notification text or card shows a gauge, percentage-only context, mode, "Done" or cost; usage copy is `5-hour usage at N%` with a reset time |

## Issues

### Critical

None.

### Major
1. **[web-impl]** While the daemon is down, an in-page card covers the daemon-down banner's text. `.notify-stack` is fixed at `top: 52px`, but the banner spans y 46–78 at 1000 px and y 46–108 at 390 px. The stack has `z-index` 60 and the banner 46, so the card paints over the banner. At 1000 px it hides the end of the banner sentence; at 390 px it covers almost all of the three wrapped lines ("musterd unreachable — hook output…"). The card stays for 8 s after the daemon goes down. This is the occlusion kb:lesson/surface-reach-widened-without-layer-inventory warns about, and it weakens §6.7. Fix: while the banner is shown, the stack must start below it (or the banner must paint above the stack), so no banner text rect intersects a card at any width.
   id: web/src/style.css:.notify-stack:top-over-banner | confidence: 85

### Minor
1. **[web-impl]** The 5-hour and Weekly threshold selects are unstyled native controls: white boxes on the dark dialog (screenshot at 1440). `.notify-event select` sets only the font. The dialog's other selects get the `.fields select` treatment (`--edge` border, `--well` ground, `--fg` text), and the prototype draws them dark. Fix: give them the same field treatment.
   id: web/src/style.css:.notify-event select:unstyled | confidence: 80
2. **[web-impl]** The Deliver-through segmented track stretches across the whole column (x 277–704 at 1440), so `In page` becomes a wide button. `.seg-track` is `inline-flex`, but its parent `.notify-seg` is a column flexbox that stretches it. The prototype and General's two tracks hug their labels. Fix: `align-self: flex-start` (or the equivalent) on the track.
   id: web/src/style.css:.notify-seg .seg-track:stretched | confidence: 75
3. **[web-impl]** The stack has no height bound. With 20 cards that waited in a hidden tab, it runs from y 52 to 1164 in a 900 px viewport with `overflow: visible`. The cards below the fold cannot be read or clicked before they expire. Fix: bound the stack to the viewport (`max-height` plus scrolling, or cap the number of cards shown).
   id: web/src/style.css:.notify-stack:unbounded | confidence: 70
4. **[orchestrator:decision]** For 8 s, the card covers whatever sits at the top right of the view. In Focus that is the mainhead's action buttons (`.acts`, terminals opener, `⋯` more menu); in Tiles it is the density toolbar and the first tile's header. The plan specifies "top right below the masthead", so this follows the plan, but the plan lists no layer inventory. **Option A**: keep it as planned; the card is dismissible and lasts 8 s. **Option B**: move the stack where it covers no control (for example bottom right above the feedback bar, or below the Focus header).
   id: web/src/style.css:.notify-stack:covers-header-actions | confidence: 60
5. **[orchestrator:decision]** A card that arrives while a modal dialog is open sits under the modal's backdrop and cannot be clicked: `elementFromPoint` at the card's centre returns `settings-dialog`. Its 8 s clock still runs. Send test notification with In page reports `Shown in page`, but the card had gone 8.5 s later with Settings still open, so the developer only ever sees it dimmed. **Option A**: hold the visibility clock while a modal is open. **Option B**: put the stack in the top layer (popover) so it shows above modals.
   id: web/src/features/notify.ts:refresh:expires-under-modal | confidence: 65

### Notes
1. **[note]** REQ-18's browser naming was not measured. Headless Chromium's presence response is `{"browser": null}`, so the row correctly shows `Browser`, but no rig cell shows `Google Chrome` or `Waterfox`. The `lsof`/`ps` naming path is covered only by `review-work`'s reading and the daemon's unit tests.
2. **[note]** The chime (Play a sound with an in-page card) was not measured: headless Chromium plays no audio a page can observe. The browser channel's `silent: false` with sound on was measured.
3. **[note]** A card that waited in a hidden tab shows its event with no age when the tab becomes visible. For example, "Waiting for permission · fix-tests" could appear long after that session has moved on. That is close to §6.8 (stale is labelled), but REQ-19 asks for exactly this wait and the browser channel has the same property. No change requested; it is worth a sentence if the developer wants waiting cards to carry their time.
4. **[note]** The 11 gate e2e failures outside the notification specs (see the header) are `review-work`'s and `e2e-specs`' area. Running the dashboard I saw no matching user-facing regression: the masthead dot, banner, Tiles removal and Settings General tab all behaved as before. I did not re-measure those journeys.

## Maintainability review

# Maintainability review: notifications

**Plan**: notifications
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 13232 words (budget 30000)
**Scope**: 42 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (3 of them generated CLAUDE.md trailers)

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/server/notify.go | usage.go, claudeversion.go, prefs.go, ws.go | yes (feature shape, guard, hold, memory) | none | pass (notes) |
| internal/server/notifydecide.go | notifyprefs.go, notifytarget.go | yes (pure decisions) | none | Minor 2 |
| internal/server/notifytarget.go | notifydecide.go | yes (pure decisions) | none | pass |
| internal/server/notifyhttp.go | prefs.go `handlePutPrefs`, usage.go `mount` | no | none | Minor 1 |
| internal/server/notifybrowser.go | internal/locate/spotlight.go, internal/tmux/preflight.go, internal/gitutil/gitutil.go | no | none | Major 3 |
| internal/server/notifyprefs.go | prefs.go `prefsFields` | yes (field table) | none | Minor 2 |
| internal/server/prefs.go | notifyprefs.go | yes (field table) | none | pass |
| internal/server/server.go | (root) usage.go, claudeversion.go registrations | yes (late-assigned callbacks, repoRefresh precedent) | funlen `New` 60 > 40, no size line in Decisions | Minor 6 |
| internal/server/ws.go | ws.go `broadcast` | yes (`sendTo`) | none | pass (note) |
| internal/server/usage.go | claudeversion.go | yes (`onSnapshot`) | none | pass |
| internal/server/claudeversion.go | usage.go | yes (`onChanged`) | none | pass |
| internal/server/renderfix_scenarios_notify.go | renderfix_scenarios_notes.go, _usage.go | n/a (scenario) | none | pass |
| internal/server/CLAUDE.md | — | generated trailer | none | pass |
| internal/store/notify.go | store kv/session files | yes (memory row) | none | pass |
| internal/store/migrations/0022_notify.sql | 0021 | yes (memory row) | none | pass |
| internal/store/CLAUDE.md | — | generated trailer | none | pass |
| internal/cli/routes.go | — | n/a (one map entry each) | none | pass |
| web/src/features/notify.ts | usage.ts, launch.ts, connection.ts | yes (focus dep, node map, tick) | none | pass |
| web/src/features/notifycards.ts | notesdrafts.ts, restartplan.ts | yes (node map in controller) | none | pass |
| web/src/features/notifycopy.ts | actionscopy.ts, groupscopy.ts, updateview.ts | yes | none | pass (see Major 2) |
| web/src/features/notifypresence.ts | connectionhealth.ts | partial (presence rule, no design:) | none | pass |
| web/src/features/notifysettings.ts | settings.ts, usage.ts | no | none | Minor 5 |
| web/src/features/settingstab.ts | diff.ts, storage.ts | yes | none | pass (see Major 2) |
| web/src/features/settings.ts | notifysettings.ts | yes | none | pass |
| web/src/features/CLAUDE.md | — | n/a | none | pass |
| web/src/render/notifycards.ts | confirm.ts, update.ts, masthead.ts | yes (one card builder) | none | Major 2, Minor 4 |
| web/src/render/notifysettings.ts | settings.ts, update.ts | no | none | Major 2 |
| web/src/render/settings.ts | update.ts, confirm.ts | yes (tabs) | none | Major 2 |
| web/src/render/CLAUDE.md | — | generated trailer | none | pass |
| web/src/protocol/notify.ts | prefs.ts, session.ts, usage.ts | no | none | Minor 3 |
| web/src/protocol/notifyprefs.ts | prefs.ts, decode.ts | yes (split from prefs.ts) | none | Major 1, Minor 3 |
| web/src/protocol/prefs.ts | notifyprefs.ts | yes | none | pass |
| web/src/protocol/messages.ts | — | n/a (one case) | none | pass |
| web/src/protocol/wirefixtures.ts | — | n/a | none | pass |
| web/src/api/notify.ts | api/prefs.ts, api/http.ts | no (two one-line wrappers) | none | pass |
| web/src/api/prefs.ts | — | yes (`PrefsRequest`) | none | pass |
| web/src/app.ts | — | n/a (one event) | none | pass |
| web/src/ws.ts | — | n/a (`onNotify`, `wsUrl` query) | none | pass |
| web/src/wsapp.ts | — | n/a | none | pass |
| web/src/main.ts | (root) | n/a (two registrations, one url arg) | none | pass |
| web/src/sessions/format.ts | — | n/a (`formatResetsBare` extracted, `formatResets` reuses it) | none | pass |
| web/src/style.css | `.seg-track`, `fieldset.seg` | n/a | none | pass (note) |

## Issues

### Critical

None.

### Major

1. **[web-impl]** `web/src/protocol/notifyprefs.ts:73` `field<T>` is a second copy of `parsePrefsField<T>` in `web/src/protocol/prefs.ts:117`. The two are identical, signature and body:
   ```
   web/src/protocol/prefs.ts:117:function parsePrefsField<T>(raw: unknown, fallback: T, guard: (v: unknown) => v is T): T | null {
   web/src/protocol/notifyprefs.ts:73:function field<T>(raw: unknown, fallback: T, guard: (v: unknown) => v is T): T | null {
   ```
   This breaks conventions § Design "Reuse before add": what the grep finds is reused or generalised, never copied. `prefs.ts` imports `notifyprefs.ts`, so the reverse import would make a cycle. `decode.ts` is where "the primitives every one of them shares" live (prefs.ts header). The fix must leave one implementation of the "missing key takes the default, else guard" parse, and both prefs parsers must call it.
   id: web/src/protocol/notifyprefs.ts:field:duplicates parsePrefsField | confidence: 95

2. **[web-impl]** Three new `render/` builders import from `features/`. On `main`, no non-test file in `web/src/render/` does this: `git grep -n '\.\./features/' main -- web/src/render ':!*.test.ts'` returns nothing. The branch adds:
   ```
   web/src/render/notifycards.ts:1:import type { NoticeCard } from "../features/notifycards";
   web/src/render/notifycards.ts:2:import { stripeToken } from "../features/notifycopy";
   web/src/render/notifysettings.ts:2:import type { PermissionView } from "../features/notifycopy";
   web/src/render/settings.ts:12:import { isSettingsTab, SETTINGS_TABS, type SettingsTab } from "../features/settingstab";
   ```
   The sibling sets the direction the other way. `render/update.ts:14` declares `UpdateViewModel` as the render contract, and `features/updateview.ts` imports it to produce it. Conventions § Composition roots says "`render/` holds the DOM half only, taking the already-computed value as a parameter". `render/CLAUDE.md` says the same: "a builder takes the computed value, never the raw data". `buildNoticeCard` breaks this by computing `stripeToken(card.event)` from the raw event itself (`render/notifycards.ts:13`). A newcomer who knows the render layer is the leaf would read this as a different codebase. A fix must make three things true. No non-test `render/` module imports from `features/`. Each builder's input types are declared in `render/` (or `protocol/`) and the controller produces them. Each builder receives the stripe token, permission view and tab list already computed.
   id: web/src/render/notifycards.ts:imports:render imports features | confidence: 88

3. **[daemon-impl]** `internal/server/notifybrowser.go` runs `lsof` and `ps` through a free function, `runWithDelay`. Nothing can inject a run func, and no `design:` line covers the module. This breaks conventions § Testing: "Every subprocess call gets an injectable run func on the type that owns it … The constructor sets the production run func, unexported" (kb:adr/process-adapter-run-seam-constructor-default). It also differs from every other subprocess adapter in the tree. Each sits in its own adapter package and has a run seam: `internal/locate/spotlight.go:18` `run func(ctx context.Context, name string, args ...string) ([]byte, error)` set by `NewSpotlightFinder`, `internal/tmux/preflight.go` (the package's named exemplar: "`lookPath`/`run` seams … canned-result tests"), `internal/gitutil`, `internal/ghissue`. `internal/server`'s own `exec.CommandContext` user is `renderfix.go`, a build-tagged generator. The only seam here is `notifyFeature.browserOf`, which replaces the whole lookup. As a result, `identifyBrowser`/`appNameOf` cannot be exercised without real processes: the lsof `-Fp` parse, the self-pid skip, the six-step ancestor walk and the `.app/` cut. `rg -n "identifyBrowser|appNameOf|runWithDelay" internal` finds no test caller. A fix must make three things true. The process lookup has a run func its tests can replace with canned `lsof`/`ps` output. The production run func is set by a constructor, not by the composition root. The module's place (`internal/server` or an adapter package beside `locate`) is stated in a `design:` line.
   id: internal/server/notifybrowser.go:identifyBrowser:no run seam | confidence: 86

### Minor

1. **[daemon-impl]** `internal/server/notifyhttp.go:66-69` `handlePresence` holds the "look the browser up once per tab, then cache it" rule: `browserName(id)`, a nil check, `browserOf(...)`, then `setBrowserName(id, …)`. Those are two separate lock acquisitions on `notifyFeature.mu` with the lookup between them. This breaks conventions § Go: "Business logic never lives in HTTP handlers; handlers decode, delegate, encode". The sibling `prefs.go` moved its policy into `applyAndPersist` for exactly this reason. A fix must make one `notifyFeature` method own the cache decision, so the handler decodes, makes one call and encodes.
   id: internal/server/notifyhttp.go:handlePresence:cache policy in handler | confidence: 75

2. **[daemon-impl]** The eight event names are spelled in four places in `internal/server` that must agree:
   - the constants at `notifydecide.go:10-18`
   - the `NotificationEvents` json tags at `notifyprefs.go:11-20`
   - the `enabled()` switch at `notifyprefs.go:53-72`
   - the `"events.<name>"` paths in `notifyPrefFields` at `notifyprefs.go:115-133`

   Adding a ninth event means four edits, and nothing fails if one is missed: `enabled()` returns `false` by default. This breaks conventions § Design "One owner per concept … Two places that must agree will not". A fix must make the mapping from event name to pref field stated once, with the gate check (`enabled`) and the decode table both derived from it.
   id: internal/server/notifyprefs.go:NotificationEvents.enabled:event map in four places | confidence: 70

3. **[web-impl]** `web/src/protocol/notify.ts` restates lists that `web/src/protocol/notifyprefs.ts` already owns:
   - `NOTIFY_EVENTS` (`notify.ts:3`) is `NOTIFY_PREF_EVENTS` (`notifyprefs.ts:9`) plus `"test"`, written out again in full.
   - `isNotifyChannel` (`notify.ts:60`) hand-lists `"browser" | "inpage"` beside `NOTIFY_CHANNELS` (`notifyprefs.ts:3`).

   This breaks § Design "One owner per concept". A fix must derive each list from one declaration.
   id: web/src/protocol/notify.ts:NOTIFY_EVENTS:restates pref event list | confidence: 72

4. **[web-impl]** `web/src/render/notifycards.ts:38` `playChime` builds a Web Audio graph. It is a side effect, not a DOM builder, and nothing else in `render/` touches audio (`rg -n AudioContext web/src` finds only this one). Conventions § Composition roots: "`web/src/render/` holds pure DOM builders; `web/src/features/` holds controllers". A fix must move the chime out of `render/` to where the controller's other browser side effects live (`new Notification`, `document.title`).
   id: web/src/render/notifycards.ts:playChime:side effect in render | confidence: 70

5. **[web-impl]** `web/src/features/notifysettings.ts` is a second controller that `main.ts` registers for one feature (`initNotify` and `initNotifySettingsPanel`). No `design:` line says why. `features/CLAUDE.md` still opens with "one controller per feature, except **update**". The names are also out of step: the controller is `initNotifySettingsPanel` and its builder is `render/notifysettings.ts`'s `initNotifySettings`. Every other controller is `init<FileName>`. A fix must give the module a `design:` line that states why the panel is its own registered controller, and must make the controller's name follow the `init<FileName>` pattern its siblings use.
   id: web/src/features/notifysettings.ts:initNotifySettingsPanel:undeclared second controller | confidence: 68

6. **[daemon-impl]** The gates' size log has `WARN internal/server/server.go:139:6: Function 'New' has too many statements (60 > 40) (funlen)`. `daemon-implementation.md`'s size line only says "`make size-warn` shows nothing for the new files", and does not name this touched file. `New`'s recorded reason (one register line per feature plus four Config overrides) does not cover what this branch adds. The branch adds two late-assigned callbacks (`claudeVersion.onChanged`, `usageFeat.onSnapshot`) and turns the one-line `OnUpsert`/`OnRemoved` closures into two-statement fan-outs. This is review-scale § 6: a warning with no reason in Decisions is a Minor. A fix must give Decisions a size line that names `server.go:New` with a reason that covers the added statements. A split made only to silence the warning is not a fix (kb:adr/process-size-linters-warn-never-fail).
   id: internal/server/server.go:New:funlen reason missing | confidence: 70

### Notes

1. **[note]** `internal/server/ws.go:208-211`: the core `/ws` route now parses and validates the notify tab id (`notifyTabPattern`) itself. The invariant permits `/ws` on `*Server`. Still, the tab rule has its owner in `notifytarget.go`, and a single `notify` method taking the request and returning the detach would keep the core route at one line.
2. **[note]** `internal/server/server.go` `OnUpsert`/`OnRemoved`: the ordering rule "notify after the broadcast" now lives in the composition root as a two-call closure. It is wiring, not logic, so I have not filed it. If a third observer joins, a fan-out owned outside the root would be the place for the ordering.
3. **[note]** `notifyFeature.mu` is held across SQLite I/O on every event: `loadPrefs` (a kv read) in `sessionEventLocked`/`onUsage`/`onClaudeCode`, and `SetNotifySession` in `recordLocked`. Decisions says so. No interleaving I could construct races or inverts a lock: `Manager.broadcast` runs outside `m.mu` (`writeorder.go:67,149`), and nothing holding `hub.mu` calls into notify. Every session's post-persist broadcast tail is serialised through this one lock, though.
4. **[note]** The declaration `notifyFeature.mu` (`notify.go:82`) does not itself name its writers; the Decisions guard line does. Comments belong to the comment pass.
5. **[note]** `web/src/render/settings.ts` adds a second hand-written ARIA tab-key pattern beside `features/launchresume.ts:214-225`. The shapes differ (two fixed tabs versus a list), so this is not a duplicate yet. A third would be the moment for a shared helper.
6. **[note]** `style.css`: `.notify-seg legend` repeats the token set of `fieldset.seg legend` (mono, `--fs-2xs`, `0.06em`, uppercase, `--fg-dim`) instead of sharing the selector. The panel correctly reuses `.seg-track`.
7. **[note]** `handleTest` decodes its body with an inline anonymous struct and a single message, while `decodePresence` in the same file reports typed field errors. This is a within-file difference in decode style.
8. **[note]** For review-work (DIAG): if `kb:diagram/web-components` draws the render→features direction, Major 2's new edge is not shown on it.
9. **[note]** `internal/server/notifydecide_test.go:89` `TestJudgeWindow_Sequences` trips funlen (63 > 60). It is a test file and a funlen hit, not a dupl hit, so nothing is asked of it.
10. **[note]** For review-work: the gates' `e2e` line is red (11 of 786).
