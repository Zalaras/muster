# Daemon Tests: sweep-2026-12-13-b-1

**Plan**: sweep-2026-12-13-b-1
**Verdict**: pass
**Pack**: kb: pack 22329 words (budget 30000)

## Summary

Tests created: 6 new test functions in `internal/clientauth/clientauth_test.go` (one a 6-row table) | Passing: all | Failing: 0

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `internal/clientauth/clientauth_test.go` | TestWriteTokens_ReplacesTheFileRatherThanRewritingIt | D1 | second write replaces the inode (re-homed, assertion unchanged) | pass |
| `internal/clientauth/clientauth_test.go` | TestWriteTokens_ReaderNeverSeesAPartWrittenFile | D1 | 20 000 concurrent `ReadTokens` against an alternating writer all return one of the two tokens (re-homed, assertion unchanged) | pass |
| `internal/clientauth/clientauth_test.go` | TestWriteTokens_ForcesMode0600OnIdenticalRewrite | D1 | write, chmod 0644, identical write, mode is 0600 | pass |
| `internal/clientauth/clientauth_test.go` | TestReadTokens | D2, D6 | valid round-trip; missing (`fs.ErrNotExist`); unreadable (raw read error, not `NotTokensFileError`); not JSON and empty (`NotTokensFileError` wrapping `*json.SyntaxError`); no uiToken (`NotTokensFileError` wrapping `errNoUIToken`) | pass |
| `internal/cli/errors_test.go` | TestExitErrorKeepsItsCause, TestNoTokenInMalformedTokensFiles | D2 | unchanged pins of the client's four messages | pass |
| `internal/tmux/tmux_test.go` | TestNewSession_PaneNeverInheritsMusterVariablesFromTheClientEnvironment | D3 | existing guard | pass |
| `internal/claudecode/settings_test.go` | TestWriteWrapperScripts | D4 | existing guard | pass |

Criteria D5, D7, D8 are orchestrator-run `rg` lines; their output is below. D9 is `make lint`.

## Handoff Received

- `cmd/musterd/tokens_test.go`: deleted; both tests re-homed to `internal/clientauth` against `WriteTokens`/`ReadTokens`.
- `cmd/musterd/dispatch_test.go`: `cli.DefaultDataDir()` -> `clientauth.DefaultDataDir()` (two uses).
- `internal/server/shells_test.go`: `TestTmuxScrubbedEnvVarNameMatchesTheWrapperContract` deleted (compared a constant with itself); unused imports dropped.
- `internal/server/plugin_harness_test.go`: `tmux.MusterSessionEnvVar` -> `clientauth.SessionEnvVar`; unused `tmux` import dropped.
- Also, per the plan: `cmd/musterd/onexit_test.go` (private `tokensFileShape` removed, the spawn wait reads through `clientauth.ReadTokens`), `open_test.go` (`waitForTokensFile` returns `clientauth.TokensFile` via `ReadTokens`), `port_proc_test.go` (`boundPort` takes `clientauth.TokensFile`). The JSON keys remain pinned by `TestTokensFileKeys`.

## Implementation Bugs

None.

## Notes

- Red before: the red-first pass ran the two tests against the old `writeTokensFile` and failed on assertions (output below, "Red before"). The move changed the function called, not the assertion (kb:lesson/rehomed-guard-claim-shown-red-first). The re-homed reader test reads through `ReadTokens` instead of `os.ReadFile` plus `json.Unmarshal`; it counts a read as bad on any error or a token that is neither value, the same predicate.
- Not changed: `internal/cli/helpers_test.go`, `plugin_harness_test.go`, `errors_test.go` fixtures. The plan says they "may" write valid files through the owner; they compile and pass as is, so left alone.
- Redundancy deleted: `cmd/musterd/tokens_test.go` (replaced by the clientauth pair above); `TestTmuxScrubbedEnvVarNameMatchesTheWrapperContract` (one declaration remains).
- Impact: none beyond the files above.

## Test Run Output

Red before (red-first pass, old `writeTokensFile`):

```
--- FAIL: TestWriteTokensFile_ReplacesTheFileRatherThanRewritingIt
    Error:      	Should be false
    Messages:   	the tokens file was rewritten in place
--- FAIL: TestWriteTokensFile_ReaderNeverSeesAPartWrittenFile (3.16s)
    Error:      	Should be zero, but was 1134
    Messages:   	reads that failed to decode or carried neither token value
```

Green after (this pass):

```
go build ./...                      -> exit 0
D1 go test -count=1 -run 'Tokens' ./internal/clientauth/ ./cmd/musterd/
   ok  internal/clientauth ; ok  cmd/musterd [no tests to run]
D2 go test -count=1 ./internal/cli/        ok
D3 ...PaneNeverInheritsMusterVariables...  ok
D4 ...TestWriteWrapperScripts              ok
D5 rg ... (no output, rc=1)   D6 rg tokensFileShape (no output, rc=1)
D7 rg '"MUSTER_SESSION"' (no output, rc=1)   D8 rg MusterSessionEnvVar (no output, rc=1)
make lint  -> 0 issues.
make test  -> every package ok (cmd/musterd 32.4s, internal/clientauth 6.8s, internal/server 73.7s, internal/cli 8.1s, internal/tmux 20.2s, internal/claudecode 15.8s ...), no FAIL
```

## Fix Attempt 1

Review cycle 1, Minor 2 (REQ-4's fourth message unpinned). Added one subtest, "tokens file without uiToken says so", to `TestExitErrorKeepsItsCause` in `internal/cli/errors_test.go`: a tokens file with only `ingestToken`, `state` run, asserts `ExitUnreachable` and stderr contains `is not a Muster tokens file: no uiToken`. A row in the neighbouring test, no sibling test; nothing made redundant.
Gates: `go build ./...` ok, `make test` ok, `make lint` 0 issues. No `design:`/`size:`/`doc-delta:` lines needed.
