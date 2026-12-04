# E2E Test Specs: Grouped Tiles view

**Plan**: grouped-tile-view
**Mode**: fix (attempt 2, review cycle 2)
**Pack**: kb: pack 72835 words (budget 30000) — WARN pack exceeds budget of 30000 words
**Verdict**: pass
**Tests created**: 29 new (2 added in review cycle 1, 2 in review cycle 2) (tiles-tabs 10, tiles-controls 12, hide-ended 3), plus existing tests rewritten or edited across 17 spec files and 4 helpers
**Live run**: all 24 listed spec files plus 19 other tile-touching specs green in a single pass after repairs; every authored or changed spec soaked 10x green (see Validate)

## Tests

### New specs

| File | Test Name (start) | Requirement | What It Verifies | Live run |
|------|-------------------|-------------|------------------|----------|
| web/e2e/tiles-tabs.spec.ts | choosing 3×2 in Settings grows the grid to six in this window and a second window… | E1, REQ-16 | Settings radio → six tiles in both windows from the echo; lowering keeps the first four and chips the last two; survives a daemon restart | collection-only |
| web/e2e/tiles-tabs.spec.ts | dragging a tile's header onto another group's tab moves the session… and + creates a group… | E2, REQ-10, REQ-11 | drag onto a tab sends one `PUT /api/sessions/group`, tile leaves this grid, chosen tab unchanged; `+` dialog `New group` creates a group whose tab is last and not chosen | collection-only |
| web/e2e/tiles-tabs.spec.ts | swapping a live chip into the active tile hands the replaced session's socket over… | E3, REQ-4, REQ-5, INV-1 | click a tile, click a chip: chip takes that slot, replaced becomes a chip, sockets and tmux attach count stay 4, bystander geometry unchanged, new tile's geometry equals tmux | collection-only |
| web/e2e/tiles-tabs.spec.ts | changing tab, maximising and restoring keep the open socket count… | E4, REQ-2, REQ-7, INV-1 | per tab, maximised (1) and restored socket counts against the tmux oracle; each tab keeps its dragged order; ⤢/⤡ and header double-click | collection-only |
| web/e2e/tiles-tabs.spec.ts | Stop from a tile's menu leaves the tile in its slot as the dead surface with Resume… | E5, REQ-3, REQ-6, REQ-8, INV-2 | tile stays in slot through a neighbour's state change and the tick; no Stop/Resume/Remove button on the tile; after a tab change it is a chip whose click offers Resume and Remove; Resume revives it | collection-only |
| web/e2e/tiles-tabs.spec.ts | the tile's group control opens Move to… | E6, REQ-9 | Move to leaves the group tab's grid, stays on All with the new group name, `No group` adds the Ungrouped tab | collection-only |
| web/e2e/tiles-tabs.spec.ts | a session waiting in another group shows in the inbox… | E8, REQ-5, REQ-17 | `● 1 need you ▾` on another tab; pick switches to its tab, takes the active slot, inbox returns to `nothing waiting elsewhere`; next chip lands in the brought tile's slot (proves it is active) | collection-only |
| web/e2e/tiles-tabs.spec.ts | the chosen tab survives a reload in this window only… | REQ-1, edge 2 | tab order All, groups, Ungrouped-while-needed; per-window storage; deleted group falls back to All | collection-only |
| web/e2e/tiles-tabs.spec.ts | a group move made elsewhere takes the tile off the old group tab and leaves it on All… | INV-2, edge 1 | API move while the tab shows: tile leaves, other tile untouched through a tick, stays on All | collection-only |
| web/e2e/tiles-tabs.spec.ts | Opt+Cmd+N in Tiles switches to the tab holding the session… | REQ-5 | chord switches to the session's group tab; keyboard focus stays out of terminals | collection-only |
| web/e2e/tiles-controls.spec.ts | a tile's note glyph opens the note panel under it… | E7, REQ-12 | panel under glyph, text saved to that session only, second Escape closes and focuses that tile's terminal | collection-only |
| web/e2e/tiles-controls.spec.ts | the glyph again closes the note panel, and opening another tile's note closes the first | REQ-12 | toggle and single-panel rule | collection-only |
| web/e2e/tiles-controls.spec.ts | in Tiles the active tile's session plays the focused session's part… | REQ-12 | a popped-out panel shows for its tile's session and goes when another tile is active | collection-only |
| web/e2e/tiles-controls.spec.ts | clicking a tile's model while it carries the effort warning clears the warning… | E10, REQ-14 | wire `effortWarning` null for that session only | collection-only |
| web/e2e/tiles-controls.spec.ts | a tile's diff chip carries the Focus button's text and follows the checkout… | REQ-26 | chip absent, appears with counts text from `buttonText`, goes on revert | collection-only |
| web/e2e/tiles-controls.spec.ts | a tile's diff chip opens the viewer inside that tile… | REQ-13 | viewer region inside the tile in place of the shell surface; chip again, viewer close and Escape each return the shell; bystander untouched | collection-only |
| web/e2e/tiles-controls.spec.ts | every tile on screen polls its diff summary again and again… | REQ-26 | ≥2 summary requests per tile on screen | collection-only |
| web/e2e/tiles-controls.spec.ts | a session ending while its tile is maximised restores the grid… | REQ-7, edge 5, INV-2 | tmux window kill under a maximised tile: grid restored, ended tile in its slot | collection-only |
| web/e2e/tiles-controls.spec.ts | the tab-bar controls keep focus and their node… | REQ-1, 11, 17, 18 | tab, Tiles ⋯, inbox, `+`: focus + node identity across activation and a tick | collection-only |
| web/e2e/tiles-controls.spec.ts | a tile's header controls keep focus and their node… | REQ-8, 9, 12, 13, 14 | session actions, group control, model, maximise, note glyph, diff chip | collection-only |
| web/e2e/tiles-controls.spec.ts | the tile limit radios keep focus and their node… | REQ-16 | Space on the `3×2` radio keeps the node focused across a tick; grid grows to six | collection-only |
| web/e2e/tiles-controls.spec.ts | Move to chosen by keyboard alone from a tile's group control moves the session | REQ-9 | Enter on the control and on the item | collection-only |
| web/e2e/hide-ended.spec.ts | Hide ended sessions from the rail menu hides them in both views… | E9, REQ-18, 19, 20, 30, INV-3 | PUT + echo in two windows, focused ended card stays until focus moves, counts `n of m`, reveal lines, Tiles chips/tab count/⋯ item, restart + reload, ending while hidden, Show | collection-only |
| web/e2e/hide-ended.spec.ts | hiding ended sessions never closes a tile that is showing… | E9, REQ-3, 18, 20, INV-3 | ended tile survives hide; tab change drops it (no tile, no chip); Show returns it as a chip | collection-only |
| web/e2e/hide-ended.spec.ts | while ended sessions are hidden Opt+Cmd+1 indexes the cards still shown… | REQ-30 | chord skips the hidden ended session | collection-only |

