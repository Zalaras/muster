# Maintainability review: Grouped tile view

**Plan**: grouped-tile-view
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 35341 words (budget 30000)
**Scope**: 36 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/server/CLAUDE.md | — (generated trailer) | n/a | — | pass |
| internal/server/prefs.go | notifyprefs.go (rg), the file's own `prefsFields` table | yes (RawMessage choice) | — | Minor 1 |
| internal/server/renderfix.go | renderfix_scenarios_groups.go, renderfix_scenarios_focus.go | yes (`repoTickOnly`) | filelen 557, no reason | Minor 9 |
| internal/server/renderfix_scenarios_focus.go | renderfix_scenarios_groups.go | no (small extraction) | — | pass |
| internal/server/renderfix_scenarios_tilegroups.go | renderfix_scenarios_groups.go, renderfix_scenarios_tiles.go | yes | — | Minor 2 |
| web/src/app.ts | — | n/a | — | pass |
| web/src/features/CLAUDE.md | — (generated trailer + owns line) | n/a | — | pass |
| web/src/features/diff.ts | surfaces.ts, reader.ts (`visibleIds` callers), sessions/live.ts | yes | — | Major 2 |
| web/src/features/focus.ts | groups.ts, rail.ts | yes (`bringOnScreen`) | — | Major 4 |
| web/src/features/groups.ts | rail.ts, groupsselect.ts, groupsdialogs.ts | partial | filelen 528 (was 507), no reason | Major 4, Minor 8 |
| web/src/features/groupscopy.ts | groupsdialogs.ts | n/a | — | pass |
| web/src/features/groupsdialogs.ts | groups.ts | n/a | — | pass |
| web/src/features/groupsselect.ts | groups.ts | n/a | — | pass |
| web/src/features/launch.ts | — (4 lines removed) | n/a | filelen 846, shrank on this branch | note |
| web/src/features/notes.ts | notespanelstate.ts, tiles.ts | yes | — | pass |
| web/src/features/notify.ts | — | n/a | — | pass |
| web/src/features/rail.ts | groups.ts, groupscopy.ts | partial | — | Major 4 |
| web/src/features/settings.ts | render/settings.ts | n/a | — | pass |
| web/src/features/tiles.ts | views.ts, focus.ts, main@tiles.ts | yes | filelen 515, reason holds | note |
| web/src/features/tileshideended.ts | groupscopy.ts, effort.ts | no | — | Minor 7, Minor 10 |
| web/src/features/views.ts | tiles.ts | n/a | — | pass |
| web/src/main.ts | — (composition root; one-line deps only) | n/a | — | pass |
| web/src/protocol/prefs.ts | notifyprefs.ts | n/a | — | pass |
| web/src/protocol/testfixtures.ts | wirefixtures.ts | n/a | — | Minor 6 |
| web/src/render/CLAUDE.md | — (generated trailer) | n/a | — | pass |
| web/src/render/masthead.ts | — (removal only) | n/a | — | pass |
| web/src/render/sessions.ts | — (removal only) | n/a | — | pass |
| web/src/render/settings.ts | the file's theme/railActivity radio loops | n/a | — | pass |
| web/src/render/tiles.ts | mainhead.ts, effortstrip.ts, sessions/effort.ts | no (for `writeModel`/`writeEffort`) | — | Major 1 |
| web/src/render/tilestabs.ts | railsections.ts, keyedreorder.ts | yes | — | Minor 3 |
| web/src/sessions/CLAUDE.md | — (generated trailer) | n/a | — | pass |
| web/src/sessions/live.ts | sections.ts, sort.ts | no | — | Minor 4 |
| web/src/sessions/livehidden.ts | sections.ts (`filterHides`) | no | — | Major 4, Minor 7, Minor 10 |
| web/src/sessions/livetabs.ts | sections.ts | no | — | Major 3, Minor 10 |
| web/src/sessions/liveview.ts | sections.ts (`buildSections`) | yes | — | Major 3 |
| web/src/style.css | `.gsum`/`.pop` dot rules, `.thead` rules | yes (container query) | — | Major 5, Minor 5 |

## Issues

### Critical

None.

### Major

