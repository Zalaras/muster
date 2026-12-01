# Minor check: global-terminal

Agent-tagged Minors, each read against the diff since the review that raised it. Cycle 1's
maintainability Minors are checked here because cycle 2 skipped review-maintainability (its
cycle-1 part carried no Critical or agent-tagged Major); the other cycle-1 Minors were
re-measured by cycle 2's delta re-review.

## Cycle 1 (review_commits[1] = c3d31273)

| Minor | Commit | Satisfied how |
|---|---|---|
| code Minor 1 `[daemon-tests]` `internal/server/terminal_test.go:applyResizeFrame:clear on claude socket untested` | f567f2a9 | `TestHandleTerminal_ClearFrameIsIgnoredNotFatalAndNeverClearsClaudeHistory` sends `clear` on `/ws/terminal/{id}`, asserts the socket stays open and real-tmux history survives; confirmed by cycle-2 review-work |
| browser Minor 1 `[web-impl]` `web/src/features/globalterminal.ts:ended overlay click:focus not restored` | 4b8377c2 | `onEndedClick` sets `pendingFocus` before starting the shell; re-measured in cycle-2 browser review (focus in the xterm, typing reaches the fresh shell); new E4 test 8577c02c goes red when reverted |
| maintainability Minor 1 `[daemon-impl]` `internal/server/openpath.go:handleOpenPath:domain logic in handler` | b16b9134 | `handleOpenPath` now decodes, makes one `f.openPath(ctx, req.Path)` call and maps `errInvalidOpenPath` / `fs.ErrNotExist` / other to 400 / 404 / 500; expand, classify and run sit in `openPath` |
| maintainability Minor 2 `[daemon-impl]` `internal/session/actions.go:ShellNames:shell predicate ORed twice` | b16b9134 | `tmux.IsMusterShellName` (`internal/tmux/tmux.go:308`) is the one predicate; `actions.go:216` and `reconcile.go:138` both ask it; only `update.go:241` uses the split predicate, to tell the two apart |
| maintainability Minor 3 `[web-impl]` `web/src/terminal/pane.ts:installLinks:diverges from dropwire shape` | 4b8377c2 | took the "state a reason that holds" route: `web-implementation.md` Decisions says links/copy need the private xterm `Terminal` instance (loadAddon, registerLinkProvider, getSelection) and exposing it is worse |
| maintainability Minor 4 `[daemon-impl]` `internal/server/globalshell.go:globalShellFeature:name differs from feature` | b16b9134, f567f2a9 | handler renamed to `internal/server/globalterminal.go` / `globalTerminalFeature`; test file renamed with it; feature glob updated (6d230998) |
| maintainability Minor 5 `[daemon-impl]` `internal/tmux/tmux.go:ClearPane:size warning without reason` | this commit | the reason was never logged by the agent; the orchestrator wrote it into `daemon-implementation.md` Fix Attempt 1 from daemon-impl's report (`ClearPane` and the name helpers belong beside `ScrollCopyMode`/`CancelCopyMode` on the one `Client`) and corrected the false "size-warn printed nothing" line — a plan-log Minor, orchestrator's by the exception |

## Cycle 2 (review_commits[2] = a2a18855)

| Minor | Commit | Satisfied how |
|---|---|---|
| code Minor 1 `[daemon-impl]` daemon log says "Fix Attempt: None", stale `design:` names, no `hyperlinks` reason | this commit | plan-log wording, orchestrator's by the exception: `daemon-implementation.md` gains `## Fix Attempt 1 (review cycle 1)` from b16b9134, the `design:` line names `globalTerminalFeature`/`globalterminal.go`, and the `hyperlinks` line states its tmux 3.4 dependency and the user decision |
| code Minor 2 `[daemon-tests]` daemon-tests log omits cycle 1's tests and the rename | this commit | plan-log wording, orchestrator's by the exception: `daemon-tests.md` gains `## Fix Attempt 1 (review cycle 1)` listing the four new tests, the six open-path rows and the rename, from f567f2a9 |
