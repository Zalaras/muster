# Review: sweep-2026-12-13-1

**Plan**: sweep-2026-12-13-1
**Verdict**: approved
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code approved, browser approved, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-13-1

**Plan**: sweep-2026-12-13-1
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 38338 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes. `mainhead.test.ts` and `locationpanel.test.ts` are deleted. `sessions`, `focuskeep`, `hovertip` and `focusview` `.test.ts` are now table tests that call plain functions with plain values. | W1 (census grep, exit 0), W2 | pass |
| REQ-2 | Yes. `lastPinnedSessionId` (sessions.ts:340, used by `reconcileCards` at :387), `controlKeyOf(dataset)` (focuskeep.ts:84, called from `captureFocusedControl`), `tipAction` (hovertip.ts:21, used by `refresh`) and `sizenoteState` (focusview.ts:34, written by `renderSizenote`) | 5 + 12 + 6 + 4 rows. The NBSP row has one U+00A0 literal (byte check: 1 line). | pass |
| REQ-3 | Yes. Every b row is re-homed or deleted with a cited path (see Reviewer-Verified). | R1, E1 | pass |
| REQ-4 | Yes. rail.spec.ts:1228 has `railCard(page, "rail-a")` `toBeFocused()` after the step (ii) drag. | R1 | pass |
| REQ-5 | Yes. Render: `.rf-name` and `.plus` are tagged and checked after `settleFor` 5000 on `added-dirs-two`. E2E node tags: effort-header level change and Dismiss, card-location model change, added-dirs +2→+1, focus-marker survivor `survivor-b`. | R1, E1 | pass |

## Build & Tests

