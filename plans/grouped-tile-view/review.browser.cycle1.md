# Browser review: Grouped Tiles view

**Plan**: grouped-tile-view
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 21496 words (budget 30000)
**Rig**: `make web-build build` at b5ccd471 (dirty only in plan.md/orchestration-state.json), scratch daemons from `web/e2e/helpers/fixtures.ts` (data dir `$TMPDIR/muster e2e-565e3832-*`, space-bearing; tmux socket `<data dir>/tmux.sock`; stub `claude` from `helpers/daemon.ts`), headless Chromium 1280×800 (plus 1600×950 and 1000×760), seven throwaway `web/e2e/zz-*.spec.ts` probes run in the foreground under the gate lock, all deleted; `git status --porcelain` shows nothing of mine.

Gates log (cycle 1): 0 failed lines — the app driven is the one that ships.

Hosts: **tiles** (`#view-tiles`) hosts every Tiles surface; **focus** hosts the rail rows (REQ-18–20, REQ-30); **pop-out** (`/doc.html`) hosts the reader only and no surface this plan adds, so every pop-out cell is N/A. Daemon-down = SIGTERM of the scratch daemon (`daemon.kill()`), then measured after 2.5–3 s.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-1 | tiles | data | tab bar under masthead, All · groups in rail order · Ungrouped · + | pass | masthead b=46, `#tile-bar` 46–78; tabs `All13 | alpha10 | beta1 | gamma1 | Ungrouped1`, `+` after; rail section order big, other, Ungrouped matches |
| REQ-1 | tiles | data | chosen tab survives reload; deleted group → All | pass | reload: `keep2` aria-selected=true; DELETE group → `All2` selected |
| REQ-1 | tiles | no data | All only, placeholder | pass | tabs `All0*`; `#tiles-empty` display flex; grid/row display none |
| REQ-1 | tiles | down | tabs keep last state | pass | after SIGTERM tabs identical, banner `display:block` "musterd unreachable…" |
| REQ-2 | tiles | data | first visit fills in attention order, cap 4/6 | pass | All 2×2: needs-input, failed, a1, a3 (matches `statePriority`); alpha 2×2 4 tiles, 3×2 6 tiles |
| REQ-3 | tiles | data | ended tile stays with Resume; after tab change a dashed chip | pass | ids [1,2] unchanged 2.5 s after end; `.dead-surface`, endcap "session ended now · last state: started Resume"; after All→grp: ids [1], chip `e-b` class `chip ended`, border dashed |
| REQ-3/20 | tiles | data (hidden) | ended tile stays under hideEnded; next tab change neither tile nor chip | pass | ids [1,2] with tile 1 `ended`; after tab change ids [2], no chip, row `1 ended hidden · Show` |
| REQ-4 | tiles | data | click makes active (outlined); default first | pass | first tile `active`, outline solid 1px rgb(106,114,134); click tile 2 footer → class moves |
| REQ-4 | tiles | data | active leaves → first | pass | 3×2→2×2 with slot 6 active → active id 1 |
| REQ-5 | tiles | data | chip takes active tile's slot | pass | before [1,3,4,5] active 3 → chip a6 → [1,6,4,5], a3 now a chip, a6 active |
| REQ-5 | tiles | data | inbox pick switches tab, active | pass | pick `o-wait` → tab `other3` selected, active `o-wait`, inbox → `nothing waiting elsewhere` |
| REQ-5 | tiles | data | launch replaces active, focus into terminal | pass | before [1,2,3,4] active slot 3 → [1,2,8,4]; `activeElementInsideTerminal("fresh")` true |
| REQ-5 | tiles | data | chord selects without moving keyboard focus | pass | ⌥⌘1: active changes, `document.activeElement` stays `BUTTON.diffbtn` |
| REQ-5/30 | tiles | data | chord N counts the cards as displayed | FAIL | Focus ⌥⌘1–4 → c-a, c-b, c-u1, c-u2 (rail order); Tiles ⌥⌘1–4 → c-u1, c-u2, c-a, c-b (Major 2) |
| REQ-6 | tiles | data | ended chip opens card menu | pass | menu `Actions for a-end1`: Mark as unread, Resume, Remove…, Pin, groups, No group |
| REQ-7 | tiles | data | ⤢ fills grid; ⤡/dblclick restores order | pass | max tile 1,79 1278×720 = grid 0,78–1280,800; label `Back to the grid`; geo 169×27 = tmux 169x27; dblclick header → [1,2,3] as before |
| REQ-8 | tiles | data | ⋯ = card menu; no Stop/Resume/Remove button on a live tile | pass | tile buttons: Note, rename, switch, Maximise, Session actions, model, group, diff only |
| REQ-9 | tiles | data | group control opens Move to | pass | `alpha ▾` / `No group ▾` present; keyboard Move to covered by focus cell below |
| REQ-9/31 | tiles | down | group control disabled | pass | all six `.ingroup` `disabled=true` |
| REQ-10 | tiles | data | drop on group tab moves; tab outlined while over | pass | mid-drag `tt drop-target`, outline solid rgb(52,58,74) (visible in screenshot); after drop tab counts big18/other3, grid [2,3,4] |
| REQ-11 | tiles | data | + opens `New group`; new tab last, not chosen | pass | dialog title `New group`; after create tabs `All7*`, `newg0`, `Ungrouped7` |
| REQ-11/31 | tiles | down | + disabled | pass | `#tile-new-group` disabled=true |
| REQ-12 | tiles | data | note panel anchored under the glyph | pass | glyph 669,88–682,101; panel 669,105–1069,196 inside viewport |
| REQ-12 | tiles | data | popped-out panel follows the active tile | not measured | see Note 4 |
| REQ-13 | tiles | data | diff viewer inside tile; Escape restores | pass | region 642,484–1278,776 inside tile 641,440–1279,799; chip `… Close diff ×`; Escape → no Diff region |
| REQ-13 | tiles | data | viewer content reachable | pass | `.dv-scroll` sh 510 > ch 225, wheel → scrollTop 285 |
| REQ-14 | tiles | data | model click dismisses warning | pass | before title "Asked for max — Opus 4.5 started at high.", after click title "" |
| REQ-15 | tiles | data | hover readout opens location panel | pass | `.loc-pop` 730,105–1110,290 visible, lists both added dirs |
| REQ-16 | tiles | data | 3×2 → 6 in this and a second window | pass | window A 6 tiles, window B 6 tiles |
| REQ-16 | tiles | data | lowering keeps first four | pass | [1..6] → [1,2,3,4]; window B 4 tiles |
| REQ-16 | settings | data | Settings › General Tiles radios, checked from pref | pass | fieldset legend `Tiles`, `2×2` checked, `3×2` unchecked |
| REQ-17 | tiles | data | inbox text | pass | alpha: `● 2 need you ▾` → items `b-wait needs input`, `u-fail failed`; All (both in grid): `nothing waiting elsewhere` |
| REQ-17 | tiles | no data | inbox reads nothing waiting | pass | `nothing waiting elsewhere` with no sessions |
| REQ-18 | focus | data | rail ⋯ item after Collapse/Expand all | pass | `New group…`, `Collapse all groups`, `Expand all groups`, `Hide ended sessions` |
| REQ-18 | tiles | data | Tiles ⋯ reads Show ended sessions N hidden | pass | `Show ended sessions3 hidden` |
| REQ-18/31 | tiles | down | hide/show item disabled | pass | Tiles ⋯ → `Hide ended sessions` disabled=true |
| REQ-18/31 | focus | down | hide/show item disabled | pass | `Rail actions` button itself disabled (Note 2) |
| REQ-19 | focus | data | foot reveal line | pass | `#rail-reveal` 0,774–299,800 display block, "2 ended hidden · Show", reachable without scrolling the `.cards` scroller (sh 2003 / ch 660) |
| REQ-19 | tiles | data | reveal line at row's right end | pass | `Show` 1239–1266 inside 1280; text `3 ended hidden · Show` |
| REQ-19 | tiles | data | Show restores | pass | after Show: tabs `All21 | big19`, dashed chips x-end1..3 back |
| REQ-19/31 | tiles | down | Show disabled | pass | row `Show` disabled=true |
| REQ-20 | focus | data | focused ended card stays until focus moves | pass | hide with x-end1 focused: 19 of 21, summary big 17 incl. 1 ended; focus o-live → 18 of 21, reveal "3 ended hidden" |
| REQ-22 | tiles | data | tab dots in state colour, hollow ended, count | pass | All: amber, rose, 7×grey, teal, 3× transparent bg with grey border; count 13 |
| REQ-23 | tiles | data | grid shape by count | pass | 1 tile 1278×720; 2 side by side 638.5×2; 3 → 2×2; 4 → 2×2; 6 → 3 cols × 2 rows |
| REQ-23 | tiles | data | each tile states its real geometry | pass | 2×2: footer 84×11 = tmux 84x11 ×4; 3×2: 56×10 = tmux 56x10 ×6 |
| REQ-24 | tiles | data | header items in order | pass | x order sdot 13, ng 29, nm 51, repo 90, ctx 311, tm 395, cluster 441 |
| REQ-24 | tiles | data | switch, ⤢, ⋯ inside tile at 2×2/3×2 | pass | every cluster box inside its tile at 1280 (2×2, 3×2 wrapped to line 2), 1600 3×2, 1000 2×2 |
| REQ-24 | tiles | data | title ellipsizes with full text as hover | FAIL | full-text `title` present, but short titles are cut: `b-wait` sw 55 / cw 32, `df-sess` 62/30, four tiles all read `many` (Major 1) |
| REQ-25 | tiles | data | model (effort) warning colour + hover; group control; state word | pass | `.eff.warn` rgb(232,207,90) vs model rgb(166,171,188); hover names max/high; `No group ▾`; `started` |
| REQ-25 | tiles | no data | model reads as the Focus header's | pass | tile `claude-haiku-4-5-20251001 (…)` = Focus mainhead's |
| REQ-26 | tiles | data | footer geometry, `live`, diff chip with Focus text, re-polled | pass | `84×12 live`, `5 files +4 −5 · View diff ›`; new file → `6 files +5 −5` within 6 s |
| REQ-26 | tiles | no data | diff chip absent until counts | pass | clean/no-repo tiles `.diffbtn` hidden, display none |
| REQ-26 | tiles | down | chips keep last counts | pass | tiles unchanged after SIGTERM |
| REQ-27 | tiles | data | one line `off-screen`, live first then ended dashed | pass | row 768–800 single line; a6 a7 long a2 then a-end1 a-end2 dashed |
| REQ-27 | tiles | data | every chip reachable with many | pass | 12 live + reveal at 1280 and 1000: sw = cw, last chip right 1114 (834 at 1000) < viewport; chips shrink, full title as hover (Note 6) |
| REQ-27 | tiles | data | row absent when nothing off-screen | pass | 3-session All: `#tiles-row` hidden, display none |
| REQ-28 | tiles | data | empty tab message | pass | `No sessions in delta yet — drag a tile's header onto its tab, or use a tile's group control` |
| REQ-28 | tiles | data | tab whose members have all ended (not hidden) | decision | grid hidden, no message, row at y 78–110, rest blank (Minor 2) |
| REQ-29 | tiles | data | no density control | pass | no `[data-density]` button anywhere; only `#tiles-grid[data-density]` |
| REQ-30 | focus | data | ended cards and summary out; `n of m` | pass | `19 of 21`; summary `big` 19→17→16 |
| REQ-30 | tiles | data | tab dots/counts and row leave ended out | pass | `All18 | big16` while 3 hidden; no ended chip |
| REQ-31 | tiles | down | tabs/tiles/row keep last state | pass | grid ids, chips and tabs identical before/after SIGTERM |
| REQ-32 | tiles | data | notification stack below tab bar | pass (anchor only) | `#notify-stack` top 86 > `#tile-bar` bottom 78; no card rendered (Note 3) |
| INV-1 | tiles | data | open clients = live tiles | pass | tmux attached clients: 3 tiles → 3; maximised → 1; restored → 3; ended tile → 1 live; two windows 4+4 shared → 4; launch → 5 (A {1,2,8,4} ∪ B {1,2,3,4}) |
| INV-2 | tiles | data | no tile leaves without a developer action | pass | end of a shown/active tile and 1 s ticks: ids unchanged |
| INV-4 | tiles | data | never above the limit | pass | every path measured stayed ≤ 4/6; maximised = 1 |
| Keeps focus | tiles | data | tab, group control keep focus over a tick | pass | `.tt` and `.ingroup` same node, connected, after 1.3 s; Tab+Enter selects next tab |
| §6 honesty | tiles | no data | no invented values | pass | `ctx unknown`, model `(…)`, masthead `5h unknown` |
| §6 honesty | tiles | down | daemon-down prominent | pass | banner display block across the top, tab bar shifts to 78–110 |
| §7 terminal | tiles | data | scrollback 0 | pass | every tile `.xterm-viewport` sh = ch (264/264, 240/240, 336/336, 648/648) |
| any | pop-out | any | — | N/A — `/doc.html` hosts the reader; no surface of this plan renders there | |

