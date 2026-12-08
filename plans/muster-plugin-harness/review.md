# Review: muster-plugin-harness

**Plan**: muster-plugin-harness
**Verdict**: approved
**Cycle**: 2
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code approved, browser approved, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: Muster plugin harness

**Plan**: muster-plugin-harness
**Part verdict**: approved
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

## Browser review

# Browser review: Muster plugin harness

**Plan**: muster-plugin-harness
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 14919 words (budget 30000)
**Rig**: `bin/musterd` built at 44daf2f8 (`make web-build build` under `bin/gatelock run --exclusive`; tree dirty only in `orchestration-state.json`); one scratch daemon per test from `web/e2e/helpers/fixtures.ts` (data dir `…/T/muster e2e-4c61d8fb-*`, space-bearing; private `-S` tmux socket inside it, removed on teardown, 0 left afterwards); E2E stub `claude` (`muster e2e-stub-953c0b15a8cc21d6/claude`); headless Chromium through one throwaway spec run in the foreground, deleted. Gates log `gates-mph-c2`: 0 failed lines.

## Delta

| Prior issue | Fix commit | Verified how |
|---|---|---|
| browser Major 1: a Resume pick changed the New tab's switch | dca176f4 (`launchplugin.ts` keeps separate New and Resume values; `setResume` on pick) | Folder `lastPlugin` false, pointer only, on Focus and on Tiles: New unchecked → Resume default pick checked, kept hint → New **unchecked**, New hint, 1 visible switch. Space on New → checked, `activeElement` `plugin-switch` before and after 1.2 s. Resume again, pick "Plugin off session" → unchecked, kept hint → New still **checked** (the user's New value). Click off → Launch body `plugin:false`, `/api/state` row `plugin:false`, pane start command has no `--plugin-dir`, folder `lastPlugin` false. Pass on both hosts. |
| browser Minor 1: daemon-down, after a failed Launch, New 22 px taller than Resume | 879f124b (`launchresume.ts` holds the total and subtracts the live error height, ResizeObserver on `#launch-error`) | Re-measured (orchestrator's Minor, surface in the delta): daemon SIGTERMed, open: New/Resume/New 689.59/689.59/689.59; after Launch 1: 689.59 ×3; after Launch 2: 689.59 ×3. Pass. |
| browser Decision 1 (settled A, blank-line separator) | c921011b, d7f64bd5 | `-append` twice on "first line": raw `"first line\n\nsecond line\n\nthird line"`; panel, `/note.html` window and rail-card peek each render separate `<p>`s. Edge cases: note ending `\n` → `"…\n\nb appended"`; ending `\n\n` → `"blank end\n\nb2"` (no third newline). Usage line: "add TEXT to the end of the note after a blank line". Pass. |

## Matrix

Delta surfaces only: the launch dialog's plugin row on both tabs (`launchplugin.ts`, `launch.ts`, `launchresume.ts`, `.group-slot` in `style.css`) and the note display (`-append` join). Cells on untouched surfaces (Settings one-height, REQ-34 card menu, REQ-17 wheel scroll) were measured in cycle 1 and not re-driven. Heights are `getBoundingClientRect().height` of the `<dialog>`.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-9 | focus | data | switch under Start in, New hint shown | pass | switch 381,667 (30x16); computed `block/visible/1`; hint y688–719 `block/visible/1`; 1 visible `role=switch` |
| REQ-9 | tiles | data | same | pass | same boxes, opened from Tiles (aria-pressed true) |
| REQ-9 | focus | keyboard | Space toggles, keeps focus over a tick | pass | `activeElement.id` `plugin-switch` immediately and after 1.2 s, checked false→true |
| REQ-9 | focus | daemon-down | row toggles | pass | banner `display:block` "musterd unreachable — …"; click false→true |
| REQ-10 | focus | data, after a Resume visit | New shows the folder's `lastPlugin` | pass | see Delta row 1 |
| REQ-10 | tiles | data, after a Resume visit | same | pass | see Delta row 1 |
| REQ-10 | focus | data, user set New on, then Resume pick off | New keeps the user's value | pass | New checked after Resume pick "Plugin off session" (focus and tiles) |
| REQ-10 | focus | daemon-down, after a Resume visit | New keeps the user's value | pass | New clicked on → Resume (folder hint, unchecked) clicked on → New checked |
| REQ-11 | focus/tiles | data | Launch carries the shown value | pass | body `plugin:false`, wire `false`, no `--plugin-dir` (both hosts) |
| REQ-11 | focus | data, Resume | Resume submit carries the shown value | pass | "Never in Muster" (folder true) clicked off → body `{resumeSessionId:"claude-plugin-never", plugin:false}`, argv `--resume claude-plugin-never --permission-mode default`, wire `false` |
| REQ-12 | focus | data | switch under Group in the resume slot | pass | parent `#launch-plugin` inside `#group-resume-slot`; slot 628–734 below list 493–627; switch y682.5 inside dialog 116–784 |
| REQ-12 | focus | smallest-host 520x480 | switch reachable | pass | list 406–544 `overflow-y:auto` sh1353 > ch138; switch scrolled to y360.6 inside dialog 18–462 |
| REQ-12 | focus | keyboard on Resume | Space keeps focus | pass | `activeElement` `plugin-switch` after 1.2 s |
| REQ-13 | focus/tiles | data | known pick sets switch + kept hint | pass | default pick: checked, "Kept from this session's earlier Muster launch." y704–719 visible; "Plugin off session": unchecked, kept hint |
| REQ-13 | focus | data, user change on Resume then a tab round trip | Resume keeps the user's change | **FAIL** | folder true: Resume default pick checked → Space → unchecked → New → Resume: **checked** again, kept hint (Minor 1) |
| REQ-14 | focus | data | unknown pick takes folder choice + folder hint | pass | "Never in Muster", folder true: checked, "This folder's last choice." |
| REQ-14 | focus | daemon-down | Resume shows folder hint | pass | Resume: unchecked, folder hint visible |
| REQ-16 | focus | data, 1280x900 | one height | pass | 667.59 New/Resume/New; filter-to-none 667.59 |
| REQ-16 | focus | smallest-host 520x480 | one height | pass | 444 ×3; filtered 444 |
| REQ-16 | focus | data, error appears on Resume (POST forced 500 by route) | one height | pass | error shown h36 on Resume: 667.59 (520: 444); cleared by a pick: 667.59; then New/Resume/New 667.59 ×3 |
| REQ-16 | focus | data, error on New, then again | one height across tabs | pass | 703.59 New/Resume/New after error 1 and after error 2 (520: 444 ×3) |
| REQ-16 | focus | daemon-down, after a failed Launch | one height | pass | 689.59 ×3 after Launch 1 and Launch 2 (was the cycle-1 Minor) |
| REQ-30 / E7 | focus note panel | data | each `-append` its own paragraph | pass | `<p>`s `["first line","second line","third line"]` |
| REQ-30 / E7 | pop-out `/note.html` | data, live | same, live | pass | `[…,"third line"]` then `[…,"fourth line"]` after a further `-append` with the window open |
| REQ-30 / E7 | rail card peek | data | same | pass | tooltip "read-only" `<p>`s `["first line","second line","third line","fourth line"]` |
| REQ-30 / E7 | tiles | — | | N/A — the tile glyph opens the same panel; peek and panel measured | |
| §6 honesty | focus | daemon-down | daemon-down surfaced loudly | pass | `#banner` display block |
| §6 / §7 other rules | — | — | | N/A — no gauge, mode, state word, cost or terminal surface in the delta | |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[web-impl]** A change the user makes to the switch on the Resume tab is undone by a trip to New and back. Folder `lastPlugin` true: Resume's default pick shows the switch on with the kept hint; Space turns it off (focus kept); click New, click Resume: the switch is on again with the kept hint, and nothing the user did re-picked the row. What is shown is what is sent (Resume then sent the shown value), so nothing launches against the user's eyes, but their choice is lost silently. A fix must make true: returning to Resume shows the value the user last set there for the same pick; only a new pick replaces it. — `web/src/features/launch.ts` (`onPickChange` → `plugin.setResume` fires again on re-activation), `web/src/features/launchplugin.ts`
   id: web/src/features/launch.ts:onPickChange:resume toggle reset on revisit | confidence: 70

### Notes

1. **[note]** The cycle-2 gates log (`gates-mph-c2`) holds 19 lines and none is `web-build` or `e2e`; I could not read a scoped E2E result from it. The binary I drove is my own `make web-build build` at 44daf2f8.
2. **[note]** The Resume-tab error cells used `page.route` to answer the launch POST with a 500, since a real resume of an ended session succeeds against the stub. The UI path from the response on (error line, hold) is the real one.
3. **[note]** Outside the delta: the cycle-1 notes (Settings `visibility:hidden` panels, "Mark as unread" offered on a working session, daemon-down Launch saying "Choose a directory to launch into.") still hold as observed; the last was seen again here.

## Maintainability review

# Maintainability review: Muster plugin harness

**Plan**: muster-plugin-harness
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 27086 words (budget 30000)
**Scope**: delta: 15 non-test files from `git diff bdce2f3f..HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Delta

| Prior issue | Fix commit | Verified how |
|-------------|------------|--------------|
| Major 1: `sessionIDs` copies `numbers` (`internal/cli/call.go`) | c921011b | `rg -n "func number\|func numbers\|func sessionIDs\|func parseList\|parseList\(" internal/cli` shows one loop, `parseList` (call.go:138). `numbers` (call.go:150) and `sessionIDs` (call.go:184) are one-line callers, and the per-element parse is their only difference. Fixed. |
| Major 2: `pluginOn` re-implements `decodeNullable`; the request is decoded five times, three sites drop the error; sentinel `errPluginNotBoolean` that no caller branches on | c921011b | `rg -n "pluginOn\|errPluginNotBoolean\|checkPluginPresent\|decodePlugin" internal --glob '!*_test.go'` finds only `decodePlugin` (launcher.go:93, which calls `decodeNullable[bool]`). It is called once per path: `checkLaunchRequest` (launcher.go:289) and `checkResumeRequest` (launcherpast.go:37). Each returns the decoded `bool` beside `launchGroup`, and `Launch` and `launchResume` read that value. No `_` discards remain. The sentinel is gone. The `len(raw) == 0` early return matches `resolveLaunchGroup`'s handling of `GroupID` (launchergroup.go:26). Fixed. |
| Major 3: `WritePlugin` rewrites `<data-dir>/plugin/` non-atomically beside an atomic sibling (confidence 70) | none | The merge put this below threshold and did not route it. It is filed as a proposal in `plans/muster-plugin-harness/proposed-backlog.md` (00183b55), with the open measurement question (an `/interface-probe`). `internal/claudecode/plugin.go` is not in the delta, and the `design:` line in daemon Decisions is unchanged. Not re-filed: the finding stands as written in cycle 1 and has been handed to `/land`. |

Prior Minors are the orchestrator's to check. For reference, the delta also moves `pluginMissing` into launcherrors.go with a `msgPluginMissing` const (launcherrors.go:44, :58), and removes the following: `call.version` (`c.io.Version`), the local `isNullableBoolean` (now in decode.ts:35), `PluginTab` (`LaunchTab` is used), and the second `.group-slot` block (style.css:4960 is the only one). `Launch` no longer appears in the size log.

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/claudecode/settings.go | — (comment only) | n/a | — | pass |
| internal/cli/call.go | its own `number`/`sessionID` | n/a (fix) | — | pass |
| internal/cli/cli.go | call.go `call` struct | yes (`Streams.Version`) | — | pass |
| internal/cli/cmd_misc.go | `runStatus` (same file) | yes | — | pass |
| internal/cli/cmd_session.go | `runTextField` (same file) | stale (see note 2) | — | note |
| internal/server/launcher.go | nullable.go, launchergroup.go, launcherrors.go, launcherpast.go | yes (RawMessage line) | filelen 682, no reason (prior Minor 6) | note |
| internal/server/launcherpast.go | launcher.go `checkLaunchRequest` | yes | funlen launchResume (pre-existing) | note |
| internal/server/launcherrors.go | its own constructors and `msg*` consts | n/a | — | pass |
| web/src/api/launch.ts | protocol/decode.ts | n/a | — | pass |
| web/src/features/launch.ts | launchgroup.ts, launchresume.ts | yes | filelen 880, reason holds (cycle 1) | pass |
| web/src/features/launchplugin.ts | launchgroup.ts | yes ("state owner for the switch value is launchplugin.ts") | — | note |
| web/src/features/launchpluginchoice.ts | sessions/permission.ts `LaunchTab` | yes | — | pass |
| web/src/features/launchresume.ts | focus.ts, notes.ts (ResizeObserver users) | yes (Fix Attempt 3) | — | Minor 1 |
| web/src/protocol/decode.ts | its own `isNullableString`/`isBoolean` | n/a | — | pass |
| web/src/style.css | `.group-slot` rules | n/a | — | pass |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[web-impl]** `web/src/features/launchresume.ts:203` wraps its observer in `if (typeof ResizeObserver !== "undefined")`. This is the only such guard in the tree: `rg -n "typeof ResizeObserver" web/src` returns this line alone. Every sibling constructs the observer unguarded: `focus.ts:163` and `:179`, and `notes.ts:345` (`const slotWatch = new ResizeObserver(relayoutPopped);`). Conventions § Design "Match the siblings". No unit test constructs `initLaunchResume` (`rg -ln "initLaunchResume|initLaunchModal" web/src --glob '*.test.ts'` is empty), so the guard protects no measured environment. The dashboard targets Chrome only. Fix Attempt 3 mentions the guard ("guarded by `typeof`") but gives no reason. A newcomer reading it will assume some runtime lacks the API and that the held-height rule degrades there. What a fix must make true: either the observer is constructed the way its siblings do it, or a `design:` line names the environment the guard serves.
   id: web/src/features/launchresume.ts:applyHold:unguarded-sibling divergence | confidence: 75

### Notes

1. **[note]** `checkLaunchRequest` (launcher.go:289-295) and `checkResumeRequest` (launcherpast.go:37-43) each spell the same two-step sequence: `decodePlugin(req.Plugin)`, then `l.requirePlugin(plugin)`, each with its own early return. Before the fix the pair lived once in `checkPluginPresent`. Both steps are shared helpers, so this is not a second implementation. A third launch path would still have to remember the pair.
2. **[note]** For review-work: the daemon Decisions line "`joinNote` adds a newline only when the note lacks one" (daemon-implementation.md:44) no longer describes `joinNote` (cmd_session.go:314), which now separates with a blank line. The decision is recorded in `plans/muster-plugin-harness/decisions/note-append-separator`. Also, daemon-implementation.md has no "Fix Attempt (review cycle 1)" entry for c921011b.
3. **[note]** `launchplugin.ts` now mirrors its checkbox into `newChecked`/`resumeChecked` and listens to the input itself. Its sibling `launchgroup.ts` states the opposite rule in its header: "The select is the state: its chosen value is read from the control, never mirrored". The divergence has a reason that holds, because one control cannot hold a value per tab, and Fix Attempt 1 names `launchplugin.ts` as the owner. The module still has no header comment saying so, while `launchgroup.ts` has one. A reader comparing the two will look for one.
4. **[note]** The input now has two `change` listeners in two modules, and they decide "which tab" from different state. `launchplugin.ts` reads its own `tab`, set by `place()`. `launch.ts:771` reads `resume.isActive()`. They agree because `launch.ts` calls `place()` on every tab switch. If one ever moves without the other, a toggle would be credited to the wrong tab.
5. **[note]** Cycle 1 note 6 still applies. `launchresume.ts` again holds `errorEl`, a second handle on the node `launch.ts` owns, and it is now also observed. The dialog-height rule (`heldTotal`, `applyHold`) is owned by the Resume sub-controller, which Fix Attempt 3 states as its design.
6. **[note]** `internal/server/launcher.go` is 682 lines (size log, filelen) and still has no reason in Decisions. That was prior Minor 6, which is the orchestrator's to check. The delta shrank the file by 11 lines.
