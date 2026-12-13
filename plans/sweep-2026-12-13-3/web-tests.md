# Web Tests: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Verdict**: pass
**Pack**: kb: pack 19451 words (budget 30000)

## Summary

Plain-function tables added or rewritten for every extracted decision; fake-DOM versions deleted. Vitest: 125 files, 3656 tests, all passing (was 131 / 3725; six whole files deleted or rewritten, their cases now tables or covered at render/E2E).

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `src/sessions/card.test.ts` | tileFooter (4 rows) | REQ-1 | alive-driven live/stopped marker, geometry text | pass |
| `src/sessions/card.test.ts` | tileChromeModel (note glyph, class/state word, maximise, active) | REQ-1 | tile class, `ended`, note glyph, maximise label/glyph | pass |
| `src/sessions/effort.test.ts` | effortStripSignature | REQ-1 | equal copy equal; text change and bold change differ | pass |
| `src/render/settings.test.ts` | radioChoice, adjacentTab | REQ-2 | checked + guarded value, null otherwise; arrow wrap, other keys null | pass |
| `src/render/dragreorder.test.ts` | dragStep (7 rows + 4 sequences) | REQ-2 | focus snapshot taken on handle mousedown, consumed once, cleared on dragend, zone beats target, self/none drop, no drag no effect | pass |
| `src/render/anchored.test.ts` | anchoredPosition (9 rows), pointPosition (4 rows) | REQ-2 | placement, flip, clamps, alignRight | pass |
| `src/render/launch.test.ts` | launchFooterView, resumeFooterView | REQ-2 | dash / path / ` · branch` / ` in dir` | pass |
| `src/render/launchpast.test.ts` | pastHeadText | REQ-2 | count absent / 0 / n | pass |
| `src/features/notify.test.ts` | notifyStackTop (4 rows); writes `--notify-top` only on change | REQ-2 | floor, +8, rounding; write cache. Layout anchors removed: `lowestShownBottom` is mocked, no `getBoundingClientRect`/`getClientRects` | pass |

## Handoff Received

Impl handoff: "None". Existing tests were unchanged and green; all edits above are this step's.

## Notes

### Deleted files and rows, bucket a (covering assertion read in this tree)

