# Fake-DOM triage, group B (web/src/render/)

Buckets: **a** delete (covered elsewhere), **b** move to render, **c** extract logic, **d** fine as is.
`a†` = delete, but the cover is not a render/E2E test of the same case: the claim is unreachable
in the real page, has no observable effect, or duplicates another unit test. Each one gives its reason.
Paths: `r/` = `web/render/`, `e/` = `web/e2e/`. `.each` tables and `for` loops count as one entry.

## update.test.ts (341 lines)

| test | bucket | evidence / target |
|---|---|---|
| writes running/available text, toggle.disabled, never touches .checked | a | e/update.spec.ts:141 `toHaveText(\`v${OLD_VERSION}\`)`, :144 `toHaveText(\`v${NEW_VERSION} · checked now\`)`, :145 `updateCheckToggle(d)).toBeChecked()` (stays checked across render ticks) |
| REQ-10 checkBtn.disabled from checkEnabled | a | r/update.spec.ts:25 `updateCheckButton(dialog)).toBeDisabled()` (canCheck false); e/update.spec.ts:926 `checkBtn).toBeEnabled()` |
| REQ-13 aria-busy on checkBtn while own check in flight | a | e/update.spec.ts:944 `getAttribute("aria-busy")).toBe("true")`, :951 `not.toHaveAttribute("aria-busy", "true")` |
| hides both buttons for a dev install | a | r/update.spec.ts:43 `updateApplyButton(dialog)).toHaveCount(0)`, :45 `updateRestartButton(dialog)).toBeHidden()` |
| shows and enables both buttons when update available | a | e/update.spec.ts:146-147 `updateApplyButton(d)).toBeEnabled()` / `updateRestartButton(d)).toBeEnabled()` |
| restart label 'Restart now' once installed | a | e/update.spec.ts:186 `updateRestartButton(dialog)).toHaveText("Restart now")` |
| section aria-busy while apply phase in flight | b | No browser assertion anywhere (`updateSection` helper e/helpers/update.ts:30 is never used in a spec). r/update.spec.ts has **no scenario**: every fixture is `install: dev`, nothing available. Cheapest home: add one line to e/update.spec.ts at the held "downloading" step (:172-176): `updateSection(dialog)).toHaveAttribute("aria-busy","true")` |
| removes aria-busy once no phase in flight | b | same as above, after `fakeServer.release()` (:177-181) |
| renderSettingsBadge: sets aria-label, data-update, unhides dot | a | e/update.spec.ts:133-138 `toHaveAttribute("aria-label","Settings, update available")`, `toHaveAttribute("data-update","available")`, `settingsBadgeDot(page)).toBeVisible()` |
| renderSettingsBadge: removes aria-label/data-update, hides dot | b | Dot covered (r/update.spec.ts:46 `settingsBadgeDot(page)).toBeHidden()`); the aria-label and data-update removal are not. Add to r/update.spec.ts test 2 (scenario `empty`): `settingsButton` `not.toHaveAttribute("aria-label")` / `("data-update")` |
| renderSettingsBadge: no throw when dot missing | a† | unreachable: index.html always holds `.update-dot` (r/update.spec.ts:46 locates it) |
| renderRestartImpact: empty list | c | `restartImpactText` (below); also e/update.spec.ts:389-390 |
| renderRestartImpact: singular shell + one title | c | `restartImpactText`; also e/update.spec.ts:413-414 `/^1 plain-terminal shell will close: restart-e6-a/` |
| renderRestartImpact: plural, comma-joined | c | `restartImpactText` |
| renderRestartImpact: global shell alone as Terminal | c | `restartImpactText` |
| renderRestartImpact: Terminal first, counted | c | `restartImpactText` |
| renderRestartImpact: null title becomes 'untitled' | c | `restartImpactText` |
| initRestartConfirm: open() renders body and shows modal | a | e/update.spec.ts:389-390 `restartConfirmBody(confirm)).toHaveText("No plain-terminal shells are open. …")` (the dialog is open) |
| initRestartConfirm: open() twice does not re-showModal | b | Not covered. Needs an update-available scenario (**missing**) for r/update.spec.ts. Weak claim: Chrome's showModal on an open modal dialog is already a no-op, so dropping it is an option |
| Confirm closes then fires onConfirm | a | e/update.spec.ts:416 `restartConfirmButton(confirm).click()` then :427 banner `toHaveText(\`Updated to v${NEW_VERSION}.\`)` (the restart ran) |
| Cancel closes without onConfirm | a | e/update.spec.ts:392-393 `restartConfirmCancelButton(confirm).click(); await expect(confirm).toBeHidden()`, and the step after it finds the same pids (nothing restarted) |
| close() no-op when already closed | a† | no observable effect: `dialog.close()` on a closed dialog does nothing in a real DOM. Called on every `status` event (features/update.ts:111) |
| close() closes an open dialog (daemon down) | b | Not covered. A render test needs an update-available scenario (**missing**) plus `dropDaemon` (r/helpers/restart.ts). Alternative: an E2E step in e/update.spec.ts (open confirm, `daemon.kill()`, `toBeHidden()`) |

