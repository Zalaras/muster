# Plan: Grouped Tiles view

**Created**: 2026-12-03
**Status**: completed
**Work Type**: full-stack
**E2E Scope**: new-specs
**Fixture plan**: tiles-tabs.spec.ts daemon (asserts grid membership, group order and socket counts, all daemon-global); tiles-controls.spec.ts daemon (note, effort and diff state are per-session daemon state the tests set up from scratch); hide-ended.spec.ts daemon (asserts a pref and restarts the daemon)
**Render fixtures**: diff-tiles, tiles-four, ended-pair, empty-tiles, new: tiles-groups (three groups and Ungrouped: live and ended members, one needs-input and one failed session outside the first group, one noted, one with two added directories and Claude elsewhere, one effort mismatch, one bypass), new: tiles-groups-3x2 (tiles-groups with `density: 3x2`), new: tiles-over-limit (seven live sessions and two ended in one group, `density: 2x2`), new: tiles-over-limit-3x2 (the same at `3x2`), new: hide-ended (tiles-groups with `hideEnded: true`), new: hide-ended-all-ended (one group whose members have all ended, `hideEnded: true`), new: hide-ended-focus (the hide-ended state in Focus), new: hide-ended-focus-ended (an all-ended group in Focus, `hideEnded: true`), new: tiles-empty-group (a group with no members), new: hide-ended-all-ended-shown (the all-ended group with `hideEnded: false`, daemon fix attempt 3) — the last three added by daemon fix attempt 1 (review cycle 1, correctness Minor 2)
**Features**: tiles, views, settings, groups, notes, diff, surfaces, actions, rail, shortcuts, launch, notifications, card-location
**Touches**: focus, connection, usage, lifecycle, drop, rename, issue, reader-find, reader
**Description**: Tiles becomes a tab per group over a capped grid of that tab's live sessions, each tile carrying Focus's session controls; a saved setting hides ended sessions in both views.

## Overview

Tiles today is the top N sessions by attention in a 2×2 or 3×2 grid over a strip of snapshot cards,
ignoring groups, and a tile carries little beyond the terminal. This plan rebuilds it from the
approved spec (`plans/grouped-tile-view/spec.md`, amended 2026-12-03) and its prototype: a tab bar
under the masthead (All, each group, Ungrouped, +, an inbox, and a Tiles ⋯ menu), a grid of the
chosen tab's live sessions capped at the tile limit, a one-line off-screen row for the rest, and a
tile whose two-line header and footer carry what the Focus header and size row carry — note, group,
model and effort, location panel, surface switch, session menu, diff — plus maximise.

The tile limit is the existing `density` preference, values unchanged (`2x2` → 4 tiles, `3x2` → 6),
moved from the Tiles toolbar into Settings › General; the toolbar is removed. 3×3 was considered and
dropped as too dense.

It also lands #134: a new saved preference, `hideEnded`, switched from the rail's ⋯ menu and the new
Tiles ⋯ menu, that removes ended sessions from the rail, the group summaries, the Tiles tab dots and
counts and the off-screen row, leaving a `N ended hidden · Show` line where they would be. One rule
spans both views and both features: what is on screen never disappears under the developer — a
focused session keeps its rail card, and a tile whose session ends stays as the ended surface until
the developer swaps it out or changes tab.

The daemon's part is one prefs field. Everything else is the dashboard. It closes the `TODO.md`
Enhancements entry "Tiles per group" and #134 ("Option to hide ended session in tile view").

## Requirements

### Must Have

Journeys (the developer acts, across the live daemon or the client):

