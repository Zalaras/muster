# Browser review: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 11485 words (budget 30000)
**Rig**: `make web-build build` at 4c175839 (`bin/musterd` v0.37.2-48-g4c175839); scratch daemons from `web/e2e/helpers/fixtures.ts` (one per test, data dir `$TMPDIR/muster e2e-*` with a space, private `tmux.sock` inside it, stub `claude` answering `--version` 2.1.318); headless Chromium through a throwaway `web/e2e/zz-review-browser.spec.ts` (deleted), run in the foreground under `bin/gatelock run --exclusive`; daemon-down = `daemon.kill()` (SIGTERM). `git status --porcelain` is empty afterwards.

I read the gates log (`gates-sweep-2026-12-13-b-2-c2`): 0 failed lines, `web-build` is green, and the scoped e2e (`claude-restart.spec.ts`, `groups.spec.ts`) shows 38 passed. The app I drove is the one that will ship.

## Delta

| Prior issue | Fix commit | Verified how |
|---|---|---|
| browser Major 1: Shift+Tab inside the restart panel closed it and put focus in the live pane's xterm (focus and tiles) | 0f888186 (`web/src/render/popover.ts`: after the close-on-Tab, focus goes to the opener, so the browser's default Tab continues from there) | I opened the panel from the keyboard (focus on the notice, then Enter; focus lands on Restart…). Focus view, Shift+Tab: the panel closed (`aria-expanded="false"`), and focus went to `#settings-button` (the element before the notice), not the xterm. Focus view, Tab: focus went to `#rail-sort`. Tiles view, Shift+Tab: `#settings-button`. Tiles view, Tab: the "All" tile tab. I also opened the panel with the pointer and pressed Shift+Tab: focus went to `#settings-button` in both views. Every activeElement had `closest(".xterm") === null` and was the same node after 1.2 s. A second key press went on in DOM order (Issue / Compact / Ungrouped tab). **Fixed.** |

## Matrix

Delta surfaces from `git diff 9ddd386d..HEAD -- web/src`:
- `render/popover.ts` (close-on-Tab focus), which the restart panel and every `render/menu.ts` menu use.
- `features/restart.ts` (the confirm ids now go through the dialog).
- The batch Stop/Remove copy moved from `groupscopy.ts` to `actionscopy.ts`, with the strings unchanged.

No other surface changed. Cycle 1's other cells stand as measured.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-4 | focus | data | Shift+Tab from the panel closes it and keeps focus out of the terminal | pass | panelHeads=0, aria-expanded=false; active `BUTTON#settings-button` (1339,10), inXterm=false; same node after 1.2 s |
| REQ-4 | focus | data | Tab from the panel closes it | pass | active `SELECT#rail-sort`, inXterm=false; same node after 1.2 s |
| REQ-4 | tiles | data | Shift+Tab from the panel closes it and keeps focus out of the terminal | pass | 3 tiles / 3 xterms; active `#settings-button`, inXterm=false; same node after 1.2 s |
| REQ-4 | tiles | data | Tab from the panel closes it | pass | active `.tt` "All 3" tab (12,46), inXterm=false; same node after 1.2 s |
| REQ-4 | focus / tiles | data | panel opened by pointer, then Shift+Tab | pass | `#settings-button` in both views |
| REQ-4 (shared owner) | focus | data | card context menu (at-point), Tab / Shift+Tab | pass | menu closed (count 0); focus on a rail card's Pin button, inXterm=false |
| REQ-4 (shared owner) | tiles | data | tile "Session actions" menu, Tab / Shift+Tab | pass | menu closed; Shift+Tab → tile's Maximise button, Tab → tile's model button, inXterm=false; same node after 1.2 s |
| REQ-5 | tiles | data | restart confirm posts exactly the sessions the dialog was opened for | pass | 3 sessions (2.1.316, 2.1.317, 2.1.318). The button read "Restart 2". POST body ids [1,2] = `/api/state` behind ids [1,2]. Result done [1,2]. Afterwards the dialog is hidden and the notice is gone. |
| REQ-2 / EC1 | focus | daemon-down | restart dialog closes and posts nothing | pass | after SIGTERM + 2.5 s: `open=false`, display none, 0 `dialog[open]`, `/api/sessions/restart` requests [], notice `disabled=true` |
| REQ-7 | focus | data | selection-bar Stop copy | pass | "Stop 2 sessions?" / "Each is stopped the way Stop does: it stays in the rail as ended and can be resumed." / "Stop 2" |
| REQ-7 | focus | data | selection-bar Remove copy, with live sessions | pass | "Remove 2 sessions?" / "2 of them are alive and will be stopped first. A removed session cannot be resumed." / "Remove 2" |
| REQ-7 | focus | data | selection-bar Remove copy, none live | pass | "Remove 1 session?" / "A removed session cannot be resumed." / "Remove 1" |
| REQ-7 | focus | data | group header "Stop all…" copy and action | pass | "Stop 3 sessions?" / "… can be resumed. The group stays." / "Stop 3"; afterwards `/api/state` shows alive=false for ids 1–3 |
| REQ-1..7 | pop-out | — | — | N/A — `/doc.html` hosts the reader only | |

Honesty and terminal rules: the diff touches no gauge, cost, "Done" state, permission mode or xterm option. The daemon-down notice is disabled, as measured above. No Critical.

## Issues

### Critical

### Major

### Minor

### Notes
1. **[note]** Outside the delta: Tab out of an at-point menu (the card context menu) now focuses its opener, the card, and goes on from there in DOM order. In my run, Shift+Tab landed on the Pin button of the card above. That is acceptable and nowhere near a terminal. I record it only because the fix also changed this path in the shared owner.
