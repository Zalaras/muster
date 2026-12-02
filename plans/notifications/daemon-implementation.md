# Daemon Implementation: Notifications

**Plan**: notifications
**Mode**: initial
**Pack**: kb: pack 25023 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `internal/store/migrations/0022_notify.sql`, `internal/store/notify.go` | created | `notify_session` table (FK cascade) and `NotifySessions` / `SetNotifySession` (REQ-13, 14) |
| `internal/server/notifyprefs.go` | created | `NotificationPrefs`, defaults, strict (PUT) and lenient (load) merge via one field table (REQ-8, 17; D1–D3) |
| `internal/server/prefs.go` | modified | `notifications` in request, `PrefsInfo`, tolerant load, merge under the existing `mu` |
| `internal/server/notifydecide.go` | created | pure decisions: `eventBetween`, `eventOf`, `judgeWindow` (D4–D10) |
| `internal/server/notifytarget.go` | created | pure target/channel choice, quiet rule, tab id pattern (D11, D12) |
| `internal/server/notify.go` | created | `notifyFeature`: observe/removed/onUsage/onClaudeCode, 5 s flap rule, 10 s hold, restart scan, tab registry, test resolution (REQ-1–5, 9–14, 21, 22) |
| `internal/server/notifyhttp.go` | created | `PUT /api/notify/presence`, `POST /api/notify/test` |
| `internal/server/notifybrowser.go` | created | browser app name from the request's loopback port (`lsof` + `ps`, 1.5 s bound, nil on failure) |
| `internal/server/ws.go` | modified | `?tab=` attaches the socket to the notify registry; `wsHub.sendTo` |
| `internal/server/server.go` | modified | one register line, OnUpsert/OnRemoved observe after the broadcast, two callback assignments, `quiesce()` in `StopLivenessPoll` and `Shutdown` |
| `internal/server/usage.go`, `claudeversion.go` | modified | an `onSnapshot` / `onChanged` field the root sets (constructor signatures unchanged) |
| `internal/server/renderfix_scenarios_notify.go` | created | scenarios `notifications`, `notifications-custom`, `notifications-light` |
| `web/render/fixtures/*.json` | regenerated | `make gen-render-fixtures`: every fixture's prefs gain `notifications`; three new |

## Decisions

- Shared-state guard: `notifyFeature.mu` guards prev/last/usageMem/claudeMem/tabs/held/seq; writers are manager OnUpsert/OnRemoved (ingest worker, liveness poll), usage and claude-version callbacks, presence/test handlers, `/ws` attach/detach. DB writes and hub sends (non-blocking) happen under it.
- design: sibling matched is `usage.go` / `claudeversion.go` (feature struct, `mount`, `Start/Stop`, root-assigned callback). `rg "sendTo|tab" internal/server` found no per-socket send or tab registry, so `wsHub.sendTo` (non-blocking, like `broadcast`) and the tab map in `notify.go` are new. Decisions are pure functions in `notifydecide.go` / `notifytarget.go` so they test without a socket or clock; `now` and `browserOf` are the two seams.
- design: prefs merge is one field table (`notifyPrefFields`) used by both the strict PUT path and the lenient load path, so a bad persisted key loads its default (D3) and a bad PUT value names its dotted field (D2) from the same message. `rg "validView|prefsFields" internal/server/prefs.go` is the table style it follows.
- design: the 10 s hold is a lazily pruned slice flushed when a tab reports presence; no timer goroutine, so nothing to stop.
- design: restart scan uses the memory row as "previous"; sessions with no row are recorded silently. Memory is loaded in the constructor (guarded for a nil store, as tests build `Config{}`).
- design: `onChanged`/`onSnapshot` fields instead of constructor parameters, to keep the two feature constructors' signatures (their tests are not mine to edit); matches the root's `s.repoRefresh` late-assignment precedent.
- A resume (dead to alive) is never Turn finished, since `eventBetween` requires prev and cur both alive; this carries edge case 7.
- Test notification reports `off` if the chosen socket's outbox is full (a case the contract does not name).
- Usage threshold memory is recorded whether or not the event is switched on (same as sessions: recorded per transition, sent or not).
- REQ-15, 16, 18, 19 (UI) are web's; REQ-20: `notifyMessage` carries only session id, the failure's error token, usage and version fields (V2).
- doc-delta: `kb:anchor/ws.notify` `error` is `Session.Failure.Error`; presence 400 messages name the field (`tab is required`, `visible is required`, `focused is required`, `permission must be one of …`).

