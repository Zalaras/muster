# Review: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Verdict**: approved
**Cycle**: 2
**Gates**: 0 failed
**Parts**: code, browser | skipped: maintainability
**Part verdicts**: code approved, browser approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 15115 words (budget 30000)

Delta re-review: the change under review is `git diff e2eb9955..HEAD` (`8cce1442`, `9f49e03f`): `web/src/render/diffchrome.ts`, `web/src/features/diffviewer.ts`, and the web log. §1–§2 were run in full; §3–§6 cover those two source files.

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes. Not touched by this delta; cycle 1's reading of `internal/gitdiff/gitdiff.go` stands | D1 (28-D1.log green) | pass |
| REQ-2 | Yes. Not touched by this delta | D1 | pass |
| REQ-3 | Yes. The ⓘ, its rule text and `Now: <base>` are unchanged. The tip id is now `dv-info-tip-<sessionId>` (`diffchrome.ts:51`), `aria-describedby` points at the same string (`:52`), and `buildChrome(deps.id)` is called from `diffviewer.ts:57`, the only caller | R1 (29-R1.log), R7 in R3's line | pass |
| REQ-4 | Yes. Not touched by this delta | R2 (30-R2.log) | pass |
| REQ-5 | Yes. Not touched by this delta | R3 (31-R3.log) | pass |

## Build & Tests