- [ ] REQ-1: In Tiles a tab bar sits under the masthead: `All`, one tab per group in the rail's group order, then `Ungrouped` while any session has no group, then `+`. Clicking a tab shows that tab's sessions. The chosen tab is per-window and still chosen after a reload; a chosen group that no longer exists falls back to All.
- [ ] REQ-2: A tab's grid holds the tab's live sessions, at most the tile limit (4 at `2x2`, 6 at `3x2`). On the first visit to a tab in this page load the grid fills from the tab's live sessions in attention order; after that only the developer changes it (swap, drag reorder, Move to, Remove, a launch, a limit change, a chord or inbox pick). Each tab keeps its own grid order for the life of the page. Live sessions past the limit wait in the off-screen row. *Amended (review cycle 1, correctness decision 1; decisions/tiles-emptied-grid-refill):* a grid that empties after its first visit stays empty with its chips — no refill (kb:adr/tiles-emptied-grid-stays-empty). *Amended (review cycle 3, user decision; decisions/tiles-never-populated-tab-visit):* a visit to a tab with no members counts too, so a session that arrives later is a chip (kb:adr/tiles-visited-empty-tab-records-grid).
- [ ] REQ-3: An ended session never enters a grid. A session that ends while its tile shows keeps its tile, showing the dead surface with Resume, until the developer swaps it out, changes tab or leaves Tiles; returning shows it as an off-screen chip.
- [ ] REQ-4: Clicking anywhere in a tile makes it the active tile (outlined). The active tile defaults to the grid's first tile and moves to the first tile when the active one leaves the grid.
- [ ] REQ-5: Bringing a session on screen — clicking its live chip in the off-screen row, picking it in the inbox, ⌥⌘1–9 or ⌥⌘0, or launching it from Tiles — first chooses a tab holding it (the chosen tab if it does, else the session's group tab or Ungrouped), then gives it a free slot if the grid is under the limit, or the active tile's slot if not; the session it replaced becomes an off-screen chip; the brought session becomes the active tile. A launch also moves keyboard focus into its terminal; the others select without moving keyboard focus, as chords do today.
- [ ] REQ-6: Clicking an ended chip in the off-screen row opens that session's card menu (Resume, Remove and the rest).
- [ ] REQ-7: ⤢ on a tile, or a double-click on its header, fills the grid with that tile; ⤡, or a double-click again, restores the grid's previous tiles in their previous order. A maximised tile whose session ends restores the grid, the ended tile keeping its slot.
- [ ] REQ-8: ⋯ on a tile opens that session's card menu, the same menu a rail card opens, just under the button. The tile has no Stop, Resume or Remove button of its own.
- [ ] REQ-9: The group control on a tile's second line opens Move to; choosing a group moves the session there, and the tile leaves a group tab's grid it no longer belongs to.
- [ ] REQ-10: Dragging a tile by its header onto a group tab, or `Ungrouped`, moves the session to that group; the tab is outlined while the tile is over it. A drop on `All`, on the session's own tab or off the tab bar changes nothing. Dropping on another tile still reorders (kb:adr/tiles-drag-reorder-header-handle-insert-shift).
- [ ] REQ-11: `+` opens the group dialog titled `New group`; confirming a name creates the group, which gets a tab at the end of the group tabs. The new tab is not chosen.
- [ ] REQ-12: A tile's note glyph opens the Focus note panel anchored under that glyph, with all of its behaviour (rendering, editing, autosave, two-step Escape, Pop out, Open in window, unsaved status). The glyph again closes it; opening another tile's note closes the first. Closing returns keyboard focus to that tile's terminal, or its glyph when none shows. In Tiles the active tile's session plays the focused session's part: its popped-out panel is the one shown.
- [ ] REQ-13: A tile's diff chip opens the diff viewer inside that tile in place of its surface; the chip again, the viewer's close or Escape returns the tile to the surface that was selected.
- [ ] REQ-14: Clicking a tile's model while it carries the effort-mismatch warning dismisses the warning for that session, as Dismiss does in Focus.
- [ ] REQ-15: Hovering a tile's repo readout with the mouse opens the location panel the Focus header opens, for that tile's session.
- [ ] REQ-16: Settings › General offers the tile limit as `2×2` or `3×2`. Choosing one sends the prefs change and the grid follows only from the echo, in every window, surviving reloads and daemon restarts. Lowering the limit moves the tiles past the new limit (the last in grid order) to the off-screen row and keeps the rest in place; raising it fills the new free slots from the tab's live off-screen sessions in attention order.
- [ ] REQ-17: The inbox at the right of the tab bar reads `● N need you ▾` while sessions not in the current grid are in needs input or failed, and `nothing waiting elsewhere` otherwise. Opening it lists those sessions; picking one brings it on screen (REQ-5).
- [ ] REQ-18: The rail's ⋯ menu, after Collapse all and Expand all, and a Tiles ⋯ menu after the inbox each hold one item: `Hide ended sessions` while ended sessions show, `Show ended sessions` (with `N hidden`) while they are hidden. Choosing it sends the prefs change; both views follow only from the echo, in every window, surviving reloads and daemon restarts.
- [ ] REQ-19: While ended sessions are hidden, a line `N ended hidden · Show` sits at the foot of the rail and at the right end of the off-screen row; `Show` sends the same prefs change as `Show ended sessions`. It is absent while nothing it would count is hidden.
- [ ] REQ-20: While ended sessions are hidden, the focused session's rail card stays, ended or not, until focus moves to another session; then it goes. Hiding never closes a tile (REQ-3).
- [ ] REQ-21: The daemon stores `hideEnded` as a preference (Protocol Contract): default `false`, validated, persisted, echoed whole.

Properties (what the display shows for a state):

- [ ] REQ-22: Each tab reads its name, one dot per session in its state's colour (hollow when ended) in attention order, and the session count. The chosen tab is marked.
- [ ] REQ-23: The grid sizes to its tiles: one fills it, two sit side by side, three or four 2×2, five or six 3×2. Each tile states its real geometry.
- [ ] REQ-24: A tile's header reads, in order: state dot, note glyph (muted while the note is empty), title with inline rename, bypass chip, repo readout (folder with `+N` while directories are added, then branch), `↳` while Claude works in another checkout, context, timer, the `claude | shell | ▾ | docs` switch, ⤢, ⋯. The switch, ⤢ and ⋯ always stay inside the tile, at both limits; the title ellipsizes with its full text as hover.
- [ ] REQ-25: A tile's second line reads: the model with its effort in brackets — in the warning colour while the effort-mismatch warning stands, its hover naming the requested and actual levels — the group control (`<group> ▾`, or `No group ▾`), and the state word.
- [ ] REQ-26: A tile's footer reads its geometry and `live`, and at its right end the diff chip with the same text as the Focus diff button, present under the same conditions, polled every 5 s for every tile on screen while the page is visible.
- [ ] REQ-27: The off-screen row is one line headed `off-screen`: a chip per session not in the grid, live ones first then ended ones dashed, each group in attention order, each chip its state dot and title. It is absent when nothing is off-screen and no reveal line is due.
- [ ] REQ-28: A tab with no sessions it shows says `No sessions in <tab> yet` and how to add one (drag a tile's header onto the tab, or a tile's group control). The no-sessions-at-all placeholder is unchanged. *Amended (review cycle 1, browser decision 2; decisions/tiles-all-ended-tab-message):* that message shows when the grid is empty and no chip shows; a grid that is empty while chips show says `Nothing on screen in <tab> — click a chip below` instead (kb:adr/tiles-empty-grid-points-at-chips).
- [ ] REQ-29: Tiles has no density control of its own; the Tiles toolbar is gone.
- [ ] REQ-30: While ended sessions are hidden, they are absent from the rail's cards and each section summary's dots and count, the Tiles tab dots and counts, and the off-screen row; the rail count reads `n of m`, as under the group filter. Select's All, ⌥⌘1–9, ⌥⌘0 and the default focus skip them. Hiding drops hidden sessions from a Select-mode selection.
- [ ] REQ-31: Daemon down: tabs, tiles and the off-screen row keep their last state; `+`, drag onto a tab, the group control, and both hide/show items and the reveal line's `Show` are disabled, as Move to is in the rail today.
- [ ] REQ-32: The in-page notification stack sits below the Tiles tab bar, never over it (kb:adr/notifications-card-stack-below-the-view-header).

### Should Have

- (none)

### Nice to Have

- (none)

## Protocol Contract

Delta against `docs/protocol.md`; merged there on approval. No new endpoint, message or session field.
The diff summary, note, effort-warning, group and card-menu endpoints are reused unchanged.

### HTTP: PUT /api/prefs — `hideEnded` added; `density` and `railDensity` reworded
**Auth**: UI cookie (401 `unauthorized` without it), unchanged.
**Request** — the existing fields, plus:
```jsonc
{ "density": "3x2",     // optional: "2x2" | "3x2" — the Tiles tile limit per tab: 2x2 = 4 tiles, 3x2 = 6; set from Settings
  "railDensity": "comfortable", // optional: "compact" | "comfortable" | "expanded" — card density in the rail
  "hideEnded": true }   // optional: boolean — hide ended sessions from the rail and from Tiles
```
**Response 204:** no body; the `prefs` echo carries the full object, now including `hideEnded`.
Defaults before any PUT gain `"hideEnded": false`.
`hideEnded`: chosen from the rail's ⋯ or the Tiles ⋯ (or the reveal line's Show); the client
applies it only from the echo. A persisted blob with no `hideEnded` key, or a non-boolean one, loads
`false` without disturbing any other pref.
**Errors:**
- 400: `hideEnded` present but not a JSON boolean:
  `{"error": {"code": "invalid_request", "message": "hideEnded must be a boolean"}}`
