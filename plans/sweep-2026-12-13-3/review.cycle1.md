# Review: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Verdict**: needs-changes
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code approved, browser approved, maintainability needs-changes

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 51492 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes. `tiles`, `effortstrip`, `options`, `selectbar`, `surfaceseg` and `dropguard` test files are deleted. The surviving `dragreorder`, `settings`, `anchored`, `launch` and `launchpast` tests call plain functions. `notify.test.ts` mocks `lowestShownBottom` and builds no layout anchors. | W1, W2 green | pass |
| REQ-2 | Yes. Every named function is exported where the plan puts it: `tileFooter` and `tileChromeModel` in `sessions/card.ts`, `radioChoice` and `adjacentTab`, `dragStep`, `anchoredPosition` and `pointPosition`, `effortStripSignature` in `sessions/effort.ts`, `launchFooterView` and `resumeFooterView`, `pastHeadText`, and `notifyStackTop`. The DOM writers call them. | W3 green. Each function has a table test. | pass |
| REQ-3 | Yes. The b rows are re-homed as follows. groups.spec gets the options reopen row, the select bar on `ended-pair`, and the `.cnt` node across a tick. notifications.spec gets the reopen that does not write the tab. The plain-shell E6 step covers busy → gone. rename.spec E11/E12 covers the field surviving mid-edit. The tile drag-focus row is deleted, with `focuskeep.ts:84-96` cited in render-tests.md. | R1, E1 green | pass (see Minor 2) |

## Build & Tests

- **E2E tests:** pass. 356 tests, scoped to 40 files (`NOTE e2e scope`).
- **Daemon tests (race):** skipped by the gate run, because no `.go` file changed. The whole suite runs at Final Validation.
- **Web tests:** pass, 3656 tests.
- **Render tests:** pass, 675 tests.
- **Daemon build:** pass.
- **Web build:** pass.
- **Lint:** pass (`golangci-lint` 0 issues, `web-lint` clean, `render-lint` clean, `e2e-lint` clean).