## Handoff

**Build status**: `go build ./...` exits 0; `go vet ./...` and `go vet -tags renderfix` clean; `make lint` 0 issues; `make size-warn` shows nothing for the new files.

Test files needing changes (sanctioned breakage, plan § Affected Files / protocol `prefs` delta):
- `internal/store/migrate_test.go`, `internal/store/store_test.go`: expect 21 migrations, now 22.
- `internal/server/prefs_test.go` (the four `TestHandlePutPrefs_*PersistsToKV*` tests) and `TestBuildSnapshot_M0Shape` (state_test.go or server_test.go): the prefs object gains `notifications`.
- `TestNew_RegistersLifecycleFeaturesInStartOrder` (server_test.go): the notify feature is now a ninth lifecycle feature, registered before `claudeVersion`.
New tests owed to daemon-tests: D1–D17 (pure functions in `notifydecide.go` / `notifytarget.go` / `notifyprefs.go`, the feature's observe/scan/hold, handlers).
Registration needed from the orchestrator: globs `internal/server/notify*.go`, `internal/store/notify*.go`, `internal/server/renderfix_scenarios_notify.go`. The pre-commit guard accepted my commit (8add8a7d); nothing was refused.

## Fix Attempt 1 (review cycle 1) — recorded by the orchestrator

_Commit 99877fd7. The daemon fix agent reported these records but committed none; maintainability cycle 2 Minor 1 found the gap. Written from the diff by the orchestrator (plan-log wording, Step 6)._

**Changes**: `observe` runs while quiesced and, when `eventBetween` sends nothing, `settleLocked` records `eventOf(cur)` if the row differs (correctness Major 1: deaths after quiesce, resume to idle); `browserFinder` with an injectable `run` replaces the free `runWithDelay` (maintainability Major 3); `notifyFeature.browserFor` owns the per-tab browser cache (Minor 1); `notifyEventPrefs` maps each event name to its pref field once (Minor 2).

**Decisions**:
- design: `browserFinder` (`notifybrowser.go`) matches `locate.SpotlightFinder` (`internal/locate/spotlight.go`): an unexported `run func(ctx, name, args...)` set by its constructor `newBrowserFinder()` to `runBrowserCommand`, so tests pass canned `lsof`/`ps` output. It stays in `internal/server` rather than an adapter package beside `locate` because its one caller is the notify feature, its only input is an HTTP request's remote address and its result is the Notifications settings' browser name — no other package needs it; it is inside the `notify*.go` glob the notifications feature owns.
- design: `notifyEventPrefs` (`notifyprefs.go`) is the one owner of "event name → pref field": `NotificationEvents.enabled` and the `events.<name>` decode fields in `notifyPrefFields` are both derived from it, so a ninth event is one table row plus its struct field and json tag (the tag remains the second spelling, required by `encoding/json`).
- design: `settleLocked` is the silent counterpart of `recordLocked`: both write `notify_session`; only `recordLocked`'s caller may send. Its missing-row case overlaps `Start`'s `!remembered` branch on purpose (Start compares against memory; settle compares against the live event) — kb:adr/notifications-memory-recorded-per-transition states the rule.
- size: `internal/server/server.go:New` — funlen 60 > 40 (WARN). It is the composition root: one register line per feature, the Config overrides, and this branch's two late-assigned callbacks (`claudeVersion.onChanged`, `usageFeat.onSnapshot`) plus the `OnUpsert`/`OnRemoved` closures that now fan out to broadcast then notify (order required: notify after the upsert reaches the dashboard). Splitting the root only to silence the count would scatter the wiring (kb:adr/process-size-linters-warn-never-fail).
