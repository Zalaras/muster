# Review: new-scratch-location-support

**Plan**: new-scratch-location-support
**Verdict**: approved
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, maintainability | skipped: browser
**Part verdicts**: code approved, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: New Scratch Location Support

**Plan**: new-scratch-location-support
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 22707 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes — `internal/claudecode/files.go` `wellFormedScratchpad` + `underSessionsFolder` accept `<abs clean>/s/<12 ASCII digits>/scratchpad` | Yes — D1 rows `new shape` × SessionStart/PreToolUse/PostToolUse (`files_scratchpad_test.go:29`), any-session-id subtest; E1 + mixed-shape E2E | pass |
| REQ-2 | Yes — old branch `sessionID != "" && Base(parent) == sessionID` kept | Yes — `well formed` row × 3 events; coexist subtest; mixed-shape E2E | pass |
| REQ-3 | Yes — no version input to the check; per-payload, no state | Yes — coexist subtest; mixed-shape E2E (one daemon, both shapes) | pass |
| REQ-4 | Yes — every listed case falls to a rejecting check | Yes — D3 rows: absent, null, relative, unclean (dot-dot, trailing slash) for both shapes, wrong last element, nested, other session's id, `/tmp/scratchpad`, 11 / 13 digits, non-digit, Unicode digits, grandparent not `s`, no grandparent — × 3 events | pass |
| REQ-5 | Yes — `test/canary/resume_test.go:198-236` keys `assertShape` on `!OlderVersion(installed, "2.1.335")`; `/clear`, `--resume`, startup-existence and `-p` assertions unchanged | Compiled (`go vet -tags canary ./test/canary/` exits 0, run here); not yet run live — that is V2, still open | pass (code); live proof pending V2 |
| REQ-6 | Covered by existing server/session code, unchanged | Yes — E1 E2E (`reader-scratch.spec.ts:1003`), green in the gate run and a 10× soak | pass |
| DIAG | `kb:diagram/daemon-components` (package imports) — `files.go` adds no import | — | pass |

## Build & Tests

E2E tests: pass (57, scoped to 3 files: reader-mermaid, reader-scratch, reader) · Daemon tests: pass (`20-test.log` baseline packages, `24-D5.log` full `go test -count=1 ./...`) · Web tests: pass (3779) · Render tests: pass (608) · Daemon build: pass · Web build: pass · Lint: pass (0 issues) — all read from $GATES_LOG_DIR (0 failed lines). `WARN size` (2 funlen hits) is review-maintainability's.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D5 | `make test` | pass (`24-D5.log`, every package ok) |
| D6 | `make lint` | pass (deduped to `02-lint.log`, `golangci-lint run`: 0 issues) |
| D7 | `go build ./...` | pass (deduped to `01-build.log`, exit 0, no output) |
| E1 | `make e2e` | pass (deduped to the scoped `23-e2e.log`: 57 passed; the full sweep runs at Completion) |
| K1 | `make check-kb` | pass (deduped to `12-kb-check.log`: 770 records, 0 problems) |
| DOC | doc upkeep + Doc Delta vs what shipped | FAIL — canary not yet run, so the fact retirement/new fact (V2, V3) are not done and the Doc Delta cites a record that does not exist yet; Doc Delta omits the `docs/protocol.md` sentence this plan made false; an accepted ADR is left stating the old rule (correctness Majors 1–3). No TODO entry to tick. |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | shape knowledge only in `internal/claudecode` | pass | `rg -i scratchpad` over non-claudecode Go (non-test) and `web/src`: only verbatim pass-through (`session/reader.go` `SetScratchpad`, `server/reader.go`, wire/store fields); no `s`/digit/parent-name inspection anywhere else. `reader.Scope{ScratchDir}` confines by resolved prefix only. |
| V2 | `make canary` on 2.1.335 green, log kept | not done | `claude --version` = 2.1.335; `internal/claudecode/observed_versions.txt` ends at 2.1.334; no canary log in the plan dir or the gates dir. Plan schedules it after gates — orchestrator's (Major 1). |
| V3 | new fact `verified: 2.1.335..canary`, old retired `2.1.322..2.1.334` | not done | `docs/facts/` holds only `scratchpad-dir-per-session-id.md`, still `status: active`, `verified: 2.1.322..canary` (Major 1). |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — the `scratchpad_dir` key and both shapes live only in `internal/claudecode/files.go`; no new hits for payload field names outside it |
| 2 | Terminal-output state parsing | pass — none touched |
| 3 | Blocking hook handler | pass — none touched |
| 4 | Bare tmux | pass — none touched |
| 5 | Payload logging | pass — no logging added |
| 6 | Empty-gauge dishonesty | pass — no rendering change; an absent folder still renders no chip |
| 7 | Session identity on `session_id` | pass — binding stays in `session.SetScratchpad` (current Claude id guard, tmux-keyed row); the new shape does not consult `session_id` at all |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass — only `test/canary/resume_test.go` changed, and only its assertions; launch argv untouched |

## Issues

### Critical

None.

### Major

1. **[orchestrator]** V2 and V3 are not done: `make canary` has not run on 2.1.335 (`internal/claudecode/observed_versions.txt` ends `2.1.334`), `docs/facts/scratchpad-dir-per-session-id.md` is still `active` with `verified: 2.1.322..canary`, and `docs/facts/scratchpad-dir-under-s-folder.md` does not exist. Until it does, the Doc Delta's sole line ("spec § Scratchpad cites both kb:fact/scratchpad-dir-per-session-id and the new fact record") cannot be promoted — `check-kb` rejects an unresolved citation — and REQ-5's canary change has only been compile-checked. A fix must make true: a green canary log kept, the bump committed, then the old fact retired and the new fact added in the order the plan's Doc upkeep section names, before doc-reconcile.
   id: docs/facts:scratchpad-dir-under-s-folder:missing | confidence: 95