## focuskeep.test.ts (113 lines)

| test | bucket | evidence / target |
|---|---|---|
| captures an action button by data-action + data-id | c | `controlKeyOf` (below) |
| captures a session root by data-session-id | c | `controlKeyOf` |
| null when focus outside container / on non-control | c | non-control half → `controlKeyOf` returning null. The outside-container half is `container.contains`, which is DOM-only and already exercised by every reorder test |
| restore re-focuses the same logical button on the new root | a | e/rail-cards.spec.ts:155 `pinBtnB.focus()` … re-sort … :180 `await expect(pinBtnB).toBeFocused()` |
| restore is a no-op when focus not lost / nothing captured / root gone | b | Not covered as such. Note: r/rail.spec.ts:1179 step (ii) focuses a card, drags, and asserts only `activeElementInsideAnyTerminal(page)).toBe(false)`, not that the card is still focused. Fix that step instead: add `await expect(railCard(page, "rail-a")).toBeFocused()` after the drag (scenario `shortcuts-rail`) |

## dead.test.ts (218 lines)

| test | bucket | evidence / target |
|---|---|---|
| assigns endbar, snapshot, capBody text (captured pane) | a | e/actions.spec.ts:159 `.endbar")).toHaveText(/^ended /)`, :177 `pre.snapshot")).toContainText("MUSTER-STUB-READY")`; the string itself is `deadSurfaceText`'s, unit-tested in sessions/card.test.ts |
| 'missing' outcome text | a | r/actions.spec.ts:108 `cap).toContainText("no snapshot captured")` |
| 'loading' outcome text | a | e/actions.spec.ts:754 `cap).toContainText(/loading last screen/i)` |
| showDeadSurfaceNotice: shows text, unhides | a† | thin wrapper over `terminal/notice.ts` `showNotice`; same case in src/terminal/notice.test.ts:24 "un-hides the target and sets its text" |
| showDeadSurfaceNotice: auto-hides after 5 s | a† | notice.test.ts:32 "auto-hides after exactly 5s" |
| showDeadSurfaceNotice: null clears at once | a† | notice.test.ts:45 (title identical) |
| showDeadSurfaceNotice: new outcome resets timer | a† | notice.test.ts:62 "a second outcome replaces a first and resets the auto-hide timer" |
| showDeadSurfaceNotice: null with nothing shown | a† | notice.test.ts:54 (title identical) |
| Resume disabled with a reason when no Claude id | a | r/actions.spec.ts:134-135 `capResume).toBeDisabled()`, `toHaveAttribute("title", NO_CLAUDE_ID_REASON)` |
| Resume enabled with no reason once bound | b | r/actions.spec.ts, scenario `dead-session` (its one session has claudeSessionId `cs-delta`): `#dead-surface .endcap` Resume `toBeEnabled()` and `not.toHaveAttribute("title", /.+/)` |

## dragreorder.test.ts (374 lines)

