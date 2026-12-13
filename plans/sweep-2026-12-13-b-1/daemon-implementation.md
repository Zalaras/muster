# Daemon Implementation: sweep-2026-12-13-b-1

**Plan**: sweep-2026-12-13-b-1
**Mode**: initial
**Pack**: kb: pack 26311 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `internal/clientauth/clientauth.go` | modified | Owner of the tokens file: `DefaultDataDir`, `WriteTokens` (atomicfile.Write, then chmod 0600), `ReadTokens`, `SessionEnvVar` (REQ-1,2,3,5) |
| `cmd/musterd/tokens.go` | modified | `writeTokensFile` removed |
| `cmd/musterd/main.go` | modified | default data dir and tokens write go through clientauth |
| `internal/cli/client.go` | modified | `DefaultDataDir` removed; `locate` maps `ReadTokens` errors onto the same four messages (REQ-4) |
| `internal/cli/call.go` | modified | uses `clientauth.DefaultDataDir` / `SessionEnvVar`; claudecode import dropped |
| `internal/claudecode/settings.go`, `internal/tmux/tmux.go`, `internal/server/launcher.go`, `tools/plugin-eval/{run,world}.go` | modified | declarations removed, all use `clientauth.SessionEnvVar` (REQ-5) |

## Decisions

design: `ReadTokens` returns the raw `os.ReadFile` error for missing/unreadable (so `errors.Is(fs.ErrNotExist)` works) and a `*NotTokensFileError{Err}` for bad JSON or empty uiToken; no user wording in the owner, `cli.locate` keeps the four messages.
design: `WriteTokens` keeps a chmod after `atomicfile.Write` because Write's identical-content early return leaves a loosened mode alone (REQ-2).
Pre-existing, not mine: `golangci-lint --tests=false` reports `scanInterrupt` unused (only test code calls it).

## Handoff

**Build status**: `go build ./...` exits 0. `golangci-lint run --tests=false ./...` prints only the pre-existing `unused: scanInterrupt` (internal/claudecode/interpret_transcript.go:37), reported only because test files are excluded. D5, D7, D8 print nothing. `go test` passes for cli, clientauth, tmux, claudecode.
Sanctioned test-file breakage (plan Affected Files, REQ-3/REQ-5): `cmd/musterd/tokens_test.go` (calls removed `writeTokensFile`), `cmd/musterd/dispatch_test.go` (:81, :100 `cli.DefaultDataDir`), `internal/server/shells_test.go` (:425 removed constants; delete the test), `internal/server/plugin_harness_test.go` (:337 `tmux.MusterSessionEnvVar` -> `clientauth.SessionEnvVar`). D6 (`tokensFileShape`) is daemon-tests'.

## Fix Attempt (review cycle 1)

**Failures addressed**: Minor 1, `tools/plugin-eval/run.go` `exploreHint` spelled the session variable by hand.
**Changes made**: `exploreHint` is now a constant concatenation using `clientauth.SessionEnvVar`; it stays a `const`.
**Paths**: `exploreHint` is the only functional prompt string naming the variable. `rg MUSTER_SESSION` over non-test Go now finds only comments, `report.go:131` prose, and the owner definition.
**Blast radius**: sole consumer is `run.go:225`; the string is byte-identical. `go build`, `make lint` (0 issues) and `go test -race ./tools/plugin-eval/...` pass.