1. **[web-impl]** The tile header's model readout is a line-for-line second copy of the Focus header's. `web/src/render/tiles.ts:71` `writeEffort(btn, effort: EffortReadout)` repeats `web/src/render/mainhead.ts:64` `writeEffort(modelEl, effort: MainheadMeta["effort"])` (same `.eff` lookup, remove-on-null, `"eff warn"` class and text write), and the text-node branch inside `tiles.ts:84` `writeModel` repeats `mainhead.ts:55` `writeModelText(modelEl, model)`. `rg -n "effort.brackets === null|eff warn" web/src` → `render/mainhead.ts:66,72` and `render/tiles.ts:73,79`, nowhere else. Conventions § Design, "Reuse before add … never copied". In the same function, `tiles.ts:97` `warningText(session)` calls `effortStripParts` again and joins the parts into the hover text, although `meta.effort.strip` (from `sessions/effort.ts:58`) already holds those parts. That puts text composition inside `render/`, which conventions § Composition roots puts in a view-model ("render/ holds the DOM half only, taking the already-computed value"). What a fix must make true: one render helper writes a model-plus-effort readout for both hosts, and the hover string is built once outside `render/` from the readout the builder already has.
   id: web/src/render/tiles.ts:writeEffort:duplicates mainhead writer | confidence: 95

2. **[web-impl]** `web/src/features/diff.ts:69` `polledIds()` re-derives `visibleIds` (`web/src/sessions/live.ts:10`). Both return `[focusedId]` or `[]` in Focus and the on-screen tiles otherwise, and `polledIds` adds only the `document.hidden` check. `rg -n "visibleIds" web/src --glob '!*.test.ts'` → `features/surfaces.ts:26`, `features/reader.ts:44`, `sessions/live.ts:10`. diff is now a third controller asking "which ids does the current view show". The other two ask `sessions/`, but diff answers it again inline, so a change to the rule (a third view, say) has to be made twice. Conventions § Design, "One owner per concept". What a fix must make true: diff reaches its polled ids through `visibleIds`, with the hidden-document check layered on top.
   id: web/src/features/diff.ts:polledIds:reimplements visibleIds | confidence: 92

3. **[web-impl]** The "which tab is chosen" rule has two implementations. `web/src/sessions/livetabs.ts:70` `resolveChosenTab(stored, tabs)` returns `stored` when a tab has that key, otherwise `ALL_TAB`. `web/src/sessions/liveview.ts:40` `chosenTab(input, tabs)` makes the same test and adds the `reset` flag. `rg -n "resolveChosenTab" web/src` → `sessions/livetabs.ts:70` and `sessions/livetabs.test.ts:9,126,134` only: production never calls it, so a unit test guards code the app does not run, and the code the app does run is a separate copy. Conventions § Design, "Reuse before add" and "One owner per concept". What a fix must make true: one function decides the chosen tab and the other path calls it, so the tested rule is the shipped rule.
   id: web/src/sessions/livetabs.ts:resolveChosenTab:second chosen-tab rule | confidence: 90

4. **[web-impl]** The hidden-ended set has no single owner. web-impl's Decisions says "`orderRail`/`sections` as the single hidden-ended reach (`groups.sections` filters …)", but the code decides it in seven places, with two different kept ids:
   `rg -n "withoutHiddenEnded|hiddenEndedCount|isHiddenEnded" web/src --glob '!*.test.ts' --glob '!livehidden.ts'` →
   `features/groups.ts:162` (sections, keeps `focusedId`), `groups.ts:209` (select pruning, keeps `focusedId`), `groups.ts:391` (rail ⋯ count, keeps `focusedId`), `features/rail.ts:217` (rail count, keeps `focusedId`), `features/focus.ts:224` (chords in Tiles, keeps `null`), `features/tiles.ts` actions handler (Tiles ⋯ count, keeps `null`), `sessions/liveview.ts:73,82` (keeps `null`). `groups.ts:389-391` also re-implements `hiddenEndedCount` inline (`app.store.values().filter((s) => isHiddenEnded(…)).length`) beside the helper it imports. So the same "N hidden" hint in the rail ⋯ menu and the Tiles ⋯ menu is computed with different keep rules. Conventions § Design, "One owner per concept … Two places that must agree will not". The design line's "single reach" claim does not match the code. What a fix must make true: one place answers "which sessions are hidden now, and which one is kept", every consumer asks it, and the inline count at `groups.ts:389` goes.
   id: web/src/features/groups.ts:sections:hidden-ended rule scattered | confidence: 85

5. **[web-impl]** `web/src/style.css:6528-6563` adds a `.tdot[data-state=…]` colour per `SummaryState`. That is a second copy of the mapping `.gsum .st[data-state] .dot` / `.pop .pr[data-state] .dot` already paints at `style.css:4467-4505` for the same `SummaryState` values (`sessions/sections.ts:210`, rendered via `railsections.ts:127` and `grouppopover.ts:25`). The two copies already disagree on `ended`: `transparent` with a `--fg-muted` border at 6561, against `--line-control` fill at 4501. Conventions § Design, "One owner per concept" / "Reuse before add". What a fix must make true: the state-to-dot-colour mapping is declared once and shared by the group summary, the popover, the tab dots and the chips, or Decisions states why the tab dot's `ended` must look different.
   id: web/src/style.css:.tdot:second state-dot palette | confidence: 80