| test | bucket | evidence / target |
|---|---|---|
| snapshot captured on .thead mousedown, handed to onMove on drop | b | the observable effect is a focused tile-header control still focused after a header drag. r/tiles.spec.ts, scenario `tiles-four`: focus a `.thead` button (as in :42), `dragTileOnto`, `toBeFocused()` |
| no snapshot when mousedown is outside any .thead | c | drag-state reducer `dragStep` (below) |
| snapshot consumed once | c | `dragStep` |
| snapshot cleared on aborted drag (dragend) | c | `dragStep` |
| zone drop reports key from named attribute | a | e/rail-drag-groups.spec.ts:182 `dragTo(groupHead(page, UNGROUPED))`, :185-189 `expect(second).toEqual({ method: "PUT", path: "/api/sessions/group", … })` |
| card under pointer wins over zone: card move | a | e/rail-drag-groups.spec.ts:169 `dragTo(railCard(page, "drag-e12-m3"))`, :171-177 `net.requests()).toEqual([{ … path: "/api/sessions/order", … }])` |
| differently named key reads its own | a | production's second key is tiles' `tabDrop`: r/tiles-groups.spec.ts:520-523 `dragTo(tabButton(page, "Bravo"))` → `sent.requests()[0]?.path).toMatch(/group/)`; e/tiles-tabs.spec.ts:151-158 |
| zone without the attribute is no drop target | a† | unreachable: every rail zone carries `data-group-id` (Ungrouped carries UNGROUPED_KEY, features/rail.ts:162) and every tab zone carries `data-tab-drop` |
| no zoneKeyAttribute: zone drop ignored | a† | unreachable option combination ("all three are given or none", dragreorder.ts option docs); features/groups.ts:487 passes no zone at all |
| entering a zone highlights it; highlight moves | a | r/tiles-groups.spec.ts:504 `tabButton(page, "Bravo")).toHaveClass(/\bdrop-target\b/)`, :506 `tabButton(page, "Alpha")).not.toHaveClass(…)` (same `dragenter` path) |
| drop clears highlight and drag | a | r/tiles-groups.spec.ts:509 `.tt.drop-target")).toHaveCount(0)`; e/rail-drag-groups.spec.ts:88 `article.card.dragging")).toHaveCount(0)`. The "next drop needs new dragstart" half is covered by `dragStep` |

## surfaceseg.test.ts (293 lines)

| test | bucket | evidence / target |
|---|---|---|
| 'none': claude pressed, shell not, no indicator | a | e/diff.spec.ts:127-131 `expectSurface` (aria-pressed per kind); r/surfaces.spec.ts:79 `shellActivityIndicator(shellBtn)).toHaveCount(0)` |
| docs selected: docs pressed only | a | e/diff.spec.ts:127-131 `expectSurface(…, "docs")`; e/reader.spec.ts:885 docs `aria-pressed "true"` |
| busy: shell pressed, data-act busy | a | e/terminals.spec.ts:778 `shellButton(hostB)).toHaveAttribute("aria-pressed", "true")`, :780 `indicatorB).toHaveAttribute("data-act", "busy")` |
| busy while claude selected: indicator still attached | a | r/surfaces.spec.ts:89 (scenario `shell-busy`, Focus default surface claude) `toHaveAttribute("data-act", "busy")` |
| done: data-act done | a | r/surfaces.spec.ts:95 `toHaveAttribute("data-act", "done")` |
| indicator removed once activity returns to none | b | not covered (e/plain-shell.spec.ts:89/:104 only check a never-busy shell). r/surfaces.spec.ts: open `shell-busy`, `dashboard.send` a frame where the shell is gone, then `toHaveCount(0)`. **Missing scenario**: `shell-idle` gives `done`, not `none`; this needs a "shell exited after busy" recording |
| same activity twice: no duplicate | a | r/surfaces.spec.ts:89 runs across render ticks with a strict locator: a second `.shellact` would fail `toHaveAttribute` with a strict-mode violation |
| busy then done updates data-act in place | a | r/surfaces.spec.ts:89 → :95 on the same strict locator |
| connected=false disables the segments | a | e/terminals.spec.ts:1032-1033 `claudeButton(host)).toBeDisabled()` / `shellButton(host)).toBeDisabled()`; e/reader.spec.ts:696 docs `toBeDisabled()` |
| re-enabled once connected | a | e/reader.spec.ts:702 `mainheadSurfaceButton(page, "docs")).toBeEnabled()` after `daemon.restart()` |
| shell enabled on a dead session | a | e/plain-shell.spec.ts:175 "a shell can be started on a session whose alive is false…" (clicks the shell segment of a dead session) |
| `.each([0,1])` no count element (2 rows) | a | r/terminals.spec.ts:181 `.shellcount")).toHaveCount(0)` (one terminal); e/terminals.spec.ts:127 `shellCount(host)).toHaveCount(0)` |
| `.each([2,3,12])` count shows the number (3 rows) | a | r/terminals.spec.ts:36 `count).toHaveText("2")`; e/terminals.spec.ts:98 `shellCount(host)).toHaveText(String(count))` |
| count follows the list 3→2→1 | a | e/terminals.spec.ts:552 `toHaveText("2")` → close → :558 `shellCount(host)).toHaveCount(0)` |
| shell title = shown name only while shell selected | a | e/terminals.spec.ts:779 `toHaveAttribute("title", "shell 1")`; :207 after claude `not.toHaveAttribute("title", /.+/)` |
| no title for a null shown name | a | e/terminals.spec.ts:564 `shellButton(host)).not.toHaveAttribute("title", /.+/)` (last terminal closed) |
| `.each` ▾ opener disabled by connected (2 rows) | a | r/terminals.spec.ts:107 `mainheadTerminalsOpener(page)).toBeDisabled()`; :179 `tileTerminalsOpener(page, s.id)).toBeEnabled()` |

