# Review: grouped-tile-view

**Plan**: grouped-tile-view
**Verdict**: needs-changes
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code needs-changes, browser needs-changes, maintainability needs-changes

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: Grouped Tiles view

**Plan**: grouped-tile-view
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 107367 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 tab bar, per-window chosen tab, fallback to All | Yes (`livetabs.ts` buildTabs/resolveChosenTab, `tiles.ts` TAB_KEY via `safeSessionStorage`) | Yes (W1, W6, R1, R4, tiles-tabs reload test) | pass |
| REQ-2 per-tab grid, first-visit fill, developer-only changes | Yes (`liveview.ts` settleGrid, `live.ts`). An emptied grid refills by itself, see decision 1 | Yes (W2, liveview.test, E4) | pass (decision 1) |
| REQ-3 ended tile stays until swap / tab change / leaving Tiles | Yes (`tiles.ts` endStay/endAllStays, pruneGrid keeps ended) | Yes (W3, E5, hide-ended test 2) | pass |
| REQ-4 active tile | Yes (pointerdown/focusin capture, `resolveActive`) | Yes (E3, E8 behavioural) | pass |
| REQ-5 bring on screen | Yes (`bringOnScreen`, `bringIn`, `tabForBringing`; focus.bringForward and launch reach it) | Yes (W2, W4, R7, E3, E8, E11, shortcuts.spec) | pass |
| REQ-6 ended chip opens the card menu | Yes (`onChip` → `railMenu.open`) | Yes (E5) | pass |
| REQ-7 maximise / restore, ended while maximised | Yes (`maximisedTile` drops a dead maximised tile) | Yes (E4, tiles-controls maximised test) | pass |
| REQ-8 tile ⋯ is the card menu; no own Stop/Resume/Remove | Yes | Yes (E5, tiles.spec) | pass |
| REQ-9 group control → Move to | Yes | Yes (E6, keyboard test) | pass |
| REQ-10 drag onto a tab | Yes (`data-tab-drop` on every tab but All; `dropOnTab` guards own tab and daemon down) | Yes (E2, R8) | pass |
| REQ-11 `+` → `New group` dialog, tab not chosen | Yes (`promptNewGroup`) | Yes (E2) | pass |
| REQ-12 note panel from the tile glyph | Partly: closing by the tile's own glyph leaves focus on the glyph, not the terminal (Major 1) | Partly: glyph-close focus not asserted (Major 2) | fail |
| REQ-13 diff viewer in the tile | Yes (`renderViewerBody`, `diff.toggle`, Escape via `openViewerId`) | Yes (R9, tiles-controls) | pass |
| REQ-14 model click dismisses the warning | Yes (`selectModel`) | Yes (E10) | pass |
| REQ-15 location panel on the repo readout | Yes (`createLocationPanel().attach` per tile) | Yes (R14, added-dirs/card-location repairs) | pass |
| REQ-16 tile limit in Settings, from the echo | Yes (`densityRadios`, `setChecked`, `resizeGrid`) | Yes (E1, R15, tiles.spec raise/lower) | pass |
| REQ-17 inbox | Yes (`inboxSessions`, `inboxLabel`) | Yes (W7, R1, E8) | pass |
| REQ-18 Hide/Show item in both ⋯ menus | Yes (`hideEndedEntry`) | Yes (E9, R11) | pass |
| REQ-19 reveal line | Yes (`#rail-reveal`, row reveal) | Yes (E9, R11, R12) | pass |
| REQ-20 focused card stays while hidden | Yes (`groups.sections` keeps `focusedId`) | Yes (E9) | pass |
| REQ-21 daemon `hideEnded` pref | Yes (`prefs.go`) | Yes (D1–D4 in `prefs_hideended_test.go`; D5 by `prefs_test.go` enum row) | pass |
| REQ-22 tab dots and count | Yes | Yes (R1) | pass |
| REQ-23 grid shape by count | Yes (`.grid[data-count]`) | Yes (R2) | pass |
| REQ-24 header order | Yes (template order matches) | Yes (R5, R6) | pass |
| REQ-25 second line | Yes | Yes (R5, R10) | pass |
| REQ-26 footer + diff chip polled per on-screen tile | Yes (`polledIds`) | Yes (R5, tiles-controls, diff.spec) | pass |
| REQ-27 off-screen row | Yes | Yes (R3) | pass |
| REQ-28 empty-tab message | Yes | Yes (R17, R12) | pass |
| REQ-29 no density control in Tiles | Yes | Yes (R15, X1) | pass |
| REQ-30 hidden ended absent everywhere | Yes (`livehidden.ts`, groups.sections, focus displayedOrder, select pruning) | Yes (W5, R11, E9 chord test) | pass |
| REQ-31 daemon down | Yes (`+`, group control, menu items, both Show buttons disabled; drop guarded) | Yes (R13) | pass |
| REQ-32 notification stack below the tab bar | Yes (`#tile-bar` in `STACK_ANCHORS`) | Yes (R16) | pass |
| DIAG | `kb:diagram/web-components` (stale, Major 3); `kb:diagram/daemon-components` (prefs.go adds no import, still true) | — | fail |

## Build & Tests

