# Review: grouped-tile-view

**Plan**: grouped-tile-view
**Verdict**: approved
**Cycle**: 4
**Gates**: 0 failed
**Parts**: code | skipped: browser, maintainability
**Part verdicts**: code approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: Grouped Tiles view

**Plan**: grouped-tile-view
**Part verdict**: approved
**Cycle**: 4 (delta: `94bc94f0..57537279`)
**Pack**: kb: pack 108070 words (budget 30000). This is cycle 3's pack line. No record the pack slices changed in this delta except the new `kb:adr/tiles-visited-empty-tab-records-grid`, which I read directly.

## Requirements

This cycle re-checks only the requirements the delta touches. The rest stand as cycles 1–3 found them (`review.code.cycle1.md`, `review.code.cycle2.md`, `review.code.cycle3.md`).

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-2 (amended in cycle 3, decision B: a visit to a tab with no members counts, so a later arrival is a chip) | Yes. In `web/src/sessions/liveview.ts`, `keepGrid` now returns `input.grids.has(key) \|\| input.snapshotSeen ? grid : null`, so every render after the first snapshot stores the chosen tab's grid, an empty one included. Traced the ordering: `wsapp.ts` `onSnapshot` emits `snapshot` before `app.render()`, and `tiles.ts:206` sets `snapshotSeen` in that handler, so the snapshot's own render already stores the grid. Before any snapshot nothing is stored (`grids.delete`), so a reload into Tiles still fills from the snapshot's sessions. A tab never shown has no entry, so `settleGrid`'s no-held branch still fills it on its first visit. A raised limit still runs `resizeGrid`. Launch, chip and chord all still go through `bringOnScreen`, which writes `grids` directly and did not change, so REQ-5 holds on a recorded empty tab. The session store never empties on disconnect (`replaceAll` is called only from `onSnapshot`), so a daemon-down render cannot empty a held grid | Yes. Unit: `liveview.test.ts` "a never-populated tab visited after the snapshot records an empty grid, so a later arrival is a chip" (store `{ids: [], limit: 4}`, then the arrival is a chip), "a tab never shown still fills on its first visit when it has members", and the pre-snapshot null case kept. E2E: `tiles-tabs.spec.ts` "a tab chosen while it had no members records its grid…", which checks 0 tiles, `No sessions in…`, 0 sockets, a session moved in through the API showing as a chip with `Nothing on screen in Alpha…`, `totalOpened` unchanged after a 1.3 s settle and `liveCount` 0. A launch from the Tiles dialog into Alpha then becomes the only live tile (`gridSessionIds` equals the launched id, `liveCount` 1) while the arrival stays a chip | pass |
| REQ-5 (launch onto a recorded empty tab) | Yes, unchanged path (`bringOnScreen`) | Yes. The new E2E above, plus `tiles-launch.spec.ts` "a session launched from Tiles appears as a live tile", which covers All visited with no sessions and is green in `25-e2e` | pass |
| REQ-28 (empty-grid text) | Unchanged. `emptyNoteFor` still receives `chips.length > 0`. Only `keepGrid` lost its `hasChips` parameter | Yes (the new E2E asserts both texts) | pass |
| DIAG | `kb:diagram/web-components` (`kb for web/src/sessions/liveview.ts`). The `render/` box now says "59 modules", and `git ls-tree --name-only HEAD web/src/render/` lists 59 non-test `.ts` files. The delta adds no file under `web/src`, so the other counts still stand | — | pass |

## Build & Tests