E2E tests: pass (273, scoped to 31 files) · Daemon tests (race): skipped (no `.go` file changed; the whole suite runs at Final Validation) · Web tests: pass (`make web-test` reused; W2 255 in `src/render/`) · Daemon build: pass · Web build: pass · Lint: pass (`make lint`, `make web-lint`, `render-lint`, `e2e-lint`, `contrast`). All of these come from `$GATES_LOG_DIR` (`gates-sweep-2026-12-13-1-c1b`), which reports 32 lines, 0 failed and 4 warn-only. The warn-only lines are size (0 hits), e2e-level, unit-dom and test-cost. The unit-dom hits are all in `surfaceseg.test.ts`, which is outside this part's six files.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| build | `go build ./...` | pass (reused, same tree) |
| lint | `make lint` | pass (reused) |
| web-build | `make web-build` | pass (reused) |
| web-test | `make web-test` | pass (reused) |
| renderfix-tag | `renderfix_tag` | pass (reused) |
| render-lint | `make render-lint` | pass (reused) |
| web-lint | `make web-lint` | pass (reused) |
| contrast | `make contrast` | pass (reused) |
| features-inventory | `features_inventory` | pass |
| versions | `make check-versions` | pass |
| e2e-honest | `! rg -n 'test\.(skip\|fixme\|only)\(' web/e2e` | pass |
| kb-check | `make check-kb` | pass (833 records, 0 problems) |
| e2e-lint | `make e2e-lint` | pass (reused) |
| features | `go tool kb scope --plan … --touch` | pass |
| comments | `comment-checks.py --gates` | pass |
| comment-ledger | `commentpass verify` | pass |
| behind-main | `behind_main 8ed2d0a4` | pass |
| criteria | `criteria-check.py` | pass |
| doc-checks | `doc-checks.py --skip-diagrams` | pass |
| suite-docs | `suite_docs_guard` | pass |
| test | `make test` | skipped by the gate (no Go change) |
| render-fixtures | `make check-render-fixtures` | pass (reused) |
| render-test | `make render-test` | pass (reused) |
| e2e | `make e2e SPECS='…31 files…'` | pass (273 passed) |
| W1 | `cd web && ! (sh scripts/unit-lint.sh --census \| grep -E 'WARN  src/render/(sessions\|focuskeep\|mainhead\|locationpanel\|hovertip\|focusview)\.test\.ts')` | pass |
| W2 | `cd web && npx vitest run src/render/` | pass (22 files, 255 tests) |
| W3 | `make web-lint` | pass (deduped to the gates' web-lint line) |
| R1 | `make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/rail.spec.ts render/card-location.spec.ts render/focus.spec.ts` | pass (179 passed) |
| E1 | `make e2e SPECS='e2e/focus-marker.spec.ts e2e/added-dirs.spec.ts e2e/card-location.spec.ts e2e/effort-header.spec.ts'` | pass (reused from the 07:48:49 run against this tree; all four files are also in the scoped e2e line) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. The Doc Delta says "No doc change", and that is true: the four extractions change no behaviour. No `deviation:` or `doc-delta:` line appears in any log. The `TODO.md` tick is the loop's on `main` (sweep batch). |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | Every deleted a-row test still has its cited covering assertion. Every a† or unreachable deletion cites its production path. | pass | I grepped this tree for every cited assertion and found each one. Sessions: rail.spec:1089, rail-cards:155/180/183/342, rail-order:193/195/226/239 and the `aria-pressed` lines, focus.spec:891-897, focus-marker:48/98, groups.spec:580-581, rail.spec:91, notes.spec:134/138, card-location render:165, card-location e2e:245/271/303/315. Mainhead: rename.spec:29/34, groups render:798, groups e2e:954/959, card-location render:97/546/642, added-dirs:169/224, card.test:831, focus.spec:103/118/122, effort-header:101/408. Location panel and hover tip: card-location render:570/645, added-dirs:328/364/465/485. Focusview: shortcuts.spec:252, rail.spec:824, diff.spec:139/150/239, plain-shell:692. The a† citations hold: features/focus.ts:169-173 (null model only with no focused session, when mainhead.ts:124 hides the header and `.mainhead[hidden]` is at style.css:872), features/tiles.ts:383-387, and mainhead.ts:123-134, which returns before the group write at :158. |
| RV2 | The four extractions change no displayed string and no DOM write order. | pass | Diff read. sessions.ts changes the signature only. focuskeep passes `active.dataset`, and `dataset.action` is the same property as `dataset["action"]`. In hovertip `refresh`, null closes, a `JSON.stringify` match keeps, and anything else does remove+mount: the same three branches as before. In focusview, `hidden` is still written before `textContent` on every path. Main's NBSP was bytes `302 240`; the new code writes `" "`. |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass. Web and tests only; no Go change. |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass (n/a) |
| 4 | Bare tmux | pass (n/a) |
| 5 | Payload logging | pass |
| 6 | Empty-gauge dishonesty | pass. No new display branch; `sizenoteState` keeps the hidden/NBSP/text behaviour. |
| 7 | Session identity on `session_id` | pass |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass. The new E2E steps launch through the fake-Claude `launchSession`/`openSession` helpers. |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[render-tests]** The title of step 2 in the test "dragging a rail card in manual mode reorders the rail…" (`web/render/rail.spec.ts`, step at ~:1215) still says the drag "leaves focus untouched whether it started on an uninvolved card or the rail-sort select". render-tests measured that this is false for the select (`Received: inactive`, render-tests.md § Implementation Bugs). Part (iii) asserts only that no terminal takes focus, which is INV-4's actual claim (plans/terminal-focus/plan.md:206). The plan moved the select clause to Out of scope. A fix must make the step title claim only what the step asserts: (ii) the card keeps focus, (iii) no terminal is focused.
   id: web/render/rail.spec.ts:dragging a rail card leaves focus untouched:title overstates select focus | confidence: 90
2. **[render-tests]** The new pre-delay checks in `web/render/card-location.spec.ts:563-580` depend on real time and have no stated bound. The harness installs the clock without pausing it (`render/helpers/harness.ts:336`, `page.clock.install`), so the 350 ms timer keeps running in real time while the test advances 200 ms with `settleFor`.
   - "No panel before the 350 ms delay" (`toHaveCount(0)` after `settleFor(page, 200)`) goes red if the hover→assert round trip takes more than ~150 ms.
   - "Leaving before the delay cancels" goes green without testing anything when the open fires before `leaveReadout`, because the leave then just closes it.
   - The same applies to the pending-open step at :614-619.

   A fix must make these checks exact regardless of machine load (for example, with the clock held still across the hover→assert window), or write down the arithmetic that bounds them (kb:lesson/wait-bound-below-sanctioned-blocking).
   id: web/render/card-location.spec.ts:hovering the header readout:pre-delay check unbounded | confidence: 70

### Notes

1. **[note]** `tipAction`'s `"none"` row (`openKey === null`) is a branch no caller reaches: `refresh` returns at `open === null` before it calls `tipAction`, and `show` does not call it. `show` always closes and then mounts, so switching it on `tipAction` would change keep-vs-rebuild. web-impl was right not to do so, even though the plan's Affected Files said "`show`/`refresh` switch on it". Two hover-tip rows the triage marked c ("show on null model … closes an open panel", "does nothing after close()") now rest on the `open === null` guard and `show`'s unconditional `close()`, not on the table. There is no production caller of `show` with a null model (grouppopover.ts:86's model is non-null). The redundant `&& current !== null` at hovertip.ts:58 is a shape point for `review-maintainability`.
2. **[note]** Two claims now have no assertion, and no spec states either one:
   - The unpinned pin button's hover `title` "Pin to top" (sessions.ts:251). Triage row sessions #12 was bucket a with "Gap: the 'Pin to top' title is not asserted anywhere", and its only assertion was the deleted unit test.
   - The 350 ms delay value itself. Row locationpanel d was folded into the render delay test, as the triage row said, but that test pins only "later than ~200 ms".
