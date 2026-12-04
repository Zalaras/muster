# Web Tests: Grouped Tiles view

**Plan**: grouped-tile-view
**Verdict**: pass
**Pack**: kb: pack 39413 words (budget 30000)

## Summary

Tests created: 3844 total in the suite (about 130 new or rewritten this step) | Passing: 3844 | Failing: 0
`npx tsc --noEmit`, `npm test` (138 files), `npm run build` and `npm run lint` all pass.

## Tests

| File | Test Name | What It Tests | Status |
|------|-----------|---------------|--------|
| `sessions/live.test.ts` | fillGrid, pruneGrid, dropEndedFromGrid, resizeGrid, bringIn, resolveActive (+ kept densityCount, moveTile, visibleIds) | per-tab grid ops: attention-order first fill, never admits ended, lowered/raised limit, free slot else active tile's slot | pass |
| `sessions/livetabs.test.ts` | tabKeyOf, buildTabs, tabForBringing, inboxSessions, resolveChosenTab, labels | tab list and order, Ungrouped only while loose sessions exist, unknown groupId reads as none, inbox = live needs-input/failed off the grid, stored tab fallback to All | pass |
| `sessions/liveview.test.ts` | deriveTilesView | grid settle (fill, prune, resize, sticky), chips, chosen-tab reset only after a snapshot, active/maximised, hide-ended counts, inbox | pass |
| `sessions/livehidden.test.ts` | isHiddenEnded, withoutHiddenEnded, hiddenEndedCount, hiddenEndedText | the one hidden-ended filter, focused-session exception | pass |
| `features/tileshideended.test.ts` | hideEndedEntry, revealEnded | label/hint/disabled, onSelect patches the inverted pref | pass |
| `features/diff.test.ts` | polls every on-screen tile in Tiles; no poll while hidden | REQ-13 polling | pass |
| `protocol/prefs.test.ts` | parsePrefs hideEnded | default false, explicit bool, rejects string/null/number | pass |
| `render/tiles.test.ts` | updateTile, renderTileDiff, renderTileGeometry | in-place chrome writes, ctx (active, ended, group label, maximise, disconnected), note glyph, model/unknown, rename guard, diff chip | pass |
| `render/settings.test.ts` | Tiles size radios, setChecked(density) | REQ-16 radios | pass |

## Handoff Received

- `diff.test.ts`: `onScreen` dep added; the `does not poll in the grid view` row replaced by Tiles-polls-every-on-screen-tile and no-poll-while-hidden tests.
- `masthead.test.ts`: the `renderDensityControl` suite removed with the function (REQ-29).
- `settings.test.ts`: `densityRadios`, `onChooseDensity` and the three-argument `setChecked` added, with radio tests.
- `render/tiles.test.ts`: fixtures moved to `TileChromeContext` and the new refs (`noteGlyph`, `locationEl`, `modelBtn`, `groupBtn`, ...); `renderStrip` test removed; the old `title`-hover location tests are dropped (REQ-15 moved the hover to the location panel, which is DOM and the render tier's).
- `live.test.ts`: `initialLive`/`promote`/`applyDensity` suites replaced by the new pure grid ops.
- `protocol/{messages,prefs,theme,update}.test.ts` (and `notifyprefs`, `terminals`): whole-object expectations now carry `hideEnded: false`.

## Implementation Bugs

None.

## Notes

- `web/src/protocol/wirefixtures.ts` is outside the files this role's hook lets me write, so `validSnapshot` there still lacks `hideEnded`. I added `validSnapshot` to `protocol/testfixtures.ts` (wire snapshot plus `hideEnded: false`) and pointed the six protocol tests at it. Handoff: fold `hideEnded: false` into `wirefixtures.ts` and drop the wrapper.
- Not unit-covered because they are DOM or controller wiring: `render/tilestabs.ts`, `features/tiles.ts`, `features/notes.ts` anchoring. Render tier and E2E (`tiles-tabs.spec.ts`, `tiles-controls.spec.ts`, `hide-ended.spec.ts`) own them.
- No `dupl` repetition kept; repeated cases are tables.
- Questions I would have asked: none.

## Test Run Output

```
 Test Files  138 passed (138)
      Tests  3844 passed (3844)
```

## Fix Attempt (review cycle 1)

**Verdict**: pass. Maintainability Minor 6 fixed: `protocol/testfixtures.ts` no longer exports a second `validSnapshot`; the six protocol tests (messages, update, notifyprefs, terminals, prefs, theme) import the one copy from `wirefixtures.ts`.
Sanctioned breakage repaired: `sessions/liveview.test.ts` (`gridEmpty`; emptied held grid stays empty with its members as chips; a never-visited tab still fills), `sessions/live.test.ts` (`bringIn` returns `number[]`), `sessions/effort.test.ts` (`hover` asserted with and without a warning), `sessions/hiddenended.test.ts` (new `keepIdFor` table). The hidden count excluding grid tiles was already covered ("an ended tile already in the grid ... not counted as hidden").
Not unit-tested: `displayedOrder` is a closure inside the focus controller (not exported, not pure on its own); the rail visible-order behaviour is E2E (`tiles-tabs.spec.ts:569`). `writeModelReadout` is DOM code, render tier.
`npx tsc --noEmit`, `npm test` (138 files, 3848 passed), `npm run build` all pass.
Handoff: none.

## Fix Attempt 2 (review cycle 1)

Changed: `web/src/sessions/effort.test.ts` biome-formatted (lint was red on the `hover` assertion line); `web/src/render/tiles.test.ts` header comment reworded to state the in-place-mutation guarantee instead of citing a review finding. No behaviour change. `npm run -s lint` clean. No design/size/doc-delta lines.

## Fix Attempt 3 (review cycle 2)

**Verdict**: pass. Added 8 cases to `web/src/sessions/liveview.test.ts` ("store, hiddenElsewhere and emptyNote"): `store` kept for a held grid emptied to no ids and no chips (then a newcomer is a chip); `store` null when nothing held and tab empty (first member still fills) and pre-snapshot; first visit and raised limit; `hiddenElsewhere` 2 vs `hidden` 1 with a group tab chosen, an ended tile on screen excluded; `emptyNote` with chips (no hint), without chips (hint), null when grid filled or no sessions.
`npx tsc --noEmit`, `npm test` (138 files, 3856 passed), `npm run -s lint` pass. Handoff: none.

## Fix Mode (review cycle 3, wave 2)

**Verdict**: pass. Handoff received: `web/src/sessions/liveview.test.ts` "store is null when nothing is held and the tab is empty" replaced by two tests: a never-populated tab visited after the snapshot stores `{ ids: [], limit: 4 }` and a later arrival is a chip; a never-shown tab with members still fills on first visit. Pre-snapshot null case and raised-limit resize kept. tsc, npm test (3857 passed) and lint exit 0.