### Existing tests rewritten against the plan's delta (all collection-only unless marked)

| File | Test Name (start) | Requirement | Change | Live run |
|------|--------------|-------------|--------|----------|
| web/e2e/tiles.spec.ts | Tiles: Stop from a tile's menu keeps the tile in its slot… | E11 old, REQ-3, REQ-8 | footer End → tile ⋯ → Stop…; every old assertion kept | collection-only |
| web/e2e/tiles.spec.ts | Tiles: Removing a dead tile from its menu drops the tile… | E12 old | Remove via ⋯; `sessionRemoved` frame kept; backfill assertion → "tile or chip" (plan silent) | collection-only |
| web/e2e/tiles.spec.ts | raising the tile limit from 2×2 to 3×2 fills the free slot… | E8 old, REQ-16 | density button → Settings radio; chip instead of strip; tmux geometry checks kept | collection-only |
| web/e2e/tiles.spec.ts | clicking an off-screen chip swaps it into the active tile… | E9 old | strip click → chip click replaces the first (active) tile | collection-only |
| web/e2e/tiles.spec.ts | a tile limit change leaves a still-off-screen session's tmux geometry untouched… | E10 old | both halves of the geometry check kept | collection-only |
| web/e2e/tiles.spec.ts | open terminal-socket count equals the live tiles… | E11 old | limit via Settings, swap via chip | collection-only |
| web/e2e/tiles.spec.ts | a priority change…, a live tile stays typable…, killing one of several live tiles…, dragging a tile's header onto another tile…, a drag still reorders… while the daemon is down, a tile's state dot title… | kept | only the `2×2` button wait → tab bar wait | collection-only |
| web/e2e/tiles-launch.spec.ts | a session launched from Tiles appears as a live tile | pin | strip count 0 → chip count 0 | ran-green-at-authoring |
| web/e2e/tiles-launch.spec.ts | launching from Tiles with a full 2×2 grid replaces the active tile… | E11, REQ-5 | replaces slot 0, replaced is a chip, others in place, keyboard focus in the new terminal | collection-only |
| web/e2e/launch-opens-session.spec.ts | both Tiles tests | pin | `#tiles-grid` count → `gridTiles` | ran-green-at-authoring |
| web/e2e/shortcuts.spec.ts | pressing Opt+Cmd+0 in Tiles brings the neediest off-screen session… | REQ-5 | promote → bring on screen onto slot 0, focus not moved | collection-only |
| web/e2e/views.spec.ts | GET /api/state's prefs snapshot… (and the echo test's shape) | D1/D4 | `hideEnded: false` in both whole-prefs objects | collection-only |
| web/e2e/shell.spec.ts | empty-daemon `/api/state` snapshot | D4 | `prefs.hideEnded: false` | collection-only |
| web/e2e/focus-marker.spec.ts | Tiles marks nothing as the current card… | kept intent | strip locator → session-card in `#view-tiles` | collection-only |
| web/e2e/groups-select.spec.ts | switching to Tiles leaves select mode… | REQ-12 | strip → chip + `#view-tiles` furniture absences | collection-only |
| web/e2e/groups-focus.spec.ts | Tiles fills the All grid and its off-screen chips in attention order… (x2 sorts) | REQ-1, 2, 27 | replaces "Tiles ignores groups"; tab order and chip order added | collection-only |
| web/e2e/rail-order.spec.ts | pinning from a tile's menu pins the session the same as the rail | REQ-13 old | strip Pin button → tile menu Pin | collection-only |
| web/e2e/rename.spec.ts | an override survives a daemon restart… | E8/E9 old | strip card → chip | collection-only |
| web/e2e/resilience.spec.ts | focus returns to a tile's group control by node identity… | E2 old | End button (gone) → group control, which REQ-31 disables while down | collection-only |
| web/e2e/diff.spec.ts | a session left on the viewer shows its diff chip… (E17) | REQ-23, 26 | "no diff button in a tile" superseded by Doc Delta; chip counts asserted instead | collection-only |
| web/e2e/diff.spec.ts | in Focus the dashboard asks for counts only for the focused session and in Tiles for every tile… | REQ-27, 26 | "Tiles asks about nobody" superseded; both tiles polled ≥2 times | collection-only |
| web/e2e/drop.spec.ts, web/e2e/rail-layout.spec.ts | density-button wait → tab bar wait; comment | — | drop.spec: collection-only; rail-layout: ran-green-at-authoring | mixed |
| web/e2e/{terminals,plain-shell,shell-activity,reader,terminal-links,reader-scratch}.spec.ts | tile surface-switch tests | pin | no edit to the specs; `helpers/shell.ts` now finds the tile's `group` named `Surface` by role instead of `.tfoot .acts .surfseg` | ran-green-at-authoring |

