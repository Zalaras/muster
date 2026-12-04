# Review: grouped-tile-view

**Plan**: grouped-tile-view
**Verdict**: needs-changes
**Cycle**: 3
**Gates**: 0 failed
**Parts**: code | skipped: browser, maintainability
**Part verdicts**: code needs-changes

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: Grouped Tiles view

**Plan**: grouped-tile-view
**Part verdict**: needs-changes
**Cycle**: 3 (delta: `8bfd557e..907264c4`)
**Pack**: kb: pack 108070 words (budget 30000)

## Requirements

Only the requirements the delta touches are re-checked here. The rest stand as cycles 1 and 2 found them (`review.code.cycle1.md`, `review.code.cycle2.md`).

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-2 (amended: an emptied grid stays empty) | Yes, for every path cycle 2 traced. `liveview.ts` `keepGrid` keeps a held grid even when it has no ids and no chips (`visited = input.grids.has(key) \|\| …`), and `features/tiles.ts` `derive` only applies `current.store`. One case is still open: a tab that had no members when it was first visited records no grid, so the first session to arrive fills it, even when that session came from another window. That is a design choice, not a defect (decision 1) | Yes. Unit: `liveview.test.ts` "store keeps a held grid whose tab emptied to no ids and no chips, and a newcomer is a chip". E2E: `tiles-tabs.spec.ts` "a visited tab emptied to no members and no chips stays empty…" asserts 0 tiles, the chip, `nothingOnScreenMessage`, and `totalOpened` unchanged after a 1.3 s settle | pass |
| REQ-18 / REQ-20 Tiles ⋯ hidden count | Yes. `TilesView.hiddenElsewhere` counts hidden ended sessions over the whole store minus the grid. `hidden` (the reveal line) counts only the chosen tab's off-grid members | Yes. Unit: `hiddenElsewhere` is 2 and `hidden` is 1. E2E: `hide-ended.spec.ts`, where Alpha has no reveal line but the menu says `1 hidden` | pass |
| REQ-28 (amended: empty grid over chips) | Yes. `emptyNoteFor` gives the same three outcomes as the old inline branch: null when there are no sessions or the grid has tiles, `emptyGridText` with no hint when chips show, otherwise `emptyTabText` plus `EMPTY_TAB_HINT`. `renderEmpty(note)` only writes the note | Yes (unit tests for `emptyNote`, both E2E emptied-grid journeys, R17) | pass |
| REQ-25 model readout (moved into `render/modelreadout.ts`) | Yes. The code moved without changes, and both `mainhead.ts` and `render/tiles.ts` import it from the new file | Yes (existing effort/mainhead/tiles tests, all green) | pass |
| DIAG | `kb:diagram/web-components` (`kb for` names it for `modelreadout.ts` and `liveview.ts`). The `render/` box says "58 modules", but `git ls-tree HEAD web/src/render/` lists 59 non-test `.ts` files. It was 58 at `8bfd557e`, and the delta added `modelreadout.ts` (Major 1). The other counts are unchanged and still true: features 71, sessions 20, protocol 15, api 16 | — | fail |

## Build & Tests