- `tiles.test.ts` (file deleted). Footer alive+geometry: `render/tiles-groups.spec.ts:316-317` `.geo` `/^\d+×\d+$/`, `.marker` "live"; stopped with geometry: `e2e/tiles.spec.ts:336` `tileA.locator(".marker")).toHaveText("stopped")`; title/location/ctx/state: `tiles-groups.spec.ts:291,313`; re-derive: `e2e/tiles.spec.ts:273`/`:289` not.toHaveClass then toHaveClass(/s-blocked/); bodySlot untouched: `e2e/tiles.spec.ts:349` "stub-echo:TYPED-INTO-B"; active: `tiles-groups.spec.ts:471`; group label `:312`/`:347`; maximise `:285` (glyph ⤡ now a `tileChromeModel` row); group disabled `:694`; bypass chip `:291`; ↳ marker `:331` (text: `claudeNote` in card.test.ts); model `:309`; `unknown` model: `mainheadMeta` in card.test.ts; dot title `e2e/tiles.spec.ts:253,264`; diff chip `:361`, `:540`, hidden `:321`. Note glyph and ended rows became `tileChromeModel` rows.
- `effortstrip.test.ts` (deleted): hide / sentence rows `render/focus.spec.ts:118` `effortStrip(page)).toHaveCount(0)`, `:123` `stripSentence(page)).toBe(clamped("max","Opus 4.5","high"))`. The three signature rows became `effortStripSignature` rows.
- `settings.test.ts` rows: close button `render/notifications.spec.ts:73` `getByRole("button",{name:"Close"}).click()`; theme radio `e2e/theme.spec.ts:106-117`; rail-activity `e2e/rail-activity.spec.ts:81`; density `e2e/tiles-controls.spec.ts:453`; setChecked `render/theme.spec.ts:52`, `src/dom.test.ts` "unchecks every radio when none match"; tab panel/aria-selected `render/notifications.spec.ts:57`; tab click `:67`.
- `surfaceseg.test.ts` (deleted), all rows a: `render/surfaces.spec.ts:79,89,95` (indicator absent/busy/done, strict locator also covers no-duplicate and in-place update); `e2e/terminals.spec.ts:778-780` (busy pressed + data-act), `:98`, `:127`, `:552`, `:558` (count), `:779` (title "shell 1"), `:564` (no title), `:1032` (disabled); `render/terminals.spec.ts:36,181,107,179`; `e2e/reader.spec.ts:696,702`; `e2e/plain-shell.spec.ts:175`; `e2e/diff.spec.ts:127` expectSurface loop.
- `dropguard.test.ts` (deleted): unclaimed dragover/drop and claimed dragover `render/drop.spec.ts:30,33` (`dragoverThenDropFiles(#mainhead…)`, URL unchanged), `render/tiles.spec.ts:77-82` (`dragTileOnto` reorder only works if the guard leaves dropEffect "move").
- `selectbar.test.ts` (deleted): `render/groups.spec.ts:527,532,545,554,561`; `e2e/groups-select.spec.ts:512,522,547`.
- `options.test.ts` (deleted): one option per row `render/groups.spec.ts:1241` (`optionLabels(groupSelect(dialog))` list).
- `dragreorder.test.ts` rows a: zone key `e2e/rail-drag-groups.spec.ts:182-185` (PUT /api/sessions/group), card over zone `:169-171`, second key `render/tiles-groups.spec.ts:520`, highlight `:504,506`, clear `:509` and `e2e/rail-drag-groups.spec.ts:88`.
- `launch.test.ts` button face rows: `render/launch.spec.ts:375,383`, `e2e/past-sessions.spec.ts:219-223`; `launchFooterView` branch and resume rows became `launchFooterView`/`resumeFooterView` tables (also `e2e/launch.spec.ts:341`, `e2e/past-sessions.spec.ts:331,140,310`).
- `launchpast.test.ts` positive count also `e2e/past-sessions.spec.ts:88`.
- `notify.test.ts` "follows lowest bottom + 8": `render/notifications.spec.ts:417` (card y vs header bottom); "ignores a not-laid-out anchor": `src/dom.test.ts` lowestShownBottom hidden-elements case. Document/window stubs left alone (answer 3).

### Bucket a† / d / unreachable (production code path cited)

- `settings #2` open() only when closed: `open()` is called only from `features/settings.ts:43` (the `#settings-button` click). The button sits behind the modal dialog (inert while open), so `open()` on an open dialog cannot happen. Deleted.
- `settings #3` close() no-op when closed: reachable (`features/settings.ts` calls `controller.close()` on every `status` event), but `HTMLDialogElement.close()` on a closed dialog is itself a no-op, so the guard has no observable effect; the stand-in test only restated the guard. Deleted, no plain function to test.
- `dragreorder` zone-without-attribute: rail zones are `.ghead, .gbody` (`features/rail.ts:157`); every one is built with `dataset.groupId` (`render/railsections.ts:158-159`, `:318-319`, `:392-393`). Tiles zones are `[data-tab-drop]` (`features/tiles.ts:272`), so a zone matched by the selector always has the attribute (`render/tilestabs.ts:73`). Unreachable; deleted.
- `dragreorder` no zoneKeyAttribute: both `installDragReorder` callers pass selector and key together (`features/rail.ts:157-158`, `features/tiles.ts:272-273`); `features/groups.ts` passes no zone at all. Unreachable; deleted.
- `dropguard` dragover with no dataTransfer: a real `dragover` always carries `dataTransfer`. `dropguard` second preventDefault when already claimed: `preventDefault()` twice has no observable effect. Both deleted.
- `options` "clears the select for no rows": REACHABLE (delete-group dialog with no other group: `render/groupdialogs.ts:93-94` hides the move row and fills `[]`). `fillOptions` is DOM construction, not a plain function, so handed to E2E, which already covers it: `e2e/groups.spec.ts:476` "…the dialog's Target group select is absent with no other group", asserting `dialog.getByRole("combobox",{name:"Target group"})).toHaveCount(0)`.