Pins, pasted: `tiles-launch` (1 pin) + `launch-opens-session` (2) + `a session launched from Tiles…`: `3 passed` (the fourth in that run was the new-behaviour test, red on `getByRole('tablist', { name: 'Tile tabs' })` as expected); `terminals/plain-shell/shell-activity/rail-layout -g "tile|Tiles"`: `8 passed (12.0s)`; `reader/terminal-links/reader-scratch -g "tile|Tiles"`: `9 passed (11.6s)`.

Collection: `npx playwright test --list` → `Total: 870 tests in 72 files`; `sh scripts/e2e-lint.sh` → `e2e-lint: clean`; `npx tsc --noEmit -p .` clean.

## Deleted Tests

None deleted. Superseded assertions, each replaced by its new-behaviour equivalent (see the tables): End/Remove footer buttons, `#tiles-strip` card assertions, `2×2`/`3×2` density-button `aria-pressed` waits, "no diff button in a tile / Tiles asks about nobody" (diff.spec), `focus-marker`'s strip-current locator (`currentStripCard` removed from helpers/session.ts, `stripCard` and `stripOrderIds` no longer re-exported by e2e helpers).

## Fixture Changes

- New `web/e2e/helpers/tiles-tabs.ts`: locators and journeys for the tab bar, chips, inbox, Tiles ⋯, tile controls, Settings tile limit, stop/remove from a tile menu, `prefsOnWire`, `tmuxSize`.
- `helpers/shell.ts`: `tileSurfaceGroup`/`tileSurfaceButton` redefined locally by role (`group` named `Surface` inside the tile), no longer re-exported from the render helper that still scopes them to the footer.
- `helpers/terminal.ts`, `helpers/railorder.ts`, `helpers/session.ts`: stopped re-exporting the strip helpers (`stripCard`, `stripOrderIds`, `currentStripCard`).
- No payload builder added: every hook and status post reuses `helpers/payloads.ts`, `helpers/effort.ts` and `driveToState`.