All results are read from `$GATES_LOG_DIR` (`gates-sweep-2026-12-13-3-c1`): 33 lines, 0 failed, 4 warn-only.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| build | `go build ./...` | pass |
| lint | `make lint` | pass |
| web-build | `make web-build` | pass |
| web-test | `make web-test` | pass (3656) |
| renderfix-tag | `renderfix_tag` | pass |
| render-lint | `make render-lint` | pass |
| web-lint | `make web-lint` | pass. Its 3 unit-lint warnings are `notify.test.ts`'s `document`/`window` seam stubs, left for part 4 (answer 3). |
| contrast | `make contrast` | pass |
| features-inventory | `features_inventory` | pass |
| versions | `make check-versions` | pass |
| e2e-honest | `! rg -n 'test\.(skip\|fixme\|only)\(' web/e2e` | pass |
| kb-check | `make check-kb` | pass |
| e2e-lint | `make e2e-lint` | pass |
| features | `go tool kb scope --plan sweep-2026-12-13-3 --touch` | pass |
| comments | `comment-checks.py --gates` | pass |
| comment-ledger | `commentpass verify` | pass |
| behind-main | `behind_main 15744919` | pass |
| criteria | `criteria-check.py` | pass |
| doc-checks | `doc-checks.py --skip-diagrams` | pass |
| suite-docs | `suite_docs_guard` | pass |
| size | `size-warn.sh --changed` | WARN: `card.ts` is 520 lines. This is review-maintainability's to read. |
| e2e-level | `e2e-lint.sh --census` | WARN: 21 of 614 tests touch no daemon. None of them is in a file this plan changed. |
| unit-dom | `unit-lint.sh` | WARN: the same 3 notify seam stubs (part 4) |
| test | `make test` | SKIP: no Go change. It runs at Final Validation. |
| render-fixtures | `make check-render-fixtures` | pass (144 scenarios) |
| render-test | `make render-test` | pass (675) |
| e2e | `make e2e SPECS='…40 files…'` | pass (356) |
| test-cost | `test-cost.py` | WARN-only: vitest −105, render +1, e2e ±0 |
| W1 | `cd web && ! (sh scripts/unit-lint.sh --census \| grep -E 'WARN  src/render/(tiles\|…\|launchpast)\.test\.ts')` | pass |
| W2 | `cd web && ! grep -nE 'getBoundingClientRect\|getClientRects' src/features/notify.test.ts` | pass |
| W3 | `cd web && npx vitest run src/render/ src/sessions/card.test.ts src/sessions/effort.test.ts src/features/notify.test.ts` | pass (300) |
| W4 | `make web-lint` | pass. Deduped to the gates' web-lint line, same command. |
| R1 | `make web-build && … playwright test -c playwright.render.config.ts render/tiles.spec.ts render/groups.spec.ts render/notifications.spec.ts render/surfaces.spec.ts` | pass (92) |
| E1 | `make e2e SPECS='e2e/plain-shell.spec.ts e2e/rename.spec.ts'` | pass (28) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. This is a sweep batch, so the TODO tick is the loop's on `main`. No `deviation:` or `doc-delta:` lines appear in any log. The Doc Delta says "No doc change", and that holds: no doc outside `docs/history` names any moved symbol (`stripSignature`, `placeStack`, `renderTileGeometry`, `updateTileChrome`, `draggingId`, `focusedBeforeDrag`), and no module changed directory. |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | Every deleted **a** row's cited covering assertion is still present; every **a†** / **d** / unreachable deletion cites the production path | pass | **Covering assertions.** About 70 cited lines were read in this tree. tiles: `render/tiles-groups.spec.ts:285,291,309,312,313,316,317,321,331,347,361,471,540,694` and `e2e/tiles.spec.ts:253,264,273,289,336,349`. settings: `render/notifications.spec.ts:57,67,73`, `render/theme.spec.ts:52`, `e2e/theme.spec.ts:107`, `e2e/rail-activity.spec.ts:81`, `e2e/tiles-controls.spec.ts:453-458`. surfaceseg: `render/surfaces.spec.ts:79,89,95`, `e2e/terminals.spec.ts:98,127,552,558,564,778-780,1032`, `render/terminals.spec.ts:36,107,179,181`, `e2e/reader.spec.ts:696,702`. dropguard: `render/drop.spec.ts:30,33`, `render/tiles.spec.ts:77-82`. selectbar: `render/groups.spec.ts:527,532,545,554,561`, `e2e/groups-select.spec.ts:512,522,547`. options: `render/groups.spec.ts:1245`. dragreorder: `e2e/rail-drag-groups.spec.ts:88,169-171,182-185`, `render/tiles-groups.spec.ts:504,506,509,520`. launch and past-sessions: `render/launch.spec.ts:375,383`, `e2e/past-sessions.spec.ts:88,140,219-223,310,331`, `e2e/launch.spec.ts:341`. effortstrip: `render/focus.spec.ts:118,123`. notify: `render/notifications.spec.ts:436-438`, `src/dom.test.ts:55-72`. Each line holds the assertion cited.<br><br>**Unreachable and no-effect deletions.** settings #2: the only `open()` caller is `features/settings.ts:43`, verified. settings #3: `close()` runs on every `status` event (`features/settings.ts:49`), and closing a closed dialog has no effect. dragreorder's two a† rows cite `features/rail.ts:157`, `railsections.ts` and `features/tiles.ts:272-273`. dropguard's two a† rows are written out. options "clears for no rows" is reachable (`groupdialogs.ts:93-94`), but the move row is then hidden, and `e2e/groups.spec.ts:476` asserts that. The tile drag-focus b row cites `focuskeep.ts:84-96`: `controlKeyOf` reads only the active element's own dataset, and no tile header control carries those keys. |
| RV2 | Extractions change no displayed string, DOM write order or drag outcome; `dragStep` reproduces the snapshot lifecycle; `anchoredPosition` gives `placeAnchored`'s coordinates | pass | **Diff read against `main`.** tiles: same strings, and the class, glyph, state word and maximise writes keep their order. settings: same guard and wrap. anchored: identical arithmetic, with the `DOMRect` passed as `Box`. effortstrip, launchpast and notify are verbatim moves (`Math.round(Math.max(52, b + 8))`).<br><br>**dragreorder.** The mousedown capture happens only from the handle. dragstart sets the id and leaves focus alone. `drop` returns `IDLE_DRAG`, so the snapshot is consumed once and a second drop needs a new dragstart. dragend returns `IDLE_DRAG`. A zone key beats a target, and a self or null target gives no effect. `clearDragState` still runs before `onDropZone`/`onMove`, as before.<br><br>**launch footers.** One trivial write-order swap: see Note 1. |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (web-only test refactor, no Claude-Code-format knowledge added) |
| 2 | Terminal-output state parsing | pass (none) |
| 3 | Blocking hook handler | pass (no daemon change) |
| 4 | Bare tmux | pass (no tmux invocation) |
| 5 | Payload logging | pass (none) |
| 6 | Empty-gauge dishonesty | pass. `pastHeadText` keeps its null-count branch, so no fabricated "· 0" appears. No new absent-data path. |
| 7 | Session identity on `session_id` | pass (none) |
| 8 | Settings trespass | pass (none) |
| 9 | Real `claude` outside canary/probes | pass. The E2E steps post synthesized hook and status payloads through the existing `envelopedSessionStart` / `envelopedStatusLineFull` helpers. |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[web-tests]** The "class and state word" table in `web/src/sessions/card.test.ts` (`tileChromeModel: … class and state word`) does not compare `model.className` to the whole expected string. It checks `toContain` of the first two tokens plus an `endsWith(" ended")` comparison. `tileChromeModel` builds the class exactly (`tile ${STATE_CLASS[state]}${ended}${active}`), and `STATE_CLASS` is one token per state (`card.ts:74-81`). So the table can state the whole string, and an extra or misplaced token would currently pass. A fix must make each row assert `model.className` equal to its full expected class.
   id: web/src/sessions/card.test.ts:tileChromeModel class and state word:partial class assertion | confidence: 85