E2E tests: pass (865, scoped to 71 files) · Daemon tests: pass (`make test` 26-D1, gates' `go test` 22-test) · Web tests: pass (3844 in 138 files) · Render tests: pass (639) · Daemon build: pass · Web build: pass · Lint: pass (golangci 0 issues, biome clean, render-lint clean, e2e-lint clean) — all read from $GATES_LOG_DIR. Other gate lines: renderfix-tag pass, contrast 0 failures, features-inventory pass, versions fresh, e2e-honest pass, kb-check 0 problems, features-scope pass (it added `card-location` to **Touches**; that is the uncommitted `plan.md` edit), comments clean, comment ledger 10/10 kept, suite-docs pass, render fixtures up to date (141 scenarios). `WARN size` (4 filelen) is review-maintainability's; the `e2e-level` census WARN names no file this plan authored.

Flake soaks (Repairs 2 and 7 fix races): `diff.spec.ts -g 'in Focus the dashboard asks for counts only'` with `--repeat-each=10`: **10 passed (1.4m)**. The shortcuts soak (`Opt+Cmd+0 in Tiles`) **could not run**. `make e2e-soak` fails in `web-build` and `e2e-soak-run` fails in e2e-lint, both on review-browser's untracked scratch specs `web/e2e/zz-review-browser.spec.ts`, `zz-review-browser2.spec.ts` and `zz-rb-lib.spec.ts` (TS6133 / noUnusedImports). e2e-validate soaked it 8x and then 10x green. See note 1.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D1 | `make test` | pass (26-D1.log) |
| D2 | `go build ./...` | pass (deduped to the gates' build line, 01-build) |
| D3 | `make lint` | pass (deduped to 02-lint, 0 issues) |
| D4 | `make check-render-fixtures` | pass (deduped to 23-render-fixtures, 141 scenarios up to date) |
| W1 | `make web-build` | pass (deduped to 03-web-build) |
| W2 | `make web-test` | pass (deduped to 04-web-test, 3844 passed) |
| W3 | `make web-lint` | pass (deduped to 07-web-lint) |
| R1 | `make render-test` | pass (deduped to 24-render-test, 639 passed) |
| E1 | `make e2e` | pass (deduped to the gates' scoped e2e line 25: 865 passed over 71 spec files; the full sweep runs at Completion) |
| X1 | `! rg -n "tiles-strip\|density-toolbar\|density-2x2-btn\|density-3x2-btn" web/index.html web/src --glob '!*.test.ts'` | pass (20-X1, no output) |
| X2 | `! rg -n "renderTileFooterActions\|renderStrip" web/src --glob '!*.test.ts'` | pass (21-X2, no output) |
| DOC | doc upkeep + Doc Delta vs what shipped | FAIL: `TODO.md:94` "Tiles per group" and `TODO.md:117` #134 are still open and not moved to `docs/history/todo-done.md`. The 10 proposed ADRs exist with `refs: plan:grouped-tile-view`, and no log carries a `deviation:` line. Doc Delta gaps are Major 6 |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | no `any` in new web code | pass | `git diff main...HEAD -- web/src web/e2e web/render \| grep '^+' \| grep -E ':\s*any\b\|<any>\|as any\b\|any\[\]'`: no output |
| V2 | tile matches prototype screenshots 01–10 | statement half pass; appearance is review-browser's | template order in `web/index.html` tile-template is dot, note glyph, title, bypass, repo, ↳, context, timer, switch, ⤢, ⋯ / model, group, state / geo, marker, diff chip, as REQ-24–26 state |
| V3 | hide/show items, reveal line, `n of m` match mockup A | statement half pass; appearance is review-browser's | texts `Hide ended sessions`, `Show ended sessions` + `N hidden` hint, `N ended hidden · Show`, `railCountText(... \|\| hiddenEnded > 0)` |
| V4 | tiles controller holds no pure decision W1–W7 test elsewhere | pass | `features/tiles.ts` composes `deriveTilesView`, `bringIn`, `tabForBringing`, `dropEndedFromGrid`, `inboxLabel`. Its only inline decision is `dropOnTab`'s own-tab guard, which no W criterion covers |
| V5 | design docs no longer describe strip, density toolbar, footer action row | pass | `rg -n -i "strip\|density toolbar\|toolbar\|footer action" docs/design/ux-flows.md docs/design/design-system.md` hits only the effort-mismatch strip |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (`prefs.go` carries no Claude Code field; renderfix scenarios use `claudecodetest` builders, as their siblings do) |
| 2 | No terminal-output state parsing | pass |
| 3 | Non-blocking hook handler | pass (not touched) |
| 4 | tmux via `-L muster` / sizing | pass (no new tmux call; E2E tmux oracles use the fixture socket) |
| 5 | No payload logging | pass |
| 6 | Empty-gauge honesty | pass (model via `mainheadMeta` reads `unknown`; diff chip absent until counts; `.ctxinfo.unk`) |
| 7 | Identity on tmux target | pass (grids key on the Muster session id) |
| 8 | Settings trespass | pass |
| 9 | Real `claude` | pass (none) |

## Issues

### Critical

None.

### Major

1. **[web-impl]** REQ-12 says closing the note panel "returns keyboard focus to that tile's terminal, or its glyph when none shows", "with all of its behaviour". In Tiles, closing it by pressing the tile's glyph again leaves focus on the glyph. `web/src/features/notes.ts` `toggleFromTile: (id) => pressGlyph(id, false)` reaches `else if (same) close(false)`, which never calls `focusSelected`. The Focus glyph reaches `closeByUser()` → `close(true)` instead. The web log records this as a decision with no `deviation:` line, and the notes Doc Delta line ("with the same behaviour") asserts the opposite. A fix must make closing by the same tile's glyph return focus to that tile's selected surface (its glyph when none shows), as the Focus glyph does. Switching to another tile's glyph may keep its current no-refocus path.
   id: web/src/features/notes.ts:pressGlyph:tile-glyph-close-keeps-focus-on-glyph | confidence: 85
2. **[e2e-specs]** REQ-12's focus return on glyph close has no test. `web/e2e/tiles-controls.spec.ts:127` ("the glyph again closes the note panel…") asserts only that the panel count goes to 0. Only the Escape path (E7) asserts focus lands in the tile's terminal. Add an assertion that after the second glyph click keyboard focus is in that tile's terminal.
   id: web/e2e/tiles-controls.spec.ts:glyph-again-closes:no-focus-assertion | confidence: 80
3. **[web-impl]** `kb:diagram/web-components` (`docs/diagrams/web-components.md`) is stale for files this plan changed. `sessions/` reads "17 modules" but now holds 20 (`live.ts`, `livehidden.ts`, `livetabs.ts`, `liveview.ts` among them). `features/` names `effort` as "the strip's dismiss call, wired by focus", but it is now also wired by `tiles` (`main.ts` passes `effort` to `initTiles`). The DOM-free helper count does not include `tileshideended.ts`, and `features/` now holds 71 non-test modules against "64" (that count was already off on `main`). The fence must state the counts and wiring that are true after this plan.
   id: docs/diagrams/web-components.md:sessions-features-counts:stale | confidence: 85
4. **[web-impl]** Two statements this plan made false still say "strip". (a) The Settings › General hint `web/index.html:431-432` reads "Applies to every rail and strip card, in every window." The strip is gone. (b) The hand-written **Owns** line of `web/src/render/CLAUDE.md` (a touched package) lists "rail cards, tiles and strip". Both must describe what ships: the rail card only, and tiles with the tab bar/off-screen row (`tilestabs.ts`).
   id: web/index.html:settings-railActivity-hint:strip-card | confidence: 90
5. **[e2e-specs]** `web/e2e/CLAUDE.md:22` (hand-written, touched package) says "Rail card and strip card share one template; scope locators to the host." There is no strip card now; the off-screen chip is a separate builder (`render/tilestabs.ts`). The line must say what is true or go.
   id: web/e2e/CLAUDE.md:22:strip-card-template | confidence: 85
6. **[orchestrator]** The `## Doc Delta` does not cover several spec sentences this plan made false, and it does not reflect the web log's `doc-delta:` lines. doc-reconcile promotes the delta verbatim, so these would survive:
   - `docs/features/notifications/spec.md:62` "in Tiles below the density toolbar". It is now below the tab bar (REQ-32).
   - `docs/features/launch/spec.md:85` "A Tiles launch promotes the new session into the grid". It is now brought on screen into a free or the active tile's slot (REQ-5).
   - `docs/features/card-location/spec.md:76` "the Focus header alone renders `addedDirs`". A tile now renders `+N` and the location panel listing them (REQ-15/24).
   - tiles spec "the repo readout, with the full launch path and branch as hover text". The readout opens the location panel instead (REQ-15). No tiles "stops being true" line names it.
   - `web-implementation.md:53` doc-delta: an inbox entry shows its state word as the item hint; a tab's empty message carries a one-line hint on adding sessions.
   - `web-implementation.md:54` doc-delta: `web/src/sessions/livetabs.ts`, `liveview.ts`, `livehidden.ts` are owned only by the lifecycle glob; the tiles spec's `web:` list does not name them.
   id: plans/grouped-tile-view/plan.md:doc-delta:incomplete | confidence: 85

### Minor

1. **[orchestrator]** Promote to **Features**: `shortcuts` (the Doc Delta already carries a shortcuts block), `launch`, `notifications` and `card-location` are listed under **Touches**, but this plan changed behaviour their specs describe (see correctness Major 6).
   id: plans/grouped-tile-view/plan.md:touches:promote | confidence: 80
2. **[orchestrator]** The plan's **Render fixtures** header does not name three scenarios that `web/render/tiles-groups.spec.ts` loads: `hide-ended-focus`, `hide-ended-focus-ended` and `tiles-empty-group` (added in daemon fix attempt 1). They are daemon-generated, not hand-edited; the header should list them.
   id: plans/grouped-tile-view/plan.md:render-fixtures-header:missing-scenarios | confidence: 90
3. **[web-impl]** The Tiles ⋯ "N hidden" hint counts every ended session (`web/src/features/tiles.ts:326`, `hiddenEndedCount(app.store.values(), app.state.hideEnded, null)`), including an ended tile still showing in the grid. REQ-3/REQ-20 keep that tile, so it is not hidden. The row's reveal line excludes grid tiles (`liveview.ts`, `offGrid`). After hiding with an ended tile on screen, the menu reads `1 hidden` while no reveal line shows. The hint must not count sessions on screen in the current grid.
   id: web/src/features/tiles.ts:actionsButton:hidden-count-includes-grid | confidence: 70
4. **[web-impl]** An off-screen chip's state dot carries colour alone. `writeChip` (`web/src/render/tilestabs.ts:115-124`) sets only `data-state`, while tab dots set `title = summaryStateWord(state)`. design-system: `--amber`/`--rose`/`--violet`/`--teal` never carry meaning alone. Give the chip dot its state word (as `stateDot` does, or sr-only text).
   id: web/src/render/tilestabs.ts:writeChip:state-colour-alone | confidence: 65

### Decisions

1. **[orchestrator:decision]** Whether a tab's emptied grid fills by itself. REQ-2 says after a tab's first visit "only the developer changes it". `liveview.ts` `settleGrid` refills whenever the held grid prunes to empty (`if (ids.length === 0) return fillGrid(...)`), and `liveview.test.ts:68` pins "refills when the held grid emptied out". So a session that another window moves into a visited, empty group tab becomes a tile, though `liveview.test.ts:56` and the web log say a newly arrived session is a chip. The same path refills after the developer removes or moves away the last tile, and after a tab change drops a grid that held only ended tiles. The web log calls this a "REQ-2 reading" without a `deviation:` line.
   - A: Keep refill-when-empty. Record it as a deviation and amend `kb:adr/tiles-group-tabs-capped-grid-off-screen-row`. Trade-off: no empty grid sits over a row of live chips. A tile can appear without a developer action, but only where no tile was on screen, so INV-2 (never removing a tile) holds.
   - B: Fill only on a tab's first visit and on a raised limit; an emptied grid stays empty with its chips until the developer brings one on. Trade-off: REQ-2 holds literally. The developer sees an empty grid after removing the last tile and must click a chip.
   id: web/src/sessions/liveview.ts:settleGrid:refill-when-empty | confidence: 80

### Notes

1. **[note]** For the orchestrator: review-browser's untracked scratch specs `web/e2e/zz-review-browser.spec.ts`, `zz-review-browser2.spec.ts` and `zz-rb-lib.spec.ts` currently break `make web-build` (tsc TS6133) and e2e-lint. They must not reach the cycle commit, and they blocked the shortcuts soak above.
2. **[note]** `daemon-implementation.md` says "prefs.go has no such wording" for the `density`/`railDensity` rewording, but `PrefsInfo`'s doc comment still reads "rail/Tiles-strip card density". It is a code comment and not reviewed; only the log's claim is untrue.
3. **[note]** review-maintainability's part: `.thead .tcluster` in `web/src/style.css` carries `clip: rect(0, 0, 0, 0); border: 0;`, which has no effect on a non-positioned flex item (it looks carried over from an sr-only rule).
4. **[note]** While the global Terminal view shows over a persisted `tiles` view, `deriveTilesView` still runs and `diff.ts` `polledIds` still polls the grid's sessions, though no tile is on screen. It matches how Focus polled the focused session under the Terminal view before this plan; it is not a regression.

## Browser review

# Browser review: Grouped Tiles view

**Plan**: grouped-tile-view
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 21496 words (budget 30000)
**Rig**: `make web-build build` at b5ccd471 (dirty only in plan.md/orchestration-state.json), scratch daemons from `web/e2e/helpers/fixtures.ts` (data dir `$TMPDIR/muster e2e-565e3832-*`, space-bearing; tmux socket `<data dir>/tmux.sock`; stub `claude` from `helpers/daemon.ts`), headless Chromium 1280×800 (plus 1600×950 and 1000×760), seven throwaway `web/e2e/zz-*.spec.ts` probes run in the foreground under the gate lock, all deleted; `git status --porcelain` shows nothing of mine.

Gates log (cycle 1): 0 failed lines — the app driven is the one that ships.

Hosts: **tiles** (`#view-tiles`) hosts every Tiles surface; **focus** hosts the rail rows (REQ-18–20, REQ-30); **pop-out** (`/doc.html`) hosts the reader only and no surface this plan adds, so every pop-out cell is N/A. Daemon-down = SIGTERM of the scratch daemon (`daemon.kill()`), then measured after 2.5–3 s.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-1 | tiles | data | tab bar under masthead, All · groups in rail order · Ungrouped · + | pass | masthead b=46, `#tile-bar` 46–78; tabs `All13 | alpha10 | beta1 | gamma1 | Ungrouped1`, `+` after; rail section order big, other, Ungrouped matches |
| REQ-1 | tiles | data | chosen tab survives reload; deleted group → All | pass | reload: `keep2` aria-selected=true; DELETE group → `All2` selected |
| REQ-1 | tiles | no data | All only, placeholder | pass | tabs `All0*`; `#tiles-empty` display flex; grid/row display none |
| REQ-1 | tiles | down | tabs keep last state | pass | after SIGTERM tabs identical, banner `display:block` "musterd unreachable…" |
| REQ-2 | tiles | data | first visit fills in attention order, cap 4/6 | pass | All 2×2: needs-input, failed, a1, a3 (matches `statePriority`); alpha 2×2 4 tiles, 3×2 6 tiles |
| REQ-3 | tiles | data | ended tile stays with Resume; after tab change a dashed chip | pass | ids [1,2] unchanged 2.5 s after end; `.dead-surface`, endcap "session ended now · last state: started Resume"; after All→grp: ids [1], chip `e-b` class `chip ended`, border dashed |
| REQ-3/20 | tiles | data (hidden) | ended tile stays under hideEnded; next tab change neither tile nor chip | pass | ids [1,2] with tile 1 `ended`; after tab change ids [2], no chip, row `1 ended hidden · Show` |
| REQ-4 | tiles | data | click makes active (outlined); default first | pass | first tile `active`, outline solid 1px rgb(106,114,134); click tile 2 footer → class moves |
| REQ-4 | tiles | data | active leaves → first | pass | 3×2→2×2 with slot 6 active → active id 1 |
| REQ-5 | tiles | data | chip takes active tile's slot | pass | before [1,3,4,5] active 3 → chip a6 → [1,6,4,5], a3 now a chip, a6 active |
| REQ-5 | tiles | data | inbox pick switches tab, active | pass | pick `o-wait` → tab `other3` selected, active `o-wait`, inbox → `nothing waiting elsewhere` |
| REQ-5 | tiles | data | launch replaces active, focus into terminal | pass | before [1,2,3,4] active slot 3 → [1,2,8,4]; `activeElementInsideTerminal("fresh")` true |
| REQ-5 | tiles | data | chord selects without moving keyboard focus | pass | ⌥⌘1: active changes, `document.activeElement` stays `BUTTON.diffbtn` |
| REQ-5/30 | tiles | data | chord N counts the cards as displayed | FAIL | Focus ⌥⌘1–4 → c-a, c-b, c-u1, c-u2 (rail order); Tiles ⌥⌘1–4 → c-u1, c-u2, c-a, c-b (Major 2) |
| REQ-6 | tiles | data | ended chip opens card menu | pass | menu `Actions for a-end1`: Mark as unread, Resume, Remove…, Pin, groups, No group |
| REQ-7 | tiles | data | ⤢ fills grid; ⤡/dblclick restores order | pass | max tile 1,79 1278×720 = grid 0,78–1280,800; label `Back to the grid`; geo 169×27 = tmux 169x27; dblclick header → [1,2,3] as before |
| REQ-8 | tiles | data | ⋯ = card menu; no Stop/Resume/Remove button on a live tile | pass | tile buttons: Note, rename, switch, Maximise, Session actions, model, group, diff only |
| REQ-9 | tiles | data | group control opens Move to | pass | `alpha ▾` / `No group ▾` present; keyboard Move to covered by focus cell below |
| REQ-9/31 | tiles | down | group control disabled | pass | all six `.ingroup` `disabled=true` |
| REQ-10 | tiles | data | drop on group tab moves; tab outlined while over | pass | mid-drag `tt drop-target`, outline solid rgb(52,58,74) (visible in screenshot); after drop tab counts big18/other3, grid [2,3,4] |
| REQ-11 | tiles | data | + opens `New group`; new tab last, not chosen | pass | dialog title `New group`; after create tabs `All7*`, `newg0`, `Ungrouped7` |
| REQ-11/31 | tiles | down | + disabled | pass | `#tile-new-group` disabled=true |
| REQ-12 | tiles | data | note panel anchored under the glyph | pass | glyph 669,88–682,101; panel 669,105–1069,196 inside viewport |
| REQ-12 | tiles | data | popped-out panel follows the active tile | not measured | see Note 4 |
| REQ-13 | tiles | data | diff viewer inside tile; Escape restores | pass | region 642,484–1278,776 inside tile 641,440–1279,799; chip `… Close diff ×`; Escape → no Diff region |
| REQ-13 | tiles | data | viewer content reachable | pass | `.dv-scroll` sh 510 > ch 225, wheel → scrollTop 285 |
| REQ-14 | tiles | data | model click dismisses warning | pass | before title "Asked for max — Opus 4.5 started at high.", after click title "" |
| REQ-15 | tiles | data | hover readout opens location panel | pass | `.loc-pop` 730,105–1110,290 visible, lists both added dirs |
| REQ-16 | tiles | data | 3×2 → 6 in this and a second window | pass | window A 6 tiles, window B 6 tiles |
| REQ-16 | tiles | data | lowering keeps first four | pass | [1..6] → [1,2,3,4]; window B 4 tiles |
| REQ-16 | settings | data | Settings › General Tiles radios, checked from pref | pass | fieldset legend `Tiles`, `2×2` checked, `3×2` unchecked |
| REQ-17 | tiles | data | inbox text | pass | alpha: `● 2 need you ▾` → items `b-wait needs input`, `u-fail failed`; All (both in grid): `nothing waiting elsewhere` |
| REQ-17 | tiles | no data | inbox reads nothing waiting | pass | `nothing waiting elsewhere` with no sessions |
| REQ-18 | focus | data | rail ⋯ item after Collapse/Expand all | pass | `New group…`, `Collapse all groups`, `Expand all groups`, `Hide ended sessions` |
| REQ-18 | tiles | data | Tiles ⋯ reads Show ended sessions N hidden | pass | `Show ended sessions3 hidden` |
| REQ-18/31 | tiles | down | hide/show item disabled | pass | Tiles ⋯ → `Hide ended sessions` disabled=true |
| REQ-18/31 | focus | down | hide/show item disabled | pass | `Rail actions` button itself disabled (Note 2) |
| REQ-19 | focus | data | foot reveal line | pass | `#rail-reveal` 0,774–299,800 display block, "2 ended hidden · Show", reachable without scrolling the `.cards` scroller (sh 2003 / ch 660) |
| REQ-19 | tiles | data | reveal line at row's right end | pass | `Show` 1239–1266 inside 1280; text `3 ended hidden · Show` |
| REQ-19 | tiles | data | Show restores | pass | after Show: tabs `All21 | big19`, dashed chips x-end1..3 back |
| REQ-19/31 | tiles | down | Show disabled | pass | row `Show` disabled=true |
| REQ-20 | focus | data | focused ended card stays until focus moves | pass | hide with x-end1 focused: 19 of 21, summary big 17 incl. 1 ended; focus o-live → 18 of 21, reveal "3 ended hidden" |
| REQ-22 | tiles | data | tab dots in state colour, hollow ended, count | pass | All: amber, rose, 7×grey, teal, 3× transparent bg with grey border; count 13 |
| REQ-23 | tiles | data | grid shape by count | pass | 1 tile 1278×720; 2 side by side 638.5×2; 3 → 2×2; 4 → 2×2; 6 → 3 cols × 2 rows |
| REQ-23 | tiles | data | each tile states its real geometry | pass | 2×2: footer 84×11 = tmux 84x11 ×4; 3×2: 56×10 = tmux 56x10 ×6 |
| REQ-24 | tiles | data | header items in order | pass | x order sdot 13, ng 29, nm 51, repo 90, ctx 311, tm 395, cluster 441 |
| REQ-24 | tiles | data | switch, ⤢, ⋯ inside tile at 2×2/3×2 | pass | every cluster box inside its tile at 1280 (2×2, 3×2 wrapped to line 2), 1600 3×2, 1000 2×2 |
| REQ-24 | tiles | data | title ellipsizes with full text as hover | FAIL | full-text `title` present, but short titles are cut: `b-wait` sw 55 / cw 32, `df-sess` 62/30, four tiles all read `many` (Major 1) |
| REQ-25 | tiles | data | model (effort) warning colour + hover; group control; state word | pass | `.eff.warn` rgb(232,207,90) vs model rgb(166,171,188); hover names max/high; `No group ▾`; `started` |
| REQ-25 | tiles | no data | model reads as the Focus header's | pass | tile `claude-haiku-4-5-20251001 (…)` = Focus mainhead's |
| REQ-26 | tiles | data | footer geometry, `live`, diff chip with Focus text, re-polled | pass | `84×12 live`, `5 files +4 −5 · View diff ›`; new file → `6 files +5 −5` within 6 s |
| REQ-26 | tiles | no data | diff chip absent until counts | pass | clean/no-repo tiles `.diffbtn` hidden, display none |
| REQ-26 | tiles | down | chips keep last counts | pass | tiles unchanged after SIGTERM |
| REQ-27 | tiles | data | one line `off-screen`, live first then ended dashed | pass | row 768–800 single line; a6 a7 long a2 then a-end1 a-end2 dashed |
| REQ-27 | tiles | data | every chip reachable with many | pass | 12 live + reveal at 1280 and 1000: sw = cw, last chip right 1114 (834 at 1000) < viewport; chips shrink, full title as hover (Note 6) |
| REQ-27 | tiles | data | row absent when nothing off-screen | pass | 3-session All: `#tiles-row` hidden, display none |
| REQ-28 | tiles | data | empty tab message | pass | `No sessions in delta yet — drag a tile's header onto its tab, or use a tile's group control` |
| REQ-28 | tiles | data | tab whose members have all ended (not hidden) | decision | grid hidden, no message, row at y 78–110, rest blank (Minor 2) |
| REQ-29 | tiles | data | no density control | pass | no `[data-density]` button anywhere; only `#tiles-grid[data-density]` |
| REQ-30 | focus | data | ended cards and summary out; `n of m` | pass | `19 of 21`; summary `big` 19→17→16 |
| REQ-30 | tiles | data | tab dots/counts and row leave ended out | pass | `All18 | big16` while 3 hidden; no ended chip |
| REQ-31 | tiles | down | tabs/tiles/row keep last state | pass | grid ids, chips and tabs identical before/after SIGTERM |
| REQ-32 | tiles | data | notification stack below tab bar | pass (anchor only) | `#notify-stack` top 86 > `#tile-bar` bottom 78; no card rendered (Note 3) |
| INV-1 | tiles | data | open clients = live tiles | pass | tmux attached clients: 3 tiles → 3; maximised → 1; restored → 3; ended tile → 1 live; two windows 4+4 shared → 4; launch → 5 (A {1,2,8,4} ∪ B {1,2,3,4}) |
| INV-2 | tiles | data | no tile leaves without a developer action | pass | end of a shown/active tile and 1 s ticks: ids unchanged |
| INV-4 | tiles | data | never above the limit | pass | every path measured stayed ≤ 4/6; maximised = 1 |
| Keeps focus | tiles | data | tab, group control keep focus over a tick | pass | `.tt` and `.ingroup` same node, connected, after 1.3 s; Tab+Enter selects next tab |
| §6 honesty | tiles | no data | no invented values | pass | `ctx unknown`, model `(…)`, masthead `5h unknown` |
| §6 honesty | tiles | down | daemon-down prominent | pass | banner display block across the top, tab bar shifts to 78–110 |
| §7 terminal | tiles | data | scrollback 0 | pass | every tile `.xterm-viewport` sh = ch (264/264, 240/240, 336/336, 648/648) |
| any | pop-out | any | — | N/A — `/doc.html` hosts the reader; no surface of this plan renders there | |

## Issues

### Critical

(none)

### Major

1. **[web-impl]** A tile's title gets squeezed to its 2rem floor while the repo readout keeps 160–210 px, so a short title can't be read at 2×2 on a 1280 px window. Measured: `b-wait` scrollWidth 55 / clientWidth 32, `u-fail` 47/32, `df-sess` 62/30. With 16 sessions titled `many-session-NN`, all four tiles read `many`, while the readout shows `muster-e2e-repo-565e3832-ZXOI…` (screenshot). Prototype 01 shows the opposite: titles in full, readout cut to `mou…` (V2). The CSS's own intent ("must not squeeze the title … 5rem floor, after which `.wh` ellipsizes") is not what renders: `min-width` computes to 30 px. — `web/src/style.css` `.thead .nm` / `.thead .wh` — The fix must make the readout give up its width before the title does. A title that fits in its tile's header must show in full at both limits, and a longer one must keep at least the floor the design names before the readout ellipsizes.
   id: web/src/style.css:.thead .nm:title squeezed before readout | confidence: 92

2. **[web-impl]** In Tiles, ⌥⌘1–9 count a different order from the rail and from Focus. The order they count appears nowhere on screen in Tiles. Measured: sessions c-a and c-b are in group `grp`, c-u1 and c-u2 are ungrouped, and the rail shows c-a, c-b, c-u1, c-u2. In Focus, ⌥⌘1–4 pick c-a, c-b, c-u1, c-u2. In Tiles (All tab) they pick c-u1, c-u2, c-a, c-b, and from the `grp` tab ⌥⌘1 switches to `Ungrouped`. `displayedOrder` in Tiles still returns the flat `orderRail` order, "the flat order the strip shows", and this plan removed the strip. `web/e2e/tiles-tabs.spec.ts:569` also says "the rail's displayed order … the third card is ch-b1". — `web/src/features/focus.ts` `displayedOrder` — The fix must make chord N in Tiles name the same session that chord N names in Focus: the rail's Nth displayed card, with hidden ended cards skipped.
   id: web/src/features/focus.ts:displayedOrder:tiles chord order differs | confidence: 90

### Minor

1. **[e2e-specs]** `tiles-tabs.spec.ts` "Opt+Cmd+N in Tiles switches to the tab holding the session…" could not have failed for browser Major 2. Every session in it is grouped, and with no Ungrouped section the flat order equals the displayed order. It needs a session whose flat position differs from its rail position, for example an ungrouped one launched before the grouped ones.
   id: web/e2e/tiles-tabs.spec.ts:Opt+Cmd+N in Tiles:cannot fail flat order | confidence: 85

2. **[orchestrator:decision]** A group tab whose members have all ended (hideEnded off) shows no message. The grid is hidden, the off-screen row sits directly under the tab bar (y 78–110) holding the dashed chips, and the rest of the view is blank (gamma tab, 1280×800). REQ-28 shows the message only for a tab "with no sessions it shows", and chips count as shown.
   - Option A: keep it as built. The chips are the tab's content and the blank area is honest. No change.
   - Option B: show the empty-tab host above the row whenever the grid is empty (for example `No live sessions in <tab>` and how to add one). The view never shows a blank grid area, at the cost of one more message string and a REQ-28 amendment.
   id: web/src/features/tiles.ts:empty tab:all ended blank grid | confidence: 90

### Notes

1. **[note]** A tile's footer shows no geometry while the diff viewer is open (`   live`) or once its session has ended (`stopped`). Neither shows a live terminal, so this reads as honest, but REQ-26 does not name either case.
2. **[note]** With the daemon down, the rail's `Rail actions` button is disabled as a whole, so Collapse all and Expand all are unreachable too, not only the hide/show item. Not compared against `main`.
3. **[note]** REQ-32 is only partly measured: in my rig a needs-input hook with `channel: inpage` produced no in-page card (no presence was reported for the tab), so I measured the stack's anchor (top 86 px, tab bar bottom 78 px) and not a card's box. R16's render test covers the card.
4. **[note]** Not measured: REQ-12's popped-out panel following the active tile, Pop out / Open in window, autosave and unsaved status from a tile. `tiles-controls.spec.ts:156` passed in the gate run, which is not a result for this cell.
5. **[note]** Instrument correction: the first socket count (`TerminalSocketTracker` 3 vs 4 tiles) missed the socket Focus had opened before the tracker was attached. Every INV-1 cell above uses the daemon's tmux attached-client count instead.
6. **[note]** With 12+ chips, the chips shrink until titles that share a prefix read identically (`many-…`). Each chip carries its full title as hover, and every chip and `Show` stays inside the viewport. No defect against REQ-27.
7. **[note]** At 3×2 on 1280 px the tile header wraps by design (fix attempt 1): timer, switch, ⤢ and ⋯ drop to a second line, and the head grows from 44 to 69 px. Everything stays inside the tile. In the 3×2 screenshot one tile showed an xterm scrollbar just after mounting; measured settled, its viewport is sh 240 = ch 240.

## Maintainability review

# Maintainability review: Grouped tile view

**Plan**: grouped-tile-view
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 35341 words (budget 30000)
**Scope**: 36 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/server/CLAUDE.md | — (generated trailer) | n/a | — | pass |
| internal/server/prefs.go | notifyprefs.go (rg), the file's own `prefsFields` table | yes (RawMessage choice) | — | Minor 1 |
| internal/server/renderfix.go | renderfix_scenarios_groups.go, renderfix_scenarios_focus.go | yes (`repoTickOnly`) | filelen 557, no reason | Minor 9 |
| internal/server/renderfix_scenarios_focus.go | renderfix_scenarios_groups.go | no (small extraction) | — | pass |
| internal/server/renderfix_scenarios_tilegroups.go | renderfix_scenarios_groups.go, renderfix_scenarios_tiles.go | yes | — | Minor 2 |
| web/src/app.ts | — | n/a | — | pass |
| web/src/features/CLAUDE.md | — (generated trailer + owns line) | n/a | — | pass |
| web/src/features/diff.ts | surfaces.ts, reader.ts (`visibleIds` callers), sessions/live.ts | yes | — | Major 2 |
| web/src/features/focus.ts | groups.ts, rail.ts | yes (`bringOnScreen`) | — | Major 4 |
| web/src/features/groups.ts | rail.ts, groupsselect.ts, groupsdialogs.ts | partial | filelen 528 (was 507), no reason | Major 4, Minor 8 |
| web/src/features/groupscopy.ts | groupsdialogs.ts | n/a | — | pass |
| web/src/features/groupsdialogs.ts | groups.ts | n/a | — | pass |
| web/src/features/groupsselect.ts | groups.ts | n/a | — | pass |
| web/src/features/launch.ts | — (4 lines removed) | n/a | filelen 846, shrank on this branch | note |
| web/src/features/notes.ts | notespanelstate.ts, tiles.ts | yes | — | pass |
| web/src/features/notify.ts | — | n/a | — | pass |
| web/src/features/rail.ts | groups.ts, groupscopy.ts | partial | — | Major 4 |
| web/src/features/settings.ts | render/settings.ts | n/a | — | pass |
| web/src/features/tiles.ts | views.ts, focus.ts, main@tiles.ts | yes | filelen 515, reason holds | note |
| web/src/features/tileshideended.ts | groupscopy.ts, effort.ts | no | — | Minor 7, Minor 10 |
| web/src/features/views.ts | tiles.ts | n/a | — | pass |
| web/src/main.ts | — (composition root; one-line deps only) | n/a | — | pass |
| web/src/protocol/prefs.ts | notifyprefs.ts | n/a | — | pass |
| web/src/protocol/testfixtures.ts | wirefixtures.ts | n/a | — | Minor 6 |
| web/src/render/CLAUDE.md | — (generated trailer) | n/a | — | pass |
| web/src/render/masthead.ts | — (removal only) | n/a | — | pass |
| web/src/render/sessions.ts | — (removal only) | n/a | — | pass |
| web/src/render/settings.ts | the file's theme/railActivity radio loops | n/a | — | pass |
| web/src/render/tiles.ts | mainhead.ts, effortstrip.ts, sessions/effort.ts | no (for `writeModel`/`writeEffort`) | — | Major 1 |
| web/src/render/tilestabs.ts | railsections.ts, keyedreorder.ts | yes | — | Minor 3 |
| web/src/sessions/CLAUDE.md | — (generated trailer) | n/a | — | pass |
| web/src/sessions/live.ts | sections.ts, sort.ts | no | — | Minor 4 |
| web/src/sessions/livehidden.ts | sections.ts (`filterHides`) | no | — | Major 4, Minor 7, Minor 10 |
| web/src/sessions/livetabs.ts | sections.ts | no | — | Major 3, Minor 10 |
| web/src/sessions/liveview.ts | sections.ts (`buildSections`) | yes | — | Major 3 |
| web/src/style.css | `.gsum`/`.pop` dot rules, `.thead` rules | yes (container query) | — | Major 5, Minor 5 |

## Issues

### Critical

None.

### Major

1. **[web-impl]** The tile header's model readout is a line-for-line second copy of the Focus header's. `web/src/render/tiles.ts:71` `writeEffort(btn, effort: EffortReadout)` repeats `web/src/render/mainhead.ts:64` `writeEffort(modelEl, effort: MainheadMeta["effort"])` (same `.eff` lookup, remove-on-null, `"eff warn"` class and text write), and the text-node branch inside `tiles.ts:84` `writeModel` repeats `mainhead.ts:55` `writeModelText(modelEl, model)`. `rg -n "effort.brackets === null|eff warn" web/src` → `render/mainhead.ts:66,72` and `render/tiles.ts:73,79`, nowhere else. Conventions § Design, "Reuse before add … never copied". In the same function, `tiles.ts:97` `warningText(session)` calls `effortStripParts` again and joins the parts into the hover text, although `meta.effort.strip` (from `sessions/effort.ts:58`) already holds those parts. That puts text composition inside `render/`, which conventions § Composition roots puts in a view-model ("render/ holds the DOM half only, taking the already-computed value"). What a fix must make true: one render helper writes a model-plus-effort readout for both hosts, and the hover string is built once outside `render/` from the readout the builder already has.
   id: web/src/render/tiles.ts:writeEffort:duplicates mainhead writer | confidence: 95

2. **[web-impl]** `web/src/features/diff.ts:69` `polledIds()` re-derives `visibleIds` (`web/src/sessions/live.ts:10`). Both return `[focusedId]` or `[]` in Focus and the on-screen tiles otherwise, and `polledIds` adds only the `document.hidden` check. `rg -n "visibleIds" web/src --glob '!*.test.ts'` → `features/surfaces.ts:26`, `features/reader.ts:44`, `sessions/live.ts:10`. diff is now a third controller asking "which ids does the current view show". The other two ask `sessions/`, but diff answers it again inline, so a change to the rule (a third view, say) has to be made twice. Conventions § Design, "One owner per concept". What a fix must make true: diff reaches its polled ids through `visibleIds`, with the hidden-document check layered on top.
   id: web/src/features/diff.ts:polledIds:reimplements visibleIds | confidence: 92

3. **[web-impl]** The "which tab is chosen" rule has two implementations. `web/src/sessions/livetabs.ts:70` `resolveChosenTab(stored, tabs)` returns `stored` when a tab has that key, otherwise `ALL_TAB`. `web/src/sessions/liveview.ts:40` `chosenTab(input, tabs)` makes the same test and adds the `reset` flag. `rg -n "resolveChosenTab" web/src` → `sessions/livetabs.ts:70` and `sessions/livetabs.test.ts:9,126,134` only: production never calls it, so a unit test guards code the app does not run, and the code the app does run is a separate copy. Conventions § Design, "Reuse before add" and "One owner per concept". What a fix must make true: one function decides the chosen tab and the other path calls it, so the tested rule is the shipped rule.
   id: web/src/sessions/livetabs.ts:resolveChosenTab:second chosen-tab rule | confidence: 90

4. **[web-impl]** The hidden-ended set has no single owner. web-impl's Decisions says "`orderRail`/`sections` as the single hidden-ended reach (`groups.sections` filters …)", but the code decides it in seven places, with two different kept ids:
   `rg -n "withoutHiddenEnded|hiddenEndedCount|isHiddenEnded" web/src --glob '!*.test.ts' --glob '!livehidden.ts'` →
   `features/groups.ts:162` (sections, keeps `focusedId`), `groups.ts:209` (select pruning, keeps `focusedId`), `groups.ts:391` (rail ⋯ count, keeps `focusedId`), `features/rail.ts:217` (rail count, keeps `focusedId`), `features/focus.ts:224` (chords in Tiles, keeps `null`), `features/tiles.ts` actions handler (Tiles ⋯ count, keeps `null`), `sessions/liveview.ts:73,82` (keeps `null`). `groups.ts:389-391` also re-implements `hiddenEndedCount` inline (`app.store.values().filter((s) => isHiddenEnded(…)).length`) beside the helper it imports. So the same "N hidden" hint in the rail ⋯ menu and the Tiles ⋯ menu is computed with different keep rules. Conventions § Design, "One owner per concept … Two places that must agree will not". The design line's "single reach" claim does not match the code. What a fix must make true: one place answers "which sessions are hidden now, and which one is kept", every consumer asks it, and the inline count at `groups.ts:389` goes.
   id: web/src/features/groups.ts:sections:hidden-ended rule scattered | confidence: 85

5. **[web-impl]** `web/src/style.css:6528-6563` adds a `.tdot[data-state=…]` colour per `SummaryState`. That is a second copy of the mapping `.gsum .st[data-state] .dot` / `.pop .pr[data-state] .dot` already paints at `style.css:4467-4505` for the same `SummaryState` values (`sessions/sections.ts:210`, rendered via `railsections.ts:127` and `grouppopover.ts:25`). The two copies already disagree on `ended`: `transparent` with a `--fg-muted` border at 6561, against `--line-control` fill at 4501. Conventions § Design, "One owner per concept" / "Reuse before add". What a fix must make true: the state-to-dot-colour mapping is declared once and shared by the group summary, the popover, the tab dots and the chips, or Decisions states why the tab dot's `ended` must look different.
   id: web/src/style.css:.tdot:second state-dot palette | confidence: 80

### Minor

1. **[daemon-impl]** `internal/server/prefs.go:325-337`: `hideEnded` is validated outside the `prefsFields` validate-then-apply table and then appended to it with a placeholder `valid: func() bool { return true }` and no `msg`. Every other field (`prefs.go:265-312`) keeps `present`/`valid`/`msg`/`apply` together in the table, and the table's slice order is documented as deciding which error a multi-field-invalid request reports. hideEnded's error now jumps ahead of all of them. The JSON-`null` test is also written twice, in `parseJSONBool` (`prefs.go:202`) and again inline at `prefs.go:326`. Decisions' "appended a closure entry" describes the append but gives no reason for skipping the table's validation. What a fix must make true: hideEnded's presence, validity, message and apply live in one table entry like its siblings, or Decisions states why it cannot.
   id: internal/server/prefs.go:handlePutPrefs:hideEnded bypasses table | confidence: 85

2. **[daemon-impl]** `internal/server/renderfix_scenarios_tilegroups.go:59`: `groupMembers(ctx, live, ended []string)` looks generic but branches on the literal title `"alpha-work"` to choose `workingSession` over `idleSession`. A second caller passing other titles would silently get idle sessions only. The sibling builders `bravoMembers`/`charlieMembers` in the same file name each member's state explicitly. What a fix must make true: the state each member is driven to is visible at the call site, not keyed on one title inside the helper.
   id: internal/server/renderfix_scenarios_tilegroups.go:groupMembers:title-keyed branch | confidence: 75

3. **[web-impl]** `web/src/render/tilestabs.ts:72` writes `if (key !== "all")` where `sessions/livetabs.ts` exports `ALL_TAB = "all"`, which this file's own model (`TileTab.key`) comes from. That makes two spellings of the All-tab key. Conventions § Design, "One owner per concept". What a fix must make true: the drop-zone exclusion reads the key from its one owner, or the model says whether a tab is a drop target.
   id: web/src/render/tilestabs.ts:buildTabNode:literal all key | confidence: 90

4. **[web-impl]** `web/src/sessions/live.ts` grid helpers overlap. `resizeGrid([], members, limit)` (`:35`) computes exactly `fillGrid(members, limit)` (`:19`), and `dropEndedFromGrid` (`:30`) is `pruneGrid` (`:25`) with an `alive` filter added. `bringIn` returns `{ grid, replaced }` (`:50-66`), but its only production caller (`features/tiles.ts` `bringOnScreen`) reads only `.grid`: `rg -n "\.replaced" web/src --glob '!*.test.ts'` → nothing. What a fix must make true: each grid operation is written once (fill as resize from empty, the ended drop as a prune over alive members), and `bringIn` returns only what a caller uses.
   id: web/src/sessions/live.ts:resizeGrid:overlapping grid helpers | confidence: 75

5. **[web-impl]** `web/src/style.css:6683-6690`: `.chip .tdot[data-state=…]` lists all seven states only to set `flex: none`, which the base `.tdot` rule at `style.css:6528` already sets for every state. The rule changes nothing. What a fix must make true: the dead rule is gone.
   id: web/src/style.css:.chip .tdot:dead flex rule | confidence: 90

6. **[web-tests]** `web/src/protocol/testfixtures.ts:13` exports a second `validSnapshot` that spreads `wirefixtures.ts`'s `validSnapshot` and patches `prefs.hideEnded` onto it. `wirefixtures.ts:1-4` states it holds "One copy, so a new required key is added here once". Two exports with the same name now carry different shapes depending on the import path (`messages.test.ts` imports from wirefixtures, `theme.test.ts`/`notifyprefs.test.ts` from testfixtures). What a fix must make true: the new prefs key is added once, in wirefixtures' `validSnapshot`, and only one `validSnapshot` exists.
   id: web/src/protocol/testfixtures.ts:validSnapshot:shadow wire fixture | confidence: 85

7. **[web-impl]** Module names and homes were picked to satisfy ownership globs rather than to describe their contents (web-impl Decisions: "names are not otherwise ideal"). `sessions/livehidden.ts` is the rail-wide and Tiles-wide hide-ended filter and has nothing to do with `live.ts`'s grid math. `features/tileshideended.ts` is imported by `rail.ts:32` and `groups.ts:49` as well as tiles. `sessions/livetabs.ts`/`liveview.ts` have one controller caller (`features/tiles.ts`), which `features/CLAUDE.md` ("a pure decision with one controller caller lives beside it … `<owner><concern>.ts`") and conventions § Composition roots place in `features/`. A newcomer looking for the hide-ended rule will not find it by name. What a fix must make true: each module's path says what it holds. Where that moves a file, the owning spec's `web:` glob moves with it, which is doc-reconcile's half (`doc-delta:` already raised).
   id: web/src/sessions/livehidden.ts:module:named for glob | confidence: 65

8. **[web-impl]** `web/src/features/groups.ts` is 528 lines, up from 507 on main (size log `filelen`), and Decisions gives no reason for adding to a file already over 500. Conventions § Design, "Size is read, not obeyed … fine with a reason in Decisions". What a fix must make true: a reason that holds, or a real restructure. Never a split made only to silence the warning.
   id: web/src/features/groups.ts:file:size warning unexplained | confidence: 90

9. **[daemon-impl]** `internal/server/renderfix.go` is 557 lines, up from 550 on main (size log `filelen`), and daemon-impl's Decisions gives no reason for the growth. Same citation and same fix as Minor 8.
   id: internal/server/renderfix.go:file:size warning unexplained | confidence: 85

10. **[web-impl]** Three new modules have no `design:` line giving their shape, what they reuse or what they match: `sessions/livetabs.ts`, `sessions/livehidden.ts`, `features/tileshideended.ts`. They appear only in the ownership/naming bullet. Conventions § Design: "reported in its log's `## Decisions` as a `design:` line per new type, module or seam". For `livehidden.ts` the line should show the `rg` against `sessions/sections.ts`'s existing `RailFilter`/`filterHides`, the rail's other visibility filter. What a fix must make true: each new module has a `design:` line.
   id: plans/grouped-tile-view/web-implementation.md:Decisions:missing design lines | confidence: 85

### Notes

1. **[note]** `features/tiles.ts` is 515 lines. The stated reason (one controller whose `grids`/`chosen`/`active`/`maximised` state a split would scatter, with the pure and DOM halves already moved out to `liveview.ts`/`tilestabs.ts`) holds for the tab, grid and chip half. The tile-body mounting block (`newTile` … `renderBody`, about 110 lines) touches none of that state and is the natural seam if the file grows again.
2. **[note]** `features/launch.ts` (846) carries a `filelen` hit, but this branch only removed 4 lines from it.
3. **[note]** Shared state in `features/tiles.ts` (`grids`, `chosen`, `active`, `maximised`) is written from render phase 5 (`derive`) and from click, key and launch handlers (`bringOnScreen`, `activate`, `reorder`, `changeTab`, the `prefs` listener). All of these run on the one JS thread, and none is reachable from inside a render pass, so I found no interleaving.
4. **[note]** Composition roots: `main.ts`'s additions are dependency arguments and thunks only. `prefs.go`'s handler still decodes, validates and delegates to `applyAndPersist`. No layer crossing found.
5. **[note]** For review-work's DIAG row: `kb:diagram/web-components` gives `sessions/` 17 modules, `render/` 55 and `features/` 64, and says DOM-free helpers are "each owned by one controller". This branch adds `livehidden`/`livetabs`/`liveview`, `tilestabs` and `tileshideended`, the last shared by three controllers.
6. **[note]** `render/tilestabs.ts` `buildChip`'s click handler reads `ended` back from the element's `classList` rather than from the model that wrote it. It works, but the DOM is acting as the store for that bit.
7. **[note]** `tilestabs.ts` `renderTabs`/`renderRow` each hand-roll the keyed-map reconcile loop (build if missing, write, collect, remove stale, `reconcileKeyedOrder`). That matches `railsections.ts:428`, `render/sessions.ts:401` and `terminalspanel.ts:177`, so it is the codebase's pattern, not a new divergence. A shared helper would be its own cleanup.
8. **[note]** Trailing boolean flags are accumulating on close paths: `diff.ts` `close(id, restoreFocus = true)` and `notes.ts` `close(returnFocus, refocusGlyph = true)`. At their call sites the meaning of `close(false)` or `close(false, app.state.view === "focus")` depends on position.
9. **[note]** `GroupsHandle` now has two "new group" entry points: `newGroup()` (the rail's pending section) and `promptNewGroup()` (a dialog, used by the Tiles `+`). Whether both should exist is a product question, not a shape one.
