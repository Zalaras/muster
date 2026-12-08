# Correctness review: Muster plugin harness

**Plan**: muster-plugin-harness
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 83364 words (budget 30000)

Delta scope: `git diff bdce2f3f..HEAD` (17 commits, `dca176f4`..`44daf2f8`). Code under review in this delta: `web/src/features/{launchplugin,launch,launchresume,launchpluginchoice}.ts`, `web/src/api/launch.ts`, `web/src/protocol/decode.ts`, `web/src/style.css`, `internal/cli/{call,cli,cmd_misc,cmd_session}.go`, `internal/server/{launcher,launcherpast,launcherrors}.go`, a comment in `internal/claudecode/settings.go`, and tests in `web/e2e`, `web/render`, `internal/cli`, `internal/server`. Decision settled this cycle: `decisions/note-append-separator/decision.md` (Option A, REQ-30 amended).

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 – REQ-9 | Yes (unchanged since cycle 1) | as cycle 1 | pass |
| REQ-10 | Yes. `launchplugin.ts` now holds New's value (`set`: restores, folder `lastPlugin`, a toggle while New shows) apart from Resume's (`setResume`: `onPickChange`, a toggle while Resume shows); `place(tab)` renders the shown tab's value; `touched.plugin` is set only by a toggle on New (`launch.ts:771`) | E2E "a Resume visit leaves the New tab's switch alone…" (request `plugin:false`, no flags, row `false`); E2E "a switch turned on on the New tab survives a Resume visit…" (`plugin:true`, both flags); render "New keeps the folder's choice after a Resume visit…", "a toggle on Resume does not reach New" | pass (cycle-1 Major 1 resolved) |
| REQ-11 | Yes. `plugin.checked()` reads the input, which `render()` keeps equal to the shown tab's value | W1, E1, E2E resume form, the two new E2E tests above | pass |
| REQ-12 – REQ-14 | Yes. `onPickChange` → `pluginForPick` → `setResume(checked, kept)`; the kept hint is shown only on Resume (`pluginHint(tab, tab === "resume" && resumeKept)`) | R2, E4, E5 | pass |
| REQ-15 | Yes (unchanged) | D10 | pass |
| REQ-16 – REQ-18 | Yes. `launchresume.ts` holds `heldTotal` and re-applies it on an error resize (`ResizeObserver` on `#launch-error`). What it looks like is review-browser's | R3 (two new height tests), R4, R5, R10, E8 | pass |
| REQ-19 – REQ-29 | Yes. The delta only refactors: `parseList` shared by `numbers`/`sessionIDs`; `runVersion` reads `c.io.Version` | D11–D21 unchanged and green | pass |
| REQ-30 (amended) | Yes. `joinNote` adds `\n\n` after a note with no trailing newline, `\n` after one newline, nothing after a blank line, and gives the text alone for an empty or whitespace note. Usage string: "after a blank line" | D22 (`TestNoteAppend`, all three endings plus stdin); E7 asserts the wire `"E7 existing note\n\nE7 appended line"` and two separate `<p>` in the note panel | pass |
| REQ-31 – REQ-34 | Yes (unchanged) | D23, D24, D25 (vet only), W2 | pass |

Daemon refactor checked against the contract. `decodePlugin` now goes through `decodeNullable[bool]`. Absent and `null` read as false and a non-boolean is 400 `plugin must be a boolean`, as before. On both paths it still runs after the pure prefix and before `requirePlugin`, the model check and any write, so the order of check results has not changed. The decode runs once per request and its value is carried down (`checkLaunchRequest`/`checkResumeRequest` return it). No call site discards an error. `pluginMissing` moved to `launcherrors.go` with its message unchanged. The pinning tests are `TestLaunchPlugin_NonBooleanIs400`, `…ArgvWireRepoAndEnv` ("plugin null reads as false") and `…MissingPluginFolderIs500AndCreatesNothing`.

## Build & Tests

E2E tests: pass (375 passed, scoped to 38 files incl. `plugin-launch.spec.ts`, `cli-plugin.spec.ts`; full sweep at Completion) · Daemon tests: pass (`go test -count=1` over the 13 affected packages, all `ok`; `make test` whole as D100; race runs at Final Validation) · Web tests: pass (3919 / 140 files) · Render tests: pass (667) · Daemon build: pass · Web build: pass · Lint: pass (golangci 0 issues, Biome 550 files clean, e2e-lint, render-lint) · contrast 0 failures ×3, kb check 0 problems, versions, features-scope, comment checks + ledger: pass.

