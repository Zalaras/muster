# Web Implementation: Grouped Tiles view

**Plan**: grouped-tile-view
**Mode**: initial
**Pack**: kb: pack 62595 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/src/protocol/prefs.ts`, `web/src/app.ts` | edited | REQ-21 client side: `hideEnded` decoded (default false, via `parseDefaulted`), `AppState.hideEnded`; `isDensity` exported for Settings. |
| `web/src/sessions/live.ts` | rewritten | REQ-2/16: pure per-tab grid ops (`fillGrid`, `pruneGrid`, `dropEndedFromGrid`, `resizeGrid`, `bringIn`, `resolveActive`) plus kept `densityCount`, `visibleIds`, `moveTile`; the top-N `initialLive`/`promote`/`applyDensity` are gone. |
| `web/src/sessions/livetabs.ts` | created | REQ-1/17/22/28: tab list, tab membership, bring-on-screen tab choice, inbox set and label, stored-tab resolve. |
| `web/src/sessions/liveview.ts` | created | One derivation of what a Tiles pass shows (tabs, chosen tab, settled grid, displayed ids, chips, hidden count, inbox, empty-tab flag). |
| `web/src/sessions/livehidden.ts` | created | REQ-30: the one hidden-ended filter and counts. |
| `web/src/features/tiles.ts` | rewritten | Tabs, per-tab grids, bring-on-screen, active/maximised tile, drag onto tab, inbox and Tiles ⋯ menus, tile chrome wiring, diff viewer in tile. |
| `web/src/features/tileshideended.ts` | created | The one Hide/Show ended menu item and reveal action, shared by the rail ⋯ and the Tiles ⋯ (REQ-18/19). |
| `web/src/render/tiles.ts` | rewritten | REQ-23-26: two-line header, footer with diff chip; footer action row and strip removed. |
| `web/src/render/tilestabs.ts` | created | Tab bar, inbox text, off-screen row, reveal line, empty-tab message (keyed, reused nodes). |
| `web/src/features/diff.ts` | edited | REQ-13/26: polls every on-screen tile, `chipFor`/`toggle`, Escape closes the open viewer in Tiles; chip toggle does not move focus. |
| `web/src/features/notes.ts` | edited | REQ-12: panel anchors under a tile glyph (`toggleFromTile`), the active tile plays the focused session's part, panel closes when its tile leaves. |
| `web/src/features/groups.ts`, `groupsselect.ts`, `groupsdialogs.ts`, `groupscopy.ts` | edited | REQ-18/30/11: hidden-ended filter in `sections`, rail ⋯ item, selection pruning, `promptNewGroup` (dialog titled `New group`). |
| `web/src/features/rail.ts` | edited | REQ-19/30: adopts `hideEnded`, `n of m` count, foot reveal line. |
| `web/src/features/focus.ts`, `main.ts` | edited | `bringOnScreen` replaces `promoteTile`; chords in Tiles skip hidden ended; wiring. |
| `web/src/features/views.ts`, `render/masthead.ts` | edited | REQ-29: density buttons removed. |
| `web/src/features/settings.ts`, `render/settings.ts`, `web/index.html` | edited | REQ-16: `Tiles` fieldset with `2×2`/`3×2` radios, checked from the echo; tab bar, off-screen row, rail reveal, tile template. |
| `web/src/features/notify.ts` | edited | REQ-32: stack anchored below `#tile-bar`. |
| `web/src/style.css` | edited | Tab bar, chips, reveal, two-line header, count-based grid shapes; toolbar, strip and footer-action rules removed. |
| `docs/design/ux-flows.md`, `docs/design/design-system.md` | edited | V5: no longer describe the strip, density toolbar or footer action row. |

## Decisions

