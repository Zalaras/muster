# Correctness review: Grouped Tiles view

**Plan**: grouped-tile-view
**Verdict**: needs-changes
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