## dropguard.test.ts (114 lines)

| test | bucket | evidence / target |
|---|---|---|
| unclaimed dragover: preventDefault, dropEffect none | a | r/drop.spec.ts:30-33 `dragoverThenDropFiles(page.locator("#mainhead"), …)`; `expect(page.url()).toBe(urlBefore)` |
| unclaimed drop: preventDefault | a | same test, r/drop.spec.ts:32 |
| dragover with no dataTransfer | a† | unreachable: a real `dragover` always carries `dataTransfer` |
| already-claimed dragover: dropEffect untouched | a | real Chromium DnD in r/tiles.spec.ts:77-79 (`dragTileOnto` → `tilesGridOrder` reordered) fires `drop` only if the guard leaves dragreorder's `dropEffect = "move"` alone |
| already-claimed drop: no second preventDefault | a† | no observable effect: a second `preventDefault()` is harmless |

## anchored.test.ts (98 lines)

| test | bucket | evidence / target |
|---|---|---|
| under the anchor, left-aligned, 4px gap | c | `anchoredPosition` (below) |
| flips above when below overflows | c | `anchoredPosition` |
| stays below when ending exactly at bottom margin | c | `anchoredPosition` |
| flipped panel never above top margin | c | `anchoredPosition` (r/card-location.spec.ts:681 measures this case in a browser too) |
| past right edge: default clamps inside right margin | c | `anchoredPosition` |
| past right edge: alignRight lines right edges up | c | `anchoredPosition` |
| alignRight ignored while panel fits | c | `anchoredPosition` |
| keeps left edge inside left margin | c | `anchoredPosition` |
| alignRight cannot push past left margin | c | `anchoredPosition` |

## hovertip.test.ts (153 lines)

| test | bucket | evidence / target |
|---|---|---|
| show opens a panel built from the model | a | r/card-location.spec.ts:561-563 `hoverReadout` → `panel).toBeVisible()`, parent is `document.body` |
| show on null model does nothing and closes an open panel | c | `tipAction` (below), the `next === null` row |
| showing again never leaves two panels | a | e/added-dirs.spec.ts:351 `locationPanel(page)).toHaveCount(1)` after the repeated `hoverReadout` retries (:325-327) |
| refresh does nothing while closed | c | `tipAction(null, …)` → "none" |
| refresh keeps the node for an equal model | c | `tipAction(key, equal)` → "keep" |
| refresh rebuilds a changed model | c | → "rebuild" (also e/added-dirs.spec.ts:342) |
| rebuilt panel is the new baseline | c | → "keep" on the rebuilt key |
| refresh closes on null and stays closed | c | → "close", then "none" |
| does nothing after close() | c | → "none" |
| hover-opened panel refreshes too | a | e/added-dirs.spec.ts:315 "with the mouse resting on the readout an added directory's new branch shows in the open panel without reopening it" (:342 the retried `toHaveText` against the hover-opened panel) |

## locationpanel.test.ts (250 lines)

