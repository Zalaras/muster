# Render Tests: Grouped Tiles view

**Plan**: grouped-tile-view
**Verdict**: pass
**Pack**: kb: pack 44342 words (budget 30000)

## Summary

Re-run after the pre-review fix wave. Tests created: 34 in `tiles-groups.spec.ts`, 5 rewritten in `tiles.spec.ts`, 12 repaired in 9 other specs | Passing: 639 of 639 (`make render-test`, tsc passes) | Failing: 0. The 3×2 header sweep and `terminals.spec.ts:42` now pass; the earlier implementation bug is fixed.

## Tests

| File | Test Name | Criterion | What It Verifies | Status |
|------|-----------|-----------|------------------|--------|
| `tiles-groups.spec.ts` | the tab bar reads All, each group ... (R1, REQ-1, REQ-22) | R1 | tab order, dots in attention order, counts, actions left to right | pass |
| `tiles-groups.spec.ts` | an inbox with sessions waiting outside the grid ... (R1, REQ-17) | R1 | `● 2 need you ▾` and its menu | pass |
| `tiles-groups.spec.ts` | the grid holds 4, 4 and 6 tiles ... (R2) x4 | R2 | 2×2 / 3×2 shapes, one tile fills, two split | pass |
| `tiles-groups.spec.ts` | each tile's footer geometry matches its terminal's real size | R2 | `.geo` equals xterm cols×rows | pass |
| `tiles-groups.spec.ts` | the off-screen row reads 'off-screen' ... (R3) | R3 | live chips before ended, dashed ended chips, one line | pass |
| `tiles-groups.spec.ts` | clicking a tab shows only that tab's sessions ... (R4) | R4 | tab content, reload, stale stored tab | pass |
| `tiles-groups.spec.ts` | a tile's header reads the REQ-24 items in order ... (R5) | R5 | header order, bypass chip, `+2`, note glyph opacity | pass |
| `tiles-groups.spec.ts` | a tile shows ↳ between the repo readout and the context ... (R5, REQ-24) | R5 | un-fixmed this run: ↳ between repo and context on `charlie-added` | pass |
| `tiles-groups.spec.ts` | a tile's footer carries the diff chip (R5, REQ-26) | R5 | chip right of `live` | pass |
| `tiles-groups.spec.ts` | a tile in a group-less state names its group control 'No group' (R5, REQ-25) | R5 | `No group ▾` | pass |
| `tiles-groups.spec.ts` | switch, maximise and menu boxes lie inside the tile ... (R6) 2×2 and 3×2 | R6 | boxes inside tile 1920..960, ellipsis | pass |
| `tiles-groups.spec.ts` | the model with its effort mismatch ... (R10) | R10 | `.eff.warn` equals live `--warn`, hover text | pass |
| `tiles-groups.spec.ts` | hovering a tile's repo readout opens the location panel (R14, REQ-15) | R14 | repaired: 4 `.dr` rows (location, ↳, two added dirs), names `↳charlie-first` | pass |
| `tiles-groups.spec.ts` | Opt+Cmd+1 and Opt+Cmd+0 in Tiles ... (R7) | R7 | real keys, activeElement survives | pass |
| `tiles-groups.spec.ts` | a tile dropped on All, on its own tab or outside ... (R8) | R8 | drop-target outline, no request on no-ops | pass |
| `tiles-groups.spec.ts` | the diff chip opens the viewer inside its tile ... (R9) | R9 | viewer inside tile, opacity 1 | pass |
| `tiles-groups.spec.ts` | rail holds no ended card or dot, count `9 of 12` (R11); plain total without hiding | R11 | rail nodes under `hide-ended` | pass |
| `tiles-groups.spec.ts` | in Focus with ended sessions hidden the rail holds no ended card and its foot reads 'N ended hidden · Show' (R11, REQ-18, REQ-30) | R11 | new, `hide-ended-focus`: 9 cards, `9 of 12`, foot `3 ended hidden` + Show | pass |
| `tiles-groups.spec.ts` | in Focus with every session ended and hidden the default focus skips them ... (R11, REQ-30) | R11 | new, `hide-ended-focus-ended`: no card, `0 of 2`, foot `2 ended hidden` | pass |
| `tiles-groups.spec.ts` | Tiles tabs leave ended out ... reveal line ... (R11) | R11 | tab dots/counts, chips, reveal line, menu item | pass |
| `tiles-groups.spec.ts` | without hiding, Tiles actions offers 'Hide ended sessions' (R11) | R11 | item text, no reveal line | pass |
| `tiles-groups.spec.ts` | a group whose members have all ended ... (R12) | R12 | zero count, empty message, rail section | pass |
| `tiles-groups.spec.ts` | a tab with no sessions it shows says ... (R17) | R17 | exact message and hint (`hide-ended-all-ended`) | pass |
| `tiles-groups.spec.ts` | a group with no members keeps its tab at zero ... (R17, REQ-28) | R17 | new, `tiles-empty-group`: tab count 0, no dots, exact message | pass |
| `tiles-groups.spec.ts` | with the daemon down ... (R13) | R13 | controls disabled, tabs and tiles unchanged | pass |
| `tiles-groups.spec.ts` | Settings › General shows a Tiles fieldset ... (R15) x2 | R15 | radios, checked value, no density control | pass |
| `tiles-groups.spec.ts` | the in-page notification stack's top edge lies below the tab bar (R16) | R16 | stack y below bar, opacity 1 | pass |
| `tiles.spec.ts` | 4 tests rewritten | REQ-5, REQ-10, E2, E8 | focus survives tick, reorder, chip takes slot, drag onto row | pass |
| other specs (diff, notes, notifications, rail, shortcuts, surfaces, terminals, usage, reader*, issue) | repairs for "Existing tests this breaks" | - | locators moved to chips, tab bar, tile header | pass |