- 400: no known field present — the message's field list gains `hideEnded`:
  `{"error": {"code": "invalid_request", "message": "at least one of view, density, usageModel, railSort, theme, railDensity, railActivity, updateCheck, hideEnded or notifications is required"}}`

### WS: daemon→UI `prefs`
```jsonc
{ "type": "prefs", "prefs": { "view": "tiles", "density": "3x2", "usageModel": "Fable", "railSort": "manual", "theme": "dark", "updateCheck": true, "railDensity": "comfortable", "railActivity": "turn", "hideEnded": false, "notifications": { /* unchanged */ } } }
```
`hideEnded` is always present (boolean). Sent as today, on every accepted PUT; the snapshot's
`prefs` carries it too.

## Schema Changes

No schema changes required — prefs are one JSON value in kv.

## UI Specifications

Design authority: `docs/design/design-system.md` ("The two views", "Terminal rules", Menu, Rail
card) and `docs/design/ux-flows.md` ("Shape — Tiles", "Switching views"), which web-impl updates for
this plan (Affected Files). The reference renders are the prototype screenshots in
`plans/grouped-tile-view/prototype/` (`01`–`10`), what review-browser compares against, and the
hide-ended mockup `plans/grouped-tile-view/mockups/opt-a-menu-and-tabbar.html`. The prototype is a
reference for appearance only; nothing about its code binds.

### Views
- Tiles — tab bar, grid, off-screen row; the Tiles toolbar removed.
- Tile — two-line header, body (surface, reader, dead surface or diff viewer), footer.
- Focus rail — ⋯ menu item, foot reveal line, `n of m` count, hidden ended cards and summary dots.
- Settings › General — a `Tiles` section with the tile limit.

### User Flows
1. Tiles → click `kb` tab → grid shows kb's live sessions; reload → `kb` still chosen.
2. 2×2, tab of seven live sessions → four tiles, three live chips → click tile 2 (active) → click a chip → chip's session takes tile 2's slot, tile 2's session becomes a chip.
3. Drag tile header onto `kb` tab → tab outlined while over → drop → session joins kb, leaves this group tab's grid.
4. Tile ⋯ → Stop… → confirm → tile shows the dead surface with Resume, stays in its slot; switch tab and back → it is a dashed chip.
5. Rail ⋯ → Hide ended sessions → ended cards go (the focused one stays until focus moves), count `4 of 7`, foot `3 ended hidden · Show`; Tiles ⋯ reads `Show ended sessions 3 hidden`.
6. Settings → Tiles → 3×2 → every window's grid takes up to six.

### States
- No data yet: a tile's model reads as the Focus header's (`unknown`, `(…)`); the diff chip is absent until its first counts arrive; the inbox reads `nothing waiting elsewhere`; no gauge or chip invents a value.
- Data: as the requirements state.
- Daemon down: the banner shows; tabs, tiles and the row keep their last state; REQ-31's controls are disabled; the diff chips keep their last counts.

### Testable UI Elements