| test | bucket | evidence / target |
|---|---|---|
| nothing before the delay, then one tooltip on body | b | body/role half covered (r/card-location.spec.ts:563-565; helper `getByRole("tooltip")`); the 350 ms delay is not. r/card-location.spec.ts, scenario `added-dirs-two`: hover, `settleFor(page, 300)` → `toHaveCount(0)`, then visible |
| uses the 350 ms delay | d | no stand-in: a constant assertion (a change detector). Folds into the render delay test above |
| heading, launch row, sub-heading, added rows in order | a | r/card-location.spec.ts:553-556 `expectLocationPanel(page, { launch, added })` → `toHaveText(panelPattern(expected))` |
| no sub-heading when none added; ↳ lead on claudeAt | a | r/card-location.spec.ts:582 `expectLocationPanel(page, { launch, added: [] })`; :598-602 `moved: panelRowOf(moved)` (scenario `added-dirs-moved`) |
| leaving before the delay cancels | b | r/card-location.spec.ts, `added-dirs-two`: hover, `settleFor` 200, leave, `settleFor` 500, `toHaveCount(0)` |
| `for` mouseleave / pointerdown closes (2 rows) | b | mouseleave covered (r/card-location.spec.ts:566-567); pointerdown is not: `page.mouse.down()` on the readout → `toHaveCount(0)` |
| close() removes, safe twice | b | production caller is `focusChanged` (features/focus.ts:173). r/card-location.spec.ts, scenario `three-states`: open on Alpha, change focus by chord or click, `toHaveCount(0)` |
| close() cancels a pending open | b | same test: hover, change focus before 350 ms, `settleFor`, `toHaveCount(0)` |
| re-entering never leaves two panels | a | e/added-dirs.spec.ts:351 `toHaveCount(1)` |
| nothing when the model is null | a† | unreachable through the mainhead readout: no focused session means no readout to hover |
| reads the model at open, not attach | a | attach runs at startup before any focus; r/card-location.spec.ts:553 shows the focused session's dirs |
| detach removes the listeners | a† | no observable effect (tiles.ts:382 detaches when a tile goes; its anchor is gone with it) |
| refresh: branch change shows without reopening | a | e/added-dirs.spec.ts:340-344 "The one expectation retries against the open panel: no leave, no second hover" `locationPanel(page)).toHaveText(…)` |
| refresh: session ending drops Added, keeps Location | a | e/added-dirs.spec.ts:470-472 `toHaveText(panelPattern({ launch, added: [] }))`, `not.toContainText("Added directories")` |
| refresh: focused session going away closes | b | r/card-location.spec.ts: open on `added-dirs-two`, `dashboard.send` the `empty` fixture's snapshot (via `loadFixture`), `toHaveCount(0)` |
| refresh: unchanged model keeps the node; closed stays closed | c | `tipAction` in hovertip.ts |

## options.test.ts (68 lines)

| test | bucket | evidence / target |
|---|---|---|
| one option per row, value/label, in order | a | r/groups.spec.ts:1217-1220 `labels[0]).toBe("No group")`, last `"New group…"`, middle `["Alpha","Bravo"]` |
| replaces rather than appends | b | r/groups.spec.ts:1236-1238 reopens the dialog but does not re-read the options; add `expect(await optionLabels(groupSelect(reopened))).toEqual(labels)` (scenario `groups-titled`) |
| clears the select for no rows | b | delete-group dialog's Move-to targets with one group only. Reachability unverified; dropping it is reasonable |
| label as text, never markup | b | **no scenario** holds a group name with markup. It is also a render/CLAUDE.md invariant (textContent, no innerHTML) enforced in review. Recommend dropping it |

## selectbar.test.ts (130 lines)

| test | bucket | evidence / target |
|---|---|---|
| bar and count only in select mode | a | r/groups.spec.ts:527 `selectBar(page)).toBeHidden()`, :532-533 `toBeVisible()`, `selectBarCount(page)).toHaveText("Select sessions")` |
| everything enabled for connected grouped live selection | a | r/groups.spec.ts:554-556 `for … barButton(page, name)).toBeEnabled()`; e/groups-select.spec.ts:512-514 (all six) |
| four actions disabled with nothing selected | a | r/groups.spec.ts:545-549 `toBeDisabled()` ×4, `All`/`Done` `toBeEnabled()` |
| Ungroup disabled with nothing grouped | a | r/groups.spec.ts:561-562 `barButton(page, "Ungroup")).toBeDisabled()`, `"Move to")).toBeEnabled()` |
| Stop disabled with nothing alive; Remove still works | b | not covered. r/groups.spec.ts, scenario `ended-pair` (two ended sessions): Select, check one, `"Stop…"` `toBeDisabled()`, `"Remove…"` `toBeEnabled()` |
| daemon down disables every button | a | e/groups-select.spec.ts:522-524 `${name} while down`).toBeDisabled()` (all six) |
| re-enabled when the daemon returns | a | e/groups-select.spec.ts:547 `${name} after restart`).toBeEnabled()` |
| unchanged count not rewritten | b | r/groups.spec.ts, `groups-titled`: in select mode take the `.cnt` text node handle, `settleFor(page, 1_100)`, then assert the same node (the pattern of `expectFocusAndNodeSurviveTick`, :747) |

