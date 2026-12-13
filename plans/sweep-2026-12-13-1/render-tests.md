# Render Tests: sweep-2026-12-13-1

**Plan**: sweep-2026-12-13-1
**Verdict**: implementation-bug
**Pack**: kb: pack 10619 words (budget 30000)

## Summary

Tests created: 4 new tests, 3 existing tests extended | Passing: 179 of 179 in the three specs | Failing: 0 committed (1 assertion withheld, see Implementation Bugs)

## Tests

| File | Test Name | Criterion | What It Verifies | Status |
|------|-----------|-----------|------------------|--------|
| `rail.spec.ts` | a session with no repo shows only its directory's basename in the card's folder line, with no branch line (R1, REQ-3) | R1 | `bypass-launch`: `.r2 .rf` is the basename, no `.rb` (sessions #33) | pass |
| `rail.spec.ts` | dragging a rail card in manual mode reorders the rail… (extended, step ii) | R1 | `rail-a` still `toBeFocused()` after dragging another card (focuskeep b row) | pass |
| `card-location.spec.ts` | hovering the header readout opens a tooltip… (extended) | R1 | no panel at 200 ms then one; leaving before the delay cancels; pointerdown closes; `.rf-name`/`.plus` keep their nodes over a steady tick (mainhead #13) | pass |
| `card-location.spec.ts` | an open or pending location panel closes when the focused session changes or goes away (R1, REQ-3) | R1 | `three-states`: chord focus change closes an open panel, cancels a pending one; the `empty` snapshot closes it | pass |
| `focus.spec.ts` | the Focus header's rename button carries the session's full title as its hover… (R1, REQ-3) | R1 | `focus-header-long` full title hover; `unbound-sessions` "untitled"; `bypass-launch` one `.rf`, no `.rb` (mainhead #10, #28) | pass |
| `focus.spec.ts` | with sessions present the empty-state panel is hidden (R1, REQ-3) | R1 | `three-states`: `#main-empty` hidden (focusview b row) | pass |

## Fixtures used

- `bypass-launch`: repo-less session `bypass-chip-e2`.
- `added-dirs-two`: one session with two added dirs.
- `three-states`: Alpha plus two untitled sessions.
- `focus-header-long`: long title.
- `unbound-sessions`: includes the untitled fresh session.
- `empty`: no sessions (snapshot pushed via `loadFixture`).
- `shortcuts-rail`: three-card manual rail (existing drag test).

## Implementation Bugs

| Bug | File | Expected (per plan) | Actual |
|-----|------|---------------------|--------|
| After a manual-mode rail drag started with focus on the rail-sort select, the select loses focus | `web/src/render/focuskeep.ts` / `dragreorder.ts` | REQ-4 / task: "the sort select stays focused in (iii)" | `expect(railSortSelect(page)).toBeFocused()` after the drag: `Received: inactive`. The drag's mousedown blurs the select; focuskeep restores only card controls. |

Told apart from a test bug: step (ii)'s identical card assertion passes in the same test, the locator resolves to the one `#rail-sort` select, and the received value is a real `inactive`. The assertion is not committed (it would be red); adding `await expect(railSortSelect(page)).toBeFocused();` after step (iii)'s drag reproduces it. If losing select focus on drag is acceptable, the plan's REQ-4 clause should change instead.

## Handoff

None needed for fixtures. web-impl: decide the select-focus gap above.

## Notes

No tests made redundant, none deleted. Existing tests extended rather than siblings added where one already reached the state; new tests only where a different fixture was needed.

## Test Run Output

```
render-lint: clean
Running 179 tests using 4 workers
  179 passed (1.5m)
```

## Review cycle 1 fix wave

- `rail.spec.ts` E6 step 2 retitled to claim only what it asserts: an uninvolved focused card stays focused (ii); a drag from the rail-sort select focuses no terminal (iii, INV-4). The test title likewise says "putting focus in a terminal" rather than "moving focus".
- `card-location.spec.ts` E2: the "no panel before the delay" and "leaving before the delay cancels" checks now run with the page clock paused (`page.clock.pauseAt`, resumed after), so the 350 ms timer fires only when `settleFor` advances it. What bounds them now: virtual time, 200 ms (< 350) and 200 then leave then 500 — independent of machine load.

Run: `make web-build && render:lint && playwright render/rail.spec.ts render/card-location.spec.ts` — render-lint clean, 119 passed (29.0s).