## Coverage

| Requirement | E2E Tests |
|-------------|-----------|
| REQ-1 | chosen tab survives a reload; tab-bar focus test; groups-focus tab order |
| REQ-2 | changing tab, maximising and restoring; tile limit test |
| REQ-3 | Stop from a tile's menu (tiles-tabs); hiding never closes a tile (hide-ended); tiles.spec Stop |
| REQ-4, REQ-5 | swapping a live chip; inbox pick; Opt+Cmd+N; Opt+Cmd+0; launch from Tiles with a full grid |
| REQ-6 | Stop from a tile's menu… chip click offers Resume and Remove |
| REQ-7 | maximise/restore (tiles-tabs); maximised tile's session ends (tiles-controls) |
| REQ-8 | Stop… from the menu; no Stop/Resume/Remove button on a tile; Removing a dead tile |
| REQ-9 | group control Move to (mouse and keyboard) |
| REQ-10, REQ-11 | drag onto a tab; `+` dialog |
| REQ-12 | note glyph (three tests) |
| REQ-13 | diff chip opens the viewer inside the tile |
| REQ-14 | model click clears the warning |
| REQ-15 | none: a hover is a render test (R14) |
| REQ-16 | E1 test; raising/lowering tiles.spec tests |
| REQ-17 | inbox test |
| REQ-18, 19, 20 | hide-ended tests |
| REQ-21 | views.spec / shell.spec prefs shape (the validation is D1–D5 in Go) |
| REQ-22–29, 31, 32 | render tests (R*), not E2E |
| REQ-26 | diff chip text/follow test; polling tests (tiles-controls, diff.spec) |
| REQ-30 | hide-ended chord test; tab count and chips in the first hide-ended test |
| INV-1 | swap, tab/maximise socket tests; tiles.spec socket test |
| INV-2 | Stop test; group move elsewhere; maximised session ends |
| INV-3 | hide-ended tests |
| Acceptance E1–E11 | E1 tiles-tabs limit; E2 drag + `+`; E3 swap; E4 tab/maximise; E5 Stop/chip; E6 group control; E7 note; E8 inbox; E9 hide-ended; E10 model click; E11 tiles-launch |

## Handoff

