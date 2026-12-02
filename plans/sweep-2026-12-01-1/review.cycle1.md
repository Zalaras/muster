# Review: sweep-2026-12-01-1

**Plan**: sweep-2026-12-01-1
**Verdict**: approved
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code | skipped: browser, maintainability
**Part verdicts**: code approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-01-1

**Plan**: sweep-2026-12-01-1
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 25085 words (budget 30000)

Small track (/fix batch, Shape: fix): no Protocol Contract, UI Specifications or test-specs.md; the
brief is the plan's Requirements, Proof, Edge Cases and Acceptance Criteria. Diff reviewed:
`main...HEAD` (3 production files, 2 new test files, 1 proposed ADR, generated kb files).

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 (bare connection, exit well under 5 s, code 0) | Yes — `cmd/musterd/httpstop.go` `stop` arms a 250 ms `time.AfterFunc(unusedConnGrace, s.closeFresh)` before `Shutdown`; tracker fed by `ConnState` (`newStoppableServer`) | Yes — D1 row "nothing sent" (red 5.84 s before the fix per daemon-tests.md, green in `24-D1.log`) | pass |
| REQ-2 (half a header) | Yes — same path; a partial header leaves the conn in `StateNew` | Yes — D1 row "half a request header sent" (red 5.85 s → green) | pass |
| REQ-3 (complete header keeps `shutdownTimeout`, gets its response, exit 0) | Yes — `readRequest` completing moves the conn to `StateActive`, `trackConn` deletes it, so `closeFresh` never sees it; ctx passed through unchanged | Yes — D2 pin: `PUT /api/prefs` with `Expect: 100-continue`, 100 read, SIGTERM, 1 s hold asserts not exited, body sent, `HTTP/1.1 204`, exit 0 (`25-D2.log`) | pass |
| REQ-4 (one helper for stop and restart) | Yes — `onexit.go:93` and `main.go:552` both call `httpServer.stop(...)`; `rg 'Shutdown\('` in non-test `cmd/musterd` finds only `httpstop.go:47` (the helper) and the two `srv.Shutdown` (internal server) calls | Structural (Reviewer-Verified) + E1 restart regression green | pass |
| REQ-5 (nothing changes while serving; hijacked closed by `srv.Shutdown` as today) | Yes — no `ReadHeaderTimeout`, no reaper; timer armed only inside `stop`; `StateHijacked` deletes from the tracker; `srv.Shutdown` still runs after `stop` on both paths | Yes — `TestStoppableServer_UnusedConnectionSurvivesServingPastGrace`, `TestStoppableServer_StopLeavesHijackedConnectionOpen`, `TestStoppableServer_GraceSparesConnectionThatLeftStateNew/{active,idle,hijacked,closed}` (falsified by mutation per daemon-tests.md) | pass |
| DIAG | `kb:diagram/daemon-components` (cmd/musterd component "http.Server, restart loop" — still true, `stoppableServer` embeds `*http.Server`; no new package or import edge), `kb:diagram/containers` (no wire change) | — | pass |

Edge cases: 1 → D1 row 2 (pass); 2 → D2 (pass); 3, 4, 5 untested as the plan states, with reasons
that hold on the code read; 6 amended in the plan to what was measured (stdlib drops a request whose
header completes after `Shutdown` began) and covered in-process by the tracker-rule test (pass).

## Build & Tests