### Minor

1. **[daemon-impl]** `internal/server/prefs.go:325-337`: `hideEnded` is validated outside the `prefsFields` validate-then-apply table and then appended to it with a placeholder `valid: func() bool { return true }` and no `msg`. Every other field (`prefs.go:265-312`) keeps `present`/`valid`/`msg`/`apply` together in the table, and the table's slice order is documented as deciding which error a multi-field-invalid request reports. hideEnded's error now jumps ahead of all of them. The JSON-`null` test is also written twice, in `parseJSONBool` (`prefs.go:202`) and again inline at `prefs.go:326`. Decisions' "appended a closure entry" describes the append but gives no reason for skipping the table's validation. What a fix must make true: hideEnded's presence, validity, message and apply live in one table entry like its siblings, or Decisions states why it cannot.
   id: internal/server/prefs.go:handlePutPrefs:hideEnded bypasses table | confidence: 85

2. **[daemon-impl]** `internal/server/renderfix_scenarios_tilegroups.go:59`: `groupMembers(ctx, live, ended []string)` looks generic but branches on the literal title `"alpha-work"` to choose `workingSession` over `idleSession`. A second caller passing other titles would silently get idle sessions only. The sibling builders `bravoMembers`/`charlieMembers` in the same file name each member's state explicitly. What a fix must make true: the state each member is driven to is visible at the call site, not keyed on one title inside the helper.
   id: internal/server/renderfix_scenarios_tilegroups.go:groupMembers:title-keyed branch | confidence: 75

3. **[web-impl]** `web/src/render/tilestabs.ts:72` writes `if (key !== "all")` where `sessions/livetabs.ts` exports `ALL_TAB = "all"`, which this file's own model (`TileTab.key`) comes from. That makes two spellings of the All-tab key. Conventions § Design, "One owner per concept". What a fix must make true: the drop-zone exclusion reads the key from its one owner, or the model says whether a tab is a drop target.
   id: web/src/render/tilestabs.ts:buildTabNode:literal all key | confidence: 90

4. **[web-impl]** `web/src/sessions/live.ts` grid helpers overlap. `resizeGrid([], members, limit)` (`:35`) computes exactly `fillGrid(members, limit)` (`:19`), and `dropEndedFromGrid` (`:30`) is `pruneGrid` (`:25`) with an `alive` filter added. `bringIn` returns `{ grid, replaced }` (`:50-66`), but its only production caller (`features/tiles.ts` `bringOnScreen`) reads only `.grid`: `rg -n "\.replaced" web/src --glob '!*.test.ts'` → nothing. What a fix must make true: each grid operation is written once (fill as resize from empty, the ended drop as a prune over alive members), and `bringIn` returns only what a caller uses.
   id: web/src/sessions/live.ts:resizeGrid:overlapping grid helpers | confidence: 75

5. **[web-impl]** `web/src/style.css:6683-6690`: `.chip .tdot[data-state=…]` lists all seven states only to set `flex: none`, which the base `.tdot` rule at `style.css:6528` already sets for every state. The rule changes nothing. What a fix must make true: the dead rule is gone.
   id: web/src/style.css:.chip .tdot:dead flex rule | confidence: 90

6. **[web-tests]** `web/src/protocol/testfixtures.ts:13` exports a second `validSnapshot` that spreads `wirefixtures.ts`'s `validSnapshot` and patches `prefs.hideEnded` onto it. `wirefixtures.ts:1-4` states it holds "One copy, so a new required key is added here once". Two exports with the same name now carry different shapes depending on the import path (`messages.test.ts` imports from wirefixtures, `theme.test.ts`/`notifyprefs.test.ts` from testfixtures). What a fix must make true: the new prefs key is added once, in wirefixtures' `validSnapshot`, and only one `validSnapshot` exists.
   id: web/src/protocol/testfixtures.ts:validSnapshot:shadow wire fixture | confidence: 85

