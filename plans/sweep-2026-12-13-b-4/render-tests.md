# Render Tests: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Verdict**: authored
**Pack**: kb: pack 13239 words (budget 30000)

## Summary

Red-first. Tests created: 3 (steps in existing tests) | Red as required: 1 test (3 steps) | Green pins: 2 | Not written: 2 (measured).

## Tests

| File | Test Name | Criterion | What It Verifies | Status |
|------|-----------|-----------|------------------|--------|
| `groups.spec.ts` | keyboard focus reaching a header's caret shows the same popover (REQ-16, UI Specifications Popover) | R1 | focus-opened popover shows the header's current members (a), sits within 8 px of the header's new box (b), closes when the header is gone (c) | red |
| `groups.spec.ts` | the rail ⋯ and header ⋯ buttons open their menus from the keyboard… (REQ-1, REQ-3) | R1 | rail menu's New group item shows `⌥⌘G` | pass (pin) |
| `usage.spec.ts` | pressing on the card closes the open cache panel and it stays closed with the pointer still on the timer (REQ-2) | R2 | leaving the timer for the card and re-entering keeps the open panel visible at once and 100 ms later | pass (pin) |

## Fixtures used

- `groups-summary`: groups Mixed, Hover me, Void; group 2 popover opened by focus.
- `groups-titled`: later frame; group 2 is Bravo with one member, header higher.
- `empty`: later frame without groups.

## Red output

(a) after the frame the popover keeps the old rows:
```
Locator: getByRole('tooltip').locator('.pt')
- "bravo-one"
+ "e9-need", "e9-new", "e9-work"
```
(b) `Expected: <= 8  Received: 57.625`.
(c) `Locator: getByRole('tooltip')  Expected: 0  Received: 1`.
(a) and (b) and (c) are all red on the current bundle; (a) and (b) are soft expects.

## Handoff

None. No needs-scenario.

## Notes

- Measured, not written: the note-marker step in `notes.spec.ts`. No fixture frame moves `notes-long`'s rail card under an open marker tip (a probe sending `notes-tiles` left the card with no box, the rail not being laid out in tiles); the step would need a fixture where a card above changes height. Not a blocked.
- Not written: the breadcrumb `⌘↑` pin in `shortcuts.spec.ts`. The harness answers `/api/browse` with 404, so the breadcrumb never draws; W1's `launch-parent-dir` row covers it.
- No existing test changed beyond the added steps; none deleted.

## Fix Attempt 1 (review cycle 1)

Changed `usage.spec.ts` (REQ-2 re-enter step) and `shortcuts.spec.ts` (E9 placeholders).

- Re-enter pin: a `MutationObserver` records any removal of a `[role="tooltip"]` node between the move to the card corner and the move back; the step asserts `toBeVisible({ timeout: 100 })` after the move back, then 600 ms later, and that no removal was recorded.
- E9: both placeholders are asserted by `innerText` (the rendered text) instead of `toHaveText`.
- Red proof, in a throwaway `git archive HEAD` copy in /tmp with the changed specs: `hovertip.ts:76` guard removed gave `usage.spec.ts:289 ... Error: expect(locator).toBeVisible() failed ... element(s) not found`; the two placeholder wrapping `<span>`s removed from `web/index.html` gave `shortcuts.spec.ts:315 ... expect(received).toBe(expected)` (innerText lost the spaces). `2 failed`.
- Green on this tree after `make web-build`: `2 passed`.
- No new user-facing behaviour in web-impl's Fix Attempt 1 beyond the placeholder wrapping and the timer-tip refactor, both held by these tests and the existing usage specs.
