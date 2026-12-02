# Daemon Tests: Notifications

**Plan**: notifications
**Verdict**: implementation-bug
**Pack**: kb: pack 24935 words (budget 30000)

## Summary

Tests created: ~190 (table rows counted as cases) | Passing: all of them | Failing: 2 existing tests in `internal/cli` (`TestEveryMountedRouteHasACommandOrAReason`, `TestCoverageGuardFailsOnAnUnownedRoute`), failing because of an implementation omission, not a test defect.

## Tests

| File | Test Name | What It Tests | Status |
|------|-----------|---------------|--------|
| `internal/store/notify_test.go` | TestSetNotifySession_*, TestDeleteSession_CascadesOnlyItsNotifyRow | one row per session, replace, unknown session ignored, cascade leaves bystander (D15) | pass |
| `internal/server/notifydecide_test.go` | TestEventBetween_EveryStatePairAndLivenessMove | every state x state pair alive, dying, resume, stays dead (D4, D5, D6) | pass |
| | TestEventOf_*, TestIsSessionEvent | restart-scan event of a current state | pass |
| | TestJudgeWindow_Sequences, _RememberedWindowIsNotReannounced | threshold once per resetsAt, raised threshold, limitReset only after 100, stale reading (D8, D9) | pass |
| `internal/server/notifytarget_test.go` | TestChooseTab, TestChannelFor, TestAnyLooking, TestNotifyTabPattern | zero/one/two tabs x channel x permission, recency, quiet input (D11, D12) | pass |
| `internal/server/notifyprefs_test.go` | TestMergeNotificationPrefs_*, TestLoadPrefs_Notifications*, TestHandlePutPrefs_PartialNotificationsMergeAndEchoToEverySocket, _InvalidNotificationsIs400NamingTheField | partial merge, echo to two sockets, dotted-field 400s, lenient load of a corrupt blob (D1, D2, D3) | pass |
| `internal/server/notify_test.go` | TestNotify_* | feature: delivery fields, one-tab choice, quiet rule, flap rule 5 s boundaries, 10 s hold boundaries, restart scan, quiesce, usage/limitReset/claude memory across restart, test endpoint matrix, presence validation, /ws?tab= attach and close (D5-D17) | pass |
| `internal/server/prefs_test.go`, `prefs_rail_test.go`, `state_test.go`, `server_test.go`, `internal/store/migrate_test.go`, `store_test.go` | existing | sanctioned breakage brought to the contract | pass |

## Handoff Received

- `internal/store/migrate_test.go`, `store_test.go`: 21 -> 22 migrations (and the migration list comment).
- `internal/server/prefs_test.go` (three JSONEq persistence tests), `prefs_rail_test.go` (one), and `TestBuildSnapshot_M0Shape` in `state_test.go`: prefs gain the default `notifications` object (shared `defaultNotificationsJSON` const in `prefs_test.go`).
- `server_test.go` `TestNew_RegistersLifecycleFeaturesInStartOrder`: nine lifecycle features, notify at index 1.

## Implementation Bugs (if verdict = implementation-bug)

| Bug | File | Expected (per plan) | Actual |
|-----|------|---------------------|--------|
| New routes `PUT /api/notify/presence` and `POST /api/notify/test` are in neither `CoveredRoutes()` nor `LeftOutRoutes()` | `internal/cli/routes.go` | every mounted route has a CLI command or a left-out reason (`internal/cli/guard_test.go`) | `TestEveryMountedRouteHasACommandOrAReason` fails: `Should be empty, but was [POST /api/notify/test PUT /api/notify/presence]`; `TestCoverageGuardFailsOnAnUnownedRoute` fails the same way. Fix: add both to `LeftOutRoutes()` with a reason (browser-tab-only endpoints). |

## Notes

- `make test` could not run: gatelock held exclusively by pid 2083 for 4 min (`gatelock: busy after 4m0s ... this is not a test failure`). I ran `go test -count=1 ./...` directly instead: everything passes except the two `internal/cli` tests above. `make lint`: 0 issues. `go build ./...` ok. `-race` clean on `TestNotify`.
- D5's bind, clear_rebind and the subagent-wait Stop exception are manager-level behaviours that leave state and liveness unchanged or move dead to alive; the notify layer sees only those, and `TestEventBetween_EveryStatePairAndLivenessMove` (resume rows, same-state rows) proves they yield nothing. The manager's own transitions are covered by existing `internal/session` tests.
- Real hub sockets are stood in by bare `*websocket.Conn` keys on `wsHub` for feature tests; the real `/ws?tab=` path is covered by `TestNotify_WSTabParamAttachesAndCloseForgets`.
- `notifybrowser.go` (lsof/ps browser identification) has no unit test: it shells out with no injectable run func beyond the `browserOf` seam, which tests stub. Not flagged as a defect since the seam exists at the feature level.

## Test Run Output

```
--- FAIL: TestEveryMountedRouteHasACommandOrAReason (0.02s)
    guard_test.go:74: Should be empty, but was [POST /api/notify/test PUT /api/notify/presence]
--- FAIL: TestCoverageGuardFailsOnAnUnownedRoute (0.01s)
FAIL
```

## Fix Wave: review cycle 1

**Verdict**: pass

New tests (all pass; `go build ./...`, `make test`, `make lint` green):

| File | Test | What It Tests |
|------|------|---------------|
| `internal/server/notify_test.go` | TestNotify_RestartAfterObservedChangesAgreesWithMemory (4 rows) | permission/turnFinished row then death after quiesce, then restart: no send; sessionEnded row then resume to idle while live, restart: no send; sessionEnded row then resume to working, restart idle: exactly one turnFinished |
| `internal/server/notify_test.go` | TestNotify_BrowserForLooksUpOncePerTabRetriesNilAndSkipsVanishedTabs | one lookup per tab, nil result re-looked up, found name cached, unregistered tab not created |
| `internal/server/notifybrowser_test.go` | TestBrowserFinder_Identify (8 rows) | canned lsof/ps via `browserFinder{run}`: own pid skipped, non-loopback/bad address nil, ppid walk to `X.app/Contents` gives X, six-step limit nil, lsof and ps errors nil |

Pre-fix proof: `git archive 99877fd7^` into a scratchpad copy with the new notify_test.go (browser test cut, since `browserFor`/`browserFinder` do not exist there and the file would not compile): three of the four restart rows fail (permission row dies, turnFinished row dies, sessionEnded resumes to idle); the fourth (resume to working) passes pre-fix by design, guarding against over-recording. The browser tests cannot compile pre-fix (no seam), which is the Maintainability Major 3 defect itself.