7. **[web-impl]** Module names and homes were picked to satisfy ownership globs rather than to describe their contents (web-impl Decisions: "names are not otherwise ideal"). `sessions/livehidden.ts` is the rail-wide and Tiles-wide hide-ended filter and has nothing to do with `live.ts`'s grid math. `features/tileshideended.ts` is imported by `rail.ts:32` and `groups.ts:49` as well as tiles. `sessions/livetabs.ts`/`liveview.ts` have one controller caller (`features/tiles.ts`), which `features/CLAUDE.md` ("a pure decision with one controller caller lives beside it … `<owner><concern>.ts`") and conventions § Composition roots place in `features/`. A newcomer looking for the hide-ended rule will not find it by name. What a fix must make true: each module's path says what it holds. Where that moves a file, the owning spec's `web:` glob moves with it, which is doc-reconcile's half (`doc-delta:` already raised).
   id: web/src/sessions/livehidden.ts:module:named for glob | confidence: 65

8. **[web-impl]** `web/src/features/groups.ts` is 528 lines, up from 507 on main (size log `filelen`), and Decisions gives no reason for adding to a file already over 500. Conventions § Design, "Size is read, not obeyed … fine with a reason in Decisions". What a fix must make true: a reason that holds, or a real restructure. Never a split made only to silence the warning.
   id: web/src/features/groups.ts:file:size warning unexplained | confidence: 90

9. **[daemon-impl]** `internal/server/renderfix.go` is 557 lines, up from 550 on main (size log `filelen`), and daemon-impl's Decisions gives no reason for the growth. Same citation and same fix as Minor 8.
   id: internal/server/renderfix.go:file:size warning unexplained | confidence: 85

10. **[web-impl]** Three new modules have no `design:` line giving their shape, what they reuse or what they match: `sessions/livetabs.ts`, `sessions/livehidden.ts`, `features/tileshideended.ts`. They appear only in the ownership/naming bullet. Conventions § Design: "reported in its log's `## Decisions` as a `design:` line per new type, module or seam". For `livehidden.ts` the line should show the `rg` against `sessions/sections.ts`'s existing `RailFilter`/`filterHides`, the rail's other visibility filter. What a fix must make true: each new module has a `design:` line.
   id: plans/grouped-tile-view/web-implementation.md:Decisions:missing design lines | confidence: 85

### Notes

1. **[note]** `features/tiles.ts` is 515 lines. The stated reason (one controller whose `grids`/`chosen`/`active`/`maximised` state a split would scatter, with the pure and DOM halves already moved out to `liveview.ts`/`tilestabs.ts`) holds for the tab, grid and chip half. The tile-body mounting block (`newTile` … `renderBody`, about 110 lines) touches none of that state and is the natural seam if the file grows again.
2. **[note]** `features/launch.ts` (846) carries a `filelen` hit, but this branch only removed 4 lines from it.
3. **[note]** Shared state in `features/tiles.ts` (`grids`, `chosen`, `active`, `maximised`) is written from render phase 5 (`derive`) and from click, key and launch handlers (`bringOnScreen`, `activate`, `reorder`, `changeTab`, the `prefs` listener). All of these run on the one JS thread, and none is reachable from inside a render pass, so I found no interleaving.
4. **[note]** Composition roots: `main.ts`'s additions are dependency arguments and thunks only. `prefs.go`'s handler still decodes, validates and delegates to `applyAndPersist`. No layer crossing found.
5. **[note]** For review-work's DIAG row: `kb:diagram/web-components` gives `sessions/` 17 modules, `render/` 55 and `features/` 64, and says DOM-free helpers are "each owned by one controller". This branch adds `livehidden`/`livetabs`/`liveview`, `tilestabs` and `tileshideended`, the last shared by three controllers.
6. **[note]** `render/tilestabs.ts` `buildChip`'s click handler reads `ended` back from the element's `classList` rather than from the model that wrote it. It works, but the DOM is acting as the store for that bit.
7. **[note]** `tilestabs.ts` `renderTabs`/`renderRow` each hand-roll the keyed-map reconcile loop (build if missing, write, collect, remove stale, `reconcileKeyedOrder`). That matches `railsections.ts:428`, `render/sessions.ts:401` and `terminalspanel.ts:177`, so it is the codebase's pattern, not a new divergence. A shared helper would be its own cleanup.
8. **[note]** Trailing boolean flags are accumulating on close paths: `diff.ts` `close(id, restoreFocus = true)` and `notes.ts` `close(returnFocus, refocusGlyph = true)`. At their call sites the meaning of `close(false)` or `close(false, app.state.view === "focus")` depends on position.
9. **[note]** `GroupsHandle` now has two "new group" entry points: `newGroup()` (the rail's pending section) and `promptNewGroup()` (a dialog, used by the Tiles `+`). Whether both should exist is a product question, not a shape one.
