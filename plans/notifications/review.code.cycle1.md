# Correctness review: Notifications

**Plan**: notifications
**Verdict**: needs-changes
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
