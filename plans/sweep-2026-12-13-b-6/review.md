# Review: sweep-2026-12-13-b-6

**Plan**: sweep-2026-12-13-b-6
**Verdict**: approved
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, maintainability | skipped: browser
**Part verdicts**: code approved, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-b-6

**Plan**: sweep-2026-12-13-b-6
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 69568 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes — `internal/pathutil/pathutil.go`: `Under` (Rel + IsLocal, no fs access), `Resolve` (EvalSymlinks else Clean), `ResolveFrom` (join if relative, then `Resolve`); imports only `path/filepath` | Yes — `TestUnder` (10 rows, every row the plan named), `TestResolve` (the four moved rows), `TestResolveFrom` (5 rows) — D2 | pass |
| REQ-2 | Yes — `lexicallyUnder`, `withinDir`, `resolveTranscriptDir`, `resolveFrom`, `ResolvePath` removed; `cmd/musterd/main.go`, `renderfix.go`, both canary sites on `pathutil.Resolve`. Every remaining `EvalSymlinks` outside `pathutil` fails hard (`locate.go:129`, `openpath.go:128`, `modelcheck.go:148`, `Confine`, test `require.NoError` sites) — out of scope per plan. The one remaining `filepath.Rel` (`reader.go:140`) builds a listing name, not containment | D6, D7 green | pass |
| REQ-3 | Yes — `location.go:37` `claudeDir != launchDir && !pathutil.Under(launchDir, claudeDir)` | Yes — red-first row `non-git spelled through the launch directory by a parent step` committed in `1bec7223` before the impl `a4d5503e` (old prefix test answers `false` for `/scratch/../scratch2`); every prior row unchanged — D1 | pass |
| REQ-4 | Yes — `Confine` (`reader.go:67,71`) reads `Under(dir, p) && p != dir` for the directory and the scratch directory; the resolve-or-reject on `Dir`, requested, plan and scratch is untouched; `PathQualifies` on inclusive `Under` | Yes — `TestConfine`, `TestReaderPathQualifies`, scratch tests, `TestHandleReaderFile_*` unchanged and green — D3, D5 | pass |
| REQ-5 | Yes — `selfupdate` `Under(prefix, exePath)` (Rel cleans both arguments, so dropping `withinDir`'s explicit `Clean(dir)` is no change); `IsUnderDefaultPlansDir` likewise; added-dirs on `Resolve`/`ResolveFrom`; repo poll on `Resolve`; `IsWorktree` trims then `ResolveFrom`; `PastSessions` on `Resolve` | Yes — guards D3, D4, D5, D1 green, none edited beyond the rename | pass |
| REQ-6 | Yes — `WriteTranscript(t, path, lines...)`, returns nothing, no regexp, no EvalSymlinks; callers go through `writePastTranscript` (`launcherpast_test.go:35`), which takes the path from `claudecode.TranscriptPath` | Yes — `TestWriteTranscriptRoundTrip` (D9) and the repaired server tests (D5) | pass |
| REQ-7 | Yes — `claudecodetest.InitLine()`; `renderfix_scenarios_reader.go:96` uses it | Yes — D10 green, D11 `render fixtures up to date (144 scenarios)` | pass |

## Build & Tests

E2E tests: pass (246, scoped to 28 files) · Daemon tests: pass (15 packages ok, scoped to the touched packages and their importers) · Web tests: pass (3664) · Render tests: pass (681) · Daemon build: pass · Web build: pass · Lint: pass (`0 issues.`) — all read from $GATES_LOG_DIR (`== summary: 39 lines, 0 failed, 3 warn-only`). The `WARN size` line is review-maintainability's.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D1 | `go test -count=1 -run 'TestElsewhere\|TestNormalizeAddedDirs\|TestAddedDirsInvariants' ./internal/session/` | pass (32-D1.log) |
| D2 | `go test -count=1 ./internal/pathutil/` | pass (33-D2.log) |
| D3 | `go test -count=1 ./internal/reader/ ./internal/selfupdate/ ./internal/gitutil/` | pass (34-D3.log) |
| D4 | `go test -count=1 -run 'TestIsUnderDefaultPlansDir\|TestTranscriptPath\|TestPastSessions\|TestEncodeProjectsDirName' ./internal/claudecode/` | pass (35-D4.log) |
| D5 | `go test -count=1 -run 'PastSessions\|LaunchResume\|TestLaunchPlugin_ResumeForm\|TestSpawnWithRetries\|TestRepoPoll\|TestHandleReaderFile' ./internal/server/` | pass (36-D5.log) |
| D6 | `! rg … 'func (lexicallyUnder\|withinDir\|resolveTranscriptDir\|resolveFrom\|ResolvePath)\b\|filepath\.IsLocal\(\|HasPrefix(…)' …` | pass (23-D6.log) |
| D7 | `! rg -n 'EvalSymlinks\([^)]*\); \w+ == nil' --type go internal cmd test -g '!internal/pathutil/**'` | pass (24-D7.log) |
| D8 | `! rg -n 'regexp\.\|EvalSymlinks\(' internal/claudecode/claudecodetest/ -g '!*_test.go'` | pass (25-D8.log) |
| D9 | `go test -count=1 ./internal/claudecode/claudecodetest/` | pass (37-D9.log) |
| D10 | `! rg -n '"subtype":"init"' -g '*.go' internal/server cmd internal/session` | pass (26-D10.log) |
| D11 | `make check-render-fixtures` | pass (deduped to the gates' render-fixtures line, 28-render-fixtures.log) |
| D12 | `make lint` | pass (deduped to the gates' lint line, 02-lint.log) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass — no `deviation:` line in either log, `kb ls --status proposed` empty for reader and card-location (none needed); the one `doc-delta:` line ("none beyond the plan's diagram line") matches the Doc Delta; the diagram claim holds: `internal/pathutil` is imported by exactly `reader`, `selfupdate`, `claudecode`, `session`, `gitutil`, `server` and `cmd/musterd` (plus `test/canary`, test code); `reader/spec.md:53` ("a symlink-resolved path under the resolved directory") and `card-location/spec.md:45` ("outside one, the paths decide") stay true as written. Sweep batch: the `TODO.md` tick is the loop's on `main` |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | `internal/pathutil` imports only the standard library, no Claude Code knowledge | pass | `pathutil.go` imports `path/filepath` only; no CC field, path or format |
| RV2 | `Confine` reads `Under(dir, p) && p != dir` for dir and scratch; its `EvalSymlinks` calls still reject on failure; only a reader dir of `/` moves | pass | `reader.go:49-74`: `Dir` and requested return `"", false` on error, plan and scratch are skipped on error; for clean absolute resolved paths `HasPrefix(p, d+"/")` ≡ `Under(d,p) && p != d` except `d = "/"` |
| RV3 | `selfupdate`'s two calls pass the prefix first, the binary's path second | pass | `install.go:103,107` `pathutil.Under(prefix, exePath)` |
| RV4 | `gitutil.IsWorktree` still trims git's output before resolving | pass | `gitutil.go:127` `ResolveFrom(dir, strings.TrimSpace(lines[0])) != ResolveFrom(dir, strings.TrimSpace(lines[1]))` |
| RV5 | `claudecodetest` holds no encoding and no symlink resolve; no server test spells the transcript folder name | pass | D8 green; `rg 'A-Za-z0-9\|ReplaceAll.*"-"\|-private' internal/server -g '*_test.go'` prints nothing; every server call site goes through `claudecode.TranscriptPath` |
| RV6 | No kept test only checks that something is gone | pass | new tests: one behavioural `TestElsewhere` row, three owner tables, one round trip; `TestResolvePath` was moved, not replaced by an absence check |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — `InitLine` lives in `internal/claudecode/claudecodetest`; the encoding copy left `claudecodetest`; `pathutil` holds no CC knowledge |
| 2 | No terminal-output state parsing | pass — untouched |
| 3 | Non-blocking hook handler | pass — untouched |
| 4 | tmux via `-L muster` / sizing | pass — untouched |
| 5 | No payload logging | pass — untouched |
| 6 | Empty-gauge honesty | pass — no display path changed |
| 7 | Identity on tmux target | pass — untouched |
| 8 | No settings trespass | pass — untouched |
| 9 | No real `claude` outside canary/probes | pass — the canary edits change only the resolve step (`resolveClaudeBin`, `sameDir`); compile-checked by `make lint`, not run |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** `TestWriteTranscriptRoundTrip` departs from the plan's Proof text: it is not named `TestWriteTranscriptLandsAtAdapterPath`, and its symlink is `link` beside a `t.TempDir()`, not a directory whose name carries a `.` and a `_`. Both ends of the round trip call the adapter's one encoder, so the named characters would not make the test falsify anything more; D9 runs the whole package, so no check line depends on the name.
2. **[note]** `InitLine()` marshals a map, so the transcript line the reader scenario writes is now `{"subtype":"init","type":"system"}` (keys sorted), not the old literal `{"type":"system","subtype":"init"}`. The transcript is a scratch file the plan scan reads one attachment line from, and D11 shows the generated fixtures are byte-identical, so REQ-7 holds.
3. **[note]** The plan's Handoff prediction was wrong: the five server test files stopped compiling under the new `WriteTranscript` signature (callers used its return value), not just failing at run time. daemon-impl's log said so and daemon-tests repaired all of them. Nothing to change in the result. Feeds `/retro` only.
4. **[note]** The `/` residue named in the plan (Findings e10, Edge Case 5) shipped as described: a reader directory of `/` now serves the `.md` files under it, and before this change it served none. This is for the developer at `/land`.

## Maintainability review

# Maintainability review: sweep-2026-12-13-b-6

**Plan**: sweep-2026-12-13-b-6
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 21012 words (budget 30000)
**Scope**: 14 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/pathutil/pathutil.go (new) | internal/keyedlock/keyedlock.go, internal/boundedwait/boundedwait.go, internal/atomicfile/atomicfile.go | yes (stdlib-only leaf beside atomicfile/boundedwait/keyedlock; five copies moved) | none | pass |
| cmd/musterd/main.go | (call-site swap only) | n/a (no new type) | funlen ×2 (`parseFlags`, `runDaemon`), filelen 585; no reason in Decisions | Minor 2 |
| internal/claudecode/claudecodetest/claudecodetest.go | transcripts.go (the other `*Line` helpers) | n/a | none | pass |
| internal/claudecode/claudecodetest/transcripts.go | claudecodetest.go, internal/claudecode/launchtranscripts.go | n/a | none | pass |
| internal/claudecode/launchtranscripts.go | plan.go, modelcheck.go | n/a | none | pass |
| internal/claudecode/plan.go | files.go, launchtranscripts.go | n/a | none | pass |
| internal/gitutil/gitutil.go | (rest of gitutil.go) | n/a | none | pass |
| internal/reader/reader.go | internal/locate/locate.go (the package CLAUDE.md's named shape twin) | yes (`Confine` keeps strict `!= dir`) | none | pass |
| internal/selfupdate/install.go | apply.go | n/a | none | pass |
| internal/server/renderfix.go | renderfix_normalise.go | n/a | filelen 565; no reason | Minor 2 |
| internal/server/renderfix_scenarios_reader.go | renderfix_scenarios_reader_find.go | n/a | filelen 527, funlen ×2 (`readerDocs`, `readerMermaidDocs`); reason "already over, not tripped by this change" holds | note 3 |
| internal/server/reporefresh.go | openpath.go | n/a | none | pass |
| internal/session/addeddirs.go | location.go | n/a | none | pass |
| internal/session/location.go | addeddirs.go | n/a | none | Minor 1 |

Reuse check for the new owner (question 1 / question 8 reverse). Every copy of the two ideas `pathutil` now owns is gone from production code:

```
$ rg -n 'IsLocal' --type go cmd internal test tools
internal/pathutil/pathutil.go:7:	return err == nil && filepath.IsLocal(rel)

$ rg -n 'filepath\.Rel\(|HasPrefix\([^,]+, *[a-zA-Z.]+ *\+ *(string\(os\.PathSeparator\)|"/")' --type go -g '!*_test.go' cmd internal
internal/reader/reader.go:140:		rel, err := filepath.Rel(dir, path)      # a listing's relative name, not an under-check
internal/pathutil/pathutil.go:6:	rel, err := filepath.Rel(dir, path)
```

The production `filepath.EvalSymlinks` sites still left are resolve-or-fail, not resolve-else-keep. Those are `internal/locate/locate.go:129`, `internal/claudecode/modelcheck.go:148`, `internal/server/openpath.go:128` and `internal/reader/reader.go:49,53,59,71` (Confine has to refuse a path it cannot resolve). That is a different rule, so they are correctly not on `pathutil.Resolve`. The new test helper `claudecodetest.InitLine` replaces the only hand-written init line in Go under `internal/`. The two remaining ones are in `tools/plugin-eval/stream_test.go`, a stream-json sample, which is a different wire shape.

## Issues

### Critical

### Major

### Minor
1. **[daemon-impl]** `internal/session/location.go:37` reads `return claudeDir != launchDir && !pathutil.Under(launchDir, claudeDir)`. The first conjunct does nothing, because `pathutil.Under` includes the directory itself (`internal/pathutil/pathutil_test.go:29`, row `{"the directory itself", "/a/b", "/a/b", true}`). The new owner now has three call sites that read its equality rule three ways:
   - `reader.PathQualifies` (`internal/reader/reader.go:39`) relies on it being inclusive.
   - `reader.Confine` (`internal/reader/reader.go:67,72`) adds `&& resolvedRequested != resolvedDir` to make it strict, which the `design:` line explains.
   - `Elsewhere` adds a redundant equality guard, as if `Under` were strict.

   A newcomer cannot tell which reading is right from this call site. That cuts against `docs/conventions.md` § Design, "One owner per concept": the rule lives in the owner, and callers should not have to guess it. A fix must make `Elsewhere`'s expression state the rule once, in a way that matches what `Under` actually returns.
   id: internal/session/location.go:Elsewhere:redundant-equality-guard | confidence: 85
2. **[daemon-impl]** Two touched files carry size warnings with no reason in `daemon-implementation.md` § Decisions. `cmd/musterd/main.go` has `parseFlags` funlen 58 > 40 (`:127`), `runDaemon` 48 > 40 (`:249`) and filelen 585. `internal/server/renderfix.go` has filelen 565. Both were already over on `main`, and this change makes each slightly shorter. `docs/conventions.md` § Design, "Size is read, not obeyed", asks for the reason beside the warning, and the reason given for `renderfix_scenarios_reader.go` shows the form. A fix must give each of these a reason in Decisions that holds; no restructure is being asked for.
   id: plans/sweep-2026-12-13-b-6/daemon-implementation.md:Decisions:size-reasons-missing | confidence: 70

### Notes
1. **[note]** `kb:diagram/daemon-components` does not show `internal/pathutil` or its new import edges: claudecode, gitutil, reader, selfupdate, server, session, cmd → pathutil. The diagram's leaf-primitive paragraph (atomicfile/boundedwait/keyedlock) is where it would sit. This is for doc-reconcile; the Decisions entry says the plan carries the diagram line.
2. **[note]** Outside the diff: `tools/runs/tokens.go:347` (`projectDir`) still writes resolve-else-keep and the `[^A-Za-z0-9-]` transcript-folder encoding by hand. `tools/runs` imports nothing from `internal/` (`rg 'muster/internal' tools/runs/*.go` is empty) and ships nothing, so this looks like a deliberate standalone tool, not a missed copy. It is named here so the run can decide whether that holds. `test/canary/resume_test.go:109,210` also re-encode, but they say so on purpose ("applied here independently of the production encoder"), because the canary guards the fact itself.
3. **[note]** `internal/server/renderfix_scenarios_reader.go`: filelen 527 and funlen on `readerDocs` (76) and `readerMermaidDocs` (158). The Decisions reason ("already over the 500-line warn; not tripped by this change") holds. The diff is a one-token swap to `claudecodetest.InitLine()`.
4. **[note]** After this change, `claudecodetest.WriteTranscript(t, path, lines...)` is just mkdir plus a write. Callers chain `claudecode.TranscriptPath` → `WriteTranscript`: once through the new `writePastTranscript` in `internal/server/launcherpast_test.go:37`, and once in the round-trip test `transcripts_test.go:29`. The obvious alternative, `claudecodetest` calling `claudecode.TranscriptPath` itself, would create an import cycle with `claudecode`'s in-package tests. So the split is the right shape, and the folder encoding now has one owner (`launchtranscripts.go:46`) where before it had two.
5. **[note]** `internal/gitutil/gitutil.go:127` now calls `strings.TrimSpace` on each operand inline, which makes one long comparison line. It was folded inside the old `resolveFrom` helper before. This is taste only.
