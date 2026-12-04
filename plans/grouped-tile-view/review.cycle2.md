# Review: grouped-tile-view

**Plan**: grouped-tile-view
**Verdict**: needs-changes
**Cycle**: 2
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code needs-changes, browser approved, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: Grouped Tiles view

**Plan**: grouped-tile-view
**Part verdict**: needs-changes
**Cycle**: 2 (delta: `ff8426f9..acaf4afe`)
**Pack**: kb: pack 108070 words (budget 30000)

## Requirements

Only the requirements the delta touches are re-verified here. The rest stand as cycle 1 found them (`review.code.cycle1.md`).

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-2 (amended: an emptied grid stays empty) | Partly. `liveview.settleGrid` fills only when no grid is held. But `features/tiles.ts` `derive` drops the held grid whenever the grid and the chip row are both empty, so a tab emptied down to zero members refills when a session arrives later (Major 1) | Partly. Unit tests cover the held-grid case and the E2E covers the case with chips present. The no-chip case has no test (Major 2) | fail |
| REQ-12 note glyph close returns focus | Yes. `notes.ts` `pressGlyph(id)` closes through `closeByUser()` for both hosts | Yes (`tiles-controls.spec.ts` "the glyph again closes…" asserts `activeElementInsideTerminal(page, "ng-a")`, and the header-controls test asserts the same) | pass |
| REQ-28 (amended: empty grid over chips) | Yes. `renderEmpty(tab, hasChips)` shows `emptyGridText` with chips present, else `emptyTabText` plus the hint. `gridEmpty` = grid empty | Yes (R17 `tiles-review.spec.ts` all-ended-shown; E2E emptied-grid journey; `liveview.test.ts`) | pass |
| REQ-5 / REQ-30 chords in Tiles | Yes. `focus.ts` `displayedOrder` is `visibleCards(groups.sections…)` in both views | Yes (`tiles-tabs.spec.ts` chord test with an ungrouped session launched first) | pass |
| REQ-18 Tiles ⋯ hidden count | Yes. Excludes the current grid's ids, with `keepIdFor` | Yes (new `hide-ended.spec.ts` test, `1 hidden` not 2) | pass |
| REQ-25 model hover | Yes (`EffortReadout.hover`, `writeModelReadout` shared with mainhead) | Yes (`effort.test.ts` hover with/without a warning; R10) | pass |
| REQ-21 `hideEnded` pref | Yes. Now one `prefsFields` entry. 400 message and the no-field list match the contract | Yes (D1–D4 unchanged, green in `22-test`/`26-D1`) | pass |
| REQ-22/27 dots | Yes. Chip dot `title` = state word, `aria-hidden`. `.tdot` shares the summary palette, and ended stays hollow | Yes (`tiles-review.spec.ts` R1, R3) | pass |
| DIAG | `kb:diagram/web-components`: counts now features 71, sessions 20, render 58, protocol 15, api 16, all re-counted on disk. The effort wiring says "focus and tiles", which is true. `kb:diagram/daemon-components` is still true (prefs.go adds no import) | — | pass |

## Build & Tests