2. **[e2e-specs]** The new mid-edit step in `web/e2e/rename.spec.ts` ("renaming a live tile's header … (E11, E12)") cannot fail if the guard it re-homes is removed. That guard is `if (!isEditingName)` in `render/tiles.ts:104`.
   - **What removing the guard does.** While the editor is open, `.nm` holds only the input (`render/rename.ts:112` `container.replaceChildren(field)`). So `requireElement("button.rename", nameEl)` would throw, and the rest of the tile's chrome update would abort: location, context, timer, model and state word.
   - **Why the step still passes.** The step asserts only the field's focus, value and node identity, and the header's `draggable`. A throw leaves all four untouched, and no e2e fixture traps page errors.
   - **What it already has but does not check.** The status post in the step carries `contextUsedPct: 77`, but nothing asserts it.

   A fix must make the step fail when the guard is gone, for example by asserting that the editing tile's chrome still updates (its context readout shows the posted 77%) while the field is open.
   id: web/e2e/rename.spec.ts:renaming a live tile's header:mid-edit step unfalsifiable | confidence: 70

### Notes

1. **[note]** `renderLaunchFooter` and `renderResumeFooter` (`render/launch.ts`) now write `textContent` before `hidden` in the no-path branch, where the old code wrote `hidden` first. Both writes happen in the same synchronous task and end in the same state, so nothing can observe the difference. RV2 still passes.
2. **[note]** `web/src/render/dragreorder.test.ts:12` passes `element: {} as never` inside its `FocusedControl` snapshot. The reducer never reads that value, so it is not a DOM stand-in in REQ-1's sense, and the census does not list it.
3. **[note]** The tile drag-focus b row was deleted, not asserted, under REQ-3's "no observable effect" clause. The disposition is in render-tests.md, and the shared handback is asserted at `render/rail.spec.ts:1222-1228`. The behaviour render-tests measured (a focused tile header button loses focus after a tile drag) exists on `main` too, so this plan did not cause it. It is proposed in `proposed-backlog.md`.
4. **[note]** For review-maintainability: `updateTileChrome` now builds the card view model twice per pass. `tileChromeModel` builds it once, and the `claudeNote` read at `render/tiles.ts:112` builds it again.

