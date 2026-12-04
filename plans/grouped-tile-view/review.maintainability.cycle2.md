# Maintainability review: Grouped tile view

**Plan**: grouped-tile-view
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 39558 words (budget 30000)
**Scope**: delta, `git diff ff8426f9..HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`: 23 files (two of them renames)

## Delta

| Prior issue | Fix commit | Verified how |
|-------------|------------|--------------|
| Major 1: the tile model readout copied mainhead's `writeEffort`/`writeModelText`, and the hover text was composed in `render/` | 849fae90 | `render/tiles.ts` `writeModel` now calls `writeModelReadout` (exported from `render/mainhead.ts:54`). Its own `writeEffort` and `warningText` are deleted. The hover string is built once, in `sessions/effort.ts` `effortReadout` (`hover: strip ? strip.map(...).join("") : ""`), and render reads `meta.effort.hover`. `rg -n "effort.brackets === null\|eff warn" web/src` now hits `mainhead.ts` only. Fixed. |
| Major 2: `diff.ts` `polledIds` re-derived `visibleIds` | 849fae90 | `diff.ts:70-72` is now the `document.hidden` check followed by `visibleIds(app.state.view, app.state.focusedId, deps.onScreen())`. Fixed. |
| Major 3: two chosen-tab rules, and the tested one was never called | 849fae90 | `liveview.ts` local `chosenTab` is deleted. `deriveTilesView` calls `resolveChosenTab(input.chosen, tabs)`, and `chosenReset` is `key !== input.chosen && input.snapshotSeen`, the same truth table as the old `reset` flag. The tested rule is now the shipped rule. Fixed. |
| Major 4: the hidden-ended set had no single owner, with two keep rules and an inline count | 849fae90 + rename at 6d41b68a | `sessions/hiddenended.ts` `keepIdFor(state)` is the one keep rule. `rg -n "keepIdFor\|withoutHiddenEnded\|hiddenEndedCount\|isHiddenEnded" web/src` (non-test): groups.ts ×3, rail.ts, tiles.ts and liveview.ts all pass `keepIdFor(...)`. The inline `.filter(isHiddenEnded).length` at groups.ts is replaced by `hiddenEndedCount`. In Tiles, `focus.ts` `displayedOrder` now asks `groups.sections` instead of filtering again. Fixed. One residual is filed below as Minor 1: the Tiles ⋯ count builds its own off-grid set. |
| Major 5: `.tdot` had a second state-dot palette | 849fae90 | `style.css:4476-4510`: `.tdot[data-state=…]` joins the `.gsum`/`.pop` selectors, so the palette is declared once. The separate block at 6534 and the dead `.chip .tdot` rule are gone. The one override, `.tdot[data-state="ended"]` (hollow), is explained in Fix Attempt 2's `design:` line (REQ-22/R1 require a hollow dot on tabs). Fixed. |

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/server/prefs.go | notifyprefs.go, nullable.go | yes (cycle 1) | — | pass, note 2 |
| internal/server/renderfix_scenarios_tilegroups.go | the file's own `bravoMembers`/`charlieMembers` | yes | — | pass |
| web/src/features/CLAUDE.md | — (inventory line and generated trailer) | n/a | — | pass |
| web/src/features/diff.ts | sessions/live.ts (`visibleIds`), surfaces.ts, reader.ts | n/a | — | pass |
| web/src/features/focus.ts | groups.ts | n/a | — | pass |
| web/src/features/groups.ts | rail.ts, hideended.ts | yes (size) | filelen 532, reason holds | note 1 |
| web/src/features/hideended.ts (renamed) | sessions/hiddenended.ts | yes | — | pass, note 4 |
| web/src/features/notes.ts | — (one parameter removed) | n/a | — | pass |
| web/src/features/rail.ts | groups.ts | n/a | — | pass |
| web/src/features/tiles.ts | sessions/liveview.ts, render/tilestabs.ts | yes (size) | filelen 524, reason holds | Minor 1, Minor 2 |
| web/src/protocol/testfixtures.ts | wirefixtures.ts | n/a | — | pass |
| web/src/protocol/wirefixtures.ts | testfixtures.ts | n/a | — | pass |
| web/src/render/CLAUDE.md | — (Owns line and generated trailer) | n/a | — | pass |
| web/src/render/mainhead.ts | render/context.ts (shared builder exemplar) | no | — | Minor 4 |
| web/src/render/tiles.ts | mainhead.ts, context.ts | no | — | Minor 4 |
| web/src/render/tilestabs.ts | the file's own `renderRow` | n/a | — | Minor 3 |
| web/src/sessions/CLAUDE.md | — (generated trailer) | n/a | — | pass |
| web/src/sessions/effort.ts | sessions/card.ts (`EffortReadout` consumer) | n/a | — | pass |
| web/src/sessions/hiddenended.ts (renamed) | sessions/sections.ts (`filterHides`) | yes | — | pass, note 3 |
| web/src/sessions/live.ts | liveview.ts | n/a | — | pass |
| web/src/sessions/livetabs.ts | render/tilestabs.ts | yes | — | pass |
| web/src/sessions/liveview.ts | sections.ts (`buildSections`), features/tiles.ts | yes | — | Minor 1, Minor 2 |
| web/src/style.css | the `.gsum`/`.pop` dot rules | yes (ended override) | — | pass |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[web-impl]** Tiles now computes "hidden ended" in two places with two scopes. The ⋯ click handler (`web/src/features/tiles.ts:330-335`) builds its own `onGrid` set and counts `hiddenEndedCount(app.store.values().filter(s => !onGrid.has(s.id)), …)`, which covers every tab except the chosen grid. Beside it, `deriveTilesView` (`web/src/sessions/liveview.ts:68-82`) builds its own `onGrid` and stores `TilesView.hidden` for the reveal line, scoped to the chosen tab's members only. The row's reveal and the ⋯ hint now ask the same question in two modules, and they can give different answers. With a group tab chosen, an ended session hidden from another tab counts in the ⋯ hint but not in the reveal line. Conventions § Design, "One owner per concept … Two places that must agree will not". Which scope is correct is a requirements question for review-work. The shape fix must make this true: the Tiles hidden count (or counts, if the spec wants two) is derived once, in the view model, and the handler reads it from `current`.
   id: web/src/features/tiles.ts:actionsButton:second off-grid hidden count | confidence: 70

