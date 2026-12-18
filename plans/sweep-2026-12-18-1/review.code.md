# Correctness review: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Verdict**: approved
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
