# Daemon Tests: Muster plugin harness

**Plan**: muster-plugin-harness
**Verdict**: pass
**Pack**: kb: pack 37198 words (budget 30000)
**Decisions read**: none (no `plans/muster-plugin-harness/decisions/` folder)

## Summary

Tests created: 74 new test cases (subtests counted) plus 9 existing tests adapted | Passing: all | Failing: 0

`go build ./...` clean, `make test` ok on every package, `make lint` 0 issues, `go vet -tags canary ./test/canary` clean. The canary tier was not run (it launches real `claude`).

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `internal/claudecode/plugin_test.go` | TestWritePlugin_WritesEmbeddedFilesByteForByte | D1 | the three embedded files written byte for byte | pass |
| `internal/claudecode/plugin_test.go` | TestWritePlugin_LeavesOnlyTheEmbeddedFiles, TestWritePlugin_LeavesTheRestOfTheDataDirAlone | D2 | stale and extra files gone, siblings in the data dir kept | pass |
| `internal/claudecode/plugin_test.go` | TestBuildArgv_Plugin | D3, D4 | both flags with a space-bearing data dir; neither when off; with resume | pass |
| `internal/server/plugin_harness_test.go` | TestLaunchPlugin_ArgvWireRepoAndEnv | D3, D4, D5, D9, D11 | true/false/absent/null: argv, Session wire, row, repo `lastPlugin`, pane `MUSTER_DATA_DIR` | pass |
| `internal/server/plugin_harness_test.go` | TestLaunchPlugin_PaneEnvWithOtherSessionsPresent | D11 | two launches, every pane carries the data dir | pass |
| `internal/server/plugin_harness_test.go` | TestResumePlugin_FlagsFollowTheRowAcrossADaemonRestart | D6 | ended row resumed after a rebuilt manager: flags iff row true, bystander untouched | pass |
| `internal/server/plugin_harness_test.go` | TestRestartPlugin_PassesFlagsAgain | D7 | batch restart of an on and an off row | pass |
| `internal/server/plugin_harness_test.go` | TestLaunchPlugin_ResumeFormCarriesPluginAndRepoMemory | D8, D9, D27 | resume-from-list form: flags, row, repo, 500 and 400 variants | pass |
| `internal/server/plugin_harness_test.go` | TestReposPlugin_LastPluginWire; `internal/store/plugin_test.go` TestRepoLastPlugin | D9 | wire `lastPlugin` true/false; store null before any launch, both upserts | pass |
| `internal/server/launcherpastlist_test.go` | TestHandleListPastSessions_PluginPerEntry | D10 | per-entry `plugin` true, false, JSON null | pass |
| `internal/session/plugin_test.go` | TestPluginByClaudeSessionID, TestCreateSession_PluginPersistsAndReloads | D10 | newest row wins, ended rows answer, none gives null | pass |
| `internal/server/plugin_harness_test.go` | TestShellPanes_CarryTheDataDirAndNoSessionEnv, TestShellPanes_NoDataDirMeansNoEnv | D12 | session and global shell env carry the data dir, no `MUSTER_SESSION` | pass |
| `internal/cli/plugin_harness_test.go` | TestDataDirResolution | D13 | env, flag overrides env, default | pass |
| `cmd/musterd/dispatch_test.go` | TestDaemonDataDirIgnoresMusterDataDirEnv, TestAbsDataDir | D14 | daemon default never reads the env; absolute data dir | pass |
| `internal/tmux/tmux_test.go` | TestNewSession_PaneNeverInheritsDataDirFromTheClientEnvironmentButTakesTheLaunchEnv | D11, D12 | real tmux socket: leaked client env scrubbed, launch env reaches the pane, two sessions | pass |
| `internal/session/rail_unread_test.go` | TestSetUnread_FromEveryReachableState | D15 | every state x both seeds x both values: `ErrNotIdle`, nothing written or broadcast, unread-implies-idle | pass |
| `internal/server/rail_test.go` | TestHandleUnreadSession_Is204AndBroadcastsOnlyAChange | D15 | 409 `not_idle` from working, started, failed, needs_input; bystander flag untouched | pass |
| `internal/cli/plugin_harness_test.go` | TestUnreadNotIdleIsRefusedAndOffStillClears | D16 | `on` exits 1 with the daemon message, `off` exits 0 | pass |
| `internal/cli/plugin_harness_test.go` | TestThisResolvesToTheSessionEnv | D17 | `this` in single id, batch, group, order, restart, unread; note text stays literal | pass |
| `internal/cli/plugin_harness_test.go` | TestThisOutsideASessionIsAUsageError | D18 | unset or malformed env: exit 2, nothing sent | pass |
| `internal/cli/plugin_harness_test.go` | TestHelpShowsDiffShapes | D19, D20 | comment fields and example; tick key meaning and example | pass |
| `internal/cli/plugin_harness_test.go` | TestVersionNeedsNoDaemon | D21 | prints version, exit 0, no daemon | pass |
| `internal/cli/plugin_harness_test.go` | TestNoteAppend | D22 | blank-line join (note ending in no newline, one newline, or a blank line adds 2/1/0), empty/whitespace/null sets alone, stdin, combine refused | pass |
| `internal/cli/plugin_harness_test.go` | TestSessionLaunchPlugin | D23 | `plugin:true` in new and `-resume` forms, absent without the flag | pass |
| `tools/plugin-eval/plugin_test.go` | TestEveryCommandHasOnePermissionDecision (existing) | D24 | every command allowed, denied or listed, `version` included; passes in `make test` | pass |
| `test/canary/harness_plugin_test.go` | runs Q to S via `BuildArgv` and `WritePlugin` | D25 | canary argv from production's builder, no hand-appended flags; compiles under `-tags canary`, not run | vet only |
| `internal/server/plugin_harness_test.go` | TestSessionPlugin_NeverChangesAfterCreate; `internal/store/plugin_test.go` TestSessionPlugin_WrittenAtInsertOnly | D26 | turn, stop, `/clear` rebind, status post, end, resume, restart leave `plugin`; `UpdateSession` never writes it | pass |
| `internal/server/plugin_harness_test.go` | TestLaunchPlugin_MissingPluginFolderIs500AndCreatesNothing, TestResumePlugin_MissingFolderRefusesAndLeavesTheRowEnded | D27 | 500 `launch_failed`, no row, repo untouched; resume refuses, nothing spawned | pass |
| `internal/server/plugin_harness_test.go` | TestLaunchPlugin_NonBooleanIs400 | contract | `plugin must be a boolean`, nothing written | pass |