### Bucket b (fake-DOM version deleted; belongs to render-tests / e2e-specs)

- dragreorder "snapshot captured on .thead mousedown, handed to onMove": observable effect is a focused tile-header control still focused after a header drag (`render/tiles.spec.ts`, `tiles-four`, `dragTileOnto` + `toBeFocused()`); the reducer half is kept as `dragStep` rows.
- surfaceseg "indicator removed once activity returns to none": needs a "shell exited after busy" recording (render/surfaces.spec.ts).
- options "replaces rather than appends": reopen the dialog and re-read `optionLabels` (`render/groups.spec.ts`, `groups-titled`); "label as text, never markup": no scenario, render/CLAUDE.md invariant enforced in review.
- selectbar "Stop disabled with nothing alive; Remove still works": `ended-pair` scenario, `render/groups.spec.ts`; "unchanged count not rewritten": `.cnt` text-node identity across `settleFor`.
- tiles "skips the title write while renaming": E2E `e2e/rename.spec.ts:211` plus a status post mid-edit.
- settings "selectTab is programmatic (no onChooseTab)": weak, candidate to drop (triage).

### dupl

None named for these files by the lint run.

## Test Run Output

```
$ cd web && ! (sh scripts/unit-lint.sh --census | grep -E 'WARN  src/render/(tiles|dragreorder|settings|options|selectbar|surfaceseg|dropguard|anchored|effortstrip|launch|launchpast)\.test\.ts'); echo census=$?
census=0
$ cd web && ! grep -nE 'getBoundingClientRect|getClientRects' src/features/notify.test.ts; echo grep=$?
grep=0
$ cd web && npx vitest run
 Test Files  125 passed (125)
      Tests  3656 passed (3656)
$ make web-lint
Checked 539 files in 333ms. No fixes applied.
unit-lint: a hand-built DOM stand-in in a changed unit test (warning) ...
WARN  src/features/notify.test.ts:72: vi.stubGlobal("document", {
WARN  src/features/notify.test.ts:81: vi.stubGlobal("window", {
WARN  src/features/notify.test.ts:89: () => ({ remove: vi.fn() }) as unknown as HTMLElement,
unit-lint: clean          (exit 0; the three notify warnings are the browser-API stubs left for part 4)
$ cd web && npx tsc --noEmit && npm run build   (exit 0)
```

## Fix Attempt 1 (review cycle 1)

**Verdict**: pass

- `src/render/dragreorder.test.ts`: `mousedown` input lost `fromHandle`; row "a mousedown outside the handle takes no snapshot" became "a mousedown with no focused control takes no snapshot" (`focus: null`); deleted "a later mousedown outside the handle keeps the snapshot" (the listener returns before the reducer on a non-handle target, so that input no longer exists). dragend and post-drop state rows already ran through `dragStep` (aborted-drag and drop-ends-drag sequences).
- `effortStripSignature` table moved from `src/sessions/effort.test.ts` to new `src/render/effortstrip.test.ts` (plain function, no DOM stand-in).
- `src/sessions/card.test.ts`: "class and state word" rows now `expect(model.className).toBe(className)` (review Minor 1); added a `tileChromeModel` claudeNote test (moved checkout → "Claude is in /tmp/detached", otherwise null).
- Unrelated files my formatter touched were reverted.

```
npx tsc --noEmit        -> clean
npx vitest run          -> Test Files 126 passed (126), Tests 3656 passed (3656)
make web-lint           -> exit 0 (unit-lint: clean; WARNs only on features/notify.test.ts stubs, pre-existing)
unit-lint.sh --census   -> no src/render/*.test.ts file of this plan listed
```
