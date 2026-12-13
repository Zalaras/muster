# Browser review: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 14963 words (budget 30000)
**Rig**: `make web-build build` at 35295a13 (`bin/musterd` v0.37.2-19-g35295a13-dirty; the only dirt is the orchestrator's `orchestration-state.json`); per-test scratch daemons from `web/e2e/helpers/fixtures.ts` (data dir `$TMPDIR/muster e2e-ad768ed2-*`, space in the path; tmux socket `<data dir>/tmux.sock`; the harness's stub `claude` 2.0.0-e2e-stub); a throwaway spec `web/e2e/zz-review-browser-probe.spec.ts` run in headless Chromium in the foreground under the gate lock (`globalSetup`), then deleted. Teardown killed every daemon and ran `tmux -S … kill-server`. Afterwards no scratch dirs or processes were left, and `git status --porcelain` showed nothing of mine.

Gates log `gates-sweep-2026-12-13-3-c1`: 0 failed lines (`e2e` 356 passed, `web-build` green, R1 92 passed, E1 28 passed). So the app I drove matches the build that will ship.

**Scope.** The plan is a refactor (`**Shape**: refactor`, Edge Cases: none). The only requirement with a visible consequence is REQ-2's last sentence: "the DOM writers call them and behave as before". So the matrix rows are the ten extracted decisions, measured at the DOM writer each one feeds. Where geometry is involved, the oracle is **main's pre-refactor formula** (copied from `git diff main..HEAD`), evaluated in the page against the live rects. REQ-1 and REQ-3 concern unit, render and E2E tests, with no running-app consequence beyond REQ-2's rows, so they belong to `review-work`.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-2 `tileFooter` | tiles | data | footer geo = tmux size; marker "live", class `marker live`, shown | pass | 3 tiles `84×12` = tmux `84x12` each; marker `live` / `marker live`, computed `visible/block` |
| REQ-2 `tileFooter` | tiles (maximised) | data | geo follows the new size | pass | `169×27` while maximised, `84×12` after Back to the grid |
| REQ-2 `tileFooter` | tiles | data (stopped) | dead tile: geo empty, marker "stopped", class `marker` | pass | after Stop from ⋯ (`/api/state` `alive:false`): geo `""`, marker `stopped`, class `marker` |
| REQ-2 `tileFooter` | tiles | daemon-down | footer still rendered | pass | marker `live`/`marker live` visible; geo `84×11` (see Note 2) |
| REQ-2 `tileFooter` | focus / pop-out | any | — | N/A: the tile footer exists only in a tile | |
| REQ-2 `tileFooter` | tiles | no data | — | N/A: no tile without a session (`#tiles-empty`) | |
| REQ-2 `tileChromeModel` | tiles | data | class `tile <state>[ ended][ active]`, state word, note glyph class, maximise label and glyph | pass | `tile s-start active` / `tile s-start`; tstate `started`; `ng` for no note, `ng has` for the session given a note via `PUT …/note`; `Maximise`/`⤢` |
| REQ-2 `tileChromeModel` | tiles | data | maximise round trip by pointer | pass | click → `Back to the grid`/`⤡`; click → `Maximise`/`⤢` |
| REQ-2 `tileChromeModel` | tiles | data | `active` moves to the clicked tile | pass | after clicking tp-c's body: `["tile s-start","tile s-start","tile s-start active"]` |
| REQ-2 `tileChromeModel` | tiles | data (stopped) | `ended` class, state word "ended" | pass | `tile s-start ended active`, tstate `ended` |
| REQ-2 `tileChromeModel` | tiles | daemon-down | chrome kept; group control disabled | pass | `tile s-start`, `.ingroup` `disabled=true` |
| REQ-2 `radioChoice` | settings (over focus) | no data | theme, density and rail-activity radios by pointer change prefs | pass | `/api/state.prefs` `follow/2x2/turn` → `light/3x2/both`; `<html data-theme="light">` |
| REQ-2 `radioChoice` | settings | no data | radio by keys (ArrowUp from Light) | pass | prefs `theme: dark`, `data-theme="dark"` |
| REQ-2 `radioChoice` | settings | daemon-down | — | [note] not measured (Note 3) | |
| REQ-2 `adjacentTab` | settings | no data | ArrowRight/ArrowLeft move and wrap, focus follows, other keys ignored | pass | General→Notifications→(wrap) General; ←(wrap) Notifications→General; `document.activeElement` = the selected tab after a 1.1 s tick; `Home` changed nothing |
| REQ-2 `dragStep` | tiles | data | drag tile onto tile reorders the grid; drop onto self does nothing; no `.dragging`/`.drop-target` left | pass | `[1,2,3]` → `[2,1,3]` (real pointer `dragTo`); self-drop kept `[2,1,3]`; 0 / 0 leftovers |
| REQ-2 `dragStep` | tiles | data | a focused header control stays focused after a drag | FAIL, already known | `.ingroup` of tile 3 focused → `document.body` after the drag. The orchestrator disposed of this as unchanged behaviour (commit a950cfd2, `proposed-backlog.md`). See Note 1 |
| REQ-2 `dragStep` | rail (focus) | data | card onto a group header (zone effect) | pass | session 3 `groupId null→1` in `/api/state` |
| REQ-2 `dragStep` | rail | data | card onto a card in another group (move effect) | pass | session 4 `groupId null→2` |
| REQ-2 `dragStep` | rail | data | section header onto header (second installer on the same container) | pass | groups `pos` alpha 0 / bravo 1 → bravo 0 / alpha 1; DOM heads `["2","1","ungrouped"]`; 0 leftovers |
| REQ-2 `dragStep` | any | no data / daemon-down | — | N/A: nothing to drag with no sessions; with the daemon down a drop has no daemon to persist to, and the snapshot logic does not depend on it | |
| REQ-2 `anchoredPosition` | tiles | data | tile ⋯ menu (alignRight, right edge) at main's position, inside the viewport | pass | expected `1077px/107.5px` = actual; panel 1077,108–1267,335 in viewport 1280×800; `display:block`, `opacity:1` |
| REQ-2 `anchoredPosition` | tiles | data | group popover on a tile | pass | expected `784.34375px` vs style `784.344px` (CSS serialisation of the same value); top `121.5px` = `121.5px` |
| REQ-2 `anchoredPosition` | tiles | data, short viewport 900×360 | flips above when there is no room below | pass | `flippedAbove:true`; expected `416.71875/20.5` = actual `416.719/20.5`; panel 417,21–607,248 above opener 417,252 |
| REQ-2 `anchoredPosition` | tiles | data | Escape returns focus to the opener | pass | `activeElement` = `btn icon more` |
| REQ-2 `pointPosition` | rail | data | right-click menu at the pointer | pass | at (295, 595.5) style `295px/595px`: Chromium delivers integer `clientY`, so main's formula gives the same value. Panel 295,595–485,876 inside 1280×900 |
| REQ-2 `pointPosition` | rail | data, viewport 1280×330 | clamped inside the viewport | pass | at (296, 284.5): expected = actual `296px/41px`; panel 296,41–486,322 inside 330 |
| REQ-2 `anchored*` | pop-out | any | — | N/A: menus and popovers are not hosted in `/doc.html` or `/note.html` by this plan | |
| REQ-2 `effortStripSignature` | focus | data | strip shown with the warning sentence, bold levels | pass | `display:flex`, `visibility:visible`, `opacity:1`; "Asked for max — Opus 4.5 started at high."; bold `["max","high"]` |
| REQ-2 `effortStripSignature` | focus | data | same warning re-posted after a tick: nodes not rebuilt | pass | 5/5 tagged sentence nodes kept after 2.3 s plus a re-post |
| REQ-2 `effortStripSignature` | focus | no data | strip hidden | pass | `#effort-strip` has no client rects (not among the shown anchors) on the empty dashboard |
| REQ-2 `effortStripSignature` | tiles / pop-out | any | — | N/A: `#effort-strip` lives only in Focus | |
| REQ-2 `launchFooterView` | launch dialog | no data | footer shows the browse root, branch suffix hidden | pass | path = `<data dir>/browse-root`; `.suffix` `hidden`, computed `display:none` |
| REQ-2 `launchFooterView` | launch dialog | data | with nothing chosen: "—"; MRU pick: path + " · branch" | pass | `—` with suffix `display:none`; after clicking the recent: path `…/probe repo-4uyrun`, suffix ` · feat-probe` `display:inline` (`/api/repos` branch `feat-probe`) |
| REQ-2 `resumeFooterView` | launch (Resume tab) | no data | "—", suffix hidden | pass | `—`, suffix `display:none` |
| REQ-2 `resumeFooterView` | launch (Resume tab) | data | "<title>" + " in <dir>" for the selected row | pass | default row `Gamma talk in …`; after clicking Beta talk: `Resume Beta talk in …/probe repo-4uyrun` |
| REQ-2 `pastHeadText` | launch (Resume tab) | no data / data | "Claude sessions in <dir> · <n>" | pass | `Claude sessions in browse-root · 0`; `Claude sessions in probe repo-4uyrun · 3` (3 transcripts written) |
| REQ-2 launch/resume/past | launch dialog | daemon-down | — | [note] not measured (Note 3) | |
| REQ-2 `notifyStackTop` | focus | no data | `--notify-top` = main's formula (floor 52) | pass | expected `52px` = actual; stack top 52 |
| REQ-2 `notifyStackTop` | focus | data (effort strip shown) | stack below the strip; card not overlapping chrome | pass | anchors mainhead 95, strip 129 → `137px` = actual; in-page card box top 138 ≥ strip bottom 129, `opacity:1` |
| REQ-2 `notifyStackTop` | tiles | data (+ card) | below `#tile-bar` | pass | tile-bar 78 → `86px` = actual; card top 87 |
| REQ-2 `notifyStackTop` | focus | daemon-down | below the banner, which is shown prominently | pass | banner "musterd unreachable — …", `display:block`, 46–78; `86px` = actual |
| REQ-2 `notifyStackTop` | tiles | daemon-down (+ card) | below banner + tile-bar | pass | banner 78, tile-bar 110 → `118px` = actual; card top 119 |
| §6/§7 | all of the above | all | honesty and terminal rules | pass | daemon-down surfaced (banner) in both views; no Done state, no cost display; the diff does not touch the terminal surface |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** Tiles: a focused tile header control (`.ingroup`) lost focus after a tile drag (moved to `document.body`). The orchestrator already disposed of this (a950cfd2): it is the same behaviour as main, because no tile header control has a `controlKeyOf` key, and it is filed in `proposed-backlog.md`. I did not re-run this cell on main's binary. My reading of the diff agrees: `dragStep` carries the mousedown snapshot exactly as the old `focusedBeforeDrag` did.
2. **[note]** Outside this plan's diff: with the daemon down, a tile's footer read `84×11` after the banner took height (it was `84×12` before). I could not check it against tmux in that state, and the geometry value comes from the fit path, not from `tileFooter`. If anyone pursues it, the question is whether a footer may show a size tmux never received while the daemon is unreachable (kb:lesson/tiles-never-refit-behind-pattern-match).
3. **[note]** Not measured with the daemon down: the Settings radios and the launch/Resume footers and head. These writers are pure functions of local selection, and the dialog needs the daemon to list anything, so I judged that cell low-yield rather than impossible.
4. **[note]** For `review-maintainability`: the JSDoc above `renderLaunchFooter` and `renderPastHead` now sits above the newly inserted `launchFooterView` and `pastHeadText` in `web/src/render/launch.ts:233-244` and `web/src/render/launchpast.ts:29-33`. Also, `updateTileChrome` now builds the card view model twice per tick: once inside `tileChromeModel` and once for `claudeNote` (`web/src/render/tiles.ts:112`).