## Browser review

# Browser review: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 14963 words (budget 30000)
**Rig**: `make web-build build` at 35295a13 (`bin/musterd` v0.37.2-19-g35295a13-dirty; the only dirt is the orchestrator's `orchestration-state.json`); per-test scratch daemons from `web/e2e/helpers/fixtures.ts` (data dir `$TMPDIR/muster e2e-ad768ed2-*`, space in the path; tmux socket `<data dir>/tmux.sock`; the harness's stub `claude` 2.0.0-e2e-stub); a throwaway spec `web/e2e/zz-review-browser-probe.spec.ts` run in headless Chromium in the foreground under the gate lock (`globalSetup`), then deleted. Teardown killed every daemon and ran `tmux -S … kill-server`. Afterwards no scratch dirs or processes were left, and `git status --porcelain` showed nothing of mine.

Gates log `gates-sweep-2026-12-13-3-c1`: 0 failed lines (`e2e` 356 passed, `web-build` green, R1 92 passed, E1 28 passed). So the app I drove matches the build that will ship.

**Scope.** The plan is a refactor (`**Shape**: refactor`, Edge Cases: none). The only requirement with a visible consequence is REQ-2's last sentence: "the DOM writers call them and behave as before". So the matrix rows are the ten extracted decisions, measured at the DOM writer each one feeds. Where geometry is involved, the oracle is **main's pre-refactor formula** (copied from `git diff main..HEAD`), evaluated in the page against the live rects. REQ-1 and REQ-3 concern unit, render and E2E tests, with no running-app consequence beyond REQ-2's rows, so they belong to `review-work`.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-2 `tileFooter` | tiles | data | footer geo = tmux size; marker "live", class `marker live`, shown | pass | 3 tiles `84×12` = tmux `84x12` each; marker `live` / `marker live`, computed `visible/block` |
| REQ-2 `tileFooter` | tiles (maximised) | data | geo follows the new size | pass | `169×27` while maximised, `84×12` after Back to the grid |
| REQ-2 `tileFooter` | tiles | data (stopped) | dead tile: geo empty, marker "stopped", class `marker` | pass | after Stop from ⋯ (`/api/state` `alive:false`): geo `""`, marker `stopped`, class `marker` |
| REQ-2 `tileFooter` | tiles | daemon-down | footer still rendered | pass | marker `live`/`marker live` visible; geo `84×11` (see Note 2) |
| REQ-2 `tileFooter` | focus / pop-out | any | — | N/A: the tile footer exists only in a tile | |
| REQ-2 `tileFooter` | tiles | no data | — | N/A: no tile without a session (`#tiles-empty`) | |
| REQ-2 `tileChromeModel` | tiles | data | class `tile <state>[ ended][ active]`, state word, note glyph class, maximise label and glyph | pass | `tile s-start active` / `tile s-start`; tstate `started`; `ng` for no note, `ng has` for the session given a note via `PUT …/note`; `Maximise`/`⤢` |
| REQ-2 `tileChromeModel` | tiles | data | maximise round trip by pointer | pass | click → `Back to the grid`/`⤡`; click → `Maximise`/`⤢` |
| REQ-2 `tileChromeModel` | tiles | data | `active` moves to the clicked tile | pass | after clicking tp-c's body: `["tile s-start","tile s-start","tile s-start active"]` |
| REQ-2 `tileChromeModel` | tiles | data (stopped) | `ended` class, state word "ended" | pass | `tile s-start ended active`, tstate `ended` |
| REQ-2 `tileChromeModel` | tiles | daemon-down | chrome kept; group control disabled | pass | `tile s-start`, `.ingroup` `disabled=true` |
| REQ-2 `radioChoice` | settings (over focus) | no data | theme, density and rail-activity radios by pointer change prefs | pass | `/api/state.prefs` `follow/2x2/turn` → `light/3x2/both`; `<html data-theme="light">` |
| REQ-2 `radioChoice` | settings | no data | radio by keys (ArrowUp from Light) | pass | prefs `theme: dark`, `data-theme="dark"` |
| REQ-2 `radioChoice` | settings | daemon-down | — | [note] not measured (Note 3) | |
| REQ-2 `adjacentTab` | settings | no data | ArrowRight/ArrowLeft move and wrap, focus follows, other keys ignored | pass | General→Notifications→(wrap) General; ←(wrap) Notifications→General; `document.activeElement` = the selected tab after a 1.1 s tick; `Home` changed nothing |
| REQ-2 `dragStep` | tiles | data | drag tile onto tile reorders the grid; drop onto self does nothing; no `.dragging`/`.drop-target` left | pass | `[1,2,3]` → `[2,1,3]` (real pointer `dragTo`); self-drop kept `[2,1,3]`; 0 / 0 leftovers |
| REQ-2 `dragStep` | tiles | data | a focused header control stays focused after a drag | FAIL, already known | `.ingroup` of tile 3 focused → `document.body` after the drag. The orchestrator disposed of this as unchanged behaviour (commit a950cfd2, `proposed-backlog.md`). See Note 1 |
| REQ-2 `dragStep` | rail (focus) | data | card onto a group header (zone effect) | pass | session 3 `groupId null→1` in `/api/state` |
| REQ-2 `dragStep` | rail | data | card onto a card in another group (move effect) | pass | session 4 `groupId null→2` |
| REQ-2 `dragStep` | rail | data | section header onto header (second installer on the same container) | pass | groups `pos` alpha 0 / bravo 1 → bravo 0 / alpha 1; DOM heads `["2","1","ungrouped"]`; 0 leftovers |
| REQ-2 `dragStep` | any | no data / daemon-down | — | N/A: nothing to drag with no sessions; with the daemon down a drop has no daemon to persist to, and the snapshot logic does not depend on it | |
| REQ-2 `anchoredPosition` | tiles | data | tile ⋯ menu (alignRight, right edge) at main's position, inside the viewport | pass | expected `1077px/107.5px` = actual; panel 1077,108–1267,335 in viewport 1280×800; `display:block`, `opacity:1` |
| REQ-2 `anchoredPosition` | tiles | data | group popover on a tile | pass | expected `784.34375px` vs style `784.344px` (CSS serialisation of the same value); top `121.5px` = `121.5px` |
| REQ-2 `anchoredPosition` | tiles | data, short viewport 900×360 | flips above when there is no room below | pass | `flippedAbove:true`; expected `416.71875/20.5` = actual `416.719/20.5`; panel 417,21–607,248 above opener 417,252 |
| REQ-2 `anchoredPosition` | tiles | data | Escape returns focus to the opener | pass | `activeElement` = `btn icon more` |
| REQ-2 `pointPosition` | rail | data | right-click menu at the pointer | pass | at (295, 595.5) style `295px/595px`: Chromium delivers integer `clientY`, so main's formula gives the same value. Panel 295,595–485,876 inside 1280×900 |
| REQ-2 `pointPosition` | rail | data, viewport 1280×330 | clamped inside the viewport | pass | at (296, 284.5): expected = actual `296px/41px`; panel 296,41–486,322 inside 330 |
| REQ-2 `anchored*` | pop-out | any | — | N/A: menus and popovers are not hosted in `/doc.html` or `/note.html` by this plan | |
| REQ-2 `effortStripSignature` | focus | data | strip shown with the warning sentence, bold levels | pass | `display:flex`, `visibility:visible`, `opacity:1`; "Asked for max — Opus 4.5 started at high."; bold `["max","high"]` |
| REQ-2 `effortStripSignature` | focus | data | same warning re-posted after a tick: nodes not rebuilt | pass | 5/5 tagged sentence nodes kept after 2.3 s plus a re-post |
| REQ-2 `effortStripSignature` | focus | no data | strip hidden | pass | `#effort-strip` has no client rects (not among the shown anchors) on the empty dashboard |
| REQ-2 `effortStripSignature` | tiles / pop-out | any | — | N/A: `#effort-strip` lives only in Focus | |
| REQ-2 `launchFooterView` | launch dialog | no data | footer shows the browse root, branch suffix hidden | pass | path = `<data dir>/browse-root`; `.suffix` `hidden`, computed `display:none` |
| REQ-2 `launchFooterView` | launch dialog | data | with nothing chosen: "—"; MRU pick: path + " · branch" | pass | `—` with suffix `display:none`; after clicking the recent: path `…/probe repo-4uyrun`, suffix ` · feat-probe` `display:inline` (`/api/repos` branch `feat-probe`) |
| REQ-2 `resumeFooterView` | launch (Resume tab) | no data | "—", suffix hidden | pass | `—`, suffix `display:none` |
| REQ-2 `resumeFooterView` | launch (Resume tab) | data | "<title>" + " in <dir>" for the selected row | pass | default row `Gamma talk in …`; after clicking Beta talk: `Resume Beta talk in …/probe repo-4uyrun` |
| REQ-2 `pastHeadText` | launch (Resume tab) | no data / data | "Claude sessions in <dir> · <n>" | pass | `Claude sessions in browse-root · 0`; `Claude sessions in probe repo-4uyrun · 3` (3 transcripts written) |
| REQ-2 launch/resume/past | launch dialog | daemon-down | — | [note] not measured (Note 3) | |
| REQ-2 `notifyStackTop` | focus | no data | `--notify-top` = main's formula (floor 52) | pass | expected `52px` = actual; stack top 52 |
| REQ-2 `notifyStackTop` | focus | data (effort strip shown) | stack below the strip; card not overlapping chrome | pass | anchors mainhead 95, strip 129 → `137px` = actual; in-page card box top 138 ≥ strip bottom 129, `opacity:1` |
| REQ-2 `notifyStackTop` | tiles | data (+ card) | below `#tile-bar` | pass | tile-bar 78 → `86px` = actual; card top 87 |
| REQ-2 `notifyStackTop` | focus | daemon-down | below the banner, which is shown prominently | pass | banner "musterd unreachable — …", `display:block`, 46–78; `86px` = actual |
| REQ-2 `notifyStackTop` | tiles | daemon-down (+ card) | below banner + tile-bar | pass | banner 78, tile-bar 110 → `118px` = actual; card top 119 |
| §6/§7 | all of the above | all | honesty and terminal rules | pass | daemon-down surfaced (banner) in both views; no Done state, no cost display; the diff does not touch the terminal surface |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** Tiles: a focused tile header control (`.ingroup`) lost focus after a tile drag (moved to `document.body`). The orchestrator already disposed of this (a950cfd2): it is the same behaviour as main, because no tile header control has a `controlKeyOf` key, and it is filed in `proposed-backlog.md`. I did not re-run this cell on main's binary. My reading of the diff agrees: `dragStep` carries the mousedown snapshot exactly as the old `focusedBeforeDrag` did.
2. **[note]** Outside this plan's diff: with the daemon down, a tile's footer read `84×11` after the banner took height (it was `84×12` before). I could not check it against tmux in that state, and the geometry value comes from the fit path, not from `tileFooter`. If anyone pursues it, the question is whether a footer may show a size tmux never received while the daemon is unreachable (kb:lesson/tiles-never-refit-behind-pattern-match).
3. **[note]** Not measured with the daemon down: the Settings radios and the launch/Resume footers and head. These writers are pure functions of local selection, and the dialog needs the daemon to list anything, so I judged that cell low-yield rather than impossible.
4. **[note]** For `review-maintainability`: the JSDoc above `renderLaunchFooter` and `renderPastHead` now sits above the newly inserted `launchFooterView` and `pastHeadText` in `web/src/render/launch.ts:233-244` and `web/src/render/launchpast.ts:29-33`. Also, `updateTileChrome` now builds the card view model twice per tick: once inside `tileChromeModel` and once for `claudeNote` (`web/src/render/tiles.ts:112`).