E2E tests: pass (867, scoped to 71 files; `gates-…-c2b/03-e2e.log`) · Daemon tests (race): pass (`22-test`, `26-D1`, every package ok) · Web tests: pass (3848) · Render tests: pass (645) · Daemon build: pass · Web build: pass · Lint: pass (golangci 0 issues, biome clean, render-lint clean, e2e-lint clean). Everything is read from `gates-grouped-tile-view-c2` and, for the re-run e2e, size and e2e-level lines, from `gates-grouped-tile-view-c2b`. Both runs carry the same tree version `v0.35.2-56-gacaf4afe-dirty-e2e`. Other lines: renderfix-tag, features-inventory, e2e-honest and suite-docs are silent passes. contrast 0 failures (61 pairs × 3 themes) · versions fresh · kb-check 0 problems (786 records) · features-scope pass · comments clean · comment ledger 12/12 kept · render fixtures up to date (142 scenarios). The `WARN size` (4 filelen) belongs to review-maintainability. The e2e-level census WARN names no file this plan authored.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D1 | `make test` | pass (26-D1) |
| D2 | `go build ./...` | pass (deduped to 01-build) |
| D3 | `make lint` | pass (deduped to 02-lint, 0 issues) |
| D4 | `make check-render-fixtures` | pass (deduped to 23-render-fixtures, 142 up to date) |
| W1 | `make web-build` | pass (deduped to 03-web-build) |
| W2 | `make web-test` | pass (deduped to 04-web-test, 3848 passed) |
| W3 | `make web-lint` | pass (deduped to 07-web-lint) |
| R1 | `make render-test` | pass (deduped to 24-render-test, 645 passed) |
| E1 | `make e2e` | pass (scoped e2e re-run `c2b/03-e2e`: 867 passed over 71 files. The full sweep runs at Completion) |
| X1 | `! rg -n "tiles-strip\|density-toolbar\|density-2x2-btn\|density-3x2-btn" web/index.html web/src --glob '!*.test.ts'` | pass (20-X1, no output) |
| X2 | `! rg -n "renderTileFooterActions\|renderStrip" web/src --glob '!*.test.ts'` | pass (21-X2, no output) |
| DOC | doc upkeep + Doc Delta vs what shipped | FAIL. `TODO.md:94` "Tiles per group" and `TODO.md:117` #134 are still open and not moved to `docs/history/todo-done.md`. Two `deviation:` lines still read `→ ADR: pending` (Major 3). One `doc-delta:` line is not reflected (Major 4). The cycle-1 gaps (correctness Major 6) are all in `doc-delta.md` now |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | no `any` in new web code | pass | the delta's `+` lines under `web/src web/e2e web/render` show no match for `:\s*any\b\|<any>\|as any\b\|any\[\]` |
| V2 | tile matches prototype 01–10 | statement half pass; appearance is review-browser's | header floors: `.thead .nm` 6rem, `.wh` 8ch takes the shrink weight, wrap at 540 px (kb:adr/tiles-header-wraps-below-540) |
| V3 | hide/show items, reveal line, `n of m` match mockup A | statement half pass | texts unchanged since cycle 1 |
| V4 | tiles controller holds no pure decision tested twice | pass | the only new inline decision is `derive`'s grid-store guard, which no W test covers elsewhere (it is the subject of Major 1) |
| V5 | design docs no longer describe strip, density toolbar, footer action row | pass | `rg -i "strip\|density toolbar\|footer action"` over both design docs hits only the effort-mismatch strip |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (delta adds no Claude Code field. `prefs.go` and renderfix scenarios use existing builders) |
| 2 | No terminal-output state parsing | pass |
| 3 | Non-blocking hook handler | pass (not touched) |
| 4 | tmux via `-L muster` / sizing | pass (no tmux call in the delta) |
| 5 | No payload logging | pass |
| 6 | Empty-gauge honesty | pass (`writeModelReadout` is the mainhead's path, so `unknown` still applies) |
| 7 | Identity on tmux target | pass (grids key on the Muster id) |
| 8 | Settings trespass | pass |
| 9 | Real `claude` | pass |

## Delta

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| `web/src/features/notes.ts:pressGlyph:tile-glyph-close-keeps-focus-on-glyph` `[web-impl]` "closing by the tile's own glyph leaves focus on the glyph" | resolved | `849fae90` | diff read: `else if (same) closeByUser()` for every host, then `close(true)`. Switching to another tile's glyph still goes through `close(false)` and `open(...)`. Nothing else changed in notes.ts |
| `web/e2e/tiles-controls.spec.ts:glyph-again-closes:no-focus-assertion` `[e2e-specs]` | resolved | `b3a783eb` | the spec now waits for `MUSTER-STUB-READY`, then after the second click asserts `activeElementInsideTerminal(page, "ng-a")`. The header-controls test's glyph step was changed to match REQ-12 (focus to the terminal, node identity kept). No assertion was weakened |
| `docs/diagrams/web-components.md:sessions-features-counts:stale` `[web-impl]` | resolved | `849fae90` | non-test `.ts` counted on disk: features 71, sessions 20, render 58, protocol 15, api 16, all as the fence states. Effort is "wired by focus and tiles" |
| `web/index.html:settings-railActivity-hint:strip-card` `[web-impl]` | resolved | `849fae90` | hint reads "Applies to every rail card, in every window". The `render/CLAUDE.md` Owns line names `tilestabs.ts`, and its keyedreorder gotcha says "rail, tabs and grid" |
| `web/e2e/CLAUDE.md:22:strip-card-template` `[e2e-specs]` | resolved | `b3a783eb` | the new line is true: `offScreenChip()` (`helpers/tiles-tabs.ts:119`) is `.and(":not(article.tile *)")` |
| `plans/grouped-tile-view/plan.md:doc-delta:incomplete` `[orchestrator]` | resolved | `3e3539fe`, `47280bd1` | `doc-delta.md` carries the notifications, launch and card-location blocks, the readout-hover "stops being true" line, the inbox state-word hint, the empty-grid lines and the file-ownership line |
| Decision `web/src/sessions/liveview.ts:settleGrid:refill-when-empty` (settled B) | partly implemented, see Major 1 | `849fae90` | `settleGrid` is correct. The controller's store guard re-opens the refill for an emptied tab with no chips |
| Browser decision 2 (settled B, empty grid over chips) | implemented | `849fae90` | `renderEmpty(tab, hasChips)`: the chip text has no hint. With no chips it keeps REQ-28's text and hint, which honours the dissent |

## Issues

### Critical

None.

### Major

1. **[web-impl]** Amended REQ-2 and kb:adr/tiles-emptied-grid-stays-empty say "a grid that empties after its first visit stays empty… no refill". `web/src/features/tiles.ts` `derive` (≈ lines 173–175) breaks this when the emptied tab also has no chips. It runs `if (current.grid.ids.length > 0 || current.chips.length > 0) grids.set(...) else grids.delete(current.chosen)`, and `liveview.settleGrid` treats a missing grid as a first visit (`if (!held) return { ids: fillGrid(visible, …) }`). Path, read end to end: the developer is on group tab X and moves its last session away (group control, drag or Move to). The grid prunes to `[]`, `visible` is empty so `chips` is `[]`, and the grid is deleted. Every later render deletes it again. Then another window moves session T into X, or launches into X. The next derive finds no held grid, `fillGrid([T])` gives `[T]`, and T's Claude socket opens in this window (`liveIds: () => current.displayed`). That supersedes the terminal the developer is using in the other window. This is the exact case the decision's decisive argument and advocate-a's concession named ("window 1, sitting on a visited, emptied X (or an emptied All), refills with it"). The ADR's Context lists it among the behaviours B rejects. The same path also refills an emptied All after the last session is removed, and a tab whose remaining members are all ended and hidden. The web log gives the reason as "a pre-snapshot empty render does not count as a visit", but the guard is not limited to before the snapshot. What a fix must make true: once a tab has been visited after the first snapshot, its grid is never refilled by itself, whether or not chips show. A first visit still fills, and so does a raised limit.
   id: web/src/features/tiles.ts:derive:emptied-no-chip-grid-refills | confidence: 85
2. **[e2e-specs]** Amended REQ-2's no-chip case has no test. The new journey "a tab's grid emptied by moves stays empty…" (`web/e2e/tiles-tabs.spec.ts`) keeps one Alpha session as a chip on purpose (`left`), so the grid is never deleted and Major 1's path is not exercised. `liveview.test.ts` only covers a held grid. Add an assertion for a visited tab emptied to zero members: after a session is moved into it from elsewhere, it is a chip, no tile appears and no Claude socket opens (`tracker.totalOpened` unchanged). The check can sit at whatever level the fix makes cheapest; if the visit rule moves into a pure function, a unit test is enough.
   id: web/e2e/tiles-tabs.spec.ts:emptied-grid-journey:no-chip-case-untested | confidence: 80
3. **[orchestrator]** Two `deviation:` lines in `web-implementation.md` (lines 100–101: the chip state word hover-only, and the wrap at 540 px) still end in `→ ADR: pending`. The records exist (`docs/adr/tiles-chip-state-word-on-hover.md`, `docs/adr/tiles-header-wraps-below-540.md`), both `proposed` with `refs: plan:grouped-tile-view`, and both describe what shipped (chip dot `title` + `aria-hidden`; `.nm` 6rem / `.wh` 8ch / `@container (max-width: 540px)`). Each line must point at its record as `→ kb:adr/<slug>`.
   id: plans/grouped-tile-view/web-implementation.md:deviation:adr-pending | confidence: 95
4. **[orchestrator]** The web log's `doc-delta:` line "the rail's Hide-ended keep rule is now Focus-only (Tiles keeps no id)" is not reflected in `doc-delta.md`. `keepIdFor` returns `null` in Tiles, so in Tiles the number chords (`focus.ts` `displayedOrder` → `groups.sections`) and Select pruning skip a focused ended session, while Focus counts it. The rail block's "except the focused session's" states no view. The delta must say the focused-session exception applies in Focus only.
   id: plans/grouped-tile-view/doc-delta.md:rail:keep-rule-focus-only | confidence: 80

### Minor

None.

### Notes

1. **[note]** The first cycle-2 gate run (`gates-grouped-tile-view-c2/25-e2e.log`) failed `e2e/shell-scroll.spec.ts:150`. The received pane shows the typed `for i in $(seq 1 200)…` with its leading characters lost (`in $(seq 1 200); do …` → `zsh: parse error near 'do'`), so input reached the shell before it was ready. The spec is not this plan's, and nothing in the delta touches shell input. The re-run on the same tree (`c2b`) is 867/867, and the orchestrator reports 50/50 alone. Worth a `TODO.md` flake entry if it recurs in the full sweep.
2. **[note]** For review-maintainability: the Tiles ⋯ hidden count (`features/tiles.ts` actions handler) filters `current.grid.ids` inline over the whole store, while `deriveTilesView` already computes `hidden` over the chosen tab's off-grid members. The two counts differ on purpose (all tabs vs this tab's row), but the rule now lives in two places.
3. **[note]** prefs.go ordering change (daemon log, fix attempt 2): a request that is invalid in both `hideEnded` and another field now reports the other field's error. The contract pins no order across fields, so this is no deviation.

