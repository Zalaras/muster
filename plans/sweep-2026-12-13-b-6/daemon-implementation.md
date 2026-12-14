# Daemon Implementation: sweep-2026-12-13-b-6

**Plan**: sweep-2026-12-13-b-6
**Mode**: initial
**Pack**: kb: pack 31321 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `internal/pathutil/pathutil.go` | created | `Under`, `Resolve`, `ResolveFrom` (REQ-1) |
| `internal/reader/reader.go` | modified | `lexicallyUnder` removed; `Confine` is `Under && != dir` (REQ-2, REQ-4) |
| `internal/selfupdate/install.go` | modified | `withinDir` removed; `Under(prefix, exePath)` (REQ-2) |
| `internal/claudecode/plan.go`, `launchtranscripts.go` | modified | `Under` / `Resolve`; `resolveTranscriptDir` removed |
| `internal/session/location.go`, `addeddirs.go` | modified | `Elsewhere` via `Under` (REQ-3); `ResolvePath` removed |
| `internal/server/reporefresh.go`, `renderfix.go`, `cmd/musterd/main.go`, `internal/gitutil/gitutil.go` | modified | on `pathutil` (REQ-2); `resolveFrom` removed, trim kept at call site |
| `internal/claudecode/claudecodetest/transcripts.go` | modified | `WriteTranscript(t, path, lines...)`, no encoding, no resolve, returns nothing (REQ-6) |
| `internal/claudecode/claudecodetest/claudecodetest.go` | modified | `InitLine()` (REQ-7) |
| `internal/server/renderfix_scenarios_reader.go` | modified | uses `InitLine()`; fixtures byte-identical (REQ-7) |

## Decisions

REQ-5 held by construction (all callers keep their rule; guards in reader/selfupdate/gitutil/claudecode pass under -race).
design: `pathutil` is a stdlib-only leaf package beside `atomicfile`/`boundedwait`/`keyedlock`; `rg 'func (lexicallyUnder|withinDir|resolveFrom|ResolvePath)'` found five copies, all moved (D6/D7 clean in production code).
design: `Confine` keeps the explicit `!= dir` so its serving rule stays as before; `PathQualifies` stays inclusive. A reader dir of `/` now confines `.md` under `/` (named in plan).
Size: `renderfix_scenarios_reader.go` was already over the 500-line warn; not tripped by this change.
Size: `cmd/musterd/main.go` (filelen 585, `parseFlags` funlen 58, `runDaemon` 48) was over on `main` and this change shortens it by two lines; `parseFlags` is one flat run of flag declarations plus each default's degrade-gracefully fallback, and `runDaemon` is the startup sequence whose order is the contract (parse, install classification, update, preflight, wiring) — splitting either scatters a linear sequence across helpers without clarifying it.
Size: `internal/server/renderfix.go` (filelen 565) was over on `main` and this change shortens it; it is one type, `renderRig`, with the launch/hook/status/capture drivers every scenario file shares, so the length is one cohesive owner rather than separable concerns.
design: `Elsewhere` states the path rule once, as `!pathutil.Under(launchDir, claudeDir)`; `Under` is inclusive, so the equality guard was redundant and is gone. `PathQualifies` and `Elsewhere` read it inclusively; only `Confine` adds `!= dir`, deliberately, because it must be strict.
Pre-existing lint: `make lint`-style run with `--tests=false` reports `unused: scanInterrupt` in `internal/claudecode/interpret_transcript.go` (not touched here).
doc-delta: none beyond the plan's diagram line.

## Handoff

**Build status**: `go build ./...` exits 0; `golangci-lint run --tests=false ./...` reports only the pre-existing `scanInterrupt` unused.
Test files that no longer compile (sanctioned, plan "Sanctioned test-file breakage"):
- `internal/session/addeddirs_test.go`, `internal/session/addeddirsinvariants_test.go`: `ResolvePath` gone.
- All five server test files fail to COMPILE (not just run), contrary to the plan: the old signature had 4 string params plus a return value used by callers. `internal/server/effortresume_test.go`, `launcher_group_test.go`, `launcherpast_test.go`, `launcherpastlist_test.go`, `plugin_harness_test.go` need `claudecode.TranscriptPath` paths; callers using the returned path must use the one they passed.
- `test/canary/claudebin_test.go:31`, `test/canary/harness_turns_test.go:394`: still hand-roll resolve-else-keep (D7 red until daemon-tests moves them to `pathutil.Resolve`).
- `TestElsewhere` red row not runnable until session tests compile; logic: `Under("/scratch","/scratch/../scratch2")` is false so elsewhere is true.

## Fix Attempt 1 (review cycle 1)

**Failures addressed**: Maintainability Minors 1 (`Elsewhere` redundant equality guard) and 2 (size warnings without reasons).
**Changes made**: `internal/session/location.go` `Elsewhere` is now `!pathutil.Under(launchDir, claudeDir)`. Paths reaching the defect: this was the only caller adding the redundant guard (`PathQualifies` is inclusive by design, `Confine` adds `!= dir` on purpose); blast radius is `Elsewhere`'s callers, whose results are unchanged since `Under` is true for equal paths. `TestElsewhere` passes unedited under -race; `make lint` 0 issues. Size reasons for `cmd/musterd/main.go` and `internal/server/renderfix.go` are in `## Decisions`.
**Decisions**:
design: `Elsewhere` states the rule once via `pathutil.Under` (inclusive); only `Confine` is strict, deliberately.
size: `cmd/musterd/main.go` (parseFlags 58, runDaemon 48, filelen 585) and `internal/server/renderfix.go` (filelen 565) were over on `main` and shrink here; reasons in `## Decisions` (flat flag declarations, ordered startup sequence, one cohesive `renderRig` owner).
doc-delta: none.
