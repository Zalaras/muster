# Web Tests: sweep-2026-12-13-1

**Plan**: sweep-2026-12-13-1
**Verdict**: pass
**Pack**: kb: pack 11246 words (budget 30000)

## Summary

Tests created: 4 plain-function tables (27 rows) | Passing: 27 | Failing: 0. Fake-DOM files retired: 6 (2 deleted, 4 rewritten). Full suite 3795 passed; tsc, build, `make web-lint` green.

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `sessions.test.ts` | lastPinnedSessionId (5 rows) | W1, W2, W3 | empty, none, one, several (last in order not highest id), pinned-first | pass |
| `focuskeep.test.ts` | controlKeyOf (12 rows) | W1, W2, W3 | action+id, root, precedence, "" id = 0, partial, empty, non-numeric, NaN, Infinity | pass |
| `hovertip.test.ts` | tipAction (6 rows) | W1, W2, W3 | none, close, keep, rebuild, key-order difference rebuilds | pass |
| `focusview.test.ts` | sizenoteState (4 rows) | W1, W2, W3 | geometry (both reserving values), null+reserving = exactly one NBSP, null hidden | pass |

## Handoff Received

Impl log named no broken test files; the four extractions are covered by the tables above.

## Notes

Covering assertions verified present (grep, this tree) before deleting bucket-a rows:
- sessions: render/rail.spec.ts ("attention-mode rail order...", "rail cards are draggable in both sort modes", "No sessions yet"); e2e/rail-cards.spec.ts ("updates its context row in place", `original-pin-btn`, `toBeFocused`); e2e/rail-order.spec.ts (`pinned-last`, `aria-pressed`, "B is now the only pinned"); render/focus.spec.ts (`aria-current`); e2e/focus-marker.spec.ts ("Tiles marks nothing as the current card", "manual drag reorder"); render/groups.spec.ts (`"draggable", "false"`); render/notes.spec.ts (`MARKER_TEXT`); render/card-location.spec.ts and e2e/card-location.spec.ts (`cardMoved`, `Claude is in`).
- mainhead: render/rename.spec.ts (`mainheadRenameButton`); e2e/groups.spec.ts (`mainheadGroupButton`); e2e/effort-header.spec.ts (`data-e2e-node`, `headerEff`); render/focus.spec.ts (`effortStrip`, `ended-at`); e2e/added-dirs.spec.ts (`addedCountSuffix`, `folderLineEndingInPlus`); src/sessions/card.test.ts ("unknown", "Sonnet 5").
- locationpanel/hovertip: render/card-location.spec.ts (`expectLocationPanel`, `added-dirs-two`); e2e/added-dirs.spec.ts (`locationPanel(page)).toHaveCount(1)`, "Added directories").
- focusview: render/shortcuts.spec.ts (`#main-empty`); render/diff.spec.ts (`#sizenote`, `#sizerow`); e2e/plain-shell.spec.ts ("one live client").

Unreachable / no-effect rows (a-dagger), with the production path:
- locationpanel "nothing when the model is null": callers are features/focus.ts:169-172 (readout on `#mainhead .loc`; model is null only when no session is focused, and then mainhead.ts:124 sets `root.hidden = true` and style.css `.mainhead[hidden]{display:none}`, so there is no readout to hover) and features/tiles.ts:384-387 (null only after the tile's session left the store; the tile and its listener go with it). Unreachable by a user.
- locationpanel "detach removes the listeners": tiles.ts detaches only when the tile (the anchor) is removed; no observable effect.
- mainhead "group untouched by the no-session pass": mainhead.ts:124-134 returns before the group writes at :158-160 and sets `root.hidden = true`, so the header is display:none; not observable.
- focusview `setMainSlotHidden` true/false: tautology (`el.hidden = x`), no display claim; deleted. The NBSP reserving row moved into the `sizenoteState` table.

Bucket b rows deleted here, to be added by render-tests / e2e-specs (not mine):
- sessions: #4 removal keeps survivors' node identity (E2E, extend e2e/focus-marker.spec.ts); #5 stray empty-state text node dropped (E2E); #32 linked worktree on `.rb` (render, needs a fixture with launch `repo.isWorktree`); #33 no-repo card shows only `.rf` (render/rail.spec.ts, fixture `bypass-launch`); #34 `.rb` removed/recreated (E2E, low value).
- mainhead: #10 no repo, one folder line (render/focus.spec.ts `bypass-launch`; stale `.rb` removal E2E); #13 same count reuses spans (render, `added-dirs-two`); #14, #21, #22, #23 in-place updates (E2E node tags); #16 repo-less launch with added dirs (missing fixture); #28 title hover incl. "untitled" (render, `focus-header-long`, `unbound-sessions`).
- focuskeep: restore no-op when focus not lost / nothing captured / root gone (render: add `toBeFocused` after the drag in render/rail.spec.ts step (ii)). Restore onto the new root is covered by e2e/rail-cards.spec.ts (`toBeFocused`, bucket a). The "focus outside container" half of capture is `container.contains`, DOM-only, left to the reorder E2E.
- locationpanel: 350 ms delay and cancel-before-delay, pointerdown closes, close() on focus change and cancelling a pending open, focused session going away closes (render, scenarios `added-dirs-two`, `three-states`).
- focusview: empty state hidden when sessions exist (render/focus.spec.ts, `three-states`).

Deleted whole: mainhead.test.ts, locationpanel.test.ts. Rewritten as tables: sessions, focuskeep, hovertip, focusview. No `dupl` warnings.

## Test Run Output

```
$ npx vitest run src/render/
 Test Files  22 passed (22)
      Tests  255 passed (255)
$ npm test   -> Test Files 138 passed, Tests 3795 passed
$ npx tsc --noEmit; npm run build   -> exit 0
$ ! (sh scripts/unit-lint.sh --census | grep -E 'WARN  src/render/(sessions|focuskeep|mainhead|locationpanel|hovertip|focusview)\.test\.ts')  -> exit 0
$ make web-lint -> "Checked 552 files ... No fixes applied." / "unit-lint: clean"
```

## Fix Attempt 1 (review cycle 1)

`tipAction` now takes `(openKey: string, next: unknown)` and returns only `keep | rebuild`; the null-model close lives in `refresh`, covered in a browser by render/card-location.spec.ts ("focused session goes away").

**Handoff Received**: `web/src/render/hovertip.test.ts` — dropped the two `openKey: null` rows (expected "none") and the `next: null` "close" row; kept keep / rebuild / key-order rows with a string key. Test count 255 -> 252 under `src/render/`.

```
$ npx tsc --noEmit -p .          -> exit 0
$ npx vitest run src/render/     -> Test Files 22 passed, Tests 252 passed
$ make web-lint                  -> "unit-lint: clean" (WARN lines are surfaceseg.test.ts census warnings, not changed here)
```

**Verdict**: pass