## Maintainability review

# Maintainability review: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 29560 words (budget 30000)
**Scope**: 10 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/features/notify.ts | notifypresence.ts, notifycards.ts, features/CLAUDE.md | changes table only (short inline helper, matches features/CLAUDE.md "inline when short") | none | pass |
| web/src/render/anchored.ts | features/notesgeometry.ts, render/popover.ts, render/CLAUDE.md | changes table only | none | pass (Note 2) |
| web/src/render/dragreorder.ts | focuskeep.ts, keyedreorder.ts, reader/find.ts | yes | none | Major 1 |
| web/src/render/effortstrip.ts | tilestabs.ts, railsections.ts, restartpanel.ts | changes table only ("moved/exported") | none | Minor 3 |
| web/src/render/launch.ts | features/launch.ts, launchpast.ts | yes (plan placement) | none | pass (Note 1) |
| web/src/render/launchpast.ts | launch.ts, features/launchpastlist.ts | yes (plan placement) | none | pass (Note 1) |
| web/src/render/settings.ts | features/settingstab.ts, features/settings.ts, dom.ts, menu.ts | yes (`radioChoice`) | none | pass (Notes 1, 3) |
| web/src/render/tiles.ts | tilestabs.ts, sessions.ts, focusview.ts | yes | none | Minor 1 |
| web/src/sessions/card.ts | liveview.ts, livetabs.ts, effort.ts, sessions/CLAUDE.md | yes (precedent `tileHeaderTimerText`) | filelen 520 (main 481), no reason | Minor 2 |
| web/src/sessions/effort.ts | card.ts, render/effortstrip.ts | none | none | Minor 3 |