## Fixtures used

- `tiles-groups`: tabs, dots, counts, header, ↳, model warning, location panel, chords, drag, group-less control (group order Alpha, Bravo, Charlie is now fixed).
- `tiles-groups-3x2`: 6-tile grid, R6 sweep, Settings radio.
- `tiles-empty-group`: group with no members (R17).
- `hide-ended-focus`, `hide-ended-focus-ended`: Focus-view rail foot, default-focus skip.
- `tiles-over-limit`, `tiles-over-limit-3x2`: off-screen row order and dashes.
- `hide-ended`, `hide-ended-all-ended`: hidden dots, counts, chips, reveal line, empty group tab, daemon-down.
- `tiles-four`, `diff-tiles`: grid shape; footer diff chip and in-tile viewer.

## Implementation Bugs

None.

## Handoff

- needs-scenario: REQ-20 (the focused session's rail card stays although ended and hidden) is not asserted. `hide-ended-focus-ended` cannot hold it: the default focus skips hidden ended sessions (REQ-30), so nothing is focused there and the rail is empty. It needs a recorded pair: a Focus snapshot with hideEnded false whose focused session is ended, then a later frame of the same sessions with hideEnded true, so a test can focus the ended card and `dashboard.send` the second frame.
- Observation for the developer (no criterion names it): a keyboard-focused tile header button (e.g. ⤢) loses focus when a drag reorders the grid, because `focuskeep.ts` keys controls by `data-action`/`data-id` and the header buttons carry neither.

## Notes

- Declined, no replacement: the Tiles strip card warmth and hover-panel tests (`usage.spec.ts`) and the strip-order test's order claim (`rail.spec.ts`); the strip is gone and REQ-27 orders chips by attention.
- R2's "one- and two-tile tabs" use Ungrouped and Alpha in `tiles-groups`.

## Test Run Output

```
render-lint: clean
Running 639 tests using 4 workers
  639 passed (4.1m)
```

## Fix Attempt 2 (review cycle 1)

**Pack**: kb: pack 47766 words (budget 30000). **Verdict**: pass (two needs-scenario open).

New file `web/render/tiles-review.spec.ts`, 6 tests (644 pass in all, `make render-test`):
- title floor (R6, REQ-24) at 2x2 (1920-1280 px: full titles, never clipped) and 3x2 (1920-1600: a clip only at the 6rem computed floor); readout keeps its 8ch floor.
- switch, maximise and menu inside the tile at every 80 px step 1920-960 at both limits; the sweep measures header widths both sides of 540 px and no header overflow (R6, REQ-24).
- off-screen chip dot `title` = state word (idle / ended), `aria-hidden`, accessible name stays the title (R3, REQ-27).
- tab dots take the summary palette per state, computed against live variables; ended stays hollow (R1, REQ-22).

Existing empty-tab assertions (`No sessions in <tab> yet` with hideEnded on and no chips; `tiles-empty-group`) still hold unchanged.

## Handoff (fix attempt 2)

- needs-scenario: `hide-ended-all-ended-shown` — a group (Finished) whose members are all ended, hideEnded false, view tiles, so the Finished grid is empty with ended chips showing (asserts `Nothing on screen in Finished — click a chip below` and no add-hint). No fixture holds it; emptying a grid or flipping the pref needs an API call the harness 404s.
- needs-scenario (optional): `tiles-ended-in-grid` — a tile that ended while on screen plus off-screen sessions, to assert the Tiles ⋯ hidden count excludes it.
- No `many-session-NN` fixture exists; the title-floor test uses the tiles-groups names.

## Fix attempt 3 (review cycle 1)

**Verdict**: pass. Added to `tiles-review.spec.ts`: "an all-ended group with hideEnded off shows Nothing on screen in Finished ... (R17, REQ-28)" against `hide-ended-all-ended-shown` (line text exact, add-hint absent, 2 ended chips, no reveal line). `make render-test`: 645 passed.

- `tiles-ended-in-grid` cannot exist (grid membership is per-window client state); the Tiles ⋯ hidden count is left to E2E.
- Handoff: None.