E2E tests: pass (25, scoped to 2 files: `e2e/diff-review.spec.ts`, `e2e/diff.spec.ts`) · Daemon tests (race): pass (4 packages listed in 23-test.log) · Web tests: pass (3664) · Render tests: pass (684) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues, web-lint clean, contrast 0 failures in all three themes). All read from `gates-sweep-2026-12-18-1-c2` (31 logs, no FAIL line). WARN size, e2e-level and test-cost lines are warnings only.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D1 | `go test -count=1 -run 'TestRead_BranchScopeBases' ./internal/gitdiff/` | pass (28-D1.log) |
| D2 | `make lint` | pass (deduped to the gates' lint line, 02-lint.log) |
| R1 | `make web-build && … render/diff.spec.ts -g 'R1, REQ-3'` | pass (29-R1.log, 1 passed) |
| R2 | `make web-build && … render/diff.spec.ts -g 'R2, REQ-4'` | pass (30-R2.log, 1 passed) |
| R3 | `make web-build && … render/diff.spec.ts -g 'R3, REQ-5\|R7, REQ-3'` | pass (31-R3.log, 2 passed) |
| W1 | `make web-lint` | pass (deduped to the gates' web-lint line, 07-web-lint.log) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. This is a sweep batch, so the `TODO.md` tick belongs to the loop. The fix log has no `deviation:` or `doc-delta:` line. The Doc Delta does not mention the tip's id, so nothing it says changes |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | The ⓘ tip reads well in both themes and in a tile's viewer, and does not widen the toolbar | pass (code half) | The delta changes no CSS and no layout. Only the id string changes. The on-screen half belongs to review-browser |
| RV2 | The `muster.diffScope.<id>` key is removed on `sessionRemoved` | pass | Not touched by this delta. Cycle 1's evidence stands |
| EC4 | Uncommitted shown: the tip's `Now:` line is empty | pass | Not touched by this delta (`diffviewer.ts:70` is unchanged) |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass. The delta has no Claude Code format |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass. No hook code |
| 4 | Bare tmux / resize-pane | pass. No tmux code |
| 5 | Payload logging | pass |
| 6 | Empty-gauge dishonesty | pass. The delta changes no rendered value |
| 7 | Session identity on `session_id` | pass. The id suffix is the Muster session id (`ViewerDeps.id: number`), not Claude's `session_id` |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass |

## Delta (delta re-review only)

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| My cycle-1 part had no Critical and no Major. For reference only: correctness Minor 1 / browser Major 1 `[web-impl]` "tip id is a fixed string" (`web/src/render/diffchrome.ts:buildBaseNote:duplicate tip id`) | resolved (code reading; browser Major 1 is review-browser's to re-measure) | `8cce1442` | I read the diff. The tip id and `aria-describedby` both come from one `tipId` built from the session id. `features/diff.ts:53` keeps viewers in a `Map<number, Viewer>` keyed by session id, so only one viewer exists per id and no id can repeat in the document. `rg dv-info-tip` finds no other literal use of the id; style.css uses only the `.dv-info-tip` class, which is unchanged. The fix changes nothing else |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** No test checks that the id is unique per viewer: R1 has only one viewer open. Uniqueness follows from the code (one viewer per session id), and the web log says the two-tile check was not re-run in a browser. Review-browser's re-measure of its Major 1 is the observed evidence.

## Browser review

# Browser review: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 8329 words (budget 30000)
**Rig**: `make web-build build` at 9f49e03f (dirty only from the orchestrator's `plans/` files); scratch daemon from `web/e2e/helpers/fixtures.ts` (fresh, space-bearing data dir, private `-S` tmux socket inside it, shared E2E stub `claude`, torn down by the fixture); headless Chromium 1280×800; one throwaway spec `web/e2e/zz-review-browser-c2.spec.ts` run under `bin/gatelock run --exclusive`, deleted afterwards; `git status --porcelain` shows nothing of mine.

Gates log (`gates-sweep-2026-12-18-1-c2`): 0 failed lines; `web-build` and `e2e` (25 passed) green, so the app I drove is the one that ships.

Scratch repos: **A** and **B**, each `main` with a base commit plus a commit unique to that repo (so the two local `main` tips differ: A `ea2b9a2`, B `989162e`), then `feature` with one commit. Sessions A (id 1) and B (id 2) launched in them and bound.

## Delta

| Prior issue | Fix commit | Verified how |
|---|---|---|
| browser Major 1 — two open viewers shared `id="dv-info-tip"`, so tile B's ⓘ was described by tile A's tip | 8cce1442 (`buildChrome(deps.id)` → tip id `dv-info-tip-<session id>`) | Tiles with both viewers open: document tip ids `["dv-info-tip-1","dv-info-tip-2"]`, no duplicate; A's ⓘ `aria-describedby="dv-info-tip-1"`, B's `"dv-info-tip-2"`, each resolving to a tip inside its own `.dv`; Chromium's accessibility tree (CDP `Accessibility.getFullAXTree`) gives the two ⓘ buttons descriptions ending `Now: main @ ea2b9a2` and `Now: main @ 989162e` respectively — each its own repo's `git rev-parse --short main` |

## Matrix

Delta scope: `git diff e2eb9955..HEAD` touches only the diff viewer's chrome (`web/src/render/diffchrome.ts` base note, `web/src/features/diffviewer.ts` call site), so the re-measured cells are REQ-3's ⓘ/tip rows in every host and state. All other cycle-1 rows (REQ-1, REQ-2, REQ-4, REQ-5, Edge 1/3/4) sit on untouched surfaces and stand as measured in `review.browser.cycle1.md`.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-3 | focus | data | tip id unique, ⓘ described by its own tip | pass | one tip `dv-info-tip-1`; `aria-describedby` resolves inside the same viewer; text ends `Now: main @ ea2b9a2` (A's main) |
| REQ-3 | focus | data | hidden until hover; real-pointer hover shows it, contained, on top | pass | idle computed `display: none`; `mouse.move` onto the ⓘ → `display: block`, `visibility: visible`, `opacity: 1`; tip box 481,120–801,216 inside viewer 300,95–1280,774; `elementFromPoint` at tip centre is in the tip |
| REQ-3 | focus | data | keyboard focus shows the tip and keeps focus | pass | Branch focused, `Tab` → active element `How Branch picks its base`, tagged; same node after 1.3 s (page clock and wall clock), tip `display: block` |
| REQ-3 | focus | data | switching session gives the new session's tip | pass | focus B, open: tip `dv-info-tip-2`, text `Now: main @ 989162e` |
| REQ-3 | tiles | data | each ⓘ described by its own tip (prior Major 1) | pass | see Delta: ids 1 and 2, no duplicate, AX descriptions name each tile's own base |
| REQ-3 | tiles | data | real-pointer hover shows the tile's own base, contained | pass | A: tip 183,149–503,245 in tile 1,79–640,799, `Now: main @ ea2b9a2`; B: tip 822,149–1142,245 in tile 641,79–1279,799, `Now: main @ 989162e`; both `display: block`/`opacity: 1`/`visibility: visible`, top-most at centre |
| REQ-3 | tiles | data | keyboard focus kept in a tile | pass | tile B Branch focused, `Tab` → ⓘ (`aria-describedby="dv-info-tip-2"`), same node after 1.3 s, tip `block`, `Now: main @ 989162e` |
| REQ-3 | focus (after Tiles) | data | ids stay unique when both viewers remain in the DOM | pass | back in Focus both viewers still in the document: ids `dv-info-tip-2`, `dv-info-tip-1`, no duplicate, each resolving inside its own viewer |
| REQ-3 | focus | daemon-down | tip still readable, own id, no duplicate | pass | daemon SIGTERMed, `musterd unreachable` shown; ids unchanged and unique; hover → `display: block`, text the last read `Now: main @ 989162e` (the cycle-1 failed-read behaviour is untouched by this diff) |
| REQ-3 | tiles/focus | no data | — | N/A — without a diff summary there is no viewer, so no ⓘ | |
| REQ-3 | pop-out | any | — | N/A — the diff viewer has no pop-out host (`/doc.html` is the reader's) | |
| §6/§7 | all | all | honesty/terminal rules | pass | delta touches only an id attribute; no cost, no Done, daemon-down banner shown; no terminal surface touched |

## Issues

### Critical

### Major

### Minor

### Notes
1. **[note]** One viewer exists per session (`viewers` map keyed by id in `web/src/features/diff.ts`), so a session-id suffix cannot collide across hosts; measured above with both viewers present in Tiles and after returning to Focus.
