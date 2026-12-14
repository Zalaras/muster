# Maintainability review: sweep-2026-12-13-b-6

**Plan**: sweep-2026-12-13-b-6
**Verdict**: approved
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