## Browser review

# Browser review: Grouped Tiles view

**Plan**: grouped-tile-view
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 21496 words (budget 30000)
**Rig**: `make web-build build` at acaf4afe under `bin/gatelock run --exclusive`. Scratch daemons came from `web/e2e/helpers/fixtures.ts`: data dir `$TMPDIR/muster e2e-565e3832-*` (space-bearing), tmux socket `<data dir>/tmux.sock`, stub `claude` from `helpers/daemon.ts`. Headless Chromium at 1280×800, 1000×760 and 1600×950. One throwaway `web/e2e/zz-review-c2.spec.ts` (7 tests) ran in the foreground and was deleted afterwards. `git status --porcelain` shows nothing of mine; the entries left are the orchestrator's and the other reviewers'.

Gates log (cycle 2, `gates-grouped-tile-view-c2b`): 0 failed lines, so the app I drove is the one that ships.

Delta scope: `git diff ff8426f9..HEAD` touches `.thead .nm`/`.wh` and the `540px` container query, `displayedOrder`, the empty-grid host (`renderEmpty`, `gridEmpty`), refill on an emptied grid (`settleGrid`), the `.tdot` palette and chip dot title, the Tiles ⋯ hidden count, the hide-ended keep rule (`keepIdFor`), the tile glyph's close (`pressGlyph`), the tile model readout (`writeModelReadout`), the diff poll ids (`visibleIds`) and the server-side `hideEnded` prefs field. Only those cells were re-measured. Pop-out (`/doc.html`) hosts no surface of this plan, so every pop-out cell stays N/A.

