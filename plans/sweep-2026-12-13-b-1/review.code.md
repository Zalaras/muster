# Correctness review: sweep-2026-12-13-b-1

**Plan**: sweep-2026-12-13-b-1
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 54316 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes. `clientauth.WriteTokens` writes through `atomicfile.Write` (temp file, chmod, fsync, rename) at `internal/clientauth/clientauth.go:55`. An identical rewrite returns early and does not write at all, so a reader always gets one whole version | Yes. `TestWriteTokens_ReplacesTheFileRatherThanRewritingIt` checks the inode changes; `TestWriteTokens_ReaderNeverSeesAPartWrittenFile` does 20 000 reads against a writer. Red-first evidence is in daemon-tests.md: `Should be zero, but was 1134` | pass |
| REQ-2 | Yes. `os.Chmod(path, 0o600)` runs after `atomicfile.Write`, so it also covers the identical-content early return (`clientauth.go:58`) | Yes. `TestWriteTokens_ForcesMode0600OnIdenticalRewrite` | pass |
| REQ-3 | Yes. `DefaultDataDir`, `WriteTokens` and `ReadTokens` are in `clientauth`. The daemon calls them at `main.go:160` and `main.go:438`; the client at `call.go:52` and `client.go:30`. `writeTokensFile` and `cli.DefaultDataDir` are gone, and the only `filepath.Join(…TokensFileName)` calls are in `clientauth` | Yes. The `TestReadTokens` table covers valid, missing, unreadable, not JSON, empty and no uiToken; D5 and D6 are green | pass |
| REQ-4 | Yes. `locate` maps `fs.ErrNotExist`, then `*NotTokensFileError` (wrapping `.Err`), then any other error, onto the same three format strings. Message 4 is `… is not a Muster tokens file: %w` with `errNoUIToken` = `"no uiToken"`, which gives the same bytes as before | Partly. D2 pins messages 1–3 and their causes. No test asserts message 4's text (Minor 2) | pass |
| REQ-5 | Yes. `clientauth.SessionEnvVar` is declared beside `DataDirEnvVar`. It is used by the tmux scrub (`tmux.go:795`), the wrapper body (`settings.go:357`), `launchEnv` (`launcher.go:228`), `sessionID` (`call.go:176-180`) and plugin-eval (`run.go:290,292`; `world.go:223,284,285,335`). The `cli → claudecode` import is gone | Yes. D3 and D4 guards are green; D7 and D8 are green | pass (one prompt-string spelling remains, Minor 1) |

## Build & Tests

E2E tests: pass (172 passed, scoped to 25 spec files) · Daemon tests: pass (13 packages ok; the gate command has no `-race`) · Web tests: pass (3656 tests in 126 files) · Render tests: pass (675) · Daemon build: pass · Web build: pass · Lint: pass (`golangci-lint run` reports 0 issues) — all read from $GATES_LOG_DIR (`gates-sweep-2026-12-13-b-1-c1`, 0 failed lines)

