# Browser review: Grouped Tiles view

**Plan**: grouped-tile-view
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 21496 words (budget 30000)
**Rig**: `make web-build build` at acaf4afe under `bin/gatelock run --exclusive`. Scratch daemons came from `web/e2e/helpers/fixtures.ts`: data dir `$TMPDIR/muster e2e-565e3832-*` (space-bearing), tmux socket `<data dir>/tmux.sock`, stub `claude` from `helpers/daemon.ts`. Headless Chromium at 1280×800, 1000×760 and 1600×950. One throwaway `web/e2e/zz-review-c2.spec.ts` (7 tests) ran in the foreground and was deleted afterwards. `git status --porcelain` shows nothing of mine; the entries left are the orchestrator's and the other reviewers'.

Gates log (cycle 2, `gates-grouped-tile-view-c2b`): 0 failed lines, so the app I drove is the one that ships.

Delta scope: `git diff ff8426f9..HEAD` touches `.thead .nm`/`.wh` and the `540px` container query, `displayedOrder`, the empty-grid host (`renderEmpty`, `gridEmpty`), refill on an emptied grid (`settleGrid`), the `.tdot` palette and chip dot title, the Tiles ⋯ hidden count, the hide-ended keep rule (`keepIdFor`), the tile glyph's close (`pressGlyph`), the tile model readout (`writeModelReadout`), the diff poll ids (`visibleIds`) and the server-side `hideEnded` prefs field. Only those cells were re-measured. Pop-out (`/doc.html`) hosts no surface of this plan, so every pop-out cell stays N/A.

## Delta