## Handoff Received

- `internal/server/launcherpastlist_test.go`: `fakeAliveLookup` gained `PluginByClaudeSessionID` (map-backed); added the D10 wire test.
- `internal/session/rail_unread_test.go` `TestSetUnread_FromEveryReachableState`: true on a non-idle state now requires `ErrNotIdle` and no change or broadcast.
- `internal/server/rail_test.go` unread table: the non-idle `true` rows now expect `409 not_idle` (added started and failed rows).
- `internal/cli/help_test.go` `TestEveryCommandRowIsWellFormed`: `version` may have empty `routes`. `internal/cli/guard_test.go` re-checked: passes unchanged.
- `test/canary/harness_plugin_test.go`: Q to S take their flags from `claudecode.BuildArgv` with `PluginDataDir` set, the plugin folder from `claudecode.WritePlugin`; the plugin copy and hand-appended flags are gone.
- Also broken by the migration: `internal/store/migrate_test.go` and `store_test.go` counts 22 to 23.
- Test helpers: `fakeTmux` records env of `NewSession`/`NewNamedSession`; `restartHarness.launchBoundPlugin`.
- Wire-shaped server fixtures (`sessionwire_test.go` etc.) needed no change; `make test` passes.

## Notes

- Not run here: `make e2e` and the canary; E1, E2, E6 carry the real argv and tmux pane env end to end.
- The null `lastPlugin` is proven at the store (raw row without the column), since the server tests cannot insert a null row.
- `internal/claudecode`'s `docs`: `test/canary/plugin_test.go` line 97's assertion message still says "Muster no longer needs to pass it again"; untouched, not wrong.
- `kb:adr/canary-plugin-runs-pass-the-flags-before-production-does` now describes a state that no longer holds (the canary no longer appends flags itself); doc-reconcile's.
- Pre-existing `scanInterrupt unused` did not appear in `make lint` (tests use it).

## Review cycle 1 fix wave

- `hasPluginFlags` now takes the layout from `claudecode.PluginDir` / `PluginSettingsPath` (review correctness Minor 2).
- `TestNoteAppend` (D22) asserts the note-append-separator decision: `\n\n` after a note with no trailing newline, `\n` after one ending in one newline, nothing after one ending in a blank line, stdin form too.
- Impl Fix Attempt behaviour already pinned, no new tests: `decodePlugin` 400 on a non-boolean for launch and resume (`TestLaunchPlugin_NonBooleanIs400`, resume subtest in `TestLaunchPlugin_ResumeFormCarriesPluginAndRepoMemory`), `msgPluginMissing` 500 (`TestLaunchPlugin_MissingPluginFolderIs500AndCreatesNothing`, resume variant), `runVersion` via `c.io.Version` (`TestVersionNeedsNoDaemon`); `parseList` is exercised through `numbers`/`sessionIDs` by the existing CLI command tests.
- `go build ./...`, `go test ./internal/...` all ok, `golangci-lint run` 0 issues.

## Test Run Output

```
make test: every package ok (cmd/musterd 92s, internal/server 155s, internal/session 58s, internal/store 24s, internal/tmux 44s, tools/plugin-eval ok)
make lint: 0 issues
```