E2E tests: pass (870, scoped to 71 files, `25-e2e.log`. The only spec outside the scope is `ingest.spec.ts`. The full sweep runs at Completion) · Daemon tests (race): pass (`22-test`: cmd/musterd, internal/cli and internal/server ok. `26-D1` `./...`: 31 packages ok) · Web tests: pass (3857) · Render tests: pass (645) · Daemon build: pass · Web build: pass · Lint: pass (golangci 0 issues, biome clean over 541 files, render-lint clean, e2e-lint clean). All of this is read from `gates-grouped-tile-view-c4`, tree `v0.35.2-71-g57537279-dirty-e2e`. The tree is dirty only because of `orchestration-state.json`. Other lines: contrast 0 failures (61 pairs × 3 themes), versions fresh, kb-check 0 problems (787 records), features-scope pass, comments clean, comment ledger 12/12 kept, render fixtures up to date (142 scenarios). renderfix-tag, features-inventory, e2e-honest, suite-docs, X1 and X2 passed with no output. The `WARN size` line (4 filelen) belongs to review-maintainability. The e2e-level census WARN names no spec this delta authored, since `tiles-tabs.spec.ts` is not listed.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D1 | `make test` | pass (26-D1) |
| D2 | `go build ./...` | pass (deduped to 01-build) |
| D3 | `make lint` | pass (deduped to 02-lint, 0 issues) |
| D4 | `make check-render-fixtures` | pass (deduped to 23-render-fixtures, 142 up to date) |
| W1 | `make web-build` | pass (deduped to 03-web-build) |
| W2 | `make web-test` | pass (deduped to 04-web-test, 3857 passed) |
| W3 | `make web-lint` | pass (deduped to 07-web-lint) |
| R1 | `make render-test` | pass (deduped to 24-render-test, 645 passed) |
| E1 | `make e2e` | pass (scoped run `25-e2e`, 870 passed over 71 files. The full sweep runs at Completion) |
| X1 | `! rg -n "tiles-strip\|density-toolbar\|density-2x2-btn\|density-3x2-btn" web/index.html web/src --glob '!*.test.ts'` | pass (20-X1, no output) |
| X2 | `! rg -n "renderTileFooterActions\|renderStrip" web/src --glob '!*.test.ts'` | pass (21-X2, no output) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. `kb:adr/tiles-visited-empty-tab-records-grid` exists, is `proposed`, has `refs: plan:grouped-tile-view` and describes what shipped. web-impl's Fix Attempt 4 `doc-delta:` line appears in `doc-delta.md`'s amended tiles line, and that line is true of `keepGrid`. The decision is recorded in plan REQ-2's second *Amended* note. The `TODO.md` tick moves at Completion |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | no `any` in new web code | pass | the delta's `+` lines under `web/` show no match for `:\s*any\b\|<any>\|as any\b\|any\[\]` |
| V2 | tile matches prototype 01–10 | statement half: no change | the delta does not touch tile chrome |
| V3 | hide/show items, reveal line, `n of m` match mockup A | statement half: no change | not touched |
| V4 | tiles controller holds no pure decision tested twice | pass | the visit rule stays in `deriveTilesView` (`keepGrid`) and has unit tests only there. `tiles.ts` still only applies `store` |
| V5 | design docs no longer describe strip, density toolbar, footer action row | pass | untouched by the delta |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass (web-only delta. No Claude Code field appears in a `+` line) |
| 2 | No terminal-output state parsing | pass |
| 3 | Non-blocking hook handler | pass (not touched) |
| 4 | tmux via `-L muster` / sizing | pass (no tmux call in the delta) |
| 5 | No payload logging | pass |
| 6 | Empty-gauge honesty | pass (not touched) |
| 7 | Identity on tmux target | pass (grids key on the Muster id) |
| 8 | Settings trespass | pass |
| 9 | Real `claude` | pass (the new E2E uses the `daemon` fixture's stub. The arrival is a real group move through the API, and the launch goes through the real dialog) |

## Delta

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| `docs/diagrams/web-components.md:render-count:stale` `[web-impl]` "render/ says 58 modules, 59 exist" | resolved | `35ec96a1` | Read the diff. The box now says "59 modules", and `git ls-tree` gives 59 non-test `.ts` files under `web/src/render/` at HEAD. The commit changed only that word |
| `web/src/sessions/liveview.ts:keepGrid:never-populated-tab-fills-on-arrival` `[orchestrator:decision]`, decided B (`decisions/tiles-never-populated-tab-visit`) | resolved (implements B) | `c65296f5`, tests `a5fd26be`, `57537279` | Read the diff. `keepGrid` became `input.grids.has(key) \|\| input.snapshotSeen`, which is the decision's own expression, and the `hasChips`/ids test is gone. Nothing else in `liveview.ts` changed. The one consumer of `store` is `tiles.ts:176-177`, and `rg "\.store\b\|snapshotSeen" web/src` finds no other. The unit test the decision said would flip ("store is null when nothing is held…") was replaced by the B case and a first-visit-fills case, so the old behaviour is not still pinned anywhere. The new E2E guards that no socket opens on arrival, which is the property the ADR exists for |

No `counter:` or `refute:` was carried this cycle.

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** About B in use, for the developer to watch along with the dissent the decision already records. Grids live for the page and survive leaving Tiles. So a page that enters Tiles while the daemon has no sessions records All as `{ids: []}`. If the developer then launches sessions from Focus and comes back to Tiles, they all show as chips under `Nothing on screen in All — click a chip below`, not as tiles. This follows REQ-2 as amended ("a visit to a tab with no members counts too"), and no socket ever opens without the developer acting. But it is a wider case than the decision's stated consequence, which only names sessions dragged onto a tab.
2. **[note]** For doc-reconcile and the orchestrator: `docs/features/tiles/spec.md` still says a tab "fills on its first visit". The staged `doc-delta.md` line covers the new rule, so reconcile should replace that sentence rather than append to it. `kb:adr/tiles-visited-empty-tab-records-grid` has `tests: []`. Its guards are `liveview.test.ts` "a never-populated tab visited after the snapshot records an empty grid…" and `tiles-tabs.spec.ts` "a tab chosen while it had no members records its grid…", if the record should name them.
3. **[note]** The new E2E is not proven red in-repo, because e2e-specs may not edit `web/src`. web-impl's Fix Attempt 4 records a scratch probe on the reverted `liveview.ts` that fails at the arrival's chip assertion, which is the first assertion after the move in this test. I accept that as the red evidence.