| Prior issue | Fix commit | Verified how |
|---|---|---|
| Major 1: title squeezed to its 2rem floor before the readout | 849fae90 (`.nm` `flex: 0 1 auto; min-width: 6rem`, `.wh` `flex: 0 1000 auto; min-width: 8ch`) | 1280 2×2: `many-session-01` rename button 113 px = its natural width, readout cut 210→130 px, screenshot shows the full title and `muster-e2e-repo-56…`. `b-wait`/`u-fail`/`df-sess` fit in full (button 42 px inside the 90 px floor). A 31-char title: readout drops to its 54 px (8ch) floor first, then the title ellipsizes at 188 px. The same holds at 1000 2×2, 1280 3×2 and 1600 3×2. **Fixed.** |
| Major 2: Tiles chords counted flat order | 849fae90 (`displayedOrder` → `visibleCards` in both views) | c-u1/c-u2 ungrouped and launched first, c-a/c-b/c-e in `grp`. Rail ids `[3,4,5,1,2]`. In Focus, ⌥⌘1–5 pick c-a, c-b, c-e, c-u1, c-u2. In Tiles from `grp`: the same five, with ⌥⌘4 switching to `Ungrouped2`. `document.activeElement` stays `BUTTON.tt` throughout. **Fixed.** |
| Minor 1 (e2e-specs): chord spec could not fail | b3a783eb | Spec now launches `ch-u1` first and asserts ⌥⌘4 → Ungrouped. That is a statement, so it is noted here and not re-reviewed (prior Minors are the orchestrator's). |
| Minor 2 (decision): all-ended tab blank | 849fae90, decision B | The decision's outcome is measured in the matrix rows for REQ-28 below. **Implemented as decided.** |

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-24 | tiles | data | short title shows in full at 2×2 / 3×2 | pass | 1280 2×2, 1000 2×2, 1280 3×2, 1600 3×2: every short title's button width = natural width (42–114 px); `title` hover = full text |
| REQ-24 | tiles | data | readout gives way before the title | pass | 1280 2×2: `.wh` 210→130/152 px while the titles stay whole; a 31-char title: `.wh` at its 54 px floor and `.nm` 188 px, ellipsis |
| REQ-24 | tiles | data | switch, ⤢, ⋯ inside the tile (540 px container wrap) | pass | `.tcluster` inside the tile box in all 22 tiles measured. Head is 44 px (one line) at 1280 2×2 and 69 px (wrapped) at 1000 2×2, 1280 3×2 and 1600 3×2 (tile width 532 < 540); 114 px with the 31-char title |
| REQ-24 | tiles | down | header unchanged after SIGTERM | pass | 1600 3×2 measurements identical before and after; banner `display:block` "musterd unreachable — …" |
| REQ-5/30 | tiles | data | chord N = rail's Nth displayed card | pass | see Delta row 2 |
| REQ-5/30 | focus | data | chord N = rail's Nth displayed card | pass | ⌥⌘1–5 → c-a, c-b, c-e, c-u1, c-u2 = rail order |
| REQ-30 | tiles | data (hidden) | chord skips the hidden ended card | pass | c-e ended and hidden, All tab: ⌥⌘1–4 → c-a, c-b, c-u1, c-u2 |
| REQ-28 | tiles | data | all-ended group tab (hideEnded off): pointing line above the chips | pass | gamma: `#tiles-tab-empty` display flex, opacity 1, box 0,78–1280,688 under tab bar 46–78 and over the row 688–720; text `Nothing on screen in gamma — click a chip below`, no add hint; row `off-screen g-2 g-1`; tmux clients 0 |
| REQ-28 | tiles | data (hidden) | all-ended group tab with every member hidden: REQ-28 text | pass | gamma (tab `gamma0`): `No sessions in gamma yet — drag a tile's header onto its tab, or use a tile's group control` at 0,78–1280,694; row `2 ended hidden · Show` (the decision's dissent: "click a chip below" would be false here) |
| REQ-28 | tiles | no data | empty group tab | pass | omega: `No sessions in omega yet — …` with hint at 0,78–1280,720; `#tiles-row` hidden, display none |
| REQ-28 | tiles | down | message keeps its place | pass | after SIGTERM, kappa line at 0,110–1280,688 under the bar (shifted to 78–110 by the banner), row 688–720 |
| REQ-2 | tiles | data | emptied grid stays empty (decision B) | pass | kappa 4 tiles moved to omega by API → grid 0 tiles after 1.5 s; pointing line shown, chip k-5, tmux clients 0 |
| REQ-2 | tiles | data | session moved into an emptied, visited tab stays a chip | pass | k-1 moved back → grid `[]` after 1.5 s, row `k-1 k-5`, line still shown |
| REQ-22 | tiles | data | tab dots in state colour, ended hollow | pass | needs_input rgb(242,163,60) = `--amber`, failed rgb(231,127,127) = `--rose`, started rgb(178,182,195) = `--fg-muted`, working rgb(86,197,208) = `--teal`, idle rgb(152,157,177) = `--idle`; ended transparent + `1px solid` rgb(178,182,195); 7×7 each; `title` = state word |
| REQ-27 | tiles | data | chip dots in state colour, not squashed, state word | pass | chips started/started/working/ended: same colours, 7×7, `aria-hidden="true"`, `title` `started`/`working`/`ended` |
| REQ-18/30 | tiles | data | Tiles ⋯ count leaves out an ended tile still on grid | pass | d-st stopped on grid (grid stays `[1,2,4,5]`), d-en ended off grid, hide on → menu `Show ended sessions1 hidden`, row `1 ended hidden · Show` |
| REQ-18 | tiles | data | hide toggle reaches the daemon | pass | `/api/state` `prefs.hideEnded` true after the menu item (three tests) |
| REQ-19/20 | focus | data | rail foot after hide, keep rule for focus only | pass | switching to Focus: `#rail-reveal` display block `2 ended hidden · Show`, count `6 of 8` (the on-grid ended tile is no longer kept once Tiles is left) |
| REQ-12 | tiles | data | glyph again closes, focus returns to that tile's terminal | pass | pointer close: activeElement `TEXTAREA.xterm-helper-textarea` "Terminal input" inside the tile; keyboard (Enter on glyph twice): same; tile B closed → focused tile id 2 = B |
| REQ-12 | tiles | data | opening another tile's note closes the first | pass | glyph A then glyph B: `aria-expanded` A false, B true |
| REQ-25 | tiles | data | model (effort) warning colour + hover | pass | `Opus 4.5 (high)`, `.eff.warn` rgb(232,207,90), title `Asked for max — Opus 4.5 started at high.` |
| REQ-14 | tiles | data | model click dismisses the warning | pass | after click `/api/state` effortWarning null; `.eff` class `eff`, title "" |
| REQ-26 | tiles | data | diff chip re-polled (`visibleIds` refactor) | not measured | Note 1 |
| §7 | tiles | data | open clients = live tiles on the touched paths | pass | all-ended tab 0 clients; emptied grid 0 clients |
| any | pop-out | any | — | N/A — `/doc.html` hosts the reader; no surface of this plan renders there | |

## Issues

### Critical

(none)

### Major

(none)

### Minor

(none)

### Notes

1. **[note]** I did not re-measure REQ-26's re-poll after the `polledIds` → `visibleIds` change. The diff is behaviour-preserving (Focus → `[focusedId]`, Tiles → on-screen ids), and `tiles-controls.spec.ts` "a tile's diff chip … follows the checkout within the poll" was green in the gate run. A green spec is not a result for this cell.
2. **[note]** I did not re-measure `hideEnded` surviving a daemon restart after the server's `prefsFields` change. Its PUT round-trip was measured (three times), and the restart is `hide-ended.spec.ts` E9's.
3. **[note]** A tile's `.nm` reports scrollWidth 12–13 px more than its clientWidth even when its rename button (113/113) fits whole. The screenshot shows the full title with no ellipsis. Instrument caveat only; this is not a defect.
4. **[note]** Outside the delta: with the daemon down, off-screen chips keep `disabled=false` while the tab `+`, the group control and `Show` are disabled. Nothing in this cycle's diff touches chip enabling, and REQ-31 does not list chips.