## Per-file counts

| file | lines | a (of which a†) | b | c | d | entries |
|---|---|---|---|---|---|---|
| update.test.ts | 341 | 12 (2) | 5 | 6 | 0 | 23 |
| focuskeep.test.ts | 113 | 1 | 1 | 3 | 0 | 5 |
| dead.test.ts | 218 | 9 (5) | 1 | 0 | 0 | 10 |
| dragreorder.test.ts | 374 | 7 (2) | 1 | 3 | 0 | 11 |
| surfaceseg.test.ts | 293 | 16 | 1 | 0 | 0 | 17 |
| dropguard.test.ts | 114 | 5 (2) | 0 | 0 | 0 | 5 |
| anchored.test.ts | 98 | 0 | 0 | 9 | 0 | 9 |
| hovertip.test.ts | 153 | 3 | 0 | 7 | 0 | 10 |
| locationpanel.test.ts | 250 | 8 (2) | 6 | 1 | 1 | 16 |
| options.test.ts | 68 | 1 | 3 | 0 | 0 | 4 |
| selectbar.test.ts | 130 | 6 | 2 | 0 | 0 | 8 |
| **total** | **2,152** | **68 (13)** | **20** | **29** | **1** | **118** |

Files that can go whole once their b/c rows land: surfaceseg, dropguard, dead (after one render line),
options, selectbar (after two render lines), anchored and hovertip (replaced by plain tests of the
extracted functions), locationpanel (only the c row survives, moved to hovertip's table).

## Extractions (c), by source file

- **src/render/update.ts** → `restartImpactText(impact: RestartImpact): string`. `renderRestartImpact`
  becomes `el.textContent = restartImpactText(impact)`. Per render/CLAUDE.md ("every displayed
  string comes from a pure view-model"), it belongs beside `buildUpdateViewModel` in
  `src/features/updateview.ts` and is tested in `updateview.test.ts` as one `it.each` table of 6 rows. **S**
- **src/render/focuskeep.ts** → export `controlKeyOf(dataset: Readonly<Record<string, string | undefined>>): ControlKey | null`
  (it exists today taking an HTMLElement; take `dataset`). Plain test table: action+id, session-id root,
  neither, non-numeric id. **S**
- **src/render/dragreorder.ts** → pure drag-state step, e.g.
  `dragStep(state: DragState, ev: DragInput): { state: DragState; effect: DragEffect | null }`, with
  `DragState = { draggingId: number | null; focus: FocusedControl | null }`,
  `DragInput = {kind:"mousedown"; fromHandle: boolean; focus: FocusedControl | null} | {kind:"dragstart"; id: number | null} | {kind:"drop"; targetId: number | null; zoneKey: string | undefined} | {kind:"dragend"}`,
  `DragEffect = {kind:"move"; from; to; focus} | {kind:"zone"; from; key; focus}`. The listeners keep
  only `closest`/`dataset`/`classList`. Covers the three snapshot-lifecycle tests plus the
  "second drop needs a new dragstart" half. **M**
- **src/render/anchored.ts** → `anchoredPosition(anchor: {left; right; top; bottom}, panel: {width; height}, viewport: {width; height}, options?: PlacementOptions): {left: number; top: number}`;
  `placeAnchored` reads the rects and writes `style`. All 9 cases become one `it.each`. (`placeAtPoint`
  has the same shape and no test today: `pointPosition`, same treatment.) **S**
- **src/render/hovertip.ts** → `tipAction(openKey: string | null, next: unknown | null): "none" | "close" | "keep" | "rebuild"`
  (with `modelKey = JSON.stringify`). `refresh` and `show` switch on it. Covers 7 hovertip rows + 1
  locationpanel row. **S**

Five source files: 4 × S and 1 × M.

## Missing fixture scenarios (internal/server/renderfix_scenarios.go)

1. **update available / apply in flight**: the generator builds its server with the update feature
   disabled, so every fixture is `install: dev`. This blocks 4 `b` rows in update.test.ts (section
   aria-busy ×2, the confirm's open-twice and close-on-daemon-down). Each one can instead be a single
   line in an existing e/update.spec.ts step, and that is the cheaper route.
2. **shell exited after busy**: surfaceseg's busy→none row. `shell-idle` yields `done`, not `none`.
3. **group name containing markup**: options' text-not-markup row. Recommend dropping it rather than recording one.