2. **[orchestrator]** The Doc Delta says nothing stops being true, but `docs/protocol.md:1862-1864` (the Session object's `scratchpadDir` comment) says "Only a well-formed value moves it: absolute, clean, last element "scratchpad", parent named for the hook's session_id" and cites only kb:fact/scratchpad-dir-per-session-id. A new-shape path, whose parent is 12 digits under `s`, now moves it too (`files.go:29-34`). The Doc Delta needs a protocol line (stops being true: "parent named for the hook's session_id" as the only form; becomes true: or a parent of exactly 12 ASCII digits inside a folder named `s`, citing the new fact) so doc-reconcile corrects it. The wire contract itself is unchanged; only its prose is false.
   id: docs/protocol.md:scratchpadDir:well-formed-rule | confidence: 90
3. **[orchestrator]** The accepted kb:adr/reader-served-paths-include-scratchpad still states the old rule as its decision: summary "the folder is accepted only in the measured per-session shape", Decision B "sits in a folder named for the hook's own session id", Consequence "One session's route never reaches another session's scratch files, since each folder is named for its own session id". The new-shape folder carries no session id, so that consequence now rests on the session-level binding alone (as the new ADR's Consequences say). kb:adr/reader-scratchpad-accepted-by-shape-not-version has `supersedes: []`. A fix must leave no accepted record stating what shipped code no longer does: e.g. the new ADR (or a successor to the served-paths ADR that restates its route decision) sets `supersedes: [reader-served-paths-include-scratchpad]`. The accepted ADR itself is not edited.
   id: docs/adr:reader-served-paths-include-scratchpad:stale-decision | confidence: 80

### Minor

None.

### Notes

1. **[note]** Edge case 4 (a *late SessionEnd* from the old id after the `/clear` SessionStart) is not driven literally: E1 posts SessionEnd before SessionStart{clear} and then a straggler PostToolUse. That straggler exercises the same `SetScratchpad` current-id guard, so the coverage holds. No change requested.
2. **[note]** `test/canary/resume_test.go:216`: `claudecode.OlderVersion` returns false when either version fails to parse, so an unparseable `f.installed` selects the new shape. The harness compares `f.installed` with the observed range before this point, so this is unlikely to matter. No change requested.
3. **[note]** Edge case 10 holds as the plan states: any absolute, clean `…/s/<12 digits>/scratchpad` from a hook of the session's current Claude id is accepted and its `.md` files are served. The guards are the session-level binding and `Confine`'s symlink resolution, as the new ADR records.
4. **[note]** `git diff main..HEAD` shows `TODO.md` losing the "Run the daemon as a background service" entry. That entry came from `main` (62f4bbcf), committed after the branch point. The three-dot diff shows the branch never touches `TODO.md`, so nothing was deleted.

## Maintainability review

# Maintainability review: New Scratch Location Support

**Plan**: new-scratch-location-support
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 12393 words (budget 30000)
**Scope**: 2 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/claudecode/files.go | settings.go, version.go, launchtranscripts.go (const and regexp use); internal/cli/call.go (other digit loop) | yes (`underSessionsFolder`) | none on this file | pass |
| internal/claudecode/CLAUDE.md | generated kb trailer only (hash and record count) | n/a (generated by `make gen-kb`) | none | pass |

## Issues

### Critical
None.

### Major
None.

### Minor
None.

### Notes
1. **[note]** Reuse check for the new digit test in `underSessionsFolder` (`internal/claudecode/files.go:38-48`). `rg -n "r < '0'|unicode.IsDigit|isDigits|allDigits" --type go internal cmd` (non-test) finds only:
   ```
   internal/cli/call.go:119:		if r < '0' || r > '9' {
   internal/claudecode/files.go:43:		if r < '0' || r > '9' {
   ```
   `internal/cli/call.go:118` `func number(s, what string) (int, error)` parses a CLI argument and returns a usage error. It sits in another package and does a different job, so a four-line loop here is not a second implementation of a shared helper. No change requested.
2. **[note]** The `design:` line says the rune loop was chosen over regexp to match "the file's stdlib-only style". `regexp` is part of the standard library, and the package's other files use it already (`settings.go:125`, `version.go:17`, `launchtranscripts.go:44` all declare package-level `regexp.MustCompile` vars). The reason that holds is narrower: `files.go` has no regexp, and a length check plus a rune loop is enough. Either shape fits the package. No change requested.
3. **[note]** The name `underSessionsFolder(dir)` says that `dir` sits under a sessions folder. What it actually checks is that `dir` is a 12-digit folder whose parent is named `s`. Neither it nor `wellFormedScratchpad` has a doc comment, while the exported types and functions in the same file do (`FileSignal`, `InterpretFiles`). Someone who doesn't know the `s/<12 digits>/scratchpad` shape learns it only from the body. A comment would make the shape clear, but this is taste and no change is requested. The new `scratchpadSessionDigits` const matches the named-const style of its siblings (`launchtranscripts.go:34` `maxEncodedDirNameLen`).
4. **[note]** For review-work: the new shape is accepted with no `session_id` match, and the Decisions say the binding to the current Claude id stays in the server (`internal/session/reader.go:48`). Whether that binding is still enough is a correctness question, not a question of shape.
5. **[note]** Both `size` WARN hits are on test files, which are outside this diff and have no `dupl` line: `internal/claudecode/files_scratchpad_test.go:11` funlen 76 > 60, and `test/canary/resume_test.go:205` 42 statements > 40. Neither is filed here.
6. **[note]** No new shared state, goroutine, layer crossing, pattern or module. The component diagram is unaffected.