1. **Not pinned by the plan, assumed from the Tiles view as it stands** (so a rename in web-impl is a one-line change in `helpers/tiles-tabs.ts`): `article.tile` with `data-session-id`, `.marker` (`stopped`/`live`), `.geo`, `.endcap`, `.dead-surface`, `.tfoot`, `.thead` (drag handle), `#view-tiles`, `#mainhead .name`, `#rail-count`, the state class `s-blocked` on a needs-input tile, the dialog button `Create` and textbox `Group name` in the `New group` dialog (copied from the existing `New group from N sessions` dialog), and the panel title `Note · <title>`.
2. **The active tile has no pinned marker.** Tests prove "active" behaviourally: the next bring-on-screen lands in that tile's slot. If web-impl adds `aria-current` on the active tile, `focus-marker.spec.ts` stays correct because it only looks at `[data-testid="session-card"]`.
3. **Plan silences, answered conservatively**: (a) whether Remove refills the freed slot from a chip: the Remove test accepts tile or chip. (b) the diff chip text: the plan's table example has no ` · ` separators, the Focus button's has; tests use `buttonText()` (the Focus text), per REQ-26 "same text as the Focus diff button". (c) which chip state a session left on the viewer in Focus shows in Tiles: E17 asserts the counts only. (d) the socket count with a viewer open in a tile: not asserted. (e) chip order under `railSort: manual` is asserted as attention order (REQ-27 says attention order); `groups-focus.spec.ts` runs both sorts, drop the manual variant if the daemon-wide order is meant to follow the rail sort.
4. **Plan defects / render-tests**: `web/render/helpers/surfaces.ts` `tileSurfaceGroup` still points at `.tfoot .acts .surfseg` and `web/render/helpers/tiles.ts` still exports `stripCard`; both are render-tests' to update. E2E helpers no longer depend on either. The plan's "Existing tests this breaks" list missed these E2E specs, which I also updated: `drop.spec.ts` (density button wait), `rail-order.spec.ts` (strip Pin), `rail-layout.spec.ts` (comment), `rename.spec.ts` (strip card), `resilience.spec.ts` (tile End button), `groups-focus.spec.ts` (Tiles ignores groups), `diff.spec.ts` (no chip in tiles, polling), `launch-opens-session.spec.ts`. Not touched, may need validate-mode attention when the tile header is re-laid out: `card-location.spec.ts`, `added-dirs.spec.ts`, `gauges.spec.ts`, `bypass.spec.ts`, `terminals.spec.ts` header/footer assumptions, `notes.spec.ts:1107` (window survives Tiles; looks unaffected).
5. **Focus and tick rule**: chips and inbox list entries are not covered by the focus test (activating them removes the node by design); the note glyph and diff chip are re-closed with a click, which focuses them, so what is asserted there is node identity across open, close and a tick, not focus return after Escape. Focus return to the terminal after the note's second Escape is asserted in the E7 test.
6. **No `/interface-probe` needed**: no new wire shape; every payload reuses existing builders.
7. **Gate-integrity files**: nothing needed from `playwright.config.ts`, `fixtures.ts`, `gatelock.ts` or `e2e-lint.sh`.
8. Decision for the orchestrator: `plans/grouped-tile-view/plan.md` shows as modified and `orchestration-state.json` as untracked in this worktree; neither is mine and neither is in my commit.

## Test Run Output

```
npx playwright test --list            -> Total: 870 tests in 72 files
sh scripts/e2e-lint.sh                -> e2e-lint: clean
pins (tiles-launch, launch-opens-session) -> 3 passed (+1 expected red on getByRole('tablist', { name: 'Tile tabs' }))
pins (terminals, plain-shell, shell-activity, rail-layout) -> 8 passed (12.0s)
pins (reader, terminal-links, reader-scratch)  -> 9 passed (11.6s)
```

## Notes

Authoring only: new-behaviour tests are red until the tab bar and its controls exist, which is why every one of them waits on `getByRole('tablist', { name: 'Tile tabs' })` through `enterTiles`. Built with `make web-build build` before the pins ran.


## Validate (attempt 1)

Rebuilt first (`make web-build build`). Run in four batches: the 11 tile specs (68 tests), the 13 older specs (213), the 19 other specs that mention tiles (287). Failures were all mine: one locator sweep, one race, one setup-order, three stale tile-header expectations.

### Repairs