## Delta

| Prior issue | Fix commit | Verified how |
|---|---|---|
| Major 1: title squeezed to its 2rem floor before the readout | 849fae90 (`.nm` `flex: 0 1 auto; min-width: 6rem`, `.wh` `flex: 0 1000 auto; min-width: 8ch`) | 1280 2×2: `many-session-01` rename button 113 px = its natural width, readout cut 210→130 px, screenshot shows the full title and `muster-e2e-repo-56…`. `b-wait`/`u-fail`/`df-sess` fit in full (button 42 px inside the 90 px floor). A 31-char title: readout drops to its 54 px (8ch) floor first, then the title ellipsizes at 188 px. The same holds at 1000 2×2, 1280 3×2 and 1600 3×2. **Fixed.** |
| Major 2: Tiles chords counted flat order | 849fae90 (`displayedOrder` → `visibleCards` in both views) | c-u1/c-u2 ungrouped and launched first, c-a/c-b/c-e in `grp`. Rail ids `[3,4,5,1,2]`. In Focus, ⌥⌘1–5 pick c-a, c-b, c-e, c-u1, c-u2. In Tiles from `grp`: the same five, with ⌥⌘4 switching to `Ungrouped2`. `document.activeElement` stays `BUTTON.tt` throughout. **Fixed.** |
| Minor 1 (e2e-specs): chord spec could not fail | b3a783eb | Spec now launches `ch-u1` first and asserts ⌥⌘4 → Ungrouped. That is a statement, so it is noted here and not re-reviewed (prior Minors are the orchestrator's). |
| Minor 2 (decision): all-ended tab blank | 849fae90, decision B | The decision's outcome is measured in the matrix rows for REQ-28 below. **Implemented as decided.** |

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-24 | tiles | data | short title shows in full at 2×2 / 3×2 | pass | 1280 2×2, 1000 2×2, 1280 3×2, 1600 3×2: every short title's button width = natural width (42–114 px); `title` hover = full text |
| REQ-24 | tiles | data | readout gives way before the title | pass | 1280 2×2: `.wh` 210→130/152 px while the titles stay whole; a 31-char title: `.wh` at its 54 px floor and `.nm` 188 px, ellipsis |
| REQ-24 | tiles | data | switch, ⤢, ⋯ inside the tile (540 px container wrap) | pass | `.tcluster` inside the tile box in all 22 tiles measured. Head is 44 px (one line) at 1280 2×2 and 69 px (wrapped) at 1000 2×2, 1280 3×2 and 1600 3×2 (tile width 532 < 540); 114 px with the 31-char title |
| REQ-24 | tiles | down | header unchanged after SIGTERM | pass | 1600 3×2 measurements identical before and after; banner `display:block` "musterd unreachable — …" |
| REQ-5/30 | tiles | data | chord N = rail's Nth displayed card | pass | see Delta row 2 |
| REQ-5/30 | focus | data | chord N = rail's Nth displayed card | pass | ⌥⌘1–5 → c-a, c-b, c-e, c-u1, c-u2 = rail order |
| REQ-30 | tiles | data (hidden) | chord skips the hidden ended card | pass | c-e ended and hidden, All tab: ⌥⌘1–4 → c-a, c-b, c-u1, c-u2 |
| REQ-28 | tiles | data | all-ended group tab (hideEnded off): pointing line above the chips | pass | gamma: `#tiles-tab-empty` display flex, opacity 1, box 0,78–1280,688 under tab bar 46–78 and over the row 688–720; text `Nothing on screen in gamma — click a chip below`, no add hint; row `off-screen g-2 g-1`; tmux clients 0 |
| REQ-28 | tiles | data (hidden) | all-ended group tab with every member hidden: REQ-28 text | pass | gamma (tab `gamma0`): `No sessions in gamma yet — drag a tile's header onto its tab, or use a tile's group control` at 0,78–1280,694; row `2 ended hidden · Show` (the decision's dissent: "click a chip below" would be false here) |
| REQ-28 | tiles | no data | empty group tab | pass | omega: `No sessions in omega yet — …` with hint at 0,78–1280,720; `#tiles-row` hidden, display none |
| REQ-28 | tiles | down | message keeps its place | pass | after SIGTERM, kappa line at 0,110–1280,688 under the bar (shifted to 78–110 by the banner), row 688–720 |
| REQ-2 | tiles | data | emptied grid stays empty (decision B) | pass | kappa 4 tiles moved to omega by API → grid 0 tiles after 1.5 s; pointing line shown, chip k-5, tmux clients 0 |
| REQ-2 | tiles | data | session moved into an emptied, visited tab stays a chip | pass | k-1 moved back → grid `[]` after 1.5 s, row `k-1 k-5`, line still shown |
| REQ-22 | tiles | data | tab dots in state colour, ended hollow | pass | needs_input rgb(242,163,60) = `--amber`, failed rgb(231,127,127) = `--rose`, started rgb(178,182,195) = `--fg-muted`, working rgb(86,197,208) = `--teal`, idle rgb(152,157,177) = `--idle`; ended transparent + `1px solid` rgb(178,182,195); 7×7 each; `title` = state word |
| REQ-27 | tiles | data | chip dots in state colour, not squashed, state word | pass | chips started/started/working/ended: same colours, 7×7, `aria-hidden="true"`, `title` `started`/`working`/`ended` |
| REQ-18/30 | tiles | data | Tiles ⋯ count leaves out an ended tile still on grid | pass | d-st stopped on grid (grid stays `[1,2,4,5]`), d-en ended off grid, hide on → menu `Show ended sessions1 hidden`, row `1 ended hidden · Show` |
| REQ-18 | tiles | data | hide toggle reaches the daemon | pass | `/api/state` `prefs.hideEnded` true after the menu item (three tests) |
| REQ-19/20 | focus | data | rail foot after hide, keep rule for focus only | pass | switching to Focus: `#rail-reveal` display block `2 ended hidden · Show`, count `6 of 8` (the on-grid ended tile is no longer kept once Tiles is left) |
| REQ-12 | tiles | data | glyph again closes, focus returns to that tile's terminal | pass | pointer close: activeElement `TEXTAREA.xterm-helper-textarea` "Terminal input" inside the tile; keyboard (Enter on glyph twice): same; tile B closed → focused tile id 2 = B |
| REQ-12 | tiles | data | opening another tile's note closes the first | pass | glyph A then glyph B: `aria-expanded` A false, B true |
| REQ-25 | tiles | data | model (effort) warning colour + hover | pass | `Opus 4.5 (high)`, `.eff.warn` rgb(232,207,90), title `Asked for max — Opus 4.5 started at high.` |
| REQ-14 | tiles | data | model click dismisses the warning | pass | after click `/api/state` effortWarning null; `.eff` class `eff`, title "" |
| REQ-26 | tiles | data | diff chip re-polled (`visibleIds` refactor) | not measured | Note 1 |
| §7 | tiles | data | open clients = live tiles on the touched paths | pass | all-ended tab 0 clients; emptied grid 0 clients |
| any | pop-out | any | — | N/A — `/doc.html` hosts the reader; no surface of this plan renders there | |

## Issues

### Critical

(none)

### Major

(none)

### Minor

(none)

### Notes

1. **[note]** I did not re-measure REQ-26's re-poll after the `polledIds` → `visibleIds` change. The diff is behaviour-preserving (Focus → `[focusedId]`, Tiles → on-screen ids), and `tiles-controls.spec.ts` "a tile's diff chip … follows the checkout within the poll" was green in the gate run. A green spec is not a result for this cell.
2. **[note]** I did not re-measure `hideEnded` surviving a daemon restart after the server's `prefsFields` change. Its PUT round-trip was measured (three times), and the restart is `hide-ended.spec.ts` E9's.
3. **[note]** A tile's `.nm` reports scrollWidth 12–13 px more than its clientWidth even when its rename button (113/113) fits whole. The screenshot shows the full title with no ellipsis. Instrument caveat only; this is not a defect.
4. **[note]** Outside the delta: with the daemon down, off-screen chips keep `disabled=false` while the tab `+`, the group control and `Show` are disabled. Nothing in this cycle's diff touches chip enabling, and REQ-31 does not list chips.

## Maintainability review

# Maintainability review: Grouped tile view

**Plan**: grouped-tile-view
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 39558 words (budget 30000)
**Scope**: delta, `git diff ff8426f9..HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`: 23 files (two of them renames)

## Delta

| Prior issue | Fix commit | Verified how |
|-------------|------------|--------------|
| Major 1: the tile model readout copied mainhead's `writeEffort`/`writeModelText`, and the hover text was composed in `render/` | 849fae90 | `render/tiles.ts` `writeModel` now calls `writeModelReadout` (exported from `render/mainhead.ts:54`). Its own `writeEffort` and `warningText` are deleted. The hover string is built once, in `sessions/effort.ts` `effortReadout` (`hover: strip ? strip.map(...).join("") : ""`), and render reads `meta.effort.hover`. `rg -n "effort.brackets === null\|eff warn" web/src` now hits `mainhead.ts` only. Fixed. |
| Major 2: `diff.ts` `polledIds` re-derived `visibleIds` | 849fae90 | `diff.ts:70-72` is now the `document.hidden` check followed by `visibleIds(app.state.view, app.state.focusedId, deps.onScreen())`. Fixed. |
| Major 3: two chosen-tab rules, and the tested one was never called | 849fae90 | `liveview.ts` local `chosenTab` is deleted. `deriveTilesView` calls `resolveChosenTab(input.chosen, tabs)`, and `chosenReset` is `key !== input.chosen && input.snapshotSeen`, the same truth table as the old `reset` flag. The tested rule is now the shipped rule. Fixed. |
| Major 4: the hidden-ended set had no single owner, with two keep rules and an inline count | 849fae90 + rename at 6d41b68a | `sessions/hiddenended.ts` `keepIdFor(state)` is the one keep rule. `rg -n "keepIdFor\|withoutHiddenEnded\|hiddenEndedCount\|isHiddenEnded" web/src` (non-test): groups.ts ×3, rail.ts, tiles.ts and liveview.ts all pass `keepIdFor(...)`. The inline `.filter(isHiddenEnded).length` at groups.ts is replaced by `hiddenEndedCount`. In Tiles, `focus.ts` `displayedOrder` now asks `groups.sections` instead of filtering again. Fixed. One residual is filed below as Minor 1: the Tiles ⋯ count builds its own off-grid set. |
| Major 5: `.tdot` had a second state-dot palette | 849fae90 | `style.css:4476-4510`: `.tdot[data-state=…]` joins the `.gsum`/`.pop` selectors, so the palette is declared once. The separate block at 6534 and the dead `.chip .tdot` rule are gone. The one override, `.tdot[data-state="ended"]` (hollow), is explained in Fix Attempt 2's `design:` line (REQ-22/R1 require a hollow dot on tabs). Fixed. |

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/server/prefs.go | notifyprefs.go, nullable.go | yes (cycle 1) | — | pass, note 2 |
| internal/server/renderfix_scenarios_tilegroups.go | the file's own `bravoMembers`/`charlieMembers` | yes | — | pass |
| web/src/features/CLAUDE.md | — (inventory line and generated trailer) | n/a | — | pass |
| web/src/features/diff.ts | sessions/live.ts (`visibleIds`), surfaces.ts, reader.ts | n/a | — | pass |
| web/src/features/focus.ts | groups.ts | n/a | — | pass |
| web/src/features/groups.ts | rail.ts, hideended.ts | yes (size) | filelen 532, reason holds | note 1 |
| web/src/features/hideended.ts (renamed) | sessions/hiddenended.ts | yes | — | pass, note 4 |
| web/src/features/notes.ts | — (one parameter removed) | n/a | — | pass |
| web/src/features/rail.ts | groups.ts | n/a | — | pass |
| web/src/features/tiles.ts | sessions/liveview.ts, render/tilestabs.ts | yes (size) | filelen 524, reason holds | Minor 1, Minor 2 |
| web/src/protocol/testfixtures.ts | wirefixtures.ts | n/a | — | pass |
| web/src/protocol/wirefixtures.ts | testfixtures.ts | n/a | — | pass |
| web/src/render/CLAUDE.md | — (Owns line and generated trailer) | n/a | — | pass |
| web/src/render/mainhead.ts | render/context.ts (shared builder exemplar) | no | — | Minor 4 |
| web/src/render/tiles.ts | mainhead.ts, context.ts | no | — | Minor 4 |
| web/src/render/tilestabs.ts | the file's own `renderRow` | n/a | — | Minor 3 |
| web/src/sessions/CLAUDE.md | — (generated trailer) | n/a | — | pass |
| web/src/sessions/effort.ts | sessions/card.ts (`EffortReadout` consumer) | n/a | — | pass |
| web/src/sessions/hiddenended.ts (renamed) | sessions/sections.ts (`filterHides`) | yes | — | pass, note 3 |
| web/src/sessions/live.ts | liveview.ts | n/a | — | pass |
| web/src/sessions/livetabs.ts | render/tilestabs.ts | yes | — | pass |
| web/src/sessions/liveview.ts | sections.ts (`buildSections`), features/tiles.ts | yes | — | Minor 1, Minor 2 |
| web/src/style.css | the `.gsum`/`.pop` dot rules | yes (ended override) | — | pass |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[web-impl]** Tiles now computes "hidden ended" in two places with two scopes. The ⋯ click handler (`web/src/features/tiles.ts:330-335`) builds its own `onGrid` set and counts `hiddenEndedCount(app.store.values().filter(s => !onGrid.has(s.id)), …)`, which covers every tab except the chosen grid. Beside it, `deriveTilesView` (`web/src/sessions/liveview.ts:68-82`) builds its own `onGrid` and stores `TilesView.hidden` for the reveal line, scoped to the chosen tab's members only. The row's reveal and the ⋯ hint now ask the same question in two modules, and they can give different answers. With a group tab chosen, an ended session hidden from another tab counts in the ⋯ hint but not in the reveal line. Conventions § Design, "One owner per concept … Two places that must agree will not". Which scope is correct is a requirements question for review-work. The shape fix must make this true: the Tiles hidden count (or counts, if the spec wants two) is derived once, in the view model, and the handler reads it from `current`.
   id: web/src/features/tiles.ts:actionsButton:second off-grid hidden count | confidence: 70

2. **[web-impl]** The emptied-grid-stays-empty rule (kb:adr/tiles-emptied-grid-stays-empty) is split between the pure module and the controller. `liveview.ts:43` `settleGrid` decides what happens to a tab with no held grid (fill it). `features/tiles.ts:173-175` `derive` decides when a tab holds a grid at all (`if (grid.ids.length > 0 || chips.length > 0) grids.set … else grids.delete`). The decision is DOM-free, but the controller half lives where `liveview.test.ts` cannot reach it, and the two halves must agree on what "visited" means. Conventions § Design, "One owner per concept". `features/CLAUDE.md` says a pure decision lives in its own module, with the controller only wiring it. The fix must make this true: one function decides whether the tab's grid is kept or dropped (for example, `TilesView` says what to store), and `derive` only stores what it is told.
   id: web/src/features/tiles.ts:derive:visit rule in controller | confidence: 70

3. **[web-impl]** `render/tilestabs.ts:209-222` `renderEmpty(tab, hasChips)` chooses between `emptyGridText` and `emptyTabText`, and whether the hint shows, from a flag. The controller (`tiles.ts:509-512`) puts the inputs back together from `current.gridEmpty`, `current.tabs.find(...)` and `current.chips.length`. Its sibling in the same file, `renderRow`, takes the already-composed `model.reveal` text. Conventions § Composition roots (`docs/conventions.md:114-115`): "`render/` holds the DOM half only, taking the already-computed value as a parameter". The fix must make this true: the empty message (its text, and whether it carries the add hint) is computed outside `render/`, next to `gridEmpty` in `TilesView`, and `renderEmpty` takes that value.
   id: web/src/render/tilestabs.ts:renderEmpty:text choice in render | confidence: 65

4. **[web-impl]** The shared model-and-effort writer now lives in one host's module: `render/tiles.ts:15` imports `writeModelReadout` from `render/mainhead.ts`. That is the first import from one host builder into another. `render/CLAUDE.md` names the precedent for a builder with two hosts, "`context.ts`: one builder, two renderers": its own module, which both `render/sessions.ts:13` and `render/tiles.ts:14` import. The Fix Attempt 2 notes record the move but no `design:` line gives a reason for the different placement. The fix must make this true: the readout writer sits where both hosts reach it as equals, as `context.ts` does, or a `design:` line states why mainhead owns it.
   id: web/src/render/mainhead.ts:writeModelReadout:shared writer in host module | confidence: 60

### Notes

1. **[note]** Size: `features/groups.ts` is 532 lines. The new reason holds: the growth is the multi-line `hiddenended` import that replaced the inline count. `features/tiles.ts` is 524 lines, and cycle 1's reason still holds (one controller over `grids`/`chosen`/`active`/`maximised`). Cycle 1 note 1 still applies too: the tile-body mount block is the seam to cut if it grows again. `internal/server/renderfix.go` (557) is outside the delta.
2. **[note]** Outside the delta: `prefs.go` now has `isJSONNull`, but the package still spells the same test twice more: `notifyprefs.go:90` (`bytes.Equal(raw, []byte("null"))`) and `nullable.go:6` (`string(raw) == "null"`). `notifyprefs.go:86-93` `boolField.decode` is also the same logic as `prefs.go:205` `parseJSONBool` (null rejected, bool unmarshalled), which landed in cycle 1. Folding these together is a cleanup, not a defect of this delta.
3. **[note]** `liveview.ts:62` calls `keepIdFor({ view: "tiles", focusedId: null })` to get a constant `null`. It reads as indirection, but it routes the Tiles keep through the one rule, so a later change to that rule reaches Tiles too. That is the trade Major 4 asked for.
4. **[note]** The renamed modules now say what they hold, but `features/hideended.ts` (the menu entry and reveal call) and `sessions/hiddenended.ts` (the filter) differ by two letters across directories. A newcomer will open the wrong one first. Nothing to change unless one of them grows.
5. **[note]** Shared state: `features/tiles.ts`'s `grids` map is now also deleted from inside `derive` (render phase 5). Every writer still runs on the one JS thread, and no writer is reachable from inside another's render pass. No interleaving found.
6. **[note]** For review-work: Minor 1's two scopes are a requirements question. Cycle 1 browser issue 3 asked only that the ⋯ hint not count on-grid tiles. The fix also widened it to tabs other than the chosen one, which the reveal line does not count.
