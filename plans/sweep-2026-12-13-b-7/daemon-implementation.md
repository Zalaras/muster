# Daemon Implementation: sweep-2026-12-13-b-7

**Plan**: sweep-2026-12-13-b-7
**Mode**: initial
**Pack**: kb: pack 19384 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `internal/opener/opener.go` | created | REQ-2: `DefaultCmd`, `Timeout`, `Run`, unexported `runner` seam |
| `cmd/musterd/open.go` | modified | REQ-3/4: dashboard open calls `opener.Run`; own timeout and exec removed |
| `cmd/musterd/main.go` | modified | REQ-3: `-open-cmd` default is `opener.DefaultCmd` |
| `internal/server/openpath.go` | modified | REQ-3/4: default, timeout, exec and empty-cmd fallback removed; nil run is `opener.Run` |
| `internal/server/note.go` | modified | REQ-1: `maxNoteBodyBytes = 20 << 20` |

## Decisions

design: `internal/opener` is a leaf stdlib-only package; shape matches `tmux.Preflight`/`preflighter` per REQ-2. `rg 'exec\.Command' cmd/musterd internal/server` found only the two copies this removes; no other sibling fit.
design: no shared state; `Run` builds a fresh runner per call.
Checks D1-D7 green (D5-D7 rg return no matches). `go test -race` green for opener, cmd/musterd, internal/server.
doc-delta: none beyond the plan's Doc Delta.

## Handoff

**Build status**: `go build ./...` exits 0.
`make lint` reports one issue in a test file I may not edit: `internal/opener/opener_test.go:71` testifylint require-error (`assert.ErrorIs` should be `require.ErrorIs`). Test agent must fix.
`golangci-lint run --tests=false ./...` reports one pre-existing issue unrelated to this change: `internal/claudecode/interpret_transcript.go:37 scanInterrupt unused` (only test-used).

## Verification

Plan checks D1-D7 re-run on the current tree (exit 0 = pass; the rg lines are negated).

### D1: `go test -count=1 ./internal/opener/`
```
ok  	github.com/Zalaras/muster/internal/opener	0.483s
exit 0
```
### D2: `go test -count=1 -run 'TestHandleOpenPath' ./internal/server/`
```
ok  	github.com/Zalaras/muster/internal/server	0.957s
exit 0
```
### D3: `go test -count=1 -run 'TestOpen_' ./cmd/musterd/`
```
ok  	github.com/Zalaras/muster/cmd/musterd	4.766s
exit 0
```
### D4: `go test -count=1 -run 'TestHandleSetNote' ./internal/server/`
```
ok  	github.com/Zalaras/muster/internal/server	1.373s
exit 0
```
### D5: `! rg -n 'exec\.Command|10 \* time\.Second' cmd/musterd/open.go internal/server/openpath.go`
```
(no output)
exit 0
```
### D6: `! rg -n '"open-cmd", "open"|defaultOpenCmd|openCmdTimeout|openDashboardTimeout|execOpen' --type go cmd internal`
```
(no output)
exit 0
```
### D7: `! rg -n 'maxIngestBodyBytes' --type go internal cmd -g '!internal/server/ingest*.go'`
```
(no output)
exit 0
```

## Fix Attempt 1 (review cycle 1, Minor wave)

**Failures addressed**: Maintainability Minor 1 (exported `Timeout`), Minor 2 (size warnings on `cmd/musterd/main.go`).

**Changes made**: `internal/opener/opener.go`: `Timeout` is now the unexported `openTimeout`; the exported surface is `DefaultCmd` and `Run`. Every path to the defect: the only reader was `open` in the same file (`rg -n 'opener\.Timeout' --type go cmd internal` before: no matches outside the package; after: (no output)); the tester's `opener_test.go` hard-codes `10*time.Second` and constructs `&runner{run: …}`, both unchanged and green (`go test -race ./internal/opener/` ok).

**Decisions**:
- design: the bound stays a package constant rather than a `runner` field as `preflighter.timeout` is, because the tester's frozen test builds `&runner{run: fake}` and expects the ten-second bound from `open`; the constant is unexported like the sibling's `preflightTimeout`.
- size: `cmd/musterd/main.go` warnings (`parseFlags` 58 > 40 statements, `runDaemon` 48 > 40, file 586 > 500 lines) predate this branch (main has 585 lines; this branch adds one import line and changes one flag default argument). Kept on purpose: `parseFlags` is a flat list of flag registrations and `runDaemon` the composition root (docs/conventions.md § Composition roots); splitting either is outside this refactor.