| Element | Role | Name / Text Pattern | Notes |
|---------|------|---------------------|-------|
| Tab bar | `tablist` | `Tile tabs` | mandated: `role="tablist"` + `aria-label` |
| A tab | `tab` | starts with `All`, `<group name>` or `Ungrouped` | mandated `role="tab"`, `aria-selected` on the chosen one; the accessible name may continue with the count |
| New group in tab bar | `button` | `New group` | text `+` |
| Inbox | `button` | `/^(● \d+ need you ▾\|nothing waiting elsewhere)$/` | text, not aria-label |
| Inbox list entry | `menuitem` | starts with the session title | from the shared menu builder |
| Tiles actions | `button` | `Tiles actions` | text `⋯`, after the inbox |
| Hide/show item | `menuitem` | `Hide ended sessions` / starts with `Show ended sessions` | the same text in the rail ⋯ menu; `N hidden` follows when hidden |
| Reveal line Show | `button` | `Show` | inside text `N ended hidden · Show`; one at the rail foot, one in the off-screen row |
| Off-screen row | `—` | starts with `off-screen` | region; no mandated role |
| Off-screen chip | `button` | the session title | dashed when ended |
| Tile | `—` | `article.tile`; title text inside | no mandated role |
| Tile note glyph | `button` | `Note` | |
| Tile maximise | `button` | `Maximise` / `Back to the grid` | text `⤢` / `⤡` |
| Tile session menu | `button` | `Session actions` | opens menu `Actions for <title>` |
| Tile group control | `button` | `/^(.+\|No group) ▾$/` | |
| Tile model | `button` | starts with the model name | a button so the warning click is keyboard-reachable |
| Tile diff chip | `button` | the Focus diff button's text, e.g. `8 files +51 −9 View diff ›` / `… Close diff ×` | |
| Tile limit | `radio` | `2×2`, `3×2` | in a fieldset legend `Tiles`, Settings › General |
| Empty tab message | `—` | starts with `No sessions in ` | |
| Empty grid over chips message (amended, decisions/tiles-all-ended-tab-message) | `—` | `Nothing on screen in <tab> — click a chip below` | |
| Rail count | `—` | `/^\d+ of \d+$/` while hidden | existing `#rail-count` |

### Invariants

- **INV-1** — open Claude terminal sockets equal the live tiles in the current grid, in Tiles, after every swap, tab change, maximise/restore, limit change, launch and Move to; an off-screen chip never holds a socket (kb:adr/surfaces-one-live-client-per-session). Asserted from: Focus→Tiles entry, each tab, maximised, and with other sessions' tiles present (bystanders keep their sockets and geometry). → E3, E4
- **INV-2** — no tile leaves the grid without a developer action: a state change, a hook, a group broadcast from another window that leaves the session in this tab, the 1 s tick or a session ending never removes a tile. Asserted from: a live tile, an active tile, a maximised tile, a tile being typed into. → E5, W3
- **INV-3** — a hidden ended session is shown nowhere but where REQ-20 and REQ-3 keep it: not a rail card (unless focused), not a summary dot or count, not a tab dot or count, not a chip, not a chord or Select-All target. Asserted from: hideEnded on at load, toggled on while it is focused, toggled on while its tile shows, a session ending while hidden, in both views. → W5, R11, E9
- **INV-4** — the grid never holds more tiles than the limit, except a maximised grid of one. Asserted from: every bring-on-screen path (REQ-5) at a full grid, a limit lowered, a Move to into the chosen tab. → W2

## Affected Files

### Daemon (daemon-impl)
- `internal/server/prefs.go` — REQ-21: `hideEnded` accepted, validated, defaulted false, persisted, echoed; the no-field message lists it; the `density`/`railDensity` doc comments reworded.
- `internal/server/renderfix_scenarios_*.go` (new or extended scenario file under `internal/server/renderfix_scenarios*.go`) — the six new render scenarios in the header; regenerate `web/render/fixtures/` (every fixture gains `hideEnded: false`).