## Issues

### Critical

None.

### Major

1. **[web-impl]** `web/src/render/dragreorder.ts` — `dragStep` is introduced as the owner of the drag state, but `installDragReorder` only partly runs through it. That gives the drag state two owners (§ Design "One owner per concept … Two places that must agree will not"). The call sites are only lines 179, 192 and 242:
   ```
   ./render/dragreorder.ts:155:  let drag: DragState = IDLE_DRAG;
   ./render/dragreorder.ts:167:    drag = IDLE_DRAG;                                         // clearDragState
   ./render/dragreorder.ts:179:    drag = dragStep(drag, {                                    // mousedown
   ./render/dragreorder.ts:192:    drag = dragStep(drag, { kind: "dragstart", id }).state;
   ./render/dragreorder.ts:242:    const { effect } = dragStep(drag, { kind: "drop", targetId, zoneKey });
   ```
   - No listener ever sends the reducer's `dragend` case. The `dragend` listener (line 249) calls `clearDragState()`, which writes `IDLE_DRAG` directly.
   - The listener throws away the state `drop` returns, and `clearDragState()` resets `drag` instead.
   - The `mousedown` listener returns early when `!fromHandle` (line 178), so the reducer's `fromHandle: false` branch can never run.

   As a result, `dragreorder.test.ts:76` ("clears the snapshot on an aborted drag (dragend without drop)") tests a transition production never takes. Someone could change how the listener resets the state, and that test would stay green. A fix must make two things true:
   - Every assignment to `drag` inside `installDragReorder`, including on drop and dragend, comes from `dragStep`. The DOM refs `dragItem` and `dropTarget` can stay in the listeners.
   - `DragInput` has no variant or field that the listeners never send.

   id: web/src/render/dragreorder.ts:dragStep:reducer bypassed on reset | confidence: 90

