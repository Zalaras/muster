--- correctness Major ---
1. **[web-impl]** REQ-12 says closing the note panel "returns keyboard focus to that tile's terminal, or its glyph when none shows", "with all of its behaviour". In Tiles, closing it by pressing the tile's glyph again leaves focus on the glyph. `web/src/features/notes.ts` `toggleFromTile: (id) => pressGlyph(id, false)` reaches `else if (same) close(false)`, which never calls `focusSelected`. The Focus glyph reaches `closeByUser()` → `close(true)` instead. The web log records this as a decision with no `deviation:` line, and the notes Doc Delta line ("with the same behaviour") asserts the opposite. A fix must make closing by the same tile's glyph return focus to that tile's selected surface (its glyph when none shows), as the Focus glyph does. Switching to another tile's glyph may keep its current no-refocus path.
   id: web/src/features/notes.ts:pressGlyph:tile-glyph-close-keeps-focus-on-glyph | confidence: 85

--- correctness Major ---
3. **[web-impl]** `kb:diagram/web-components` (`docs/diagrams/web-components.md`) is stale for files this plan changed. `sessions/` reads "17 modules" but now holds 20 (`live.ts`, `livehidden.ts`, `livetabs.ts`, `liveview.ts` among them). `features/` names `effort` as "the strip's dismiss call, wired by focus", but it is now also wired by `tiles` (`main.ts` passes `effort` to `initTiles`). The DOM-free helper count does not include `tileshideended.ts`, and `features/` now holds 71 non-test modules against "64" (that count was already off on `main`). The fence must state the counts and wiring that are true after this plan.
   id: docs/diagrams/web-components.md:sessions-features-counts:stale | confidence: 85

--- correctness Major ---
4. **[web-impl]** Two statements this plan made false still say "strip". (a) The Settings › General hint `web/index.html:431-432` reads "Applies to every rail and strip card, in every window." The strip is gone. (b) The hand-written **Owns** line of `web/src/render/CLAUDE.md` (a touched package) lists "rail cards, tiles and strip". Both must describe what ships: the rail card only, and tiles with the tab bar/off-screen row (`tilestabs.ts`).
   id: web/index.html:settings-railActivity-hint:strip-card | confidence: 90

--- correctness Minor ---
3. **[web-impl]** The Tiles ⋯ "N hidden" hint counts every ended session (`web/src/features/tiles.ts:326`, `hiddenEndedCount(app.store.values(), app.state.hideEnded, null)`), including an ended tile still showing in the grid. REQ-3/REQ-20 keep that tile, so it is not hidden. The row's reveal line excludes grid tiles (`liveview.ts`, `offGrid`). After hiding with an ended tile on screen, the menu reads `1 hidden` while no reveal line shows. The hint must not count sessions on screen in the current grid.
   id: web/src/features/tiles.ts:actionsButton:hidden-count-includes-grid | confidence: 70

--- correctness Minor ---
4. **[web-impl]** An off-screen chip's state dot carries colour alone. `writeChip` (`web/src/render/tilestabs.ts:115-124`) sets only `data-state`, while tab dots set `title = summaryStateWord(state)`. design-system: `--amber`/`--rose`/`--violet`/`--teal` never carry meaning alone. Give the chip dot its state word (as `stateDot` does, or sr-only text).
   id: web/src/render/tilestabs.ts:writeChip:state-colour-alone | confidence: 65

--- browser Major ---
1. **[web-impl]** A tile's title gets squeezed to its 2rem floor while the repo readout keeps 160–210 px, so a short title can't be read at 2×2 on a 1280 px window. Measured: `b-wait` scrollWidth 55 / clientWidth 32, `u-fail` 47/32, `df-sess` 62/30. With 16 sessions titled `many-session-NN`, all four tiles read `many`, while the readout shows `muster-e2e-repo-565e3832-ZXOI…` (screenshot). Prototype 01 shows the opposite: titles in full, readout cut to `mou…` (V2). The CSS's own intent ("must not squeeze the title … 5rem floor, after which `.wh` ellipsizes") is not what renders: `min-width` computes to 30 px. — `web/src/style.css` `.thead .nm` / `.thead .wh` — The fix must make the readout give up its width before the title does. A title that fits in its tile's header must show in full at both limits, and a longer one must keep at least the floor the design names before the readout ellipsizes.
   id: web/src/style.css:.thead .nm:title squeezed before readout | confidence: 92

--- browser Major ---
2. **[web-impl]** In Tiles, ⌥⌘1–9 count a different order from the rail and from Focus. The order they count appears nowhere on screen in Tiles. Measured: sessions c-a and c-b are in group `grp`, c-u1 and c-u2 are ungrouped, and the rail shows c-a, c-b, c-u1, c-u2. In Focus, ⌥⌘1–4 pick c-a, c-b, c-u1, c-u2. In Tiles (All tab) they pick c-u1, c-u2, c-a, c-b, and from the `grp` tab ⌥⌘1 switches to `Ungrouped`. `displayedOrder` in Tiles still returns the flat `orderRail` order, "the flat order the strip shows", and this plan removed the strip. `web/e2e/tiles-tabs.spec.ts:569` also says "the rail's displayed order … the third card is ch-b1". — `web/src/features/focus.ts` `displayedOrder` — The fix must make chord N in Tiles name the same session that chord N names in Focus: the rail's Nth displayed card, with hidden ended cards skipped.
   id: web/src/features/focus.ts:displayedOrder:tiles chord order differs | confidence: 90