3. **[note]** web-impl kept the existing name `lastPinnedSessionId` instead of the plan's `lastPinnedId`. The impl log records this; it is a naming choice, not an ADR-worthy deviation.
4. **[note]** The e2e-specs log says `**Pack**: not run`. This is a process point for the orchestrator. Its Repairs row (retitling its own new step before it was first green) weakened nothing.
5. **[note]** The uncommitted plan.md change adds `actions, surfaces` to `**Touches**` for the features-scope gate. Neither feature's behaviour changed, so they do not need promoting to Features.

## Browser review

# Browser review: sweep-2026-12-13-1

**Plan**: sweep-2026-12-13-1
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 12485 words (budget 30000)
**Rig**: `make web-build build` at 0b08f7c2 (bin/musterd); per-test scratch daemons from `web/e2e/helpers/fixtures.ts` (`daemon` / `startDaemon` + `startLocationDaemon`), data dir `$TMPDIR/muster e2e-<owner>-…` (space-bearing), private `-S <dataDir>/tmux.sock` killed by teardown, shared E2E stub `claude` (`$TMPDIR/muster e2e-stub-<hash>/claude`); headless Chromium 1400×900 (1400×1000 pass 2b) through two throwaway specs `web/e2e/zz-review-browser{,2}.spec.ts` run under the gate lock (playwright globalSetup), both deleted; `git status --porcelain` shows nothing of mine.

Gates log (`gates-sweep-2026-12-13-1-c1b`): 0 failed lines; `17-e2e` 273 passed, `19-R1` 179 passed — the app driven is the one that ships.

