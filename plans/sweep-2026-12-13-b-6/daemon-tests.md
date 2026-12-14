# Daemon Tests: sweep-2026-12-13-b-6

**Plan**: sweep-2026-12-13-b-6
**Verdict**: pass
**Pack**: kb: pack 28350 words (budget 30000)

## Summary

Tests created: 5 test functions (1 red-first row, now green; 3 owner tables; 1 round-trip) | Passing: all | Failing: 0. `go build ./...`, `make test`, `make lint` (0 issues) green; `go vet -tags canary ./test/canary/` compiles.

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `internal/session/location_test.go` | TestElsewhere/non-git_spelled_through_the_launch_directory_by_a_parent_step | D1 | `/scratch` vs `/scratch/../scratch2` is elsewhere (components, not prefix) | pass |
| `internal/session/addeddirs_test.go`, `addeddirsinvariants_test.go` | TestNormalizeAddedDirs, TestAddedDirsInvariants_* | D1 | normalisation and invariants on `pathutil.Resolve` | pass |
| `internal/pathutil/pathutil_test.go` | TestUnder | D2 | self, child, deep, name-prefix sibling, `..` escape and return, parent, `/`, trailing slash, relative path | pass |
| `internal/pathutil/pathutil_test.go` | TestResolve | D2 | symlink, trailing slash, real path, nonexistent only cleaned (rows moved from TestResolvePath) | pass |
| `internal/pathutil/pathutil_test.go` | TestResolveFrom | D2 | relative joined, absolute ignores dir, result resolved, nonexistent cleaned | pass |
| `internal/claudecode/claudecodetest/transcripts_test.go` | TestWriteTranscriptRoundTrip | D9 | file written at `TranscriptPath` for a symlinked dir is listed by `PastSessions` with its title | pass |
| `internal/reader`, `internal/selfupdate`, `internal/gitutil` existing guards | TestConfine, TestClassify_*, TestIsWorktree_* | D3 | unchanged, green | pass |
| `internal/claudecode` existing guards | TestIsUnderDefaultPlansDir, TestTranscriptPath, TestPastSessions_* | D4 | unchanged, green | pass |
| `internal/server` existing tests | past-sessions, resume, repo-poll, reader handler tests | D5 | green on the new `WriteTranscript` signature | pass |

D6, D7, D8, D10 are the plan's `rg` ownership lines: all four run clean (exit 0) after the canary edits (D7 included). D11 `make check-render-fixtures`: up to date (144 scenarios). D12 `make lint`: 0 issues.

## Handoff Received

- `internal/session/addeddirs_test.go`: `TestResolvePath` deleted (rows moved to `pathutil.TestResolve`); `scratchDir` comment follows the rename.
- `internal/session/addeddirsinvariants_test.go`: `pathutil.Resolve`.
- Five server files (`effortresume`, `launcher_group`, `launcherpast`, `launcherpastlist`, `plugin_harness`): every call goes through one new helper `writePastTranscript` (in `launcherpast_test.go`, beside `resolvedCwd`) that takes the path from `claudecode.TranscriptPath`, calls `WriteTranscript`, and returns the path for `os.Chtimes`.
- `test/canary/claudebin_test.go`, `harness_turns_test.go`: hand-rolled resolve-else-keep replaced by `pathutil.Resolve` (compile-checked with the canary tag; not run).
- Impact `## Go tests` candidates beyond these: none changed.

## Notes

- Deleted test: `TestResolvePath` (internal/session) replaced by `TestResolve` in `internal/pathutil`.
- No declined coverage.

## Test Run Output

```
make test: all packages ok (internal/pathutil, internal/session, internal/server, internal/claudecode/claudecodetest ...)
make lint: 0 issues.
```