--- maintainability Major ---
1. **[web-impl]** The tile header's model readout is a line-for-line second copy of the Focus header's. `web/src/render/tiles.ts:71` `writeEffort(btn, effort: EffortReadout)` repeats `web/src/render/mainhead.ts:64` `writeEffort(modelEl, effort: MainheadMeta["effort"])` (same `.eff` lookup, remove-on-null, `"eff warn"` class and text write), and the text-node branch inside `tiles.ts:84` `writeModel` repeats `mainhead.ts:55` `writeModelText(modelEl, model)`. `rg -n "effort.brackets === null|eff warn" web/src` → `render/mainhead.ts:66,72` and `render/tiles.ts:73,79`, nowhere else. Conventions § Design, "Reuse before add … never copied". In the same function, `tiles.ts:97` `warningText(session)` calls `effortStripParts` again and joins the parts into the hover text, although `meta.effort.strip` (from `sessions/effort.ts:58`) already holds those parts. That puts text composition inside `render/`, which conventions § Composition roots puts in a view-model ("render/ holds the DOM half only, taking the already-computed value"). What a fix must make true: one render helper writes a model-plus-effort readout for both hosts, and the hover string is built once outside `render/` from the readout the builder already has.
   id: web/src/render/tiles.ts:writeEffort:duplicates mainhead writer | confidence: 95

--- maintainability Major ---
2. **[web-impl]** `web/src/features/diff.ts:69` `polledIds()` re-derives `visibleIds` (`web/src/sessions/live.ts:10`). Both return `[focusedId]` or `[]` in Focus and the on-screen tiles otherwise, and `polledIds` adds only the `document.hidden` check. `rg -n "visibleIds" web/src --glob '!*.test.ts'` → `features/surfaces.ts:26`, `features/reader.ts:44`, `sessions/live.ts:10`. diff is now a third controller asking "which ids does the current view show". The other two ask `sessions/`, but diff answers it again inline, so a change to the rule (a third view, say) has to be made twice. Conventions § Design, "One owner per concept". What a fix must make true: diff reaches its polled ids through `visibleIds`, with the hidden-document check layered on top.
   id: web/src/features/diff.ts:polledIds:reimplements visibleIds | confidence: 92

--- maintainability Major ---
3. **[web-impl]** The "which tab is chosen" rule has two implementations. `web/src/sessions/livetabs.ts:70` `resolveChosenTab(stored, tabs)` returns `stored` when a tab has that key, otherwise `ALL_TAB`. `web/src/sessions/liveview.ts:40` `chosenTab(input, tabs)` makes the same test and adds the `reset` flag. `rg -n "resolveChosenTab" web/src` → `sessions/livetabs.ts:70` and `sessions/livetabs.test.ts:9,126,134` only: production never calls it, so a unit test guards code the app does not run, and the code the app does run is a separate copy. Conventions § Design, "Reuse before add" and "One owner per concept". What a fix must make true: one function decides the chosen tab and the other path calls it, so the tested rule is the shipped rule.
   id: web/src/sessions/livetabs.ts:resolveChosenTab:second chosen-tab rule | confidence: 90

--- maintainability Major ---
4. **[web-impl]** The hidden-ended set has no single owner. web-impl's Decisions says "`orderRail`/`sections` as the single hidden-ended reach (`groups.sections` filters …)", but the code decides it in seven places, with two different kept ids:
   `rg -n "withoutHiddenEnded|hiddenEndedCount|isHiddenEnded" web/src --glob '!*.test.ts' --glob '!livehidden.ts'` →
   `features/groups.ts:162` (sections, keeps `focusedId`), `groups.ts:209` (select pruning, keeps `focusedId`), `groups.ts:391` (rail ⋯ count, keeps `focusedId`), `features/rail.ts:217` (rail count, keeps `focusedId`), `features/focus.ts:224` (chords in Tiles, keeps `null`), `features/tiles.ts` actions handler (Tiles ⋯ count, keeps `null`), `sessions/liveview.ts:73,82` (keeps `null`). `groups.ts:389-391` also re-implements `hiddenEndedCount` inline (`app.store.values().filter((s) => isHiddenEnded(…)).length`) beside the helper it imports. So the same "N hidden" hint in the rail ⋯ menu and the Tiles ⋯ menu is computed with different keep rules. Conventions § Design, "One owner per concept … Two places that must agree will not". The design line's "single reach" claim does not match the code. What a fix must make true: one place answers "which sessions are hidden now, and which one is kept", every consumer asks it, and the inline count at `groups.ts:389` goes.
   id: web/src/features/groups.ts:sections:hidden-ended rule scattered | confidence: 85

