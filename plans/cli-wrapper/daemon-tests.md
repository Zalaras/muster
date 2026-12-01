# Daemon Tests: cli-wrapper

**Plan**: cli-wrapper
**Verdict**: pass
**Pack**: kb: pack 10867 words (budget 30000)

## Summary

Tests created: 8 top-level groups in `internal/cli` plus 5 in `cmd/musterd` (about 130 subtests) | Passing: all | Failing: 0

`go build ./...`, `make test` (no failure lines) and `make lint` (0 issues) are green.

## Tests

| File | Test Name | What It Tests | Status |
|------|-----------|---------------|--------|
| `internal/cli/commands_test.go` | TestCommandTable/* | D10, D11: a row per command form sends exactly its method, path, query, body and the port-named cookie; prints its Output kind; `-json` prints the daemon body unchanged | pass |
| `internal/cli/errors_test.go` | TestRealAuthGuardAcceptsTheClientCookie | D3: against a real `server.New` handler the cookie is accepted; a wrong token is refused with the daemon's message | pass |
| `internal/cli/errors_test.go` | TestCookieNameFollowsThePort, TestTwoDaemonsGetTheirOwnCookie | D3, edge 10 | pass |
| `internal/cli/errors_test.go` | TestUnreachableDaemon | D4: missing / unreadable tokens.json and refused connection, exit 3, own messages | pass |
| `internal/cli/errors_test.go` | TestRefusedRequestPrintsTheDaemonsMessage | D5: 400, 401, 404, 409 envelope message on stderr, exit 1 | pass |
| `internal/cli/errors_test.go` | TestNonEnvelopeAnswerGetsTheVersionHint | D6 | pass |
| `internal/cli/errors_test.go` | TestBatchFailedDecidesTheExitCode | D7 incl. nested `sessions.failed` | pass |
| `internal/cli/errors_test.go` | TestNoCommandOutputHoldsEitherToken | D15: success, each error status, `-json`, unreachable | pass |
| `internal/cli/usage_test.go` | TestUsageErrorsExit2WithOneLineAndNoRequest | REQ-5, INV-3 shaping rejections: one line, exit 2, no request | pass |
| `internal/cli/usage_test.go` | TestClientValidatesNothingTheDaemonValidates | INV-3, REQ-9: odd model/mode/effort/scope sent as typed | pass |
| `internal/cli/usage_test.go` | TestRelativeLaunchDirectoryIsSentAbsolute, TestTextSources | D12, D8 (arg, `-file`, stdin; leading dash, newlines) | pass |
| `internal/cli/usage_test.go` | TestTerminalNewWithRefusedName, TestSpawnRefusedSendsNoNameRequest | D9 | pass |
| `internal/cli/usage_test.go` | TestParseArgs, TestIsCommandWord | parser | pass |
| `internal/cli/help_test.go` | TestOverallHelp..., TestGroupWord..., TestEveryCommandHelpTwoWays... | D13, D21 with no data dir | pass |
| `internal/cli/guard_test.go` | TestEveryMountedRouteHasACommandOrAReason, TestCoverageGuardFailsOnAnUnownedRoute, TestNoStaleRoute... | D14, INV-4 over every mounted route read from `internal/server/*.go` | pass |
| `internal/cli/guard_test.go` | TestACommandLeavesTheDataDirUntouched | D16, INV-1 | pass |
| `cmd/musterd/dispatch_test.go` | TestRunDispatches..., TestRunWithAFlagThenACommand..., TestRunHelpWordNeedsNoDaemon, TestFlagsOnlyStillReachTheDaemonPath, TestUsageTextMentionsCommands | D1, D2: no data dir created, exit codes 2/3, `-h` mentions commands | pass |

## Handoff Received

None needed: the impl log named no sanctioned-broken test files.

## Notes

- INV-1 "no tmux command is run" is held structurally by D19 (the client imports no tmux package); no runtime assertion.
- `usage` and `prefs` are both a command and a group word, so the group-listing test skips them; `help usage` is covered by the every-command help test.
- No `dupl` repetition kept on purpose.

## Test Run Output

```
go build ./...   exit 0
make test        every package ok
make lint        0 issues.
```

## Fix Attempt 1 (review cycle 1)

**Verdict**: pass

**Handoff repaired**: `internal/cli/errors_test.go` and `helpers_test.go` now use `clientauth.TokensFileName` / `clientauth.CookieName` (wave-1 undefined-symbol errors gone).

**Review issues**
- Correctness Minor 1 (D6 / malformed tokens unchecked): `TestNoTokenInNonEnvelopeAnswers` (404 bodies: html, one echoing both tokens, json without error, empty message; two commands, with and without `-json`) and `TestNoTokenInMalformedTokensFiles` (dashboardUrl carrying the token but no host / no scheme / unparseable, no uiToken, non-JSON and truncated JSON holding both tokens) assert neither token in stdout or stderr, plus the exit code.
- Correctness Minor 2 (non-literal mounts escape): `scanMounts` in `guard_test.go` reports every `mux.Handle`/`HandleFunc` call in `internal/server/*.go` whose pattern is not a `"METHOD /…"` literal, excepting the `"/"` static mount and `ingest.go`; `mountedRoutes` asserts none. `TestScanFlagsAMountItCannotRead` shows the regexes flag `mux.Handle("GET "+base+"/x", h)` and `mux.HandleFunc(pattern, h)`.

**New cover for this cycle's impl fixes**
- `internal/clientauth/clientauth_test.go`: `TestCookieName` (port, IPv6, no port, trailing colon, empty), `TestTokensFileKeys` (file name, JSON keys dashboardUrl/uiToken/ingestToken, round trip).
- `TestExitErrorKeepsItsCause`: missing file is `fs.ErrNotExist`; mode-0 file is `fs.ErrPermission`, not "never run" (skips if root); malformed file yields `*json.SyntaxError`; constructors keep code and `errors.Is` cause and print it; bare `exitError` prints nothing.

**Run**: `go build ./...` ok; `make test` all ok; `make lint` 0 issues.

## Fix Attempt 2 (review cycle 2)

**Verdict**: pass

Correctness Minor 2: the subtest `TestExitErrorKeepsItsCause/unreadable tokens file is not reported as never run` now asserts `NotContains(stderr, "has not run")`, `NotContains(err.Error(), "has not run")` and that stderr says `cannot read tokens.json in <dir>`. The missing-file case stays pinned to "has not run" (same test, `missing tokens file`, and `TestUnreachableDaemon/no tokens file names the data dir`). `go test -race ./internal/cli` ok; `make lint` 0 issues.