| # | Test | Symptom | Root cause in my spec | Fix | Assertion still covers |
|---|------|---------|-----------------------|-----|------------------------|
| 1 | every `getByRole("button", { name: "Tiles" })` in views, tiles, tiles-launch, diff, drop, groups-focus, groups-launch, focus-header, effort-header, launch-opens-session, rename, resilience, usage-model specs and notes.spec.ts `switchView` (53 sites) | the plan's `Tiles actions` button made the non-exact name match two buttons (strict-mode violation) | name match is substring by default | add `exact: true` | the Focus/Tiles view toggle clicks and `aria-pressed` assertions, unchanged |
| 2 | shortcuts: pressing Opt+Cmd+0 in Tiles brings the neediest off-screen session... | red once in the 11-file batch: `e6b-4` tile never appeared; chord pressed before ingest made the session needs-input | no wait for the asynchronous hook ingest | wait for `tilesInbox` to read `● 1 need you ▾` before the chord (the visible outcome, no sleep) | REQ-5 / INV-5: chord brings the neediest session onto the active slot without moving focus; all later assertions intact. 8x then 10x green |
| 3 | plain-shell: switching to shell on a DEAD tile with its directory removed... | `.dead-surface` never visible: the session was ended before Tiles opened, so per REQ-2 (first fill takes live sessions only) it is an off-screen chip, not a tile | setup order | open Tiles with both sessions live, then end the one that becomes the dead tile (REQ-3: it keeps its slot) | dead-surface notice in the tile, neighbour unaffected; every assertion unchanged |
| 4 | added-dirs E1 (title retitled) | tile `.wh` read `<folder>+2<branch>` with no ` / `, no `title` | old tile readout superseded by REQ-15/24 | assert `.rf` = `<repo>+2`, `.rb` = branch, and the tile's location panel (new `expectTileLocationPanel` helper in `helpers/added-dirs.ts`) lists the launch row and both added rows | the tile hover content, now the panel the Focus header opens (stricter than the old one-string `title`) |
| 5 | card-location E2 | tile `.wh` read `<repo> /` then `main` (no ` / main` string) | same | `.rf` = `<repo> /`, `.rb` = `main` | tile shows launch checkout and the `↳` block unchanged |
| 6 | card-location E4 | tile `.wh` has no `title` now; hover opens the location panel | same | `expectTileLocationPanel` with launch row and the moved row (worktree folder, branch, path) | the facts the old four-line `title` carried (launch repo/branch/dir, where Claude is, its branch) |
| 7 | diff: in Focus the dashboard asks for counts only for the focused session and in Tiles... | soak: 6/10 red, strict-mode violation: for one frame after the Focus click both A's viewer (still in the hidden-to-be tile) and B's (just mounted in Focus) are on screen | no wait for the visible outcome of the view switch | wait for both tiles to be hidden, then `viewer(page)` toBeVisible | the focused session's viewer is the one left open; added two absences-turned-waits, nothing removed. 260/260 after |

Absence assertions: repair 7 adds `toBeHidden` waits that precede the original positive assertion; no absence assertion was narrowed.

No assertion was deleted, skipped, or weakened. Tests 4-6 swap the old tile `title` assertion for the location panel contents, per REQ-15/24 of this plan's delta (the old `/ ` separator and tile `title` are superseded); the panel pattern is anchored at both ends.

### Soak (`--repeat-each=10`, direct `npm run e2e`, summary line per file)

| File | Result |
|------|--------|
| tiles-tabs | 100 passed (2.1m) |
| tiles-controls | 120 passed (2.8m) |
| hide-ended | 30 passed (46.5s) |
| tiles | 120 passed (2.0m) |
| tiles-launch | 20 passed (27.8s) |
| views | 50 passed (44.7s) |
| shell | 10 passed (9.1s) |
| shortcuts | 10 passed (15.7s) |
| groups-select | 120 passed (1.9m) |
| focus-marker | 30 passed (34.1s) |
| groups-focus | 70 passed (1.2m) |
| launch-opens-session | 50 passed (1.1m) |
| drop | 80 passed (60.0s) |
| rail-order | 160 passed (1.9m) |
| rail-layout | 20 passed (21.8s) |
| resilience | 70 passed (1.1m) |
| diff | 260 passed (8.2m) after repair 7 (6 red before) |
| rename | 140 passed (1.6m) |
| added-dirs | 190 passed (4.1m) |
| card-location | 200 passed (3.5m) |
| plain-shell | 210 passed (2.6m) |
| groups-launch | 80 passed (1.4m) |
| effort-header | 320 passed (3.6m) |
| focus-header | 70 passed (2.5m) |
| usage-model | 80 passed (48.9s) |
| notes | 370 passed (5.0m) |

First-pass counts: tile specs 67/68 then 68/68, older specs 212/213 then 213/213, other specs 284/287 then 287/287. Specs that needed no edit and passed the first run: actions, bypass, gauges, rail-cards, rail-menu, reader-search, shell-keys, terminal, reader-mermaid, theme, update, global-terminal, terminals, shell-activity, reader, terminal-links, reader-scratch. Collection after the last edit: `Total: 870 tests in 72 files`; `tsc --noEmit` clean; `e2e-lint: clean`; `biome check e2e` clean.

### Handoff (validate)

1. Observation, not a failure: on Tiles to Focus, one frame shows a viewer in the leaving tile and the focused one's in the Focus main slot at the same time (repair 7). Nobody can perceive one frame, so it is not routed; flag it if the reviewer wants views switched atomically.
2. Plan defect: the plan's Doc Delta line "a session left on the viewer shows its terminal in its tile" contradicts the shipped behaviour (a session with an open viewer shows the viewer in its tile). The E17 test asserts the counts only, as at authoring.
3. The plan's `Tiles actions` name collides with a non-exact `Tiles` locator; any spec added later must use `exact: true`.
4. Nothing needed from the gate-integrity files.