E2E tests: pass (869, scoped to 71 files, `25-e2e.log`) · Daemon tests (race): pass (`22-test`: cmd/musterd, internal/cli, internal/server ok; `26-D1` `./...` 31 packages ok) · Web tests: pass (3856) · Render tests: pass (645) · Daemon build: pass · Web build: pass · Lint: pass (golangci 0 issues, biome clean, render-lint clean, e2e-lint clean). All of this is read from `gates-grouped-tile-view-c3`, tree `v0.35.2-63-g907264c4-dirty-e2e`. Other lines: contrast 0 failures (61 pairs × 3 themes), versions fresh, kb-check 0 problems (786 records), features-scope pass, comments clean, comment ledger 12/12 kept, render fixtures up to date (142 scenarios). renderfix-tag, features-inventory, e2e-honest, suite-docs, X1 and X2 passed with no output. The `WARN size` line (4 filelen) belongs to review-maintainability. The e2e-level census WARN names no spec this delta authored.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D1 | `make test` | pass (26-D1) |
| D2 | `go build ./...` | pass (deduped to 01-build) |
| D3 | `make lint` | pass (deduped to 02-lint, 0 issues) |
| D4 | `make check-render-fixtures` | pass (deduped to 23-render-fixtures, 142 up to date) |
| W1 | `make web-build` | pass (deduped to 03-web-build) |
| W2 | `make web-test` | pass (deduped to 04-web-test, 3856 passed) |
| W3 | `make web-lint` | pass (deduped to 07-web-lint) |
| R1 | `make render-test` | pass (deduped to 24-render-test, 645 passed) |
| E1 | `make e2e` | pass (scoped run `25-e2e`, 869 passed over 71 files. The full sweep runs at Completion) |
| X1 | `! rg -n "tiles-strip\|density-toolbar\|density-2x2-btn\|density-3x2-btn" web/index.html web/src --glob '!*.test.ts'` | pass (20-X1, no output) |
| X2 | `! rg -n "renderTileFooterActions\|renderStrip" web/src --glob '!*.test.ts'` | pass (21-X2, no output) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. Both `deviation:` lines now point at `kb:adr/tiles-chip-state-word-on-hover` and `kb:adr/tiles-header-wraps-below-540`, both `proposed` in `kb ls --feature tiles --status proposed`. The keep-rule line (Focus only) is in `doc-delta.md`'s rail block and is true, since `keepIdFor` returns null outside Focus. The orchestrator said the `TODO.md` tick moves at Completion. `modelreadout*.ts` is registered in the focus spec's `web:` glob. One Doc Delta line is in question under decision 1 |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | no `any` in new web code | pass | the delta's `+` lines under `web/src web/e2e web/render` show no match for `:\s*any\b\|<any>\|as any\b\|any\[\]` |
| V2 | tile matches prototype 01–10 | statement half: no change | the delta does not touch tile chrome CSS |
| V3 | hide/show items, reveal line, `n of m` match mockup A | statement half pass | the ⋯ item's hint now reads `hiddenElsewhere`, and the text builders are unchanged |
| V4 | tiles controller holds no pure decision tested twice | pass, better than in cycle 2 | the grid-store guard, the ⋯ count and the empty-text choice all moved into `deriveTilesView` and are unit-tested only there. The controller now just applies `store`, `hiddenElsewhere` and `emptyNote` |
| V5 | design docs no longer describe strip, density toolbar, footer action row | pass | untouched by the delta |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (web-only delta. No Claude Code field appears in a `+` line) |
| 2 | No terminal-output state parsing | pass |
| 3 | Non-blocking hook handler | pass (not touched) |
| 4 | tmux via `-L muster` / sizing | pass (no tmux call in the delta) |
| 5 | No payload logging | pass |
| 6 | Empty-gauge honesty | pass (`writeModelReadout` moved unchanged, so the mainhead's `unknown` path still applies) |
| 7 | Identity on tmux target | pass (grids still key on the Muster id) |
| 8 | Settings trespass | pass |
| 9 | Real `claude` | pass (the new E2E tests use the stub through the `daemon` fixture) |

## Delta

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| `web/src/features/tiles.ts:derive:emptied-no-chip-grid-refills` `[web-impl]` "a tab emptied down to zero members refills when a session arrives later" | resolved | `e4c47bb3` | Read the diff. `derive` no longer deletes the grid when it has no ids and no chips. It stores `current.store`, and `keepGrid` returns the grid whenever one is held. Traced the cycle-2 path: X is visited with `[S]`, S moves away, the grid is stored as `{ids: []}`, T moves in, and `settleGrid` prunes the held `[]`. The limit is unchanged, so nothing resizes, T is a chip and no socket opens. The emptied All and the all-ended-and-hidden tab both keep a held grid the same way. A pre-snapshot render stores nothing (no sessions, nothing held), and a raised limit still runs `resizeGrid`. The other `grids.set` writers (`endStay`, `bringOnScreen`, `reorder`) are unchanged. The one case left is a tab first visited with no members, which the fix leaves on purpose ("drag onto an empty tab keeps working"). It is a different path with a real trade-off, so it is filed as decision 1, not re-listed |
| `web/e2e/tiles-tabs.spec.ts:emptied-grid-journey:no-chip-case-untested` `[e2e-specs]` | resolved | `907264c4`, `c546cac5` | The E2E moves all three Alpha members away (0 tiles, 0 chips, `emptyTabMessage`, `liveCount` 0) and then moves one back. The returned session is a chip with `nothingOnScreenMessage`, there are still 0 tiles after a 1.3 s settle, `totalOpened` is unchanged and `liveCount` is 0. Clicking the chip then fills exactly `[arrived.id]`. The unit test covers the same case at the cheaper level. Nothing was weakened |
| `plans/grouped-tile-view/web-implementation.md:deviation:adr-pending` `[orchestrator]` | resolved | `e3c27f0c` | `rg "→ ADR: pending" plans/grouped-tile-view/` now matches only the archived reviews. Both lines point at existing `proposed` records |
| `plans/grouped-tile-view/doc-delta.md:rail:keep-rule-focus-only` `[orchestrator]` | resolved | `e3c27f0c` | `doc-delta.md` rail block: "The focused-card exception holds in Focus only: in Tiles no ended session is kept, so the chords and Select's pruning skip a focused ended session there too." This matches `keepIdFor` (`hiddenended.ts:4`) |
| Maintainability Minors 1–4 (routed to web-impl), behaviour only | no behaviour change | `e4c47bb3` | `hiddenElsewhere` = the old click-time filter over the store minus `current.grid.ids`, now computed in derive from the same `frame.sessions`. `emptyNote` reproduces `hasSessions && gridEmpty` plus the chips branch exactly. `modelreadout.ts` is the moved code byte for byte. The callers found by `rg writeModelReadout\|renderEmpty(` are `mainhead.ts`, `render/tiles.ts` and `features/tiles.ts` only |

## Issues

### Critical

None.

### Major

1. **[web-impl]** `docs/diagrams/web-components.md` (the `render` Component line) says `render/` has "58 modules". The delta added `web/src/render/modelreadout.ts`, so `git ls-tree --name-only HEAD web/src/render/ | grep -v '\.test\.ts$' | grep '\.ts$' | wc -l` gives 59 (it gave 58 at `8bfd557e`). The diagram moved out of date in the same change as the code. A fix must make the box say 59, or name the shared model readout if the description lists modules.
   id: docs/diagrams/web-components.md:render-count:stale | confidence: 95

### Minor

None.

### Notes

1. **[orchestrator:decision]** What does "first visit" mean for a tab that has no members when it is visited? `liveview.ts` `keepGrid` counts a visit only when the tab had a held grid, tiles or chips. So a tab that showed `No sessions in <tab> yet` (an empty group, a persisted chosen tab whose members are gone, or a tab whose members are all ended and hidden) records no grid, and the first session to arrive fills it as a first visit. The unit test "store is null when nothing is held and the tab is empty, so its first member still fills" pins this. This contradicts the decision's stated consequence "a newly arrived session is never a new tile" (`decisions/tiles-emptied-grid-refill/decision.md`) and the Doc Delta line "filled … on a tab's first visit and changed after that only by the developer". The doc wording has to follow whichever option is chosen.
   - **A — keep as shipped**: REQ-28's hint flow works with no extra clicks. The developer reads the hint on empty tab G, goes to another tab, drags tiles onto G and comes back to find them as tiles. The cost is the harm kb:adr/tiles-emptied-grid-stays-empty rejects. While a window sits on such a tab, a session moved, launched or resumed into it from another window opens its terminal socket here (`liveIds: () => current.displayed`) and takes over that window's terminal (the daemon keeps one live client per target). It also needs a qualifier in the Doc Delta line and the decision's consequence.
   - **B — any visit after the first snapshot records the grid** (for example `visited = input.grids.has(key) || input.snapshotSeen`): no arrival ever opens a socket by itself, which matches the ADR's Decision text "fills only on its first visit". The cost: sessions dragged onto a tab the developer had already visited while it was empty come back as chips, one click each, and the unit test above flips.
   id: web/src/sessions/liveview.ts:keepGrid:never-populated-tab-fills-on-arrival | confidence: 75
2. **[note]** For review-maintainability: `render/tilestabs.ts` now imports the `EmptyNote` type from `sessions/liveview.ts`. That direction (render reads a sessions view-model type) is allowed, and the file no longer picks the text itself, which was the point of Minor 3.
