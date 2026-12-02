# Review: sweep-2026-12-01-1

**Plan**: sweep-2026-12-01-1
**Verdict**: approved
**Cycle**: 2
**Gates**: 0 failed
**Parts**: code | skipped: browser, maintainability
**Part verdicts**: code approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-01-1

**Plan**: sweep-2026-12-01-1
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 25457 words (budget 30000)

Delta re-review. Change under review: `git diff 9cdd6b6a..HEAD` (review_commits[1]). Production code
in that diff is one file, `internal/cli/routes.go` (+3 lines, commit `c3b2459d`). The rest is docs
and pipeline state: the merge of `main` (`069e04d9`, which brings only
`plans/sweep-2026-12-01/research/e1.md`), the stop-grace ADR flipped to `accepted` with its
Consequences reworded, the retro lesson `kb:lesson/sweep-ran-on-a-main-two-lands-left-red`,
`batch-result.json`, the plan amendment adding REQ-6 and D4 (`a954e09e`), the cycle-1 review
archive, and regenerated kb indexes. Small track (Shape: fix), so there is no Protocol Contract, no
UI Specifications and no test-specs.md.

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 – REQ-5 | Unchanged since cycle 1 (no file under `cmd/` in the delta) | D1, D2 and E1 re-ran green this cycle | pass (cycle 1 ruling stands) |
| REQ-6 (three left-out reasons; no command added; no existing entry changed) | Yes. `internal/cli/routes.go:28-30` adds `GET /ws/global-shell`, `POST /api/global-shell` and `POST /api/open-path` to `LeftOutRoutes()`. The diff is three added lines and nothing else, and `commands()` is not touched. All three patterns are mounted exactly as written (`internal/server/globalterminal.go:31-32`, `internal/server/openpath.go:64`) | Yes. `TestEveryMountedRouteHasACommandOrAReason` and `TestCoverageGuardFailsOnAnUnownedRoute` were red before (output pasted in the plan's Findings) and are green now (`17-D4.log`). The pin `TestNoStaleRouteInTheTableOrTheLeftOutList` (each entry is mounted, its reason is not empty, and no command also covers it) runs in the same package and is green | pass |
| DIAG | `kb for internal/cli/routes.go` names `kb:diagram/daemon-components`. The delta adds no package and no import edge, so it still holds. For REQ-1 – REQ-5, `cmd/musterd` is not in the delta (cycle 1 ruling) | — | pass |

Edge case 7 (a left-out entry naming an unmounted route) is covered by D4 through the stale-route
pin: pass.

## Build & Tests

E2E tests: pass (50, scoped to 6 files: auth, claude-version, embedded, masthead-update-dot, resilience, update) · Daemon tests: pass (`make test PKG='./cmd/musterd ./internal/cli'`, `11-test.log`: musterd ok 71.97 s, cli ok 1.44 s; this gate line does not use `-race`) · Web tests: pass (proven against this tree, reused) · Render tests: pass · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues, plus web-lint, render-lint and e2e-lint) · kb check: pass (`04-kb-check.log`, 752 records, 0 problems) · size: WARN only (3 hits, all in `cmd/musterd/main.go`, which pre-date this plan and are outside the delta). All results come from `$GATES_LOG_DIR` (summary: 28 lines, 0 failed, 2 warn-only).

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D1 | `go test -count=1 -run 'TestShutdown_UnusedConnectionDoesNotHoldExit' ./cmd/musterd/` | pass (`15-D1.log`, ok 5.067 s) |
| D2 | `go test -count=1 -run 'TestShutdown_RequestInProgressStillCompletes' ./cmd/musterd/` | pass (`16-D2.log`, ok 4.782 s) |
| D3 | `make lint` | pass (deduped to the gates' lint line: 0 issues) |
| D4 | `go test -count=1 ./internal/cli/` | pass (`17-D4.log`, ok 1.726 s) |
| E1 | `make e2e SPECS='e2e/update.spec.ts'` | pass (`18-E1.log`, 28 passed) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. The plan's "No doc change" holds for REQ-6. `docs/features/cli/spec.md:22` ("Every dashboard API route has a command or a named reason it has none (`internal/cli/routes.go`)") is now true where it was false on `main`, `:31` ("The client does not attach to a terminal") stays true, and the spec names no route. `kb:adr/cli-every-ui-route-has-a-command-or-a-reason` is followed: a left-out entry for each new route. The daemon log has no `deviation:` or `doc-delta:` line ("Decisions: none"). The stop-grace ADR's reworded Consequences ("about 560 ms with jitter") now matches the measured worst case. The TODO tick is left to the sweep loop on `main` by design |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV-1 | `shutdownGracefully` and `stopForRestart` both call the one helper (REQ-4) | pass | Not in the delta. Cycle 1 evidence stands (`onexit.go:93`, `main.go:552`) |
| RV-2 | Tracker holds a conn only in `StateNew`; nothing closes a conn before a stop (REQ-5) | pass | Not in the delta. Cycle 1 evidence stands |
| RV-3 | `shutdownTimeout` context unchanged (REQ-3) | pass | Not in the delta. Cycle 1 evidence stands |
| RV-4 | The three new left-out reasons say what Findings records, and no CLI command was added (REQ-6) | pass | `GET /ws/global-shell` → "attaching a live terminal is held for later", the same wording as the two terminal sockets, as the plan asks. `POST /api/global-shell` → "opening the global terminal waits for the work that lets a client drive a terminal", which is the plan's "a command comes later with the work that lets a client drive a terminal" tightened, a change the plan allows. `POST /api/open-path` → "serves a terminal link's click; a shell runs open", the plan's wording. `git diff 9cdd6b6a..HEAD -- internal/cli` shows only these three lines; `commands()` is untouched, and the pin's `NotContains(CoveredRoutes(), r)` holds for all three |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass. Three string literals; no Claude Code format knowledge |
| 2 | Terminal-output state parsing | pass. None |
| 3 | Blocking hook handler | pass. Hook path untouched |
| 4 | Bare tmux | pass. No tmux invocation in the delta |
| 5 | Payload logging | pass. No logging in the delta |
| 6 | Empty-gauge dishonesty | pass. No rendering in the delta |
| 7 | Session identity on `session_id` | pass. Untouched |
| 8 | Settings trespass | pass. None |
| 9 | Real `claude` outside canary/probes | pass. D4 runs no `claude`; the guard tests scan source |

## Delta (delta re-review only)

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| (none) Cycle 1 had no Critical or Major | — | — | — |
| cycle-1 note 1 "outside the delta: `go test ./internal/cli/` fails on this branch" (`[note]`, recorded for context; not a by-id item) | resolved by REQ-6 | `c3b2459d` | diff read (3 added map entries, nothing else). `17-D4.log` ok, and `11-test.log` cli ok. Routes confirmed mounted at `globalterminal.go:31-32` and `openpath.go:64` |

No `counter:` or `refute:` was carried in the prompt.

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** `$GATES_LOG_DIR` holds logs from two gate runs. A first run (05:23:41–05:24:24) wrote
   `12-kb-check.log`, which shows `kb check: 1 problem(s)`: the lesson's ref
   `plans/sweep-2026-12-01-1/review.md` no longer existed after the archive rename. Commit
   `59ebdf5a` (05:24:43) repointed that ref to `review.cycle1.md`, which exists. The second run,
   which the summary reports, wrote `04-kb-check.log` at 05:25:01 with 0 problems. The red log is
   stale and does not mean a gate failed. Clearing the log dir between runs would avoid the
   confusion.
2. **[note]** The cycle gate ran `./internal/cli` without `-race`, and Final Validation's
   `make test-race` is the binding run for that package. The change is a map literal and adds no
   concurrency, so no difference is expected.
3. **[note]** `batch-result.json`'s landing subject is still
   `fix(connection): stop musterd without a five-second wait on an unused connection`. Once the
   squash also carries the `cli` repair, the orchestrator may want the subject or body to mention
   it. This is not a defect.
4. **[note]** The stop-grace ADR was flipped to `accepted` (`7573ea03`) at the first Completion
   attempt, before the batch had landed. It still describes what shipped. Whether a re-opened batch
   should revert it to `proposed` is a pipeline question for the orchestrator.