### Minor

1. **[web-impl]** `web/src/render/tiles.ts:112` — each tile now builds its card view-model twice on every render pass. `tileChromeModel` calls `buildCardViewModel(session, ctx.now)` (`web/src/sessions/card.ts:283`), and `updateTileChrome` calls it again only to read `claudeNote`: `applyClaudeMarker(root, buildCardViewModel(session, ctx.now).claudeNote);`. Main built `vm` once in `updateTileChrome` and read both `stateClass`/`ended` and `claudeNote` from it. A fix must make `updateTileChrome` use one card view-model per tile per pass.
   id: web/src/render/tiles.ts:updateTileChrome:view-model built twice | confidence: 95
2. **[web-impl]** `web/src/sessions/card.ts` — size-warn: `file is 520 lines (threshold 500) (filelen)`. The file was 481 lines on main, so this branch's `tileFooter`/`tileChromeModel` push it over, and `web-implementation.md` § Decisions gives no reason for the warning (§ Design "Size is read, not obeyed … fine with a reason in Decisions"). A fix must make one of these true: Decisions gives a reason that holds, or the file is genuinely restructured. A split made only to silence the warning does not count (kb:adr/process-size-linters-warn-never-fail).
   id: web/src/sessions/card.ts:tileChromeModel:filelen no reason | confidence: 95