## Issues

### Critical

(none)

### Major

1. **[web-impl]** A tile's title gets squeezed to its 2rem floor while the repo readout keeps 160–210 px, so a short title can't be read at 2×2 on a 1280 px window. Measured: `b-wait` scrollWidth 55 / clientWidth 32, `u-fail` 47/32, `df-sess` 62/30. With 16 sessions titled `many-session-NN`, all four tiles read `many`, while the readout shows `muster-e2e-repo-565e3832-ZXOI…` (screenshot). Prototype 01 shows the opposite: titles in full, readout cut to `mou…` (V2). The CSS's own intent ("must not squeeze the title … 5rem floor, after which `.wh` ellipsizes") is not what renders: `min-width` computes to 30 px. — `web/src/style.css` `.thead .nm` / `.thead .wh` — The fix must make the readout give up its width before the title does. A title that fits in its tile's header must show in full at both limits, and a longer one must keep at least the floor the design names before the readout ellipsizes.
   id: web/src/style.css:.thead .nm:title squeezed before readout | confidence: 92

2. **[web-impl]** In Tiles, ⌥⌘1–9 count a different order from the rail and from Focus. The order they count appears nowhere on screen in Tiles. Measured: sessions c-a and c-b are in group `grp`, c-u1 and c-u2 are ungrouped, and the rail shows c-a, c-b, c-u1, c-u2. In Focus, ⌥⌘1–4 pick c-a, c-b, c-u1, c-u2. In Tiles (All tab) they pick c-u1, c-u2, c-a, c-b, and from the `grp` tab ⌥⌘1 switches to `Ungrouped`. `displayedOrder` in Tiles still returns the flat `orderRail` order, "the flat order the strip shows", and this plan removed the strip. `web/e2e/tiles-tabs.spec.ts:569` also says "the rail's displayed order … the third card is ch-b1". — `web/src/features/focus.ts` `displayedOrder` — The fix must make chord N in Tiles name the same session that chord N names in Focus: the rail's Nth displayed card, with hidden ended cards skipped.
   id: web/src/features/focus.ts:displayedOrder:tiles chord order differs | confidence: 90

