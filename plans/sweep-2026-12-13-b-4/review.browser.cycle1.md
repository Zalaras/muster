# Browser review: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 12984 words (budget 30000)
**Rig**: `make web-build build` at c038449c (`bin/musterd` v0.37.2-44-gc038449c-dirty). Scratch daemons came from `web/e2e/helpers/fixtures.ts`: the `daemon` fixture, a space-bearing `muster e2e-…` data dir, a private `-S` tmux socket inside it, and the shared stub `claude` from `helpers/daemon.ts`. Driven by throwaway `web/e2e/zz-review-browser-tmp*.spec.ts` in headless Chromium at 1280×860, foreground, under the gate lock. Specs deleted afterwards, and every scratch daemon was killed and torn down.

Gates log `/var/folders/8t/36s1xtwj1xjfn1pg_jrwztjw0000gn/T/gates-sweep-2026-12-13-b-4-c1`: 0 failed lines. `e2e` 287 passed, R1 81 passed, R2 152 passed, `web-build` green. The app driven here is the one that will ship.

## Matrix

Hosts: **focus** (rail + mainhead), **tiles**, **pop-out** (`/doc.html`). The pop-out hosts the reader and the note window, and none of this plan's surfaces, so its cells are N/A for that reason. The rail is not shown in Tiles, so the timer tip, group popover, note marker tip and rail menu are N/A there. States: **none** (no sessions), **data**, **down** (scratch daemon SIGTERMed through `daemon.kill()`).

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-8/9 empty line | focus | none | `#main-empty` shows "No sessions yet — ⌥⌘N to launch" unchanged | **FAIL** | textContent is right, but the rendered line is `No sessions yet —⌥⌘Nto launch`. Range rects: text 682.6–808.5, span 808.5–830.7, text 830.7–897.4, so no gap on either side (a space is 7.4 px). Screenshot confirms (Major 1) |
| REQ-8/9 empty line | tiles | none | `#tiles-empty` shows "… New session or ⌥⌘N to launch" unchanged | **FAIL** | rendered `… New session or⌥⌘Nto launch`. Rects: 477.1–714 / 714–736.3 / 736.3–802.9, no gaps (Major 1) |
| REQ-8/9 empty line | focus/tiles | data | placeholder hidden | pass | not shown once sessions exist; tiles placeholder back after the last tile was removed, chord still `⌥⌘N` |
| REQ-8/9 empty line | focus/tiles | down | chord still filled | pass (same spacing FAIL) | down: `#main-empty` display flex, visible, span `⌥⌘N`; tiles same |
| REQ-9 heading kbd | focus | none | launch heading kbd `⌥⌘N`, `.kbd`, `aria-hidden` | pass | box 953,113–983,128, opacity 1, display block, attrs `["true","new-session","kbd"]` |
| REQ-9 heading kbd | tiles | none | same | pass | opened from Tiles with ⌥⌘N, kbd `⌥⌘N` at the same box |
| REQ-9 heading kbd | focus | down | same | pass | dialog opens while down, kbd `⌥⌘N` (953,102–983,117) |
| REQ-9 breadcrumb kbd | focus/tiles (dialog) | none | crumb kbd `⌘↑`, inside the crumbs nav | pass | kbd 963,155–987,170 inside nav 481,145–999,180 inside dialog 280,96–1000,764, `aria-hidden="true"` |
| REQ-9 breadcrumb kbd | dialog | none | operable: pressing the shown chord goes to the parent | pass | `Meta+ArrowUp` dropped the `browse-root` crumb, kbd still `⌘↑` after re-render |
| REQ-8 menu hint | focus | none | rail ⋯ New group… shows `⌥⌘G` | pass | `.k` text `⌥⌘G`, 405,119–440,130 inside the item 264,111–452,138, opacity 1 |
| REQ-8 menu hint | focus | none | operable: the shown chord does what the item does | pass | ⌥⌘G focused `INPUT[aria-label="Group name"]` |
| REQ-8 toggle chord | focus↔tiles | none | ⌘\ (`toggle-view`) still switches views | pass | Tiles placeholder shown after `Meta+Backslash`, and back again |
| REQ-8/9 menu, crumb | tiles / pop-out | any | — | N/A — the rail menu is Focus-only; the pop-out has no chord surface | |
| REQ-4 timer tip | focus | data | opens about 350 ms after the timer is entered, `.cardtip` `role=tooltip`, text = `aria-description` | pass | visible after 328 ms of polling; class `cardtip`, role `tooltip`, text `cache warm · cold in 60m` = aria; display block, opacity 1 |
| REQ-3/Edge 1 | focus | data | pointer leaves the timer within the delay but stays on the card: nothing opens | pass | tooltip count 0, 700 ms later |
| REQ-3 re-enter | focus | data | timer → elsewhere on the card → timer: open panel kept, same element | pass | tagged node still present at 50 ms off the timer, and 100 ms and 700 ms back on it (tag `first` every time) |
| REQ-4 follow | focus | data | card above grows under a still pointer: tip follows the timer | pass | timer moved 264→296. Tip 314–335 sits 4 px under timer bottom 310, same node |
| REQ-4 refresh text | focus | data | text re-read on refresh | pass | page clock +50 min: tip `cache warm · cold in 10m` = aria |
| REQ-4/Edge 2 press | focus | data | press on the card closes it, and it stays closed with the pointer still on the timer | pass | count 0 at mousedown+100 ms and at mouseup+900 ms |
| REQ-4 leave card | focus | data | leaving the card closes it | pass | count 0 |
| REQ-2/Edge 3 timer gone | focus | data | session removed while the tip is open: tip closes | pass | card count 0, tooltip count 0 after 1.2 s |
| REQ-4 timer tip | focus | down | still opens, settled | pass | tip open and held for 2.4 s while down (4 samples), timer laid out and hovered |
| REQ-5 popover (keyboard) | focus | data | Tab reaches the caret, popover opens against the header | pass | caret reached by real Tab presses. Popover 8,309–228,437 is 4 px under header 0,270–299,305, inside the rail width (0–299) |
| REQ-5 keeps focus | focus | data | caret keeps focus and popover stays across a render tick | pass | after 1.2 s: caret === activeElement, popover count 1 (node rebuilt, see Note 1) |
| REQ-5 current members | focus | data | a member's state change shows in the open popover | pass | rows `[needs_input rb-gm-one, idle rb-gm-two]` = `/api/state` oracle `[needs_input, idle]` |
| REQ-5 follows header | focus | data | rail above grows: popover follows header | pass | header 270→301. Popover 309→340 (4 px gap kept), caret still focused |
| REQ-5/Edge 3 header gone | focus | data | group deleted: popover closes | pass | header count 0, tooltip count 0 |
| REQ-5 popover (hover) | focus | data | hover opens it, holds across ticks, leave closes | pass | 8,153–228,236 under header 0,114–299,149. Held for 4 samples over 4.4 s with the header `:hover`. Gone after the pointer left |
| REQ-5 popover | focus | down | opens on hover and stays while hovered | FAIL (not this plan's) | opens, then closes within about 1–2 s with the header stable (same node, laid out, `:hover`). See Note 2 |
| REQ-6 note tip | focus | data | opens on the marker, sits against it, held across ticks | pass | marker 277,167–288,178, tip 277,182–577,252, unchanged after 1.2 s |
| REQ-6 note tip | focus | data | rebuilt on a model change | pass | note PUT while open: tip text became `Changed note` |
| REQ-6/Edge 3 note tip gone | focus | data | note cleared (marker hidden): tip closes | pass | tooltip count 0 |
| REQ-6 note tip | focus | data | follows the marker when a card above moves | N/A — the plan drops this step: a slide takes the marker out from under the pointer and closes the tip by the anchor rule | |
| REQ-6 location panel | focus | data | `.loc` hover opens `.loc-pop` against the anchor, held across ticks | pass | anchor 524,55–753,85, panel 524,89–904,168 inside main 300,46–1280,860, unchanged after 1.2 s, opacity 1 |
| REQ-6/Edge 3 location panel | focus | data | focused session removed: panel closes | pass | count 0 |
| REQ-6 location panel | tiles | data | tile `.wh` hover opens it against the anchor, held across ticks | pass | anchor 150,88–360,101, panel 150,105–530,184 inside tile 1,79–1279,859, unchanged after 1.2 s |
| REQ-6/Edge 3 location panel | tiles | data | tile removed: panel closes | pass | tiles 0, panel count 0 |
| REQ-6 location panel | focus/tiles | down | — | not measured: no session existed in the down phase of that test (see Note 3) | |
| REQ-1 | all | all | one hover owner | N/A — a code fact (W2–W4 are green in the gates log). The observable half is the rows above | |
| §6 daemon-down | focus/tiles | down | daemon-down shown prominently | pass | banner 0,46–1280,78 `musterd unreachable — hook output in open panes is Muster's absence…`, status title `musterd unreachable — reconnecting…` |
| Edge 7 | focus/tiles | none | settled placeholder text has its chord | pass | read after 1.2 s: span `⌥⌘N` (spacing as Major 1) |

## Issues

### Critical

### Major
1. **[web-impl]** The Focus and Tiles empty lines lose the spaces around the chord. `.placeholder` is `display: flex` (`web/src/style.css:828`). `web/index.html:103` and `:162` now put a `<span data-chord>` among the text, which makes three flex items. The trailing and leading spaces at each item's edge then collapse. The page renders `No sessions yet —⌥⌘Nto launch` and `No sessions yet — New session or⌥⌘Nto launch`, which breaks REQ-8's "unchanged, character for character". Measured: the text Range ends exactly where the span begins (808.5 / 714.0) and the span ends where the next text begins (830.7 / 736.3), against a 7.4 px space. A fix must make the rendered placeholder line show a space on both sides of the chord again in both views, for example by keeping the sentence one flex item (wrap the whole sentence in one inline element).
   id: web/index.html:#main-empty,#tiles-empty [data-chord]:rendered-text-unchanged | confidence: 95

### Minor
1. **[e2e-specs]** `web/render/shortcuts.spec.ts` "the Focus and Tiles empty placeholders name the new Opt+Cmd+N chord (E9)" (render-tests' file) asserts `toHaveText(...)`, which reads textContent. It passed (R2 green) on the collapsed rendering in Major 1, so it could not have failed for this defect. The guard should assert the rendered text, `innerText` or the gap between the chord and its neighbours, so a lost space goes red.
   id: web/render/shortcuts.spec.ts:E9-placeholders:rendered-not-textContent | confidence: 85

### Notes
1. **[note]** With refresh now wired, the open group popover's node is replaced on every render tick. Its model carries the members' running timers (`00:00` → `00:01`), so `tipAction` reads a change each second. It stays open, keeps caret focus and shows nothing broken. This is observation only: before this change those timers were frozen.
2. **[note]** outside the delta: while the daemon is down, a hovered group popover closes within about 1–2 s even though the header is the same laid-out node under the pointer. The timer tip stays open in the same state. The source is the existing `app.on("status", () => popover.close())` in `web/src/features/rail.ts:169` (unchanged by this branch), which fires on each reconnect attempt. Not a plan requirement and not a §6 violation.
3. **[note]** The location panel (Focus and Tiles) was not measured in the daemon-down state: that test removed every session before the kill. The owner's code path is the one the timer tip used, and the timer tip held open while down.
4. **[note]** The timer tip panel (`.cardtip`, 224–393 px) extends past the rail's right edge (299) over the main slot. It is appended to `document.body`, as before this change, and has no chrome to collide with. No change requested.