Other gate lines (all pass): renderfix-tag, render-lint, web-lint, contrast (0 failures in 3 themes), features-inventory, versions, e2e-honest, kb-check (0 problems), e2e-lint, features-scope, comments, comment-ledger (1 block, kept), behind-main, criteria, doc-checks, suite-docs, render-fixtures (144 scenarios up to date). `size` and `e2e-level` are WARN-only and belong to review-maintainability.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D1 | `go test -count=1 -run 'Tokens' ./internal/clientauth/ ./cmd/musterd/` | pass (`ok internal/clientauth`; `cmd/musterd [no tests to run]`, see Note 2) |
| D2 | `go test -count=1 ./internal/cli/` | pass |
| D3 | `go test -count=1 -run 'TestNewSession_PaneNeverInheritsMusterVariablesFromTheClientEnvironment' ./internal/tmux/` | pass |
| D4 | `go test -count=1 -run 'TestWriteWrapperScripts' ./internal/claudecode/` | pass |
| D5 | `! rg -n 'func DefaultDataDir\|filepath\.Join\([^)]*TokensFileName' …` | pass (no output) |
| D6 | `! rg -n 'tokensFileShape' --type go internal cmd` | pass (no output) |
| D7 | `! rg -n '"MUSTER_SESSION"' …` | pass (no output) |
| D8 | `! rg -n 'MusterSessionEnvVar' --type go internal cmd tools test` | pass (no output) |
| D9 | `make lint` | pass (deduplicated to the gates' lint line, 0 issues) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. This is a sweep batch, so the `TODO.md` tick is left to the loop. The logs have no `deviation:` or `doc-delta:` line, so no ADR is owed. I checked every Doc Delta diagram claim against `go list` imports: `clientauth` imports `atomicfile`; `claudecode` imports `clientauth`; `cli` now imports only `clientauth` internally; `tmux` and `server` take both variable names from `clientauth`; `cmd` still uses `cli` for `IsCommandWord`, `Run` and `ExitUsage` |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | `cli.locate`'s four messages read exactly as before, and `ReadTokens` carries no user-facing wording of its own that the client then repeats | pass | I compared `git show 8d587eed:internal/cli/client.go` with the current `client.go:30-39`. The format strings are byte-identical. Message 4 used to be a literal `: no uiToken` and is now `: %w` over `errNoUIToken` (`"no uiToken"`), which gives the same text. `NotTokensFileError.Error()` returns only the cause, and `locate` wraps `notTokens.Err` rather than the wrapper, so the client's sentence is never doubled. The owner supplies one piece of text: the cause word "no uiToken", playing the same role as the JSON error's text |
| RV2 | `internal/clientauth` stays a leaf: it imports `internal/atomicfile` and nothing else internal | pass | `go list -f '{{join .Imports …}}' ./internal/clientauth` shows only `internal/atomicfile` as an internal import, and `atomicfile` imports only the standard library |
| RV3 | Black-box wire assertions that spell the name literally are unchanged | pass | `git diff 8d587eed..HEAD --stat` over `internal/tmux/tmux_test.go`, `internal/claudecode/settings_test.go`, `internal/cli/plugin_harness_test.go` and `test/canary/harness_test.go` is empty. The files still hold 3, 4, 1 and 20 `MUSTER_SESSION` literals |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass. `MUSTER_SESSION` is a Muster name, not a Claude Code format fact, so moving it out of `internal/claudecode` narrows that package without weakening it. `clientauth` gains no Claude Code knowledge |
| 2 | No terminal-output state parsing | pass (nothing touched) |
| 3 | Non-blocking hook handler / ≤2 s timeouts | pass (the wrapper body changed only in where the variable name comes from) |
| 4 | tmux via `-L muster`; no `resize-pane` sizing | pass. The scrub's semantics are unchanged (`tmux.go:795`) |
| 5 | No payload logging | pass |
| 6 | Empty-gauge honesty | n/a (no web change) |
| 7 | Identity on tmux target | pass (nothing touched) |
| 8 | No settings trespass / `CLAUDE_CONFIG_DIR` | pass. `DefaultDataDir` is the same `~/Library/Application Support/Muster`; plugin-eval still strips `CLAUDE_CONFIG_DIR` |
| 9 | No real `claude` outside canary/probes | pass. This plan adds no new invocation; `tools/plugin-eval`'s existing one changed only in the variable name |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[daemon-impl]** `tools/plugin-eval/run.go:29` `exploreHint` still spells the variable name by hand: "This session's id is in the MUSTER_SESSION environment variable." That string is a functional prompt telling the model which variable to read. REQ-5 says `tools/plugin-eval` uses `clientauth.SessionEnvVar` and that no other non-test Go file spells the name. D7 does not catch this line because its regex matches only the quoted literal `"MUSTER_SESSION"`. A fix must build the hint from `clientauth.SessionEnvVar`; a constant concatenation keeps it a `const`. `report.go:131` is report prose describing the hint and may stay.
   id: tools/plugin-eval/run.go:exploreHint:session name hand-spelled | confidence: 70
2. **[daemon-tests]** REQ-4's fourth message, "… is not a Muster tokens file: no uiToken", is not asserted by any test. Its text now comes from `clientauth.errNoUIToken` in another package, so a change to that string would silently change the client's message. D2's `TestExitErrorKeepsItsCause` pins messages 1–3 by text. `TestNoTokenInMalformedTokensFiles` feeds a no-uiToken file but checks only the exit code and that no token leaks. `TestReadTokens` pins the sentinel's identity, not the rendered message. A fix adds one subtest to `TestExitErrorKeepsItsCause` (`internal/cli/errors_test.go`) asserting that stderr contains `not a Muster tokens file: no uiToken` for a file without `uiToken`.
   id: internal/cli/errors_test.go:TestExitErrorKeepsItsCause:no-uiToken message unpinned | confidence: 85

### Notes

1. **[note]** Outside the diff: `tools/runs/env.go:91` builds the default data dir by hand (`~/Library/Application Support/Muster/muster.db`) to mirror `orch-state.py`. REQ-3 is limited to "production packages", and `tools/runs` releases nothing, so the plan's claim still holds. It is still a second spelling of the default data dir that could call `clientauth.DefaultDataDir()`. Candidate for the proposed backlog.
2. **[note]** D1's `./cmd/musterd/` half matches no test now: it prints `[no tests to run]` and exits 0. The plan itself moves the red-first tokens tests out of `cmd/musterd`, so `internal/clientauth` carries the whole check. That half of the check line is vacuous but harmless.
3. **[note]** `TestReadTokens` asserts the no-uiToken case by the unexported `errNoUIToken` sentinel, from inside the package. That is fine, but it means the sentinel's text is pinned nowhere (see Minor 2).
