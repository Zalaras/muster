# Browser review: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 11485 words (budget 30000)
**Rig**: `make web-build build` at 29edff5f (`bin/musterd` v0.37.2-39-g29edff5f-dirty); scratch daemons from `web/e2e/helpers/fixtures.ts` (per-test, data dir `$TMPDIR/muster e2e-4fbfff7e-*` with a space, private `tmux.sock` inside it, stub `claude` answering `--version` 2.1.318); headless Chromium through a throwaway `web/e2e/zz-review-browser.spec.ts` (deleted), run in the foreground under the gate lock; daemon-down = `daemon.kill()` (SIGTERM)

Gates log read (`gates-sweep-2026-12-13-b-2-c1`): the final scoped e2e run `03-e2e.log` is `160 passed`; an earlier run `31-e2e.log` had 1 failure in `plain-shell.spec.ts` E3, which this plan does not touch, and it passed on the re-run. `web-build` is green, so the app I drove is the one that will ship.

## Matrix

Hosts: the restart readout, its panel and every confirm dialog hang off the masthead or `<body>`, not a view, so "focus" and "tiles" mean the view that was active underneath. The card menu is reached from the rail card in focus view and from the tile's "Session actions" button in tiles view.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-3 | focus | no data | panel absent, `[hidden]` really hidden | pass | no notice button (count 0); static `#restart-panel` has `hidden`, computed `display: none` |
| REQ-3 | focus | data | opens through the popover, right-aligned under the notice | pass | panel parent `BODY`, display block / visibility visible / opacity 1; panel box 1182–1562 × 33.5–212.8; readout 1424.7–1562 × 15.5–29.5. Right edges equal, panel top 4px under readout bottom; `aria-expanded="true"` |
| REQ-3 | focus | data | follows the readout on resize | pass | vw 1500/1400/1300/1200: panel right = readout right (1462/1362/1270/1170); back at 1600: 1562 = 1562 |
| REQ-3 / EC2 | focus | data | clamped when it cannot align | pass | vw 360: panel 8–352 inside 0–360. At vw 1100 and 1000 the readout itself sits past the viewport (right 1138.2), so the panel clamps to vw−8 (1092 / 992); see Note 2 |
| REQ-3 | focus | data | outer scroll keeps it open and placed | pass | vh 260: rail `#sessions` sh 351 > ch 148, overflow auto; a real wheel over the rail moved scrollTop 0→200; panel still connected, box unchanged, right edge on the readout's |
| REQ-3 | focus | data | inner scroll keeps it open | N/A — the panel cannot scroll: sh 177 = ch 177, overflow visible. A wheel over the panel left it open and placed | |
| REQ-3 | tiles | data | placed under the notice | pass | panel 1182–1562, readout right 1562; vw 1000 clamps to 992 (readout right 1138.2 is off-screen, Note 2) |
| REQ-3 | tiles | data | outer scroll (wheel over a tile) | pass | panel still open, box unchanged |
| REQ-3 | any | daemon-down | panel closes / cannot open | pass | panel disconnected; notice `disabled=true`; a forced click on it opens nothing |
| REQ-4 | focus | data | keeps focus across a render tick | pass | `document.activeElement` is the same node after 1.2 s (Restart…) |
| REQ-4 / EC3 | focus | data | content change re-places it and keeps focus | pass | a Stop hook made `rb-c` idle: text changed to "Restart now 3", panel bottom 212.8→194.8, right still 1562, activeElement the same node |
| REQ-4 | focus | data | Escape closes and returns focus to the notice | pass | panel disconnected, `aria-expanded="false"`, focus on the notice button |
| REQ-4 | focus | data | pointer press outside closes | pass | click at (800,600): panel disconnected |
| REQ-4 | focus | data | notice toggles | pass | a second click closes; focus on the notice |
| REQ-4 | focus | data | keyboard open (Enter on the notice) | pass | opens, focus on Restart… |
| REQ-4 | focus | data | Tab inside closes | pass, with a defect | Tab: closed, focus wraps to the masthead "Focus" button. Shift+Tab: closed, **focus lands in the live pane's xterm "Terminal input"** (Major 1) |
| REQ-4 | tiles | data | Shift+Tab inside closes | FAIL | closed, focus lands in tile 1's xterm "Terminal input" (Major 1) |
| REQ-4 | focus | data | Restart… closes the panel for the dialog | pass | panel disconnected; `#restart-dialog` open, display block, focus on Cancel |
| REQ-4 | focus | data | Ignore closes | pass | panel disconnected, notice gone (count 0), focus on `#settings-button` |
| REQ-2 | focus | data | restart dialog: Cancel closes | pass | `open=false`, display none, focus back on the "Claude Code update" notice |
| REQ-1 / REQ-2 | focus | daemon-down | restart dialog closes | pass | after SIGTERM, `#restart-dialog` `open=false` / display none; banner "musterd unreachable — …" display block, top 46, h 32 |
| EC1 | focus | down → up | stays closed, nothing posted | pass | after restart + hello + 2.5 s: dialog `open=false`; requests to `/api/sessions/restart` = [] |
| REQ-2 | focus | data / down | Stop confirm: Cancel, Confirm acts, closes on down | pass | Cancel → dialog count 0; Confirm → `/api/state` alive=false for `rbe-1`; open + SIGTERM → 0 `dialog[open]` |
| REQ-2 | focus | daemon-down | Remove confirm closes | pass | "Remove session?" open, SIGTERM → 0 `dialog[open]` |
| REQ-2 | focus | daemon-down | close-terminal confirm closes | pass | "Close shell 2?" open (shell running `sleep 600`), SIGTERM → not visible, 0 `dialog[open]` |
| REQ-2 | focus | daemon-down | delete-group confirm closes | pass | 1 `dialog[open]` before, 0 after SIGTERM |
| REQ-2 | any | daemon-down | update restart confirm closes | not driven (Note 1) | |
| REQ-5 | focus | data | held restart marks every posted card busy | pass | "Restart 3" confirmed with the request held: `Stop…` `disabled=true` on `rb-a`, `rb-b`, `rb-c`; a forced pointer click on it opened no Stop dialog |
| REQ-5 | focus | data | busy clears once it settles | pass | after release: `rb-a` `Stop…` `disabled=false` |
| REQ-5 | tiles | data | held restart marks the tile menu busy | pass | tile "Session actions" menu `Stop…` `disabled=true` |
| REQ-6 | focus | data | delete + "Stop and remove them" marks members busy | pass | held DELETE: `rbg-a1` and `rbg-a2` `Stop…` disabled; non-member `rbg-u1` enabled; afterwards `/api/state` sessions [3,4] and 2 rail cards |
| REQ-6 | focus | data | ungroup marks nothing | pass | default radio `ungroup`; held DELETE: member `rbg-b1` `Stop…` enabled |
| REQ-6 / REQ-7 | focus | data | action-error line after delete unchanged | pass | empty and hidden (display none) after ungroup and after remove, both fully handled |
| REQ-7 | focus | data | batch Stop still marks busy through the shared path | pass | select mode, 2 cards, "Stop…" held: `rbe-2` `Stop…` disabled; line empty after |
| EC5 | focus | data | partial restart result: line as before | pass | "Restart 1, queue 1": line empty/hidden. `batchReport` reports only skipped/failed, the same function as before the move |
| EC4 | — | — | failed held restart | N/A — plan: untested, settle path unchanged | |
| REQ-1..7 | pop-out | — | — | N/A — `/doc.html` hosts the reader only; none of these surfaces exist there | |