### Minor

1. **[e2e-specs]** `tiles-tabs.spec.ts` "Opt+Cmd+N in Tiles switches to the tab holding the session…" could not have failed for browser Major 2. Every session in it is grouped, and with no Ungrouped section the flat order equals the displayed order. It needs a session whose flat position differs from its rail position, for example an ungrouped one launched before the grouped ones.
   id: web/e2e/tiles-tabs.spec.ts:Opt+Cmd+N in Tiles:cannot fail flat order | confidence: 85

2. **[orchestrator:decision]** A group tab whose members have all ended (hideEnded off) shows no message. The grid is hidden, the off-screen row sits directly under the tab bar (y 78–110) holding the dashed chips, and the rest of the view is blank (gamma tab, 1280×800). REQ-28 shows the message only for a tab "with no sessions it shows", and chips count as shown.
   - Option A: keep it as built. The chips are the tab's content and the blank area is honest. No change.
   - Option B: show the empty-tab host above the row whenever the grid is empty (for example `No live sessions in <tab>` and how to add one). The view never shows a blank grid area, at the cost of one more message string and a REQ-28 amendment.
   id: web/src/features/tiles.ts:empty tab:all ended blank grid | confidence: 90

### Notes

1. **[note]** A tile's footer shows no geometry while the diff viewer is open (`   live`) or once its session has ended (`stopped`). Neither shows a live terminal, so this reads as honest, but REQ-26 does not name either case.
2. **[note]** With the daemon down, the rail's `Rail actions` button is disabled as a whole, so Collapse all and Expand all are unreachable too, not only the hide/show item. Not compared against `main`.
3. **[note]** REQ-32 is only partly measured: in my rig a needs-input hook with `channel: inpage` produced no in-page card (no presence was reported for the tab), so I measured the stack's anchor (top 86 px, tab bar bottom 78 px) and not a card's box. R16's render test covers the card.
4. **[note]** Not measured: REQ-12's popped-out panel following the active tile, Pop out / Open in window, autosave and unsaved status from a tile. `tiles-controls.spec.ts:156` passed in the gate run, which is not a result for this cell.
5. **[note]** Instrument correction: the first socket count (`TerminalSocketTracker` 3 vs 4 tiles) missed the socket Focus had opened before the tracker was attached. Every INV-1 cell above uses the daemon's tmux attached-client count instead.
6. **[note]** With 12+ chips, the chips shrink until titles that share a prefix read identically (`many-…`). Each chip carries its full title as hover, and every chip and `Show` stays inside the viewport. No defect against REQ-27.
7. **[note]** At 3×2 on 1280 px the tile header wraps by design (fix attempt 1): timer, switch, ⤢ and ⋯ drop to a second line, and the head grows from 44 to 69 px. Everything stays inside the tile. In the 3×2 screenshot one tile showed an xterm scrollbar just after mounting; measured settled, its viewport is sh 240 = ch 240.
