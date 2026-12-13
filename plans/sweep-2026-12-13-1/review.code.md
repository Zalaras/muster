# Correctness review: sweep-2026-12-13-1

**Plan**: sweep-2026-12-13-1
**Verdict**: approved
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
