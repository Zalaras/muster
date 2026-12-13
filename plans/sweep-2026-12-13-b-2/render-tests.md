# Render Tests: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Verdict**: authored
**Pack**: kb: pack 19660 words (budget 30000)

## Summary

Red-first. Tests created: 2 | Passing: 0 | Failing: 2 (both red on the intended assertion). The other 17 tests in `restart.spec.ts` pass.

## Tests

| File | Test Name | Criterion | What It Verifies | Status |
|------|-----------|-----------|------------------|--------|
| `restart.spec.ts` | with the daemon down an open restart confirm dialog closes (R1, REQ-12) | R1 | e2: after the daemon drops, the restart confirm dialog is hidden | red: stops on `expect(restartDialog(page)).toBeHidden()`, line 330, `Received: visible` |
| `restart.spec.ts` | the panel follows the readout on resize and stays open on a scroll in the page or inside it (R1, REQ-7) | R1 | e3: panel right edge within 1px of `#claude-version` at 1440, after a scroll on `#sessions` and one on the panel, and after resizing to 1100 | red: stops on `expect.poll(gap).toBeLessThanOrEqual(1)`, line 154, `Received: 323.078125`; the scroll steps are green by design |

## Fixtures used

- `claude-restart-down`: notice readout with the daemon dropped after the dialog opens.
- `claude-restart`: notice readout and panel.

## Handoff

None

## Notes

No existing test made redundant. Impact candidates: none adapted.

## Test Run Output

```
Running 19 tests using 4 workers
17 passed, 2 failed (the two above)
```

## Fix wave (review cycle 1)

**Verdict**: pass

- `restart.spec.ts` "a content change while the panel is open places it again against the readout and leaves focus where it was (R1, REQ-7)": 200px-high viewport, opens `claude-restart-queued`, pushes the `claude-restart` snapshot (panel 99 -> 230px); asserts the panel top equals the placement computed from the live readout box before (below) and after (flipped/clamped), that it moved, and that the panel keeps focus. Covers `Popover.reposition()`.
- `restart.spec.ts` "Tab and Shift+Tab close the panel and focus continues from the readout ... (R2, REQ-7)": Shift+Tab lands on `#settings-button`, Tab on `#rail-sort`, never in `.xterm`.
- `popover.spec.ts` "Tab and Shift+Tab close a plain menu ... (REQ-4)": Session actions menu on `terminals-two`; focus equals the opener's DOM neighbour in each direction, Shift+Tab never inside the terminal.
- Needs-scenario: none. `make render-test`: 680 passed.

## Fix Attempt 2 (review cycle 2)

- `popover.spec.ts` "Tab and Shift+Tab close a plain menu: Tab continues to the opener's next tabbable, Shift+Tab never lands inside the terminal (REQ-4)": title only. It claimed focus never lands in the terminal, but the Tab case asserts only the opener's next DOM tabbable (which is the terminal input); only Shift+Tab asserts not-in-`.xterm`. Assertions unchanged.
- Run: `npm run render-test -- render/popover.spec.ts`: render-lint clean, 3 passed.
- No design:, size: or doc-delta: lines.