2. **[web-impl]** The emptied-grid-stays-empty rule (kb:adr/tiles-emptied-grid-stays-empty) is split between the pure module and the controller. `liveview.ts:43` `settleGrid` decides what happens to a tab with no held grid (fill it). `features/tiles.ts:173-175` `derive` decides when a tab holds a grid at all (`if (grid.ids.length > 0 || chips.length > 0) grids.set … else grids.delete`). The decision is DOM-free, but the controller half lives where `liveview.test.ts` cannot reach it, and the two halves must agree on what "visited" means. Conventions § Design, "One owner per concept". `features/CLAUDE.md` says a pure decision lives in its own module, with the controller only wiring it. The fix must make this true: one function decides whether the tab's grid is kept or dropped (for example, `TilesView` says what to store), and `derive` only stores what it is told.
   id: web/src/features/tiles.ts:derive:visit rule in controller | confidence: 70

3. **[web-impl]** `render/tilestabs.ts:209-222` `renderEmpty(tab, hasChips)` chooses between `emptyGridText` and `emptyTabText`, and whether the hint shows, from a flag. The controller (`tiles.ts:509-512`) puts the inputs back together from `current.gridEmpty`, `current.tabs.find(...)` and `current.chips.length`. Its sibling in the same file, `renderRow`, takes the already-composed `model.reveal` text. Conventions § Composition roots (`docs/conventions.md:114-115`): "`render/` holds the DOM half only, taking the already-computed value as a parameter". The fix must make this true: the empty message (its text, and whether it carries the add hint) is computed outside `render/`, next to `gridEmpty` in `TilesView`, and `renderEmpty` takes that value.
   id: web/src/render/tilestabs.ts:renderEmpty:text choice in render | confidence: 65

4. **[web-impl]** The shared model-and-effort writer now lives in one host's module: `render/tiles.ts:15` imports `writeModelReadout` from `render/mainhead.ts`. That is the first import from one host builder into another. `render/CLAUDE.md` names the precedent for a builder with two hosts, "`context.ts`: one builder, two renderers": its own module, which both `render/sessions.ts:13` and `render/tiles.ts:14` import. The Fix Attempt 2 notes record the move but no `design:` line gives a reason for the different placement. The fix must make this true: the readout writer sits where both hosts reach it as equals, as `context.ts` does, or a `design:` line states why mainhead owns it.
   id: web/src/render/mainhead.ts:writeModelReadout:shared writer in host module | confidence: 60

### Notes

1. **[note]** Size: `features/groups.ts` is 532 lines. The new reason holds: the growth is the multi-line `hiddenended` import that replaced the inline count. `features/tiles.ts` is 524 lines, and cycle 1's reason still holds (one controller over `grids`/`chosen`/`active`/`maximised`). Cycle 1 note 1 still applies too: the tile-body mount block is the seam to cut if it grows again. `internal/server/renderfix.go` (557) is outside the delta.
2. **[note]** Outside the delta: `prefs.go` now has `isJSONNull`, but the package still spells the same test twice more: `notifyprefs.go:90` (`bytes.Equal(raw, []byte("null"))`) and `nullable.go:6` (`string(raw) == "null"`). `notifyprefs.go:86-93` `boolField.decode` is also the same logic as `prefs.go:205` `parseJSONBool` (null rejected, bool unmarshalled), which landed in cycle 1. Folding these together is a cleanup, not a defect of this delta.
3. **[note]** `liveview.ts:62` calls `keepIdFor({ view: "tiles", focusedId: null })` to get a constant `null`. It reads as indirection, but it routes the Tiles keep through the one rule, so a later change to that rule reaches Tiles too. That is the trade Major 4 asked for.
4. **[note]** The renamed modules now say what they hold, but `features/hideended.ts` (the menu entry and reveal call) and `sessions/hiddenended.ts` (the filter) differ by two letters across directories. A newcomer will open the wrong one first. Nothing to change unless one of them grows.
5. **[note]** Shared state: `features/tiles.ts`'s `grids` map is now also deleted from inside `derive` (render phase 5). Every writer still runs on the one JS thread, and no writer is reachable from inside another's render pass. No interleaving found.
6. **[note]** For review-work: Minor 1's two scopes are a requirements question. Cycle 1 browser issue 3 asked only that the ⋯ hint not count on-grid tiles. The fix also widened it to tabs other than the chosen one, which the reveal line does not count.