--- maintainability Major ---
5. **[web-impl]** `web/src/style.css:6528-6563` adds a `.tdot[data-state=…]` colour per `SummaryState`. That is a second copy of the mapping `.gsum .st[data-state] .dot` / `.pop .pr[data-state] .dot` already paints at `style.css:4467-4505` for the same `SummaryState` values (`sessions/sections.ts:210`, rendered via `railsections.ts:127` and `grouppopover.ts:25`). The two copies already disagree on `ended`: `transparent` with a `--fg-muted` border at 6561, against `--line-control` fill at 4501. Conventions § Design, "One owner per concept" / "Reuse before add". What a fix must make true: the state-to-dot-colour mapping is declared once and shared by the group summary, the popover, the tab dots and the chips, or Decisions states why the tab dot's `ended` must look different.
   id: web/src/style.css:.tdot:second state-dot palette | confidence: 80

--- maintainability Minor ---
3. **[web-impl]** `web/src/render/tilestabs.ts:72` writes `if (key !== "all")` where `sessions/livetabs.ts` exports `ALL_TAB = "all"`, which this file's own model (`TileTab.key`) comes from. That makes two spellings of the All-tab key. Conventions § Design, "One owner per concept". What a fix must make true: the drop-zone exclusion reads the key from its one owner, or the model says whether a tab is a drop target.
   id: web/src/render/tilestabs.ts:buildTabNode:literal all key | confidence: 90

--- maintainability Minor ---
4. **[web-impl]** `web/src/sessions/live.ts` grid helpers overlap. `resizeGrid([], members, limit)` (`:35`) computes exactly `fillGrid(members, limit)` (`:19`), and `dropEndedFromGrid` (`:30`) is `pruneGrid` (`:25`) with an `alive` filter added. `bringIn` returns `{ grid, replaced }` (`:50-66`), but its only production caller (`features/tiles.ts` `bringOnScreen`) reads only `.grid`: `rg -n "\.replaced" web/src --glob '!*.test.ts'` → nothing. What a fix must make true: each grid operation is written once (fill as resize from empty, the ended drop as a prune over alive members), and `bringIn` returns only what a caller uses.
   id: web/src/sessions/live.ts:resizeGrid:overlapping grid helpers | confidence: 75

--- maintainability Minor ---
5. **[web-impl]** `web/src/style.css:6683-6690`: `.chip .tdot[data-state=…]` lists all seven states only to set `flex: none`, which the base `.tdot` rule at `style.css:6528` already sets for every state. The rule changes nothing. What a fix must make true: the dead rule is gone.
   id: web/src/style.css:.chip .tdot:dead flex rule | confidence: 90

--- maintainability Minor ---
7. **[web-impl]** Module names and homes were picked to satisfy ownership globs rather than to describe their contents (web-impl Decisions: "names are not otherwise ideal"). `sessions/livehidden.ts` is the rail-wide and Tiles-wide hide-ended filter and has nothing to do with `live.ts`'s grid math. `features/tileshideended.ts` is imported by `rail.ts:32` and `groups.ts:49` as well as tiles. `sessions/livetabs.ts`/`liveview.ts` have one controller caller (`features/tiles.ts`), which `features/CLAUDE.md` ("a pure decision with one controller caller lives beside it … `<owner><concern>.ts`") and conventions § Composition roots place in `features/`. A newcomer looking for the hide-ended rule will not find it by name. What a fix must make true: each module's path says what it holds. Where that moves a file, the owning spec's `web:` glob moves with it, which is doc-reconcile's half (`doc-delta:` already raised).
   id: web/src/sessions/livehidden.ts:module:named for glob | confidence: 65

--- maintainability Minor ---
8. **[web-impl]** `web/src/features/groups.ts` is 528 lines, up from 507 on main (size log `filelen`), and Decisions gives no reason for adding to a file already over 500. Conventions § Design, "Size is read, not obeyed … fine with a reason in Decisions". What a fix must make true: a reason that holds, or a real restructure. Never a split made only to silence the warning.
   id: web/src/features/groups.ts:file:size warning unexplained | confidence: 90

--- maintainability Minor ---
10. **[web-impl]** Three new modules have no `design:` line giving their shape, what they reuse or what they match: `sessions/livetabs.ts`, `sessions/livehidden.ts`, `features/tileshideended.ts`. They appear only in the ownership/naming bullet. Conventions § Design: "reported in its log's `## Decisions` as a `design:` line per new type, module or seam". For `livehidden.ts` the line should show the `rg` against `sessions/sections.ts`'s existing `RailFilter`/`filterHides`, the rail's other visibility filter. What a fix must make true: each new module has a `design:` line.
   id: plans/grouped-tile-view/web-implementation.md:Decisions:missing design lines | confidence: 85