## Fix Attempt 1 (review cycle 1)

Rebuilt first (`make web-build build`). Cycle-1 `[e2e-specs]` issues and web-impl's spec-defect handoff, all fixed.

| Issue | Change | Live run |
|-------|--------|----------|
| correctness Major 2 (glyph-again-closes) | `tiles-controls.spec.ts` "the glyph again closes the note panel…": waits for the tile's terminal, then after the second glyph click asserts `activeElementInsideTerminal(page, "ng-a")` (REQ-12 focus return on glyph close) | green, soak 10x |
| correctness Major 5 (CLAUDE.md:22) | `web/e2e/CLAUDE.md` gotcha rewritten to what is true: a tile's rename button and an off-screen chip share a name, `offScreenChip()` excludes `article.tile *` | n/a |
| browser Minor 1 (Opt+Cmd+N) | `tiles-tabs.spec.ts` chord test rewritten: `ch-u1` ungrouped and launched first, so flat position 1, rail position 4. From the Alpha tab, Opt+Cmd+4 must select the Ungrouped tab and show ch-u1, Opt+Cmd+3 Bravo/ch-b1, Opt+Cmd+1 Alpha/ch-a1 (the rail's displayed order, as Focus counts it); keyboard focus stays out of terminals. Retitled to name the rail order (REQ-5, REQ-30); the stale comment is gone | green, soak 10x |
| web-impl handoff (tiles-controls:428) | "a tile's header controls keep focus…": the glyph step now opens with Enter, closes by clicking the glyph, asserts focus lands in the tile's terminal (REQ-12), and that the same glyph node (tagged) survives a tick. The glyph cannot keep focus by design (it moves into the panel, then to the terminal); the diff chip keeps the helper's focus check | green, soak 10x |

New journeys for this cycle's added behaviour:

| File | Test | Requirement | What It Verifies | Live run |
|------|------|-------------|------------------|----------|
| web/e2e/tiles-tabs.spec.ts | a tab's grid emptied by moves stays empty with its chips and the pointing line, a session moved in by another window stays a chip, and a chip click fills it | REQ-2, REQ-28, INV-1 (kb:adr/tiles-emptied-grid-stays-empty, tiles-empty-grid-points-at-chips) | Alpha (5 sessions, limit 4) emptied by moving the four tiles out via the API: 0 tiles, `Nothing on screen in Alpha — click a chip below`, the old chip kept, 0 live terminal sockets; past a tick no refill and no new socket (`totalOpened` unchanged); a session moved back in by "another window" is a second chip, grid still empty, still no socket; a chip click fills one tile and the message goes | green, soak 10x |
| web/e2e/hide-ended.spec.ts | the Tiles menu's hidden count leaves out an ended tile still on screen and counts only the ended session that is hidden | REQ-3, REQ-20, REQ-30 | one ended session dropped by a tab change while hidden, another ended on screen: reveal line `1 ended hidden` and the Tiles ⋯ item hint `1 hidden` (not 2) | green, soak 10x |

Soaks (`make e2e-soak N=10`): tiles-controls 120/120, tiles-tabs 110/110, hide-ended 40/40. Combined run of the three files 27/27. `tsc --noEmit`, `biome format` and `e2e-lint` clean; `playwright test --list` Total: 872 tests in 72 files.

Not proven red: the new chord, glyph-focus and hidden-count assertions were not mutation-tested against the pre-fix product (the permission system refused a temporary edit to `web/src`, and e2e-specs may not edit it). The chord test's red-ness rests on the review's measurement (flat order c-u1 first, rail order last); the glyph assertion on the review's trace of `pressGlyph`.

No assertion was deleted, skipped, or weakened. One assertion in "a tile's header controls keep focus…" changed meaning on purpose: the glyph no longer holds focus after close, which REQ-12 and correctness Major 1 (now fixed) require; the replacement asserts terminal focus and node identity instead.

### Handoff (fix attempt 1)

None. Questions: none. Pending from web-impl's log, not mine: the `hiddenended.ts`/`hideended.ts` rename's spec globs.

**Verdict**: pass

## Fix Attempt 2 (review cycle 2)

Rebuilt first (`make web-build build`). Tagged issue: correctness Major 2 (`tiles-tabs.spec.ts:emptied-grid-journey:no-chip-case-untested`). Read web-implementation.md "Fix Attempt 3 (review cycle 2)": the visit rule is now the pure `TilesView.store`, `hiddenElsewhere` is the Tiles ⋯ count.

| File | Test | Requirement | What It Verifies | Live run |
|------|------|-------------|------------------|----------|
| web/e2e/tiles-tabs.spec.ts | a visited tab emptied to no members and no chips stays empty when a session is moved into it, which is a chip with no tile and no new Claude socket | REQ-2 (amended), REQ-28, INV-1 (kb:adr/tiles-emptied-grid-stays-empty) | Alpha (3 members, under the limit, so no chips) visited and filled with 3 tiles; every member moved to Bravo via the API: 0 tiles, 0 chips, `No sessions in …` message, 0 live sockets; one session moved back in by "another window": it is a chip, `Nothing on screen in Alpha — click a chip below`, still 0 tiles past a tick, `totalOpened` unchanged and `liveCount` 0; the chip's click then fills exactly that session | green, soak 120/120 (file, 10x) |
| web/e2e/hide-ended.spec.ts | the Tiles menu's hidden count is the global one while a group tab is chosen, counting an ended session hidden in another tab that the tab's own reveal line leaves out | REQ-18, REQ-20 | Alpha chosen, the ended session in Other hidden via the Tiles ⋯: Alpha shows no reveal line, the Tiles ⋯ item hint still reads `1 hidden` (`hiddenElsewhere`, not `hidden`) | green, soak 50/50 (file, 10x) |

Filtered run: `2 passed (6.2s)`. `npx playwright test --list`: Total: 874 tests in 72 files. e2e-lint clean.

Not proven red: confirming the no-chip journey fails against the pre-fix product (e4c47bb3^) would need an edit to `web/src`, which e2e-specs may not make. Its red-ness rests on the review's trace (`derive` deleted the held grid when grid and chips were both empty, so the arriving session refilled as a first visit and opened a socket).

No assertion was deleted, skipped, or weakened.

### Handoff (fix attempt 2)

None. Questions: none.

**Verdict**: pass

## Fix Attempt 3 (review cycle 3)

Rebuilt first (`make web-build build`). No issue tagged `[e2e-specs]`; ran for the coverage of the cycle's new behaviour. Read web-implementation.md "Fix Attempt 4" and decisions/tiles-never-populated-tab-visit/decision.md (B: any visit after the first snapshot records the grid).

| File | Test | Requirement | What It Verifies | Live run |
|------|------|-------------|------------------|----------|
| web/e2e/tiles-tabs.spec.ts | a tab chosen while it had no members records its grid, so a session moved into it is a chip with no tile and no socket, and a launch from Tiles into it is a live tile | REQ-2 (amended), REQ-5, REQ-28, INV-1 (kb:adr/tiles-visited-empty-tab-records-grid) | Alpha created with no members and chosen in Tiles after the snapshot: 0 tiles, `No sessions in …` message, 0 live sockets; a session moved in through the API ("another window") is a chip with `Nothing on screen in Alpha — click a chip below`, 0 tiles past a tick, `totalOpened` unchanged, `liveCount` 0; then a launch from the Tiles dialog with Group Alpha (real focus and pointer path to Launch) becomes a live tile in Alpha's grid (`gridSessionIds` equals the launched id, `liveTileById` visible, `liveCount` 1) while the arrival stays a chip | green, soak 130/130 (file, 10x) |

Filtered file run: `13 passed (16.3s)`. `npx playwright test --list`: Total: 875 tests in 72 files. e2e-lint clean.

Old-behaviour check: no existing spec asserted a session moved onto a visited, never-populated tab showing a tile. The only other empty-group creation (`groups.spec.ts` "Delete group… on an empty group") does not open Tiles. The two emptied-grid journeys already assert chips. No existing test was edited.

Not proven red: confirming the new journey fails on the pre-fix product (c65296f5^) would need an edit to `web/src`, which e2e-specs may not make. web-impl's Fix Attempt 4 records that probe: on the old rule it fails at the arrival's chip assertion because the arrival filled the tab as a tile, which is the first assertion after the move in this test.

No assertion was deleted, skipped, or weakened.

### Handoff (fix attempt 3)

None. Questions: none.

**Verdict**: pass