This is a no-behaviour-change refactor (Shape: refactor, Edge Cases: none). The visible consequences are REQ-2's "the DOM writers call them and behave as before" for the four extracted decisions (pinned-last rule, control-key focus keep, hover-tip keep/rebuild/close, sizenote hidden/text), and REQ-4's drag-keeps-focus. REQ-1/REQ-3/REQ-5 are test-file claims (review-work's). Each row was measured against the live daemon.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-2 pinned-last | rail (focus view) | no data | no card carries `pinned-last` | pass | `.card.pinned-last` count 0; `#sessions` shows "No sessions yet" box 0,112–299,900 |
| REQ-2 pinned-last | rail (focus view) | data, none pinned | no `pinned-last` | pass | order `["1","2","3"]`, `.card.pinned-last` [] |
| REQ-2 pinned-last | rail (focus view) | data, one pinned (C by keyboard Enter) | C carries the rule, visible | pass | order `["3PL","1","2"]`; computed `border-bottom: 1px solid rgb(106,114,134)`, display flex, opacity 1; `/api/state` C pinned=true |
| REQ-2 pinned-last | rail (focus view) | data, two pinned | rule on last pinned in display order, not highest id | pass | API C railPos 0, A railPos 1 (both pinned); DOM `["3P","1PL","2"]` — A (id 1) carries it, C (id 3) cleared |
| REQ-2 pinned-last | rail (focus view) | data, three pinned | rule moves to newly last | pass | `["3P","1P","2PL"]`, exactly one `.pinned-last` |
| REQ-2 pinned-last | rail (focus view) | data, all unpinned | rule cleared everywhere | pass | `["3","2","1"]`, `.card.pinned-last` [] |
| REQ-2 pinned-last | rail (tiles view) | data | rule on last pinned | N/A — the rail is not laid out in Tiles (`#sessions` box 0,0–0,0); class still correct `["3P","2PL","1"]` | |
| REQ-2 pinned-last | rail (focus view) | daemon-down | last state held, banner up | pass | `.pinned-last` on rv-a, 1px rule; `#banner` display block, box 0,46–1400,78, "musterd unreachable — …" |
| REQ-2 pinned-last | pop-out | any | — | N/A — `/doc.html` hosts the reader, no rail | |
| REQ-2 focus keep (action+id) | rail | data | keyboard-focused pin button keeps focus across its own reorder | pass | Tab from card C reached `button.pin[data-action=pin][data-id=3]`; Enter pinned C (rail reordered `1,2,3`→`3,1,2`); after 1.5 s activeElement is the same tagged node (`mark:"pinC"`, label "Unpin") |
| REQ-2 focus keep (action+id) | rail | data | focus held across a second, unrelated reorder (pin A via API) | pass | after 1.5 s activeElement still `mark:"pinC"` |
| REQ-2 focus keep (session-id root) | rail | data | focused card keeps focus when it moves | pass | card B focused + tagged, pinned via API → moved to 3rd pinned slot; after 1.5 s activeElement is `ARTICLE.card … pinned-last`, `data-session-id=2`, `mark:"cardB"` |
| REQ-2 focus keep | tiles grid | data | keyed control keeps focus across tile reorder | N/A — live tiles carry no `data-action`+`data-id` or focusable `data-session-id` control (tile A: `[]`); the one keyed tile control (dead tile Resume) was not in the grid (ended session goes off-grid: `#tiles-grid` held only tiles 2,3; Resume id 1 `inGrid:false`) — see Note 1 | |
| REQ-2 focus keep | any | no data | nothing to keep | N/A — no keyed controls exist with no sessions | |
| REQ-2 focus keep | any | daemon-down | — | N/A — no reorder can arrive with the daemon down | |
| REQ-4 | rail (focus view), manual | data | focus on an uninvolved card survives a manual drag (pointer) | pass | sort `manual`; card A focused+tagged; `dragTo` C→B: order `["2","3","1"]`; after 1.5 s activeElement `data-session-id=1`, `mark:"cardA-uninvolved"` |
| REQ-4 | rail (focus view), manual | data | the dragged card keeps focus | pass | card C focused+tagged; `dragTo` C→A: order `["2","1","3"]`, API railPos 2:0,1:1,3:2 agrees; activeElement `data-session-id=3`, `mark:"cardC-dragged"` |
| REQ-4 | tiles | data | — | N/A — REQ-4 names the rail | |
| REQ-2 hover tip (keep) | Focus header location readout | data | open tip node is kept across render ticks with an unchanged model | pass | hover `#mainhead .meta .loc` → one `[role=tooltip]` box 524,89–904,168 under anchor 524,55–817,85; tagged; after 2.5 s same node (`["tip1"]`) |
| REQ-2 hover tip (rebuild) | Focus header location readout | data | model change rebuilds the tip in place while hovered | pass | hook cwd → worktree `rvwt`: one tooltip, untagged (new node), text gains "↳rvwt · worktree-rvwt" + path; box 524,89–904,209 (grew one row, same anchor) |
| REQ-2 hover tip (close) | Focus header location readout | data | pointer leave closes | pass | mouse to 0,0 → `[role=tooltip]` count 0 |
| REQ-2 hover tip (keep) | tile header `.thead .repo` | data | kept across ticks | pass | `["tip2"]` after 2.5 s |
| REQ-2 hover tip (rebuild) | tile header | data | model change rebuilds | pass | hook cwd back to the repo: tooltip untagged, the ↳ row gone; box 150,516–530,595 inside the 1400×900 viewport |
| REQ-2 hover tip | Focus header | daemon-down | tip still opens on the last known model | pass | box 524,121–904,200 (shifted by the 32 px banner), launch row only, matches last state |
| REQ-2 hover tip (close on null model) | any | data | tip closes when its model becomes null | not measured — Note 2 | |
| REQ-2 hover tip | any | no data | — | N/A — no anchor exists without a session | |
| REQ-2 sizenote | Focus | no data | hidden | pass | `#sizenote` hidden=true, computed display none, box 0 |
| REQ-2 sizenote | Focus | data | text equals tmux geometry, placed in its row | pass | "146×32 · one live client · geometry owned by this pane"; tmux `#{window_width}`/`#{window_height}` = 146/32; box 316,881–682,894 inside `#sizerow` 300,874–1400,900 |
| REQ-2 sizenote | Focus | data, focus switch A→B→A | no hidden/blank flash between sessions | pass | MutationObserver from DOMContentLoaded: `H ""` (boot) → `V "146×32 · …"`, no intermediate hidden or NBSP state painted |
| REQ-2 sizenote (reserving NBSP) | Focus | data, first mount | reserving state holds exactly one U+00A0 | not observable — Note 3 | |
| REQ-2 sizenote | Tiles | data | — | N/A — `#sizenote` lives in the Focus `#sizerow`; laid out at 0×0 in Tiles | |
| REQ-2 sizenote | Focus | daemon-down | — | pass for this plan (writer unchanged); pre-existing mismatch recorded as Note 4 | |
| REQ-2 sizenote / all | pop-out | any | — | N/A — no sizenote, rail or location tip in `/doc.html` | |
| Honesty §6 daemon-down | Focus, Tiles | daemon-down | surfaced prominently | pass | `#banner` role=alert, display block, opacity 1, full width 0–1400 at top 46 (both empty and data states) |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** The tiles host of `captureFocusedControl` (`features/tiles.ts` `reconcileGrid`) was not measured with a focused keyed control: live tiles carry no `data-action`+`data-id` button and no focusable `data-session-id` root, and an ended session went off-grid in this rig (`tiles.allResume`: id 1 `inGrid:false`), so no grid control could hold focus across a tile drag. The extraction is the same `controlKeyOf` measured in the rail (action+id and session-id root, both pass), so the shared decision is covered there.
2. **[note]** The hover tip's close-on-null-model path (`tipAction` → `"close"`) was not driven: no rig action makes a location model null while the anchor stays hovered. Keep and rebuild were measured in two hosts; close-on-leave was measured.
3. **[note]** The sizenote's reserving state (one U+00A0 between a terminal mounting and its first `refit()`) is not observable in the running app: it is written and replaced inside one task, so a MutationObserver installed at DOMContentLoaded saw only `H ""` → `V "146×32 …"` and nothing is painted. Source check: `main`'s writer wrote the bytes `c2 a0` (`git show main:web/src/render/focusview.ts`), the branch's `sizenoteState` returns `" "`; the plain-function test is the right home for it.
4. **[note]** Outside the delta (pre-existing; `sizenoteState` reproduces `main`'s writer branch for branch): with the daemon down the sizenote shows a geometry tmux does not have. Focus on rv-b: before the kill, sizenote "146×36" and tmux 146/36; 3 s after SIGTERM (banner shown, the terminal refit one row shorter), sizenote "146×35 · one live client · geometry owned by this pane" while tmux `#{window_height}` is still 36. Same in pass 1 (32 → 31). The orchestrator may want this filed as a `## Bugs` entry: while disconnected, the sizenote states a size the pane does not have.
5. **[note]** A keyboard-focused rail pin button measured `opacity: 0` immediately after Tab. That is the 120 ms `.card .pin` opacity transition from 0 to the `.card:focus-within .pin { opacity: 1 }` rule, measured mid-transition, not a defect. Recorded so the number is not misread.

## Maintainability review

# Maintainability review: sweep-2026-12-13-1

**Plan**: sweep-2026-12-13-1
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 20883 words (budget 30000)
**Scope**: 4 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (47+/26-)

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/render/focuskeep.ts | keyedreorder.ts, sessions.ts, railsections.ts, tiles.ts (dataset readers) | yes (shared line: "extractions sit beside their writers in the same module") | none | pass |
| web/src/render/focusview.ts | features/focus.ts (only caller), sessions.ts | yes (shared line) | none | Minor 2 |
| web/src/render/hovertip.ts | locationpanel.ts, grouppopover.ts, notes.ts, cardtip.ts (all `createHoverTip` users) | yes (shared line) | none | Minor 1 |
| web/src/render/sessions.ts | railsections.ts, sessions/sort.ts | yes (shared line, plus why the existing name was kept) | none | pass |

The change exports four pure functions so that unit tests can call them: `controlKeyOf`, `sizenoteState`, `tipAction` and `lastPinnedSessionId`. Two of them, `controlKeyOf` and `lastPinnedSessionId`, already existed and only became exported (with a narrower parameter type). The other two, `sizenoteState` and `tipAction`, were pulled out of `renderSizenote` and `refresh`.

Reuse check (question 1):
```
$ rg -n "\b(tipAction|TipAction|controlKeyOf|ControlKey|sizenoteState|lastPinnedSessionId)\b" src e2e render   (outside the defining files)
src/render/sessions.ts:387:  const lastPinnedId = lastPinnedSessionId(sessions);
src/render/hovertip.test.ts / sessions.test.ts / focusview.test.ts / focuskeep.test.ts  (test imports only)
$ rg -n "JSON\.stringify\([^)]*\) ===|=== JSON\.stringify" src --glob '!*.test.ts'
src/render/hovertip.ts:24:  return JSON.stringify(next) === openKey ? "keep" : "rebuild";
$ rg -n "one live client · geometry" src --glob '!*.test.ts'
src/render/focusview.ts:41  (single copy)
$ rg -n "lastPinned|\.pinned\)" src --glob '!*.test.ts'
src/render/sessions.ts:340-347 (the one definition); src/sessions/sort.ts:91-92 filters pinned for ordering, not the same question
```
None of the four duplicates existing code. Each is defined once and has one production caller. The NBSP (U+00A0) placeholder survived the move: main had the literal character, and it is now written as `" "`.

## Issues

### Critical

### Major

### Minor
1. **[web-impl]** `web/src/render/hovertip.ts:19-25` `tipAction(openKey: string | null, next: unknown)`: the function has a `"none"` result for `openKey === null`, and its only caller can never pass that. `refresh` returns early at `hovertip.ts:51` when `open === null`, and `Open<M>.key` is declared `string` at `hovertip.ts:16`, so `tipAction(key, current)` always gets a string. Because `next` is typed `unknown`, the caller also needs a second `current !== null` check (`hovertip.ts:57`) to narrow a value that the `"rebuild"` result already implies is non-null. A newcomer reading `TipAction` will look for where a tip is refreshed while closed and won't find one. Two of the six table rows in `hovertip.test.ts` test only that unreachable case. Cites conventions § Design "seams where a test needs one and nowhere else". A fix must make the function's input domain match what `refresh` can actually pass (no state that production code cannot produce), so the caller stops needing the extra null check.
   id: web/src/render/hovertip.ts:tipAction:unreachable-none-branch | confidence: 70
2. **[web-impl]** `web/src/render/focusview.ts:25-54`: `sizenoteState` was inserted between `renderSizenote`'s doc comment and `renderSizenote`, so that comment now documents `sizenoteState`. It still says the function "writes a literal NBSP … placeholder", which describes the DOM writer, not the pure function. `renderSizenote`, the exported writer, is left without a doc comment. Every other export in this file has one (`renderFocusMain` at :14, `setMainSlotHidden` at :21). The only caller also points readers at it: `features/focus.ts:276` says "`renderSizenote`'s `reserving` option", and `renderSizenote` no longer explains that option. A fix must make the `reserving`/NBSP explanation sit where `features/focus.ts:276` sends the reader, and make each of the two functions' docs describe what that function does (returns state vs writes it).
   id: web/src/render/focusview.ts:renderSizenote:doc-comment-detached | confidence: 75

### Notes
1. **[note]** These DOM-free decisions are exported from `render/`. Conventions § Composition roots puts single-controller DOM-free decisions in `features/`, and `web/src/render/CLAUDE.md` says a builder takes the computed value. Here, though, each function is called only by a builder inside its own module, not by a controller, and the logic was already in `render/` before this branch. The `design:` line gives the reason (beside their writers, no new module), and the reason holds. No change requested.
2. **[note]** The gates' size line ran with `node or web/node_modules/.bin/jscpd missing — TypeScript dupl skipped`, so this branch's TypeScript test files were not checked for duplication. The test diff is mostly deletions (−2829/+157), so the risk is low. The orchestrator may want to rerun with `npm ci` done so that the evidence is complete.
3. **[note]** `ControlKey` (focuskeep.ts:71) and `TipAction` (hovertip.ts:19) are now exported, but nothing outside their modules imports them. They are harmless as the public types of exported functions.
4. **[note]** Neither diagram needs to change: no new module and no new dependency edge (`kb:diagram/web-components`).