3. **[web-impl]** `web/src/sessions/effort.ts:26` — `effortStripSignature` moved from `render/effortstrip.ts` into `sessions/`, with no `design:` line giving a reason. It is a DOM memo key: the builder writes it to `strip.dataset["signature"]`. Every sibling memo key stays private next to its builder in `render/`: `render/tilestabs.ts:56 function dotsSignature(tab: TileTab): string`, `render/railsections.ts:120`, `render/restartpanel.ts:54`. `sessions/CLAUDE.md` scopes that directory to "every derivation the views display", and a memo key is not displayed. A fix must do one of two things: keep the signature beside its builder like its siblings, or state in Decisions why this one differs (§ Design "Match the siblings … or says in Decisions why it diverges").
   id: web/src/sessions/effort.ts:effortStripSignature:memo key left render | confidence: 70

### Notes

1. **[note]** This branch adds eight DOM-free exports to `render/`: `anchoredPosition`, `pointPosition`, `dragStep`, `launchFooterView`, `resumeFooterView`, `pastHeadText`, `radioChoice` and `adjacentTab`. Two rules say this kind of logic belongs elsewhere:
   - `docs/conventions.md` § Composition roots: "A DOM-free decision … lives beside that controller in `features/`, not in `render/`".
   - `web/src/render/CLAUDE.md`: "a builder takes the computed value, never the raw data".

   Each helper is the extraction of logic that was already inline in its own builder, and the earlier sweep commit 5ca8b297 set the same precedent (`controlKeyOf`, `sizenoteState`, `tipAction`, `lastPinnedSessionId`, all in `render/`). The code therefore matches its siblings, and the rule text has stopped describing the directory. For doc-reconcile or the developer: either amend the bullet to cover "a pure helper only its own builder calls", or move the helpers. No agent change requested.
2. **[note]** `render/anchored.ts:25` `interface Size { width: number; height: number; }` is the same shape as `features/notesgeometry.ts:10` `export interface Size { width: number; height: number; }`. `render/` cannot import from `features/`, and the type is structural, so no change is requested.
3. **[note]** `adjacentTab` (`render/settings.ts:31`, `(index + step + count) % count`) uses the same wrap arithmetic as `reader/find.ts:55` `stepIndex(index, count, direction)`, `features/launch.ts:717/720` and `render/menu.ts:115`. Those copies are older than this branch, and the arithmetic was already inline in `settings.ts` on main. The extraction could have reused `stepIndex`, but no change is requested.
4. **[note]** `tileChromeModel`'s `glyphClass` (`session.note === null ? "ng" : "ng has"`) is also computed at `features/notes.ts:179`. Both copies existed before this branch (main's `tiles.ts` had the same inline line).
5. **[note]** The size gate skipped the TypeScript `dupl` check: `NOTE  node or web/node_modules/.bin/jscpd missing — TypeScript dupl skipped`. So no `dupl` data covers this branch's rewritten test files.
6. **[note]** No new module or dependency edge: every import in the diff was already present (`render/effortstrip.ts` → `sessions/effort.ts`, `render/tiles.ts` → `sessions/card.ts`). kb:diagram/web-components still holds.