- Testable UI table: every row honoured. `Tile model` is a `<button>` whose text is the model then `(effort)`; `Tile group control` text is `<group> ▾` (caret outside `aria-hidden` so the name carries it); `New group` is a `+` button named by `aria-label`; the inbox is a button named by its text and stays enabled when empty (pressing it does nothing) because the authored focus test focuses it.
- REQ-2 reading: a tab's grid fills when it holds nothing (first visit, or emptied by the developer) and on a raised limit; a session that newly arrives in a visited tab (another window, Move to) is a chip, never a new tile.
- REQ-27 reveal count: `N` counts the chosen tab's hidden ended sessions that are not in its grid; the rail's counts all hidden.
- REQ-15: the tile readout no longer carries a `title`; the location panel (`createLocationPanel`, as Focus) is attached per tile.
- Note panel close from the glyph in Tiles does not move keyboard focus to the terminal (the clicked glyph keeps it); Escape and the Close button still return it to the terminal (Focus behaviour unchanged).
- A note panel dropped because its tile is no longer active does not refocus a glyph in Tiles (refocusing the old tile's glyph re-activated it through `focusin`).
- Tab bar keys: tabs are plain buttons with `role="tab"`; no arrow-key roving (no spec asks for it).
- Gate caveat: `npm run build` (tsc) fails on test files only, see Handoff; the bundle was built with `npx vite build` for the smoke run.
- Size warning kept: `features/tiles.ts` is 527 lines (threshold 500); it is the one controller for tabs, grids, chips, menus and tile chrome, split already into `liveview.ts` (pure), `tilestabs.ts` (DOM) and `tileshideended.ts`; a further split would only scatter its shared state (`grids`, `chosen`, `active`, `maximised`).
- Plan hint taken: `orderRail`/`sections` as the single hidden-ended reach (`groups.sections` filters, which reaches rail, chords in Focus, Select All and default focus). Dropped: the prototype's `#ws-bar` host and its `maximised`/`beforeMax` state (a maximised grid is just `displayed = [id]`, so restore needs no saved copy).
- Pure modules landed under `sessions/live*.ts` (owned by the lifecycle spec glob `web/src/sessions/live*.ts`) and `features/tileshideended.ts` (tiles glob) so `make check-kb` ownership passes; names are not otherwise ideal.

design: `sessions/liveview.ts` is one pure `deriveTilesView` over (sessions, groups, prefs, per-window choices) — the shape of `sessions/sections.ts`'s `buildSections`; `rg -n "deriveTilesView|buildTabs" web/src` found nothing earlier. State owner: `features/tiles.ts` holds `grids`, `chosen`, `active`, `maximised`; render phase 5 recomputes and stores the grid, `renderView` (phase 10) only draws, so `liveIds` is current when `surfaces` diffs in phase 7.
design: `render/tilestabs.ts` takes `render/railsections.ts`'s shape (keyed nodes in a Map, written only on change, `reconcileKeyedOrder` for position); precedent grep: `rg -n "reconcileKeyedOrder" web/src` → rail, strip, grid.
design: drag onto a tab extends `installDragReorder` (existing `dropZoneSelector`/`onDropZone`, as the rail's group drop) on `#view-tiles` rather than a second drag module; the one install handles tile-on-tile and tile-on-tab.
design: bring-on-screen is one function `bringOnScreen` used by chip, inbox, chords (`focus.bringForward`) and launch; `focus.ts` keeps the one owner of "bring a session forward".
design: the note panel anchors through `deps.tiles.noteGlyph(id)` (structural dep) instead of a second panel instance; `notes.ts` `anchorFor`/`currentId` are the only places that know Focus from Tiles.
design: `features/diff.ts` keeps one `viewers` map for both hosts; Tiles reads `chipFor`/`viewerRoot`; the tile is a host exactly as the mainhead is (`mounted` on a fresh mount).
design: the tile footer's diff chip reuses `diffButtonText`/`diffButtonTitle` through `chipFor`; the `.diffbtn` CSS is shared with the size row.

doc-delta: **tiles** `ux-flows §3.7` reworded in this work; the plan's Doc Delta stands. Added by what shipped: an inbox entry that is a needs-input/failed session shows its state word as the item hint; a tab's empty message carries a one-line hint on adding sessions.
doc-delta: file ownership: `web/src/sessions/livetabs.ts`, `liveview.ts`, `livehidden.ts` are covered only by the lifecycle glob `web/src/sessions/live*.ts`; the tiles spec's `web:` list may want them added.

## Handoff

**Build status**: `npx tsc --noEmit` and `npm run build` fail on sanctioned test files only: `src/features/diff.test.ts` (`DiffDeps.onScreen` required), `src/render/masthead.test.ts` (`renderDensityControl` removed), `src/render/settings.test.ts` (`densityRadios`, `onChooseDensity`, `setChecked` takes density), `src/render/tiles.test.ts` (`renderStrip`/`actsEl` gone, `updateTile`/`buildTile` take a `TileChromeContext`), `src/sessions/live.test.ts` (`initialLive`/`promote`/`applyDensity` replaced). `npm run -s lint` is clean; `npx vite build` exits 0; `make contrast` 0 failures; X1/X2 greps return nothing. `make check-kb` has one problem that is not web's: `internal/server/renderfix_scenarios_tilegroups.go:13` names `web/render/tiles-groups.spec.ts`, which does not exist yet.
**E2E smoke** (built with `npx vite build` + `make build`): `tiles-tabs.spec.ts` + `tiles-controls.spec.ts` + `hide-ended.spec.ts` + `tiles.spec.ts` + `tiles-launch.spec.ts` + `views.spec.ts` + `shell.spec.ts` + `shortcuts.spec.ts` after the last fixes: the three new specs 25 passed; the others pass except the locator defects below. `shortcuts.spec.ts:58` failed once and passed 3 of 3 on repeat (ingest is asynchronous: the key can beat the needs-input state).
Vitest failures from the shape change, for web-tests: `src/protocol/{messages,prefs,theme,update}.test.ts` (prefs now carry `hideEnded`; whole-object expectations), plus the five type-failing files above (diff.test.ts also has `does not poll in the grid view`, now false: Tiles polls every on-screen tile).

Spec locator defects for validate mode (the plan mandates the accessible name `Tiles actions`, so a non-exact `getByRole("button", { name: "Tiles" })` now matches two buttons): `views.spec.ts:30,33,43,89,149`; `tiles.spec.ts:290-291`; `diff.spec.ts:620,652`; `groups-focus.spec.ts:194`; `notes.spec.ts:1107`; `rename.spec.ts:169,228,296,378,426,474,541`; likely more in other specs using `{ name: "Tiles" }` without `exact: true`.
Old header expectations contradicted by the plan (REQ-15/24): `added-dirs.spec.ts:150` (tile readout `repo / branch` with no `+2`), `card-location.spec.ts:222` (` / ` separator) and `:346` (hover as `title` on `.thead .wh`; now the location panel).
`hide-ended.spec.ts` uses `getByText(/^N ended hidden/)`, which counts hidden copies; it passes because only one copy holds text at a time (the rail's line is written only in Focus, the row's cleared outside Tiles).
Questions I would have asked: whether an arrow-key roving tab bar is wanted; whether a session that arrives in a visited tab with a free slot should fill it (implemented as a chip).

## Fix Attempt 1 (pre-review fix)

**Failures addressed**: `tiles-groups.spec.ts:386` (3x2 at 1100 px) and `terminals.spec.ts:42` (`.thead` overflow at 1280 px): the tile header's fixed-size items (dot, note, `.tm`, 216 px `.tcluster`) plus the 2rem name floor exceed a narrow tile.
**Changes made**: `web/src/style.css` — `.thead` is an inline-size container; below 460 px of header width `.tl1` wraps and `.tcluster` takes `margin-left: auto`, so the switch, ⤢ and ⋯ drop to a second line inside the tile.
**Paths closed**: every `.thead` consumer is the tile template only (`rg tl1|tcluster web/src web/index.html`: index.html tile template, tiles.ts); 2x2 and 3x2 from 1440 up stay above 460 and do not wrap. 3x2 below, and any narrower tile, wrap.
**Evidence**: `npx playwright test -c playwright.render.config.ts` tiles-groups + terminals: 36 passed, 1 skipped; full render suite 628 passed, 1 skipped; `tsc --noEmit` and `npm run build` exit 0; `make contrast` 0 failures.
**Decisions**: design: wrap over hiding `.ctxinfo` so no information drops; no precedent for container queries on `.thead` (`rg container-type` finds only two unrelated panels).

## Fix Attempt 2 (review cycle 1)

**Failures addressed**: the 18 cycle-1 `[web-impl]` issues plus the two settled decision items (kb:adr/tiles-emptied-grid-stays-empty, kb:adr/tiles-empty-grid-points-at-chips).
**Changes made**:
- notes: `features/notes.ts` `pressGlyph(id)` closes by the same glyph through `closeByUser()` for Focus and Tiles alike (`close(true)` → `focusSelected`, glyph when no terminal shows); the `returnFocus` parameter is gone. Switching to another tile's glyph keeps `close(false)`. Paths: Focus glyph, tile glyph, ⌥ chord none other call `pressGlyph`.
- docs: `docs/diagrams/web-components.md` counts and effort wiring (features 71, sessions 20, render 58, protocol 15, api 16, 34 DOM-free helpers by subtraction from 71 − 24 − 1 − 9 − 3, effort wired by focus and tiles); `web/index.html` Settings hint reads "rail card"; `render/CLAUDE.md` Owns line names the tab bar and off-screen row (`tilestabs.ts`) and `keyedreorder` consumers.
- Tiles ⋯ count (`features/tiles.ts`): counts store sessions not in the chosen grid, with `keepIdFor(app.state)`.
- chip dot (`render/tilestabs.ts`): `title` = state word, `aria-hidden`.
- title squeeze (`style.css`): `.thead .nm` `flex: 0 1 auto; min-width: 6rem`; `.thead .wh` `flex: 0 1000 auto; min-width: 8ch`; the wrap container query moved from 460 to 540 px because the two floors overflow a 508 px header by 20 px.
- chords (`features/focus.ts` `displayedOrder`): `visibleCards(groups.sections, groups.filter)` in both views.
- `render/mainhead.ts` exports `writeModelReadout`, `render/tiles.ts` uses it; `EffortReadout.hover` (built in `sessions/effort.ts`) is the tile model's `title`.
- `features/diff.ts` `polledIds` is `document.hidden` check over `visibleIds`.
- chosen tab: `liveview.ts` calls `livetabs.resolveChosenTab`; reset = `key !== chosen && snapshotSeen`.
- hidden-ended: `sessions/livehidden.ts` owns `keepIdFor(state)` (Focus keeps the focused id, Tiles keeps none); rail, groups (sections, select pruning, ⋯ count via `hiddenEndedCount`), tiles and liveview all pass it. module names unchanged (see Handoff).
- state dots: `.tdot[data-state]` joins the `.gsum`/`.pop` rules (one palette); the chip's dead `flex` rule is gone.
- `render/tilestabs.ts` reads `ALL_TAB`; `sessions/live.ts`: `fillGrid` = `resizeGrid([], …)`, `dropEndedFromGrid` = `pruneGrid` over alive members, `bringIn` returns `number[]`.
- decision 1: `liveview.settleGrid` fills only when no grid is held for the tab; a held grid is pruned and resized (fill only on a raised limit). `features/tiles.ts` `derive` stores a grid only while the tab has a tile or a chip, so a pre-snapshot empty render does not count as a visit.
- decision 2: `TilesView.tabEmpty` → `gridEmpty` (grid empty); `renderEmpty(tab, hasChips)` writes `Nothing on screen in <tab> — click a chip below` with chips, else `No sessions in <tab> yet` plus the add hint.
**Decisions**:
- design: `sessions/livehidden.ts` — pure filter beside `sessions/sections.ts`'s `RailFilter`/`filterHides` (`rg -n "filterHides|RailFilter" web/src/sessions` → sections.ts only; that filter hides by group/state chip, this one by ended-ness under a pref, so no merge); one `keepIdFor` answers the kept id for every consumer. The name is still the glob-driven one: the pre-commit `kb check` refuses a module no spec glob owns, and spec frontmatter is not mine to edit, so the rename the review asked for is proposed in Handoff, not done.
- design: `features/tileshideended.ts` — the Hide ended menu entry and reveal call; shared by tiles, rail and groups; same rename proposal. Imports `api/prefs` and `render/menu` types only.
- design: `sessions/livetabs.ts` — tab keys, membership, dots, inbox and empty texts as pure functions; stays in `sessions/` because `render/tilestabs.ts` imports its model and texts (render may reach `sessions/`, never `features/`). `sessions/liveview.ts` — `deriveTilesView`, pure; shaped like `buildSections`; one controller caller but it is the Tiles analogue of `sections.ts`, so it sits with its sibling derivations rather than in `features/`.
- design: ended tab dot stays hollow (`transparent` with a `--fg-muted` border) while the shared palette gives the summary and popover dots `--line-control`: REQ-22 and R1 require hollow-when-ended on tab dots.
- design: `groups.ts` 528 → 532 lines (size warning kept): it already owns the rail's per-window state and ⋯ menu, and the hide-ended count belongs in that menu beside the item; the added lines are the `keepIdFor`/`hiddenEndedCount` import, replacing the inline filter-count. Splitting would move menu code away from its state.
- design: `tiles.ts` 524 lines (warning kept): the controller already owns every Tiles handler; the added lines are the grid-store guard and the ⋯ count.
- deviation: the off-screen chip's state word is hover-only (`title` on an `aria-hidden` dot); the Testable UI row names the chip by its title alone, and a text or aria name on the dot changed the accessible name to `idle tile-5` and failed `shortcuts.spec.ts`/`notes.spec.ts`. → ADR: kb:adr/tiles-chip-state-word-on-hover
- deviation: wrap container query 460 → 540 px so the 6rem title and 8ch readout floors never overflow the header. → ADR: kb:adr/tiles-header-wraps-below-540
- doc-delta: REQ-2 and REQ-28 are amended by the two decisions (an emptied grid stays empty with its chips; empty grid over chips reads `Nothing on screen in <tab> — click a chip below`); the notes Doc Delta "with the same behaviour" now holds (tile glyph close returns focus); the rail's Hide-ended keep rule is now Focus-only (Tiles keeps no id); the proposed renames below would move the owning specs' `web:` globs.
**Evidence**: `npx playwright test -c playwright.render.config.ts`: 639 passed; width measurement at 1600/1280 px before: `df-sess` nm 62/30; after, `charlie-noted` nm 90/90, `charlie-added` 91/91 with the readout `wh` 132 px and cluster inside the tile (tileR 1066, more right 1054); `e2e/tiles-tabs.spec.ts tiles-controls.spec.ts hide-ended.spec.ts shortcuts.spec.ts`: 25 passed, 1 failed (below).

## Handoff (fix attempt 2)

**Build status**: `npx tsc --noEmit` fails on `src/sessions/liveview.test.ts` only (`tabEmpty` → `gridEmpty`); `npx vite build`, Biome lint pass.
**Renames not done (minor issue 7 stays open)**: I renamed `sessions/livehidden.ts` → `hiddenended.ts` and `features/tileshideended.ts` → `hideended.ts` (tests with them), but the pre-commit `kb check` refused the commit (5 ownership problems, spec globs are not mine), so I reverted them. Orchestrator: add the two new paths to the owning specs' `web:` globs, then `git mv` both files and their tests and fix the imports (rail, groups, focus, tiles, liveview, `features/CLAUDE.md` inventory line).
**Test files broken (wave 2)**: `sessions/liveview.test.ts` (`tabEmpty` renamed `gridEmpty`, now true whenever the grid is empty, lines 41, 84, 117, 175; `refills when the held grid emptied out` must now expect an empty grid; a never-visited tab still fills); `sessions/live.test.ts:93-115` (`bringIn` returns `number[]`, no `replaced`); `sessions/effort.test.ts` if it deep-equals `EffortReadout` (new `hover`); render/E2E: chip-in-empty-grid message (`render/tiles-groups.spec.ts` empty-tab cases) now needs the two texts.
**E2E smoke**: 25 passed, 1 failed in `tiles-tabs`, `tiles-controls`, `hide-ended`, `shortcuts`. Spec defect for validate mode: `e2e/tiles-controls.spec.ts:428` (note glyph) clicks the glyph to close the panel and expects focus to stay on the glyph; REQ-12 and the cycle-1 finding require focus to go to the tile's terminal. `e2e/tiles-tabs.spec.ts:569` comment says "rail's displayed order" and now holds.
Questions: none.
- Rename done at the coordinator's request: livehidden → hiddenended and tileshideended → hideended (tests too), imports and the features/CLAUDE.md line fixed, left staged and uncommitted for the orchestrator to commit with the rail spec globs.

## Fix Attempt 3 (review cycle 2)

**Failures addressed**: correctness Major 1 (`tiles.ts:derive` emptied-no-chip grid refills); maintainability Minor 1 (second off-grid hidden count), Minor 2 (visit rule split across controller and pure module), Minor 3 (empty text chosen in `render/`), Minor 4 (`writeModelReadout` in a host module). Commit e4c47bb3.

**Changes made**:
| File | Action | What and Why |
|------|--------|--------------|
| `web/src/sessions/liveview.ts` | edited | `TilesView` gains `store` (grid to remember or null), `hiddenElsewhere`, `emptyNote`; `keepGrid` and `emptyNoteFor` are the pure decisions |
| `web/src/features/tiles.ts` | edited | `derive` stores what `current.store` says; the ⋯ handler reads `current.hiddenElsewhere`; `renderView` passes `current.emptyNote`; unused imports dropped |
| `web/src/render/tilestabs.ts` | edited | `renderEmpty(note)` takes the computed `{text, hint}` |
| `web/src/render/modelreadout.ts` | created | `writeModelReadout` and its two helpers, moved out of `mainhead.ts` |
| `web/src/render/mainhead.ts`, `web/src/render/tiles.ts` | edited | both import from `./modelreadout` |

**Paths enumerated (Major 1, every way a tab's grid can end up empty or unvisited)**:
- Emptied after a visit, chips showing: held grid exists, stored empty, no refill (unchanged behaviour).
- Emptied after a visit, no chips: held grid exists, `keepGrid` now stores it; before, `derive` deleted it and `settleGrid` refilled as a first visit. Closed.
- Never-populated tab with no members: no held grid, no tiles, no chips, so `store` is null; its first member still fills it (drag onto an empty tab keeps working).
- Pre-snapshot empty render: nothing held and no sessions, so `store` is null and no visit is recorded.
- Raised limit: `settleGrid` resizes the held grid, untouched.
- Blast radius: `rg "grids\.(set|delete)" web/src/features/tiles.ts` shows the other writers (`endStay`, `reorder`, `bringOnScreen`) only touch an existing or just-brought grid; none consult the old delete branch. `TilesView` consumers: `features/tiles.ts` only, plus `liveview.test.ts` (adds fields only; `gridEmpty` kept).
- Repro: not re-run as a browser repro; no spec in this wave exercises emptied-no-chips. The 27 plan specs pass (`tiles-tabs`, `tiles-controls`, `hide-ended`: "27 passed (33.7s)"). The case is a pure function now and needs a `liveview.test.ts` unit test (see Handoff).

**Decisions**:
- design: `TilesView.store` — the keep/drop decision for the chosen tab's grid, in `liveview.ts` beside `settleGrid`, which reads the same `input.grids`. Owner of the per-tab grid map stays the controller; it only applies `store`. Precedent: `rg "grids\.(set|delete)" web/src` found only `tiles.ts`; nothing to reuse.
- design: `TilesView.hiddenElsewhere` next to `hidden` — two scopes by design (plan User Flow 5, REQ-18/19): `hidden` counts the chosen tab's off-grid members for the reveal line; `hiddenElsewhere` counts every session not on the grid for the ⋯ item `N hidden`. Both reuse `hiddenEndedCount` from `sessions/hiddenended.ts` (`rg hiddenEndedCount web/src` found it, plus rail and groups callers).
- design: `TilesView.emptyNote` (`EmptyNote {text, hint}`) beside `gridEmpty`, built from `emptyGridText`/`emptyTabText`/`EMPTY_TAB_HINT` in `livetabs.ts`; `renderEmpty` only writes it, reusing the existing node when the text is unchanged.
- design: `render/modelreadout.ts` — the model-and-effort writer sits where both hosts reach it as equals, the `context.ts` shape (one builder, two renderers). `rg writeModelReadout web/src` shows only `mainhead.ts` and `render/tiles.ts` call it.
- doc-delta: none. Registering `modelreadout.ts` under the focus spec glob was done by the orchestrator.

## Handoff (fix attempt 3)

**Build status**: `npx tsc --noEmit`, `npm run build`, lint and vitest (3848 passed) exit 0; `make check-kb` passes once the glob is registered.
**E2E smoke**: 27 passed (tiles-tabs, tiles-controls, hide-ended).
Test files broken: none. web-tests should add `sessions/liveview.test.ts` cases: `store` non-null when a held grid exists and ids and chips are empty; `store` null when nothing is held and the tab is empty; `hiddenElsewhere` against `hidden`; `emptyNote` text and hint (with and without chips, null when sessions are empty). Questions: none.

## Fix Attempt 4 (review cycle 3)

**Failures addressed**: correctness `[orchestrator:decision]` 1, `web/src/sessions/liveview.ts:keepGrid:never-populated-tab-fills-on-arrival`, decided B (decisions/tiles-never-populated-tab-visit).
**Changes made**: `web/src/sessions/liveview.ts` `keepGrid` records the chosen tab's grid when one is held or once a snapshot has been seen (`input.grids.has(key) || input.snapshotSeen`); the `hasChips` parameter and the ids/chips test are gone. Every path that writes `grids` was checked: `derive` (render tick and `bringOnScreen`) is the only reader of `store`; `grids.delete` now runs only before the first snapshot; `bringOnScreen`, `endStay` and `reorder` write `grids` directly and are unchanged. A tab never shown has no entry and fills on its first visit (the `settleGrid` no-held branch is unchanged); a raised limit still resizes through `settleGrid`.
**Repro, before and after** (a scratch Playwright probe outside the repo: one session in no group, an empty group `Alpha` chosen in Tiles, the session moved into Alpha through the API, then a launch from Tiles with Group `Alpha`):
- before (HEAD, liveview.ts reverted, rebuilt): fails at `expect(offScreenChip("np-x")).toBeVisible()`, because the arrival filled the tab as a tile.
- after: `ARRIVAL grid [] opened delta 0 live 0` (a chip, no terminal socket opened) and `LAUNCH grid [2] chip np-x 1 selected Alpha`. REQ-5 holds: the launched session became a live tile in the recorded empty tab and `np-x` stayed a chip. `tiles-launch.spec.ts` "a session launched from Tiles appears as a live tile" also covers the All tab visited with no sessions, then a launch, and it passes.
**Blast radius**: `rg "\.store\b|snapshotSeen" web/src` → the only consumer is `features/tiles.ts:176-177` (`derive`). Unit tests: 3855 passed, 1 failed (the expected flip below). E2E: 69 passed (the plan's specs, tiles, tiles-launch, launch-opens-session, shortcuts, focus-marker, groups-select, views) and 441 passed (every other spec that opens Tiles). `make render-test`: 645 passed.
**Decisions**:
- design: B as written in the decision; no new seam. `snapshotSeen` already rides `TilesInput` for `chosenReset`, so the rule reuses it.
- doc-delta: the tiles spec sentence that says a tab "fills on its first visit" should also say that a visit with no members counts as the first visit, so later arrivals are chips (kb:adr/tiles-visited-empty-tab-records-grid). Before the first snapshot nothing is recorded.

## Handoff (fix attempt 4)

**Build status**: `npx tsc --noEmit`, `npm run build` and lint exit 0; `make check-kb` passes; no size warning on liveview.ts.
**E2E smoke**: `69 passed (55.1s)` for the plan's spec files plus the tiles-adjacent specs; `441 passed (5.0m)` for the rest of the specs that open Tiles.
**Test files for web-tests (wave 2)**: `web/src/sessions/liveview.test.ts` "store is null when nothing is held and the tab is empty, so its first member still fills" now fails, as decided: after a snapshot, `store` is `{ ids: [], limit: 4 }` and the first member is a chip. Flip it, and keep "store is null before any session exists, even pre-snapshot" (it still passes) as the pre-snapshot case. A tiles-tabs E2E for a tab visited while it never had a member (arrival is a chip, no socket; a launch into it is a tile) would guard the decision; my probe above shows the shape. Questions: none.