Honesty and terminal rules: the daemon-down banner is shown prominently (role alert, visible, 32px under the masthead), and the notice is disabled while the daemon is down. No gauge, cost, "Done", permission mode or xterm setting is touched by this diff. No Critical.

## Issues

### Critical

### Major
1. **[web-impl]** Shift+Tab inside the restart panel closes it and puts keyboard focus in the live Claude pane. Measured: focus view → `TEXTAREA.xterm-helper-textarea` "Terminal input" of the focused session; tiles view → tile 1's "Terminal input". A keyboard user pressing Shift+Tab to reach Ignore (the behaviour before this change) now types into Claude Code, and a second Shift+Tab goes to the pane. Cause: the popover appends the panel at the end of `<body>`, and its close-on-Tab (`web/src/render/popover.ts` `onKeydown`, `options.closeOnTab`) lets the browser's default Tab move from there. The Terminals panel does the same today (Shift+Tab from "+ New terminal" → "Terminal input"), so the fix belongs in the owner. What a fix must make true: after Tab or Shift+Tab closes an anchored popover, focus is on the opener (or continues from it in DOM order), never inside a terminal. The plan's accepted consequence (Ignore reachable by pointer only) stays as it is.
   id: web/src/render/popover.ts:onKeydown:close-on-tab-focus-target | confidence: 85

### Minor

### Notes
1. **[note]** The update-restart confirm (`#update-restart-dialog`) closing on daemon-down was not driven: it needs a staged release and the minisign/apply fixtures. It is covered by `update.spec.ts` (:846), which ran green in the gate's scoped e2e (`03-e2e.log`, 160 passed), and its wiring is the same `wireConfirmDialog` + `closeConfirmsOnStatus` I measured on five other dialogs.
2. **[note]** Outside this plan: at viewport widths of 1138px or less the masthead does not shrink, and the Claude readout's right edge (1138.2) is past the viewport (vw 1100 and 1000 measured, in both focus and tiles). The restart panel clamps correctly (edge case 2). The readout being off-screen is a masthead layout matter, not this diff.
3. **[note]** A disabled `Stop…` menu item computes opacity 1 and pointer-events auto. The `disabled` attribute blocks activation (a forced click opened nothing). Whether it looks disabled is the existing menu styling, which this diff does not change.
4. **[note]** The plain Tab from the restart panel's Restart… closes it and wraps focus to the masthead "Focus" button, because the panel is the last node in `<body>`. This is the same cause as Major 1. It is harmless here but would also be fixed by Major 1's fix.
