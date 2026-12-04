# Correctness review: Grouped Tiles view

**Plan**: grouped-tile-view
**Verdict**: needs-changes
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
