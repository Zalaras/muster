# Daemon Tests: Global terminal and terminal links

**Plan**: global-terminal
**Verdict**: pass
**Pack**: kb: pack 25520 words (budget 30000)

## Summary

Tests created: 38 (subtests included) | Passing: all | Failing: 0

## Tests

| File | Test Name | What It Tests | Status |
|------|-----------|---------------|--------|
| `internal/tmux/globalshell_test.go` | TestIsGlobalShellSessionName_Table | global name vs terminal/claude/near-miss names | pass |
| same | TestClearPane_CommandSequence | cancel copy-mode (if in mode), Ctrl-L before clear-history | pass |
| same | TestClearPane_ErrorsPropagateAndStopTheSequence | failure at each step stops later steps | pass |
| same | TestClearPane_CancelledDuringRedrawWaitSkipsClearHistory | ctx cancel never drops history early | pass |
| same | TestClearPane_RealTmux_DropsOnlyTheTargetsHistory | real tmux, 2 sessions: target history 0, neighbour kept | pass |
| `internal/server/globalshell_test.go` | TestHandleGlobalShellEnsure_SpawnsOnceThenIsIdempotent | created true then false, global name only | pass |
| same | TestHandleGlobalShellEnsure_ConcurrentCallsSpawnOne | 8 concurrent POSTs, one spawn | pass |
| same | TestHandleGlobalShellEnsure_ErrorTable | 401, 500 shell_spawn_failed (no tmux detail leaked), 409 directory_missing | pass |
| same | TestHandleGlobalShellAttach_NeverSpawns | 409 no_shell, no spawn | pass |
| same | TestHandleGlobalShellAttach_FramesReachTheGlobalTarget | scroll and clear frames address global session; clear resets copy-mode bookkeeping | pass |
| same | TestHandleGlobalShellAttach_TakeoverSupersedesOnlyItself | second global client supersedes first; session terminal and new global untouched | pass |
| same | TestHandleShellTerminal_ClearFrameCallsClearPane | clear frame on session terminal, error non-fatal | pass |
| `internal/server/openpath_test.go` | TestHandleOpenPath_ClassifiesByTarget | open vs reveal: ext (case), exec bit, .app dir, symlinks, dirs | pass |
| same | TestHandleOpenPath_ExpandsTilde | `~`, `~/x`, default command `open` | pass |
| same | TestHandleOpenPath_ErrorTable | 400s, 404, 500 with fixed message, nothing run on 4xx | pass |
| same | TestHandleOpenPath_RequiresCookie | 401 | pass |
| `internal/server/update_test.go` | TestHandleRestartImpact_GlobalShellIsReportedApartFromShells | globalShell iff global session exists, crossed with terminals; never in `shells` | pass |
| `internal/session/globalshell_test.go` | TestReconcile_GlobalShellIsKilledWithoutRaisingTheWatermark | killed+counted, no watermark, not unknown, crossed with other sessions | pass |
| same | TestShellNamesAndCountIncludeTheGlobalShell | ShellNames/ShellCount/KillAllShells include global, spare claude/other | pass |

## Handoff Received

- `internal/server/shellscroll_test.go`: `fakeScroller` gained `ClearPane` (records targets, `clearErr`) and a `clears()` accessor.
- `internal/server/update_test.go`: empty case asserts `globalShell` false; new cross-table test for `globalShell`.
- `reconcile_shell_test.go` / `manager_test.go`: untouched; new D5/D7 tests live in `internal/session/globalshell_test.go`.

## Notes

- Observation (not a defect): `terminalRegistry.Watched(0)` is true while a global socket is open, since the global key has sessionID 0. No session has id 0, so it is harmless; I did not assert on it.
- `make test` could not run: gatelock held exclusive by another pid (44688) for the 4m wait ("not a test failure"). Ran `go test -race ./internal/... ./cmd/...` directly: all ok. `make lint`: 0 issues.
- Open-path ordering of exec-bit on a directory and `ClearPane` real-pane Ctrl-L redraw with zsh are E2E (E11) territory; the real-tmux test uses `sh` (no redraw).

## Fix Attempt 1 (review cycle 1)

_Written by the orchestrator from commit f567f2a9 and daemon-tests' report: the agent left this log unrecorded (cycle 2 code Minor 2)._

| File | Test Name | What It Tests | Status |
|------|-----------|---------------|--------|
| `internal/server/terminal_test.go` | TestHandleTerminal_ClearFrameIsIgnoredNotFatalAndNeverClearsClaudeHistory | `{"type":"clear"}` on `/ws/terminal/{id}`: socket stays open (echo marker streams back) and real-tmux `#{history_size}` stays non-zero after `seq 1 300` — stands in for "no ClearPane call", since the Claude feature has no scroller (code cycle-1 Minor 1) | pass |
| `internal/server/openpath_test.go` | TestHandleOpenPath_ClassifiesByTarget (6 new rows) | `.jar`, `.fileloc`, `.inetloc` reveal; `X.JAR`, `x.InetLoc` reveal (case); `x.jars` opens (near-miss) — user decision reveal-launchers | pass |
| `internal/tmux/musternames_test.go` (new) | IsMusterShellName table | session terminals and the global terminal are Muster shells; Claude pane, malformed and empty names are not | pass |
| same | TestServerOptions_TerminalFeaturesIncludeHyperlinks | real tmux, private socket, pty client `TERM=xterm-256color`: `#{client_termfeatures}` has `hyperlinks` and `RGB` | pass |
| `internal/session/reconcile_shell_test.go` | classifyTmuxNames global name | global terminal name lands in `shellNames` without raising the watermark | pass |
| `internal/server/globalterminal_test.go` | (renamed from `globalshell_test.go`, tests unchanged) | follows the handler rename | pass |

`TestHandleOpenPath_ErrorTable` already pins the error table the `openPath` refactor had to keep, and `TestShellNamesAndCountIncludeTheGlobalShell` already reaches `ShellNames` through the new predicate; both unchanged. `make test` could not get the gate lock (held by another worktree); `go test ./internal/server ./internal/session ./internal/tmux -count=1` passed, and the wave-2 gate's `make test` later passed on the tree.

## Test Run Output

```
go test -race ./internal/... ./cmd/... -count=1  -> all packages ok
make lint -> 0 issues
```