E2E tests: pass (50, scoped to 6 files: auth, claude-version, embedded, masthead-update-dot, resilience, update) · Daemon tests: pass (`make test PKG='./cmd/musterd'`, ok 70.6 s; the gate line ran without `-race`, daemon-tests.md reports `go test -race -count=1 ./cmd/musterd/` ok 72 s) · Web tests: pass (3605 in 127 files) · Render tests: pass (569) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues, web-lint, render-lint, e2e-lint clean) · kb check: pass (751 records, 0 problems) · size: WARN only (3 hits, all `cmd/musterd/main.go`, pre-existing `parseFlags`/`runDaemon`/file length — review-maintainability's, skipped this cycle) — all read from `$GATES_LOG_DIR` (summary: 27 lines, 0 failed, 2 warn-only)

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D1 | `go test -count=1 -run 'TestShutdown_UnusedConnectionDoesNotHoldExit' ./cmd/musterd/` | pass (`24-D1.log`, ok 6.386 s) |
| D2 | `go test -count=1 -run 'TestShutdown_RequestInProgressStillCompletes' ./cmd/musterd/` | pass (`25-D2.log`, ok 5.840 s) |
| D3 | `make lint` | pass (deduped to the gates' lint line, `02-lint.log`: 0 issues) |
| E1 | `make e2e SPECS='e2e/update.spec.ts'` | pass (`26-E1.log`, 28 passed) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass — `kb:adr/connection-unused-connections-closed-at-stop-grace` is `proposed`, `refs: plan:sweep-2026-12-01-1`, describes what shipped (option C, 250 ms constant, both paths via `stoppableServer.stop`); no `deviation:` or `doc-delta:` lines in either log; "No doc change" holds (no feature spec or protocol sentence states a stop time; `docs/features/update/spec.md` "stops its listeners and store gracefully" still true); the `TODO.md:188` entry stays open by design (sweep batch — the loop ticks it on `main`) |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV-1 | `shutdownGracefully` and `stopForRestart` both call the one helper; no bare `httpServer.Shutdown` remains outside it (REQ-4) | pass | `onexit.go:93` `httpServer.stop(shutdownCtx)`; `main.go:552` `httpServer.stop(restartShutdownCtx)`; both parameters now typed `*stoppableServer`; the only `.Shutdown(` on the HTTP server in non-test `cmd/musterd` is `httpstop.go:47` inside `stop` |
| RV-2 | Tracker holds a conn only while in `StateNew`; nothing closes a conn before a stop begins (REQ-5) | pass | `trackConn` adds on `StateNew`, `delete`s on every other state; `time.AfterFunc` is created only in `stop`, and `defer timer.Stop()`; no `ReadHeaderTimeout`/`IdleTimeout`/reaper in `newStoppableServer` |
| RV-3 | The `shutdownTimeout` context passed to `Shutdown` is unchanged (REQ-3) | pass | Both callers still build `context.WithTimeout(context.Background(), shutdownTimeout)` (`shutdownTimeout = 10 * time.Second`, `main.go:38`) and `stop` passes `ctx` straight to `s.Shutdown(ctx)` |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — no Claude Code format knowledge in the diff |
| 2 | Terminal-output state parsing | pass — none |
| 3 | Blocking hook handler | pass — hook handling untouched; the grace only affects connections in `StateNew` during a stop |
| 4 | Bare tmux | pass — no tmux invocation added; subprocess tests reuse `spawnDaemon` (private `tmuxtest.Socket`) |
| 5 | Payload logging | pass — `stop` logs nothing; callers' existing `log.Warn().Err(err)` unchanged |
| 6 | Empty-gauge dishonesty | pass — daemon-only, no rendering |
| 7 | Session identity on `session_id` | pass — untouched |
| 8 | Settings trespass | pass — none |
| 9 | Real `claude` outside canary/probes | pass — `spawnDaemon` uses `newSleepStubClaude`; in-process tests launch nothing |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** outside the delta: `go test ./internal/cli/` fails on this branch —
   `TestEveryMountedRouteHasACommandOrAReason` and `TestCoverageGuardFailsOnAnUnownedRoute` list
   `GET /ws/global-shell`, `POST /api/global-shell`, `POST /api/open-path` as unowned routes.
   Reproduced here (`FAIL github.com/Zalaras/muster/internal/cli 1.244s`); this plan's diff touches
   nothing under `internal/` or `web/` (`git diff --stat main...HEAD -- internal/ web/` is empty), so
   it comes from `main`. The cycle gate scoped the Go suite to `./cmd/musterd` and did not see it;
   any unscoped `make test` (Final Validation, `/land`) will. For the orchestrator to carry to the
   proposed backlog — it does not block this batch.
2. **[note]** `TestStoppableServer_StopLeavesHijackedConnectionOpen` relies on `awaitClosed(bare)`
   returning only after the 250 ms grace, to show the grace fired before the hijacked conn is probed.
   If `Shutdown`'s listener close ever won the race against `Serve`'s `Accept` for `bare`, the
   kernel would reset `bare` at ~0 ms and the hijack probe would run before the grace. The window is
   a few scheduler ticks and the recorded mutation C went red (0.30 s), so in practice it guards what
   it claims; no change requested.
3. **[note]** The gate's Go line (`make test PKG='./cmd/musterd'`, `20-test.log`) shows no `-race`
   flag; the race-enabled run of this package is daemon-tests' own (72 s, ok). `stoppableServer.fresh`
   is written from server goroutines and the timer goroutine under one mutex, and `closeFresh`
   closing a conn while holding the mutex cannot deadlock (the `StateClosed` callback runs on the
   serve goroutine after `Close` returns).
4. **[note]** The ADR's Consequences says "at most one `Shutdown` poll (500 ms)"; the stdlib poll
   backs off to 500 ms plus 10 % jitter (the plan's "about 560 ms" worst case). Immaterial to the
   decision.
