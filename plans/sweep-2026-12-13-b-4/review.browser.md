# Browser review: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 12984 words (budget 30000)
**Rig**: `make web-build build` at 03b604d5 (`bin/musterd`). Scratch daemons came from the `web/e2e/helpers/fixtures.ts` `daemon` fixture: a space-bearing `muster e2e-…` data dir, a private `-S` tmux socket inside it, and the stub `claude` from `helpers/daemon.ts`. Driven by a throwaway `web/e2e/zz-review-browser-tmp.spec.ts` in headless Chromium at 1280×860, in the foreground under the gate lock (playwright globalSetup). The spec is deleted and every daemon was torn down by the fixture.

Gates log `/var/folders/8t/36s1xtwj1xjfn1pg_jrwztjw0000gn/T/gates-sweep-2026-12-13-b-4-c2`: 0 failed lines. `e2e` 287 passed, R1 81 passed, R2 152 passed, build green. The app driven here is the one that will ship.

## Delta

| Prior issue | Fix commit | Verified how |
|---|---|---|
| browser Major 1: the Focus and Tiles empty lines lost the spaces around the chord | cdecc6fa (`web/index.html:103`, `:162`: the sentence is wrapped in one `<span>`, so `.placeholder` has one flex item) | Measured in Focus and Tiles, with no data and with the daemon down. `.placeholder` has 1 child. `innerText` is `No sessions yet — ⌥⌘N to launch` / `No sessions yet — New session or ⌥⌘N to launch`. The gap between the last glyph before the chord and the chord is 7.41 px, and between the chord and the next glyph it is 7.39 px. One space in that font is 7.41 px. In cycle 1 both gaps were 0. A screenshot shows `No sessions yet — ⌥⌘N to launch` with its spaces. |

Prior Minor 1 (the E9 guard read textContent) is the orchestrator's, per the delta rules. The guard now polls `innerText` (f829128a).

Surfaces this delta touches (`git diff 1780ef49..HEAD -- web/`): `web/index.html` (both placeholders), `render/sessions.ts` + `features/rail.ts` (the timer tip now goes through `createTimerTip`), and `render/hovertip.ts` (`cancelPending` moved above `close`). The owner change reaches every hover surface, so the timer tip, group popover, note tip and location panel were measured again. Untouched cells (heading kbd, breadcrumb kbd, menu hint, ⌘\ toggle) carry their cycle-1 results and were not re-measured.

## Matrix

Hosts: **focus**, **tiles**, **pop-out** (`/doc.html`). The pop-out hosts none of this plan's surfaces, and the rail is not shown in Tiles. States: **none**, **data**, **down** (the scratch daemon killed through `daemon.kill()`).

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-8/9 empty line | focus | none | `#main-empty` renders "No sessions yet — ⌥⌘N to launch" with its spaces | pass | innerText exact. Text 675.2–801.1, chord 808.5–830.7, next text from 838.1: gaps 7.41 / 7.39 against a 7.41 px space. display flex, opacity 1, 1 flex item |
| REQ-8/9 empty line | tiles | none | `#tiles-empty` renders "… New session or ⌥⌘N to launch" with its spaces | pass | innerText exact. Text 469.7–706.6, chord 714.0–736.3, next text from 743.7: gaps 7.41 / 7.39 |
| REQ-8/9 empty line | focus | down | same, while down | pass | same geometry and innerText after 2.5 s down. Banner `musterd unreachable — …` at 0,46–1280,78 |
| REQ-8/9 empty line | tiles | down | same, while down | pass | same geometry and innerText (the box moved to y 110 under the banner) |
| REQ-8/9 empty line | focus/tiles | data | placeholder hidden | carried from cycle 1 (untouched surface) | |
| REQ-8/9 empty line | pop-out | any | — | N/A — the pop-out has no placeholder | |
| REQ-4 timer tip | focus | data | opens about 350 ms after entering, `.cardtip` `role=tooltip`, text = `aria-description` | pass | seen at 282 ms of polling (20 ms steps after a 350 ms timer started on the move). Class `cardtip`, text `cache warm · cold in 60m` = aria. display block, opacity 1. Box 223.8,162.8–393.2,183.8, 4 px under timer bottom 158.8 |
| REQ-3 re-enter | focus | data | timer → card → timer keeps the open panel (same node) | pass | the node tagged `first` was still present at 50 ms off the timer, at 100 ms and 800 ms back on it, and after another 1.2 s |
| REQ-4 leave card | focus | data | leaving the card closes it | pass | count 0 at 300 ms |
| REQ-3/Edge 1 | focus | data | leaving the timer within the delay, still on the card: nothing opens | pass | count 0 at 700 ms |
| REQ-4/Edge 2 press | focus | data | a press closes it and it stays closed over the timer | pass | count 0 at mousedown+100 ms and at mouseup+900 ms |
| REQ-4 refresh text | focus | data | text re-read on refresh | pass | page clock +50 min: tip `cache warm · cold in 10m` = aria |
| REQ-2/Edge 3 timer gone | focus | data | session removed while open: tip closes | pass | card count 0, tooltip count 0 after 1.2 s |
| REQ-4 timer tip | focus | down | opens and holds while down | pass | timer moved to y 176.8 under the banner. Re-hovered there, the tip was open in 4 samples over 2.8 s: `.cardtip`, opacity 1, text `cache warm · cold in 10m` |
| REQ-4 timer tip | tiles / pop-out | any | — | N/A — the rail is Focus-only, and the pop-out has no rail | |
| REQ-5 popover (hover) | focus | data | opens under the header and holds across ticks; leaving closes it | pass | `.pop` 8,153–228,265 under header 0,114–299,149. Held over 4 samples across 4.4 s. Count 0 after the pointer left |
| REQ-5 popover keyboard / follow / members / gone | focus | data | — | carried from cycle 1. The owner change is a function move, and the hover path above runs the same open, refresh and close code | |
| REQ-6 note tip | focus | data | opens on the marker, sits against it, held across a tick | pass | marker 277,203.8–288,214.8, tip 277,218.8–577,288.6, unchanged after 1.2 s |
| REQ-6 location panel | focus | data | `.loc` hover opens `.loc-pop` against the anchor, held across a tick | pass | anchor 517.8,55–746.4,85.4, panel 517.8,89.4–897.8,168.4, opacity 1, unchanged after 1.2 s |
| REQ-6 location panel | focus | down | opens and holds while down (cycle-1 Note 3 left this unmeasured) | pass | panel 517.8,121.4–897.8,200.4 (under the banner), display block, opacity 1, in 3 samples over 1.6 s |
| REQ-6 location panel | tiles | data/down | — | carried from cycle 1 for data. Down was not measured (Note 1) | |
| REQ-9 heading kbd, breadcrumb kbd; REQ-8 menu hint, toggle chord | focus/tiles | none/down | — | carried from cycle 1 (untouched surfaces, all pass) | |
| REQ-1 | all | all | one hover owner | N/A — a code fact (W2–W4 green in the gates log) | |
| §6 daemon-down | focus/tiles | down | daemon-down shown prominently | pass | banner 0,46–1280,78 `musterd unreachable — hook output in open panes is Muster's absence, not session…` |

## Issues

### Critical

### Major

### Minor

### Notes
1. **[note]** I did not measure the Tiles location panel while the daemon is down. Its owner code is the one the Focus panel uses, and the Focus panel held while down.
2. **[note]** The connection banner pushes the rail and mainhead down 32 px while the daemon is down. Any probe that hovers saved coordinates across a kill hovers the wrong element. My first pass did exactly that and read the timer tip as closed. Re-reading the boxes after the kill gave the pass above. No change requested.