### Web (web-impl)
- `web/index.html` — REQ-1, REQ-17, REQ-18, REQ-24–REQ-29: Tiles toolbar removed; tab bar, off-screen row and empty-tab host; tile template's two-line header, footer diff chip; rail foot reveal line; Settings › General `Tiles` fieldset.
- `web/src/features/tiles.ts` — REQ-1–REQ-11, REQ-13–REQ-17, REQ-22–REQ-28, REQ-31: tabs, per-tab grids, bring-on-screen, maximise, off-screen row, inbox, tile chrome wiring, drop onto tab.
- new under `web/src/features/tiles*.ts` — pure decisions the tiles controller needs (tab list, grid fill/swap/limit, inbox set, chosen-tab restore).
- `web/src/render/tiles.ts` — REQ-23–REQ-27: tile header, second line, footer, chips, grid shape; the footer action row removed.
- `web/src/sessions/live.ts` — REQ-2, REQ-16: membership logic rewritten for per-tab grids (its density count stays 4/6).
- `web/src/features/views.ts`, `web/src/render/masthead.ts` — REQ-29: density buttons removed from the views controller.
- `web/src/features/settings.ts`, `web/src/render/settings.ts` — REQ-16: the tile limit radios, applied from the echo.
- `web/src/protocol/prefs.ts` — REQ-21: `hideEnded` decoded, default false.
- `web/src/features/rail.ts`, `web/src/render/sessions.ts`, `web/src/render/railsections.ts`, `web/src/sessions/sections.ts`, `web/src/sessions/railorder.ts` — REQ-18–REQ-20, REQ-30: hidden ended cards, summary dots/counts, `n of m`, foot reveal line, focused-card exception, chord/default-focus order.
- `web/src/features/groups.ts`, `web/src/features/groupsselect.ts`, `web/src/features/railmenuitems.ts` — REQ-18, REQ-30: rail ⋯ item, Select All and selection pruning; `groupsdialogs.ts` — REQ-11: the New group dialog opened from Tiles creates an empty group titled `New group`.
- `web/src/features/notes.ts`, `web/src/features/notespanelstate.ts`, `web/src/render/notespanel.ts` — REQ-12: the panel opened and anchored from a tile glyph; shown in Tiles; the active tile as the panel's session.
- `web/src/features/diff.ts`, `web/src/features/diffbutton.ts`, `web/src/features/diffviewer.ts` — REQ-13, REQ-26: counts polled for every on-screen tile; the viewer hosted in a tile.
- `web/src/features/effort.ts` — REQ-14: dismiss from a tile's model.
- `web/src/render/locationpanel.ts`, `web/src/features/focus.ts` — REQ-15: the location panel opened from a tile's readout (focus.ts only if the panel's owner lives there).
- `web/src/features/shortcuts.ts` — REQ-5, REQ-30: ⌥⌘1–9/0 in Tiles bring on screen; hidden ended skipped.
- `web/src/features/launch.ts` — REQ-5: a launch from Tiles brought on screen.
- `web/src/features/notify.ts` — REQ-32: the stack placed below the tab bar instead of the removed toolbar.
- `web/src/style.css` — tab bar, tile two-line header, chips, reveal line, grid shapes by count.
- `web/src/main.ts` — one-line registration only, if a new controller is added.
- `docs/design/ux-flows.md` ("Shape — Tiles", the strip and density paragraphs) and `docs/design/design-system.md` ("The two views", "Tiles" row, strip-card sentences, the notification-stack "below the density toolbar" clause, line 447's "snapshot strips") — say what is true now.
- `web/e2e/helpers/*` — new helpers for tabs, chips, tile controls and hide-ended, if the specs need them.

### Existing tests this breaks
- e2e-specs: `web/e2e/tiles.spec.ts:61` (End from a tile footer), `:150` (Remove backfills from the strip), `:327` (density switch promotes), `:388` (strip card promotes), `:438` (density change vs stripped session), `:513` (socket count after promotion) — rewrite against tabs/chips; `:566`, `:600`, `:681`, `:805` keep their intent with new locators.
- e2e-specs: `web/e2e/tiles-launch.spec.ts:50` (full 2×2 demotes the lowest-priority tile → replaces the active tile).
- e2e-specs: `web/e2e/views.spec.ts:169` (the whole prefs object gains `hideEnded`) and any click on the old density buttons in it.
- e2e-specs: `web/e2e/shell.spec.ts` (the whole empty-daemon `/api/state` snapshot gains `prefs.hideEnded`).
- e2e-specs: `web/e2e/focus-marker.spec.ts:25` (strip card), `web/e2e/groups-select.spec.ts:399` (Tiles strip), `web/e2e/terminals.spec.ts:534`, `:757` (switch in a tile footer → header), `web/e2e/shortcuts.spec.ts:52` (⌥⌘0 promotes → brings on screen), `web/e2e/notes.spec.ts:1107` (Tiles hides the panel — check).
- render-tests: `web/render/tiles.spec.ts:80`, `:114` (footer End button), `:181`, `:219` (strip); `web/render/surfaces.spec.ts:102`, `:144`, `:168`, `:305` (spinner in a tile footer → header); `web/render/shortcuts.spec.ts:143`, `:204` (promote); `web/render/notes.spec.ts:155` (marker before context → glyph), `:184` (strip cards), `:548` (popped panel hidden in Tiles); `web/render/usage.spec.ts:276`, `:354` (strip card timer); `web/render/helpers/tiles.ts`, `web/render/helpers/rail.ts` (strip helpers).
- web-tests: `web/src/render/tiles.test.ts` (footer actions, strip), `web/src/sessions/live.test.ts` (top-N and density membership), `web/src/render/masthead.test.ts` (density buttons), `web/src/protocol/prefs.test.ts`, `web/src/api/prefs.test.ts`, `web/src/protocol/messages.test.ts`, `web/src/ws.test.ts` (prefs shape via factories), `web/src/render/dragreorder.test.ts` (check).
- daemon-tests: `internal/server/prefs_test.go` (the no-field message, the full echo), `internal/server/state_test.go:33` (the whole snapshot literal gains `prefs.hideEnded`), `internal/server/prefs_concurrency_test.go`, `internal/server/prefs_rail_test.go` (check whole-prefs comparisons).

## Edge Cases

1. A session moved to another group (Move to, drag, rail, another window) while its tile shows in a group tab leaves that grid; in All it stays. → E6
2. The chosen group tab's group is deleted (here or in another window) → the tab bar returns to All. → R4
3. The chosen tab restored after a reload names a group that no longer exists → All. → W6
4. Session storage unavailable → the chosen tab starts at All every load and nothing throws (kb:lesson/browser-storage-unavailable-is-a-source-state). → W6 (shared with edge case 3)
5. A session ends while its tile is maximised → the grid restores with the ended tile in its slot. → W3
6. A session ends while its tile shows and ended sessions are hidden → the tile stays (REQ-3); on the next tab change it is neither tile nor chip. → W5
7. The focused session ends while ended sessions are hidden → its rail card stays until focus moves; then it leaves and the count drops. → E9
8. Hide toggled on while the focused session is already ended → its card stays; the reveal line counts the others. → R11
9. Every member of a group has ended and hidden → its section shows with no cards and a zero count; its tab shows the empty-tab message and the row's reveal line. → R12
10. Lowering the limit from 3×2 to 2×2 with an active tile past slot 4 → it becomes a chip and the active tile moves to the first tile. → W2
11. A launch from Tiles when the session's group tab is not chosen and the chosen tab is All → stays on All (All holds it); when the chosen tab is another group → switches to its group tab. → W4
12. ⌥⌘1–9 / ⌥⌘0 naming a session already in the grid → it becomes the active tile; nothing moves. → R7
13. The inbox's session is in the current grid → it is not listed; when every waiting session is in the grid the inbox reads `nothing waiting elsewhere`. → W7
14. Unread idle (finished, unlooked-at) sessions are not in the inbox (spec decision). → W7 (shared with edge case 13)
15. Dropping a tile on its own group's tab, on All, or outside the tab bar → no request is sent. → R8
16. Two windows: one hides ended, the other follows from the echo; one changes the limit, the other's grid follows. → E1, E9 (shared with edge case 7)
17. Daemon restart with `hideEnded: true` and `density: 3x2` → both survive. → E1 (shared with edge case 16), E9 (shared with edge case 7)
18. A persisted prefs blob from before this plan (no `hideEnded`) or with a non-boolean → loads `false`, other prefs intact. → D2
19. `/clear` in a tile's pane (new `session_id`, same tmux target) → the tile keeps its slot, title and tab; nothing here keys on `session_id`. → untested: membership keys on the Muster session id, which `/clear` never changes (kb:adr/lifecycle-resume-rebinds-existing-session); no new path reads `session_id`.
20. Hook loss or reordering changes a tile's state late → state chrome updates in place; membership never moves (INV-2). → E5
21. tmux pane death without `SessionEnd` → liveness marks the session ended; its tile stays as ended (REQ-3). → E5 (shared with edge case 20)
22. Daemon down → REQ-31's controls disabled, tiles keep their last state. → R13
23. The note panel opened from a tile, then a tab change removes that tile → the anchored panel closes, saving at once. → E7
24. The diff viewer open in a tile, then the tile is swapped out → the viewer closes; the session's viewer state survives per session and tab as today. → R9
25. A focused Select-mode selection holds an ended session when hide is toggled on → it leaves the selection; the bar count drops. → R11

## Acceptance Criteria

### Daemon
- **D1**: `PUT /api/prefs` with `{"hideEnded": true}` stores it and broadcasts a `prefs` echo whose object carries `"hideEnded": true` and every other field unchanged.
- **D2**: a persisted prefs blob without `hideEnded`, or with a non-boolean `hideEnded`, loads `hideEnded: false` and keeps every other stored field.
- **D3**: `PUT /api/prefs` with a non-boolean `hideEnded` answers 400 `invalid_request` with the message `hideEnded must be a boolean`.
- **D4**: the defaults before any PUT include `"hideEnded": false`.
- **D5**: `density` still accepts exactly `2x2` and `3x2`.

### Web
- **W1**: the tab list is All, the groups in rail group order, then Ungrouped exactly while some shown session has no group.
- **W2**: grid membership honours INV-4 for every bring-on-screen path and limit change, filling free slots first and otherwise taking the active tile's slot; a lowered limit moves the last tiles in grid order to the row.
- **W3**: no input but a developer action removes a tile (INV-2), including a session ending, a state change and a maximised tile's session ending.
- **W4**: bring-on-screen picks the chosen tab when it holds the session, else the session's group tab or Ungrouped.
- **W5**: the hidden-ended filter excludes ended sessions from every list INV-3 names, except the focused session and tiles already in the grid.
- **W6**: the chosen-tab restore returns All when storage is unavailable or the stored group no longer exists.
- **W7**: the inbox set is the sessions in needs input or failed that are not in the current grid.
- **W8**: the prefs decoder reads `hideEnded`, defaulting to false when absent.

### Render
- **R1**: in `tiles-groups`, the tab bar reads All, each group in rail order, Ungrouped, `+`, the inbox and `Tiles actions`, each tab's dots in attention order with ended hollow and its count.
- **R2**: in `tiles-four`, `tiles-over-limit` and `tiles-over-limit-3x2` the grid holds 4, 4 and 6 tiles laid out 2×2, 2×2 and 3×2, and one- and two-tile tabs fill and split the grid; each tile's footer geometry matches its terminal's real size.
- **R3**: in `tiles-over-limit`, the off-screen row reads `off-screen` then the live chips and then the ended chips dashed.
- **R4**: clicking a tab in `tiles-groups` shows only that tab's sessions, the choice survives a page reload, and a removed group's stored tab falls back to All.
- **R5**: a tile header in `tiles-groups` holds the REQ-24 items in order, the second line the REQ-25 items, the footer geometry, `live` and the diff chip (in `diff-tiles`).
- **R6**: at `tiles-groups-3x2` in a 1280×800 viewport every tile's switch, ⤢ and ⋯ boxes lie inside the tile and the title carries its full text as hover.
- **R7**: ⌥⌘1 and ⌥⌘0 in Tiles switch to the session's tab when needed and make its tile active, without moving keyboard focus; on a session already in the grid nothing moves.
- **R8**: a tile dropped on All, on its own tab, or outside the tab bar sends no group request; while over a group tab that tab is outlined.
- **R9**: the diff chip opens the viewer inside its tile, measured within the tile's box; the chip again restores the surface; Escape does too.
- **R10**: the tile model in `tiles-groups`'s effort-mismatch session renders in the warning colour with a hover naming both levels.
- **R11**: in `hide-ended`, the rail shows no ended card, summary dot or count except the focused one, the count reads `n of m`, the foot reads `N ended hidden · Show`, the tab dots and counts leave ended out, and the off-screen row ends in the reveal line.
- **R12**: in `hide-ended-all-ended`, the group's section shows empty with a zero count and its tab shows the empty-tab message and the reveal line.
- **R13**: with the daemon down, `+`, the group control, the hide/show items and `Show` are disabled while tabs and tiles keep their last state.
- **R14**: the location panel opens on hovering a tile's repo readout in `tiles-groups`, listing the added directories, and the readout reads `<folder>+2`.
- **R15**: Settings › General shows a `Tiles` fieldset with `2×2` and `3×2` radios, the pref's value checked; Tiles has no density control.
- **R16**: the in-page notification stack's top edge lies below the tab bar's bottom edge in Tiles.
- **R17**: an empty group tab in `tiles-groups` reads `No sessions in <name> yet` with how to add one.

### E2E
- **E1**: choosing `3×2` in Settings grows the grid to six in this window and a second window, and the choice survives a daemon restart.
- **E2**: dragging a tile onto another group's tab moves the session to that group and it leaves the current group tab's grid; `+` creates a group whose tab appears.
- **E3**: swapping a live chip into the active tile hands the replaced session's socket over so open Claude sockets equal the grid's tiles (INV-1), and a bystander tile keeps its geometry.
- **E4**: changing tab and maximising then restoring keep INV-1's socket count and the grid's prior order.
- **E5**: Stop from a tile's ⋯ leaves the tile in its slot as the dead surface with Resume through state changes and the 1 s tick, and after a tab change it is a dashed chip whose click offers Resume and Remove.
- **E6**: the tile's group control moves a session via Move to and it leaves the group tab's grid but stays in All's.
- **E7**: a tile's note glyph opens the note panel; text typed there is saved to that session, the two-step Escape closes it and returns focus to that tile's terminal.
- **E8**: a session waiting on the developer in another group shows in the inbox and picking it switches to its tab and makes its tile active.
- **E9**: Hide ended sessions from the rail ⋯ hides ended sessions in both views in this window and a second window, survives a daemon restart, keeps the focused ended card until focus moves, and `Show` brings them back.
- **E10**: clicking a tile's model with the effort warning clears the warning for that session and leaves others' warnings.
- **E11**: a launch from Tiles with a full grid replaces the active tile and puts keyboard focus in the new terminal.

### Automated Checks

```checks
D1 make test
D2 go build ./...
D3 make lint
D4 make check-render-fixtures
W1 make web-build
W2 make web-test
W3 make web-lint
R1 make render-test
E1 make e2e
X1 ! rg -n "tiles-strip|density-toolbar|density-2x2-btn|density-3x2-btn" web/index.html web/src --glob '!*.test.ts'
X2 ! rg -n "renderTileFooterActions|renderStrip" web/src --glob '!*.test.ts'
```

X1 and X2 exclude unit tests only because none legitimately need those strings; E2E and render
specs are inside the net through the build of `web/src` only, so a spec naming an old id fails its own
locator instead.

### Reviewer-Verified
- **V1**: no `any` types in new web code.
- **V2**: the tile matches the prototype screenshots `01`–`10` in what it shows and where (appearance; the prototype's code is not the reference).
- **V3**: the hide/show items, reveal line and `n of m` match mockup A.
- **V4**: the tiles controller holds no pure decision inline that W1–W7 test elsewhere twice (one owner per decision).
- **V5**: `docs/design/ux-flows.md` and `docs/design/design-system.md` no longer describe the strip, the density toolbar or the footer action row.

## Doc Delta

**tiles** — becomes true:
- Tiles shows a tab bar under the masthead: All, each group in the rail's order, then Ungrouped while any session has none, then `+`, the inbox and a Tiles ⋯ menu; each tab shows a state dot per session (hollow when ended) in attention order and a count; the chosen tab is per-window and survives a reload.
- A tab's grid holds its live sessions, up to the tile limit (`prefs.density`: 2×2 four, 3×2 six), filled in attention order on a tab's first visit and changed after that only by the developer, sized 1, 2 across, 2×2 or 3×2; live sessions past the limit and ended sessions are title chips in a one-line off-screen row. A session that ends on screen keeps its tile until swapped out, a tab change or leaving Tiles.
- Clicking a tile makes it active; a session brought on screen (a chip, the inbox, a chord, a launch) takes a free slot or the active tile's.
- ⤢ or a header double-click maximises a tile; ⤡ restores the grid as it was.
- A tile's header carries the state dot, note glyph, title, bypass chip, repo readout with `+N`, `↳`, context, timer, the surface switch, ⤢ and ⋯; its second line the model with effort, the group control and the state word; its footer the geometry, `live` and the diff chip.
- Dragging a tile's header onto a group tab moves the session to that group.
- The inbox lists sessions in needs input or failed that are not in the grid and brings the picked one on screen.
- While ended sessions are hidden, the tab dots, counts and off-screen row leave them out, and the row ends in `N ended hidden · Show`.

**tiles** — stops being true:
- "a grid of live terminal tiles over a snapshot strip"
- "The live grid holds the top N sessions by attention, filled at view entry and when the grid grows; every other session is a snapshot card in the strip, in the rail's order"
- "The grid and strip ignore groups and render the flat list."
- "Clicking a strip card promotes it."
- "A session launched from Tiles is promoted into the grid, demoting the lowest-priority tile when full"
- "A tile with a note shows the note marker before its context readout"
- "Density (`prefs.density`, 2×2 or 3×2) sets N and every tile's geometry"
- "a footer action row with Stop, Resume, Remove and the surface switch"
- "Snapshot cards render static state only"

**views** — becomes true:
- The Tiles density is the per-tab tile limit, 2×2 or 3×2, set in Settings; Tiles has no density control of its own.

**views** — stops being true:
- The density control as part of the view switcher's controls.

**settings** — becomes true:
- General holds a Tiles section offering the tile limit, 2×2 or 3×2, defaulting to 2×2.
- Hide ended sessions is a preference, off by default, switched from the rail's ⋯ and the Tiles ⋯.

**settings** — stops being true:
- "and the view and density controls (kb:spec/views)" — the density part.

**rail** — becomes true:
- The rail's ⋯ menu offers Hide ended sessions, or Show ended sessions with the number hidden; while hidden, ended cards and their summary dots and counts are absent except the focused session's, the count reads `n of m`, the rail ends in `N ended hidden · Show`, and Select's All, the number chords and the default focus skip them.

**rail** — stops being true:
- nothing.

**groups** — becomes true:
- Each group, and Ungrouped, is a tab in Tiles; a tile dropped on a group tab joins that group, and `+` in the tab bar opens the New group dialog.
- While ended sessions are hidden, a section's summary leaves them out.

**groups** — stops being true:
- "The Tiles grid and strip ignore groups and render the flat list (kb:spec/tiles)."

**notes** — becomes true:
- A tile's note glyph opens the same panel, anchored under that glyph, with the same behaviour; in Tiles the active tile's session is the one whose popped-out panel shows.

**notes** — stops being true:
- "It is hidden in Tiles and returns to the same place in Focus."
- "its Tiles strip card" and "A tile's header carries the same marker before its context readout."

**diff** — becomes true:
- Each tile's footer ends in the diff chip, polled as the Focus button is for every tile on screen; it opens the viewer inside the tile.

**diff** — stops being true:
- "No tile shows it; a session left on the viewer shows its terminal in its tile and the viewer again back in Focus."
- "while the page is visible and in Focus" (the poll also runs for on-screen tiles).

**surfaces** — becomes true:
- The `claude | shell | ▾ | docs` segment sits in the mainhead and in a tile's header.

**surfaces** — stops being true:
- "in a tile's footer (kb:adr/surfaces-shell-control-in-tile-footer)"; "or a tile footer"; "or strip card".

**actions** — becomes true:
- A tile reaches Stop, Resume and Remove through its ⋯; an ended session's chip in Tiles opens its menu.

**actions** — stops being true:
- "from tile footers"; "Tile footers have separate buttons."; "strip" in the card menu's list of hosts.

**shortcuts** (touched) — becomes true:
- In Tiles, ⌥⌘1–9 and ⌥⌘0 bring the session on screen in a tab holding it; hidden ended sessions are skipped.

**shortcuts** — stops being true:
- "in Tiles this promotes the session into the grid".

`docs/protocol.md`'s `railDensity` "and the Tiles strip" wording rides the Protocol Contract merge.

## Out of scope

- Reaching a group's tab from its rail header ⋯ menu — the "Tiles per group" entry asked for it; the tab bar is the way in.
- A separate setting for whether new sessions start hidden — a launched session is alive, so `hideEnded` never touches it.
- Making `terminalRegistry.takeover`'s global mutex per-session — the `TODO.md` note's trigger ("past 3×2") is not reached.

Nothing here is filed to `TODO.md`.

## Implementation Notes

**Hints (non-binding):**
- `web/src/sessions/live.ts`'s `densityCount` already maps `3x2` → 6; `applyDensity`, `initialLive` and `promote` encode the top-N rule this plan replaces.
- The prototype rendered the tab bar into a `#ws-bar` host and kept per-window `maximised`/`beforeMax` state; its inbox text strings are the ones the Testable UI table transcribes.
- `orderRail` (`web/src/sessions/sort.ts`) and the section derivation (`web/src/sessions/sections.ts`) are where the rail's visible order is computed for both the rail and the chords; one hidden-ended filter there reaches the rail, chords, Select All and default focus together.
- `features/diff.ts` polls one session; the diff summary endpoint is per session, so up to six polls run every 5 s in Tiles.
- The card menu is `railMenu.open(request)` (already a tiles dep); the header ⋯ placement is the Focus mainhead's (kb:adr/focus-header-holds-switch-and-session-menu).
- Ungrouped is group id 0 on the wire, `groupId: null` on a session (kb:adr/rail-ungrouped-is-section-zero-on-the-wire); a drop on Ungrouped is `PUT /api/sessions/group` with `groupId: null`.
- `storedPrefs` decodes `updateCheck` as `*bool`; a non-boolean there fails the whole unmarshal. `hideEnded` must not (D2), so decode it independently.

**Decisions** (each a `proposed` ADR at approval, `refs: [plan:grouped-tile-view]`):
1. `tiles-group-tabs-capped-grid-off-screen-row` — supersedes kb:adr/tiles-live-top-n-snapshot-rest.
2. `tiles-bring-on-screen-free-slot-else-active-tile` — supersedes kb:adr/tiles-launched-session-promoted-into-grid; amends kb:adr/tiles-sticky-live-membership (membership also set on a tab's first visit).
3. `tiles-ended-tile-stays-until-swapped` — the on-screen-never-vanishes rule, covering the focused rail card under hide.
4. `surfaces-switch-in-tile-header` — supersedes kb:adr/surfaces-shell-control-in-tile-footer (the two-line header frees the room).
5. `diff-chip-in-tile-footer-polled-per-visible-tile` — supersedes kb:adr/diff-counts-polled-for-focused-session and extends kb:adr/diff-entry-button-in-size-row.
6. `notes-panel-opens-from-tile-glyph` — supersedes the "hidden in Tiles" clause of kb:adr/notes-popout-per-session-anywhere-in-window and the tile-marker clause of kb:adr/notes-glyph-before-title-marker-on-repo-line.
7. `views-tile-limit-set-in-settings` — the density pref, values unchanged, set in Settings; 3×3 rejected as too dense.
8. `rail-hide-ended-saved-pref-both-views` — `hideEnded`, a ⋯ item in each view plus a reveal line, chosen from mockup A with C's reveal line.
9. `tiles-inbox-counts-needs-input-and-failed` — unread idle stays out.
10. `tiles-chosen-tab-per-window-session-storage` — per window, through the guarded storage accessor (kb:adr/connection-storage-accessor-resolves-per-call).

**Spec corrections:** the spec's requirement 6 listed "Restart…" in the tile menu; the card menu has
no per-session Restart (kb:spec/actions), so the tile menu is the card menu as it is.

**Doc upkeep (orchestrator):** move `TODO.md`'s "Tiles per group" and #134 entries to
`docs/history/todo-done.md`; the `/land` subject closes #134. `SPEC.md` mentions of the Tiles strip,
if any, are the orchestrator's at Completion.