All results come from `$GATES_LOG_DIR` (`gates-mph-c2`, 0 failed lines). Its suite lines were reused from the ledger: code fingerprints go `8c7f41b9…` and web `a96c42c3…` were proved PASS by `gates-mph-c1w3` (built at `860a8505`). The only commits since then, `2ee1edfc` and `44daf2f8`, touch `plans/` alone. Counts are read from that run's logs (`07-W101`, `08-e2e`, `09-D100`, `11-R100`). The `WARN size` and e2e-level census lines are review-maintainability's.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D100 | `make test` | pass (ledger PASS on go fp `8c7f41b9`; `c1w3/09-D100.log`, every package ok) |
| D101 | `go build ./...` | pass (ledger PASS, same fp; `c1w3/04-D101.log` empty = exit 0) |
| D102 | `make lint` | pass (ledger PASS; `c1w3/05-D102.log` 0 issues) |
| D103 | `make check-render-fixtures` | pass (ledger PASS; `c1w3/10-D103.log`, 144 scenarios up to date) |
| W100 | `make web-build` | pass (ledger PASS on web fp `a96c42c3`; `c1w3/06-W100.log`) |
| W101 | `make web-test` | pass (ledger PASS; `c1w3/07-W101.log`, 3919 passed) |
| R100 | `make render-test` | pass (ledger PASS; `c1w3/11-R100.log`, 667 passed) |
| E100 | `make e2e` | pass, scoped (ledger PASS on the scoped `make e2e SPECS='…'`; `c1w3/08-e2e.log`, 375 passed over 38 specs) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. `kb:adr/cli-note-append-separated-by-blank-line` is `proposed` with `refs: plan:muster-plugin-harness`, and the proposed `cli-note-append-read-then-write` now points at it. `doc-delta.md`'s cli line names the blank-line separator. The launch line "otherwise the folder's last choice" is now true (Major 1 fixed). rail and canary are promoted to Features and ingest is added to Touches (for a comment in `claudecode/settings.go`); `kb check` reports 0 problems. The plan.md text that still says single newline is Minor 1 `[orchestrator]` |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | Plugin row and fixed-size dialogs match `mockups/resume-and-size.html` (control A) | pass (structure) | The delta changes no markup. In `style.css`, `flex: none` moved into the one `.group-slot` block, so the computed result is the same. How it looks is review-browser's |
| V2 | No Claude Code flag name or settings layout outside `internal/claudecode`; tests outside it take the names from that package | pass | `internal/server/plugin_harness_test.go:37` now uses `claudecode.PluginDir`/`PluginSettingsPath` (cycle-1 Minor 2 fixed). Flag names stay literal, as the neighbouring server tests do; no exported constant exists |
| V3 | The skill stays a short index pointing at `musterd help <command>` | pass | `SKILL.md` is unchanged in the delta (642 words) |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass. The delta adds no Claude Code format knowledge outside `internal/claudecode`; the server test now takes the layout from that package |
| 2 | No terminal-output state parsing | pass. Not touched |
| 3 | Non-blocking hook handler | pass. No hook path touched (`settings.go` change is a comment) |
| 4 | tmux via dedicated socket / sizing | pass. No tmux call added |
| 5 | No payload logging | pass. No log line added |
| 6 | Empty-gauge honesty | pass. N/A |
| 7 | Identity on tmux target | pass. Not touched |
| 8 | No settings trespass | pass. Not touched |
| 9 | No real `claude` outside canary | pass. The new E2E tests use the stub |

## Delta (delta re-review only)

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| Major 1 `[web-impl]` `web/src/features/launchresume.ts:activate:resume pick leaks to New`: a Resume visit overwrites the New tab's switch | resolved | `dca176f4` (kept by `879f124b`, which leaves `launchplugin.ts` alone) | Read the diff. `onPickChange` writes only `resumeChecked`/`resumeKept` via `setResume`. Restores and `selectRecent` write only `newChecked` via `set`. A user toggle writes the value of the tab that is showing (`launchplugin.ts` change listener), and `touched.plugin` follows only a New toggle. `place()` re-renders input and hint from the shown tab's value, and `checked()` is what both submit paths send. Out-of-order arrivals were traced: repos answering while Resume shows update New's value without showing it, and a list answering while New shows updates Resume's value without showing it. The change adds no other behaviour; the hint logic is unchanged apart from the per-tab `kept`. Green: e2e 375, render 667 |
| Major 2 `[render-tests]` `web/render/launch-plugin.spec.ts:New after Resume:switch value uncovered` | resolved | `932c2da5` (render), `860a8505` (E2E) | Render: folder `plugin-on`, newest pick `plugin:false` → Resume off → New on; a New uncheck survives a pick of `plugin:true`. The render log records it red on the pre-fix bundle. E2E adds both directions with the POST body, argv and wire row checked. The e2e-specs log records both red under a throwaway re-leak. The routed past-sessions payload matches `kb:anchor/sessions.past` field for field |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[orchestrator]** `plans/muster-plugin-harness/plan.md` still states the single-newline join in places, against amended REQ-30:
   - D22 (`plan.md:296`, "leaves the note as the old text, a newline, then the text");
   - Testing step 7 (`plan.md:263`, "adds one before the text");
   - the `## Doc Delta` cli line (`plan.md:369`, "adds a line to the note").

   `doc-delta.md`, which doc-reconcile promotes, is already correct, and so are the code and tests. A fix must make D22 and step 7 name the blank-line separator, so the criterion text matches what D22 asserts.
   id: plans/muster-plugin-harness/plan.md:D22:single-newline text after REQ-30 amendment | confidence: 90

### Notes

1. **[note]** Outside the delta: `internal/claudecode/plugin/skills/cli/SKILL.md:23` says "`-append <text>` adds a line instead". With the blank-line separator, the text is added as a new paragraph. This is shipped text Claude reads, but the wording is not wrong enough to mislead an agent. The orchestrator carries it to the proposed backlog.
2. **[note]** Both append ADRs (`cli-note-append-read-then-write`, `cli-note-append-separated-by-blank-line`) list `features: [cli, notes]`, and the separator changes what the notes panel shows for a CLI append (paragraphs). `notes` is in neither `**Features**` nor `**Touches**`. features-scope passes because no `notes` source file changed. The orchestrator can add it to Touches if doc-reconcile should read the notes spec.
3. **[note]** For doc-reconcile: `doc-delta.md:40` still heads the rail line "(Touches; via protocol)", but rail is now under Features.
4. **[note]** The render test "a toggle on Resume does not reach New" also passed before the fix (the render log says so). It is a regression guard, not the falsifier. The falsifier is the test above it, which was red before the fix.
5. **[note]** For review-browser: the held height is now owned by `launchresume.ts` through a `ResizeObserver` on `#launch-error` (`applyHold`). How it measures on screen across error sequences is theirs.
