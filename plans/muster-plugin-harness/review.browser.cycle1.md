# Browser review: Muster plugin harness

**Plan**: muster-plugin-harness
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 13931 words (budget 30000)
**Rig**: `bin/musterd` built at e7f9ade5 (`make web-build build` under `bin/gatelock`); one scratch daemon per test from `web/e2e/helpers/fixtures.ts` (data dir `…/T/muster e2e-4c61d8fb-*`, space-bearing; private `-S` tmux socket inside it, `kill-server` + `rm` on teardown); E2E stub `claude` (`muster e2e-stub-953c0b15a8cc21d6/claude`); headless Chromium through two throwaway specs, deleted. Gates log `gates-mph-c1`: 0 failed lines (web-build and e2e green, 355 passed).

## Matrix

Hosts: the launch dialog and the Settings dialog are opened the same way from Focus and Tiles (the plan rules "other-hosts" n/a), and I drove both anyway. Smallest host is 520x480 (the render tier's smallest viewport); 800x560 is also measured. The note pop-out is `/note.html`. Heights are `getBoundingClientRect().height` of the `<dialog>`.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-9 | focus | no choice | switch under Start in, off, New hint shown | pass | switch 381,667 (30x16) under Start in radiogroup 631–656; unchecked; hint 381,688–983,719 inside dialog 280–1000; hint computed display block, visibility visible, opacity 1; 1 visible `role=switch` |
| REQ-9 | tiles | data | same row | pass | from Tiles: switch at the same box, 1 visible switch, New hint |
| REQ-9 | focus | smallest-host 520x480 | hint wraps inside, row reachable | pass | hint 117,590–487,636 inside dialog 16–504; dialog body `overflow-y:auto`, sh 681 > ch 442; switch scrolled into view at y 330 |
| REQ-9 | focus | daemon-down | row shows and toggles (R6) | pass | banner visible "musterd unreachable — …"; switch click false→true |
| REQ-9 | focus | keyboard | reachable by Tab, Space toggles, keeps focus over a tick | pass | Tab from Title reaches `#plugin-switch`; Space → checked, Space → unchecked; `activeElement` identical after 1.3 s |
| REQ-10 | focus | data | reopen on same folder shows last choice | pass | after a plugin-on launch, reopen: checked true; `/api/repos` `lastPlugin` true |
| REQ-10 | focus | no-data (repos held) | off until repos answer, then folder's choice | pass | `/api/repos` held by route: unchecked; released: checked (folder `lastPlugin` true) |
| REQ-10 | focus | data, after a Resume visit | New shows the folder's `lastPlugin` | **FAIL** | folder `lastPlugin` false; New unchecked → Resume (default pick, plugin true) → back to New: checked true, and Launch sent `plugin: true` (Major 1) |
| REQ-11 | focus | data | pointer on → `plugin:true` → both flags; off → neither | pass | body `plugin:true`; argv `--plugin-dir "…/muster e2e-…/plugin" --settings "…/plugin/settings.json"`; wire `plugin:true`. Off: body `plugin:false`, argv without either, wire `false` |
| REQ-11 | tiles | data | Resume submit carries the switch | pass | keyboard Space turned the folder-choice on → off; body `{plugin:false, resumeSessionId:"claude-plugin-never"}`; new row `plugin:false`, argv `--resume claude-plugin-never --permission-mode default`, no plugin flag |
| REQ-12 | focus | data | Resume: same switch under Group | pass | group select 642–672, plugin row 683–699, hint 704–719, all inside slot 628–734 above footer 734; switch parent `#group-resume-slot`; 1 visible switch |
| REQ-12 | tiles | data | same | pass | switch parent `#group-resume-slot`, same boxes |
| REQ-12 | focus | daemon-down | fetch-error line, switch toggles | pass | "Couldn't read sessions — try again" in pane; switch true→false |
| REQ-12 | focus | smallest-host | slot stays reachable, list shrinks first | pass | 520x480: list 138 px scrolls (sh 1353); switch reached by scroll at y 361 |
| REQ-13 | focus | data | known pick sets switch, kept hint | pass | default pick (plugin on): checked, "Kept from this session's earlier Muster launch."; "Plugin off session": unchecked, kept hint |
| REQ-14 | focus | data | unknown pick takes folder choice, folder hint | pass | "Never in Muster" with folder false: unchecked + "This folder's last choice."; on tiles with folder true: checked + folder hint |
| REQ-14 | focus | no-data (list held) | folder hint before list answers | pass | list "Loading sessions…": checked (folder true), folder hint; after load: kept hint |
| REQ-14 | focus | emptied | filtered-away pick drops to folder hint | pass | filter "zzz-nothing": "No sessions match", folder hint |
| REQ-16 | focus | data, 33 rows | one height New/Resume | pass | 667.59 / 667.59 / 667.59 (New→Resume→New), filter-to-none 667.59, filter cleared 667.59 |
| REQ-16 | tiles | data, 33 rows | one height | pass | 667.59 / 667.59 |
| REQ-16 | focus | smallest-host | one height | pass | 800x560: 524/524/524; 520x480: 444/444/444 |
| REQ-16 | focus | no-data | one height while list loads | pass | 667.59 loading, 667.59 loaded |
| REQ-16 | focus | daemon-down | one height, fetch error | pass on open | New 689.59 (with "Could not reach musterd."), Resume 689.59, New 689.59 |
| REQ-16 | focus | daemon-down, after a failed Launch | one height | **FAIL** | New 711.59 after Launch's error, Resume 689.59 (Minor 1) |
| REQ-16 | focus | data, error on New after a Resume visit | one height | pass | "Enter a name for the new group." on New: 689.59, Resume 689.59, New 689.59 |
| REQ-16 | focus | resize mid-dialog | one height | pass | resized 1280→640 on Resume and back: 667.59 on every tab at both widths |
| REQ-17 | focus | data | list fills spare height and scrolls | pass | list 281,493–999,627 between head and slot; `overflow-y:auto`, sh 1353 > ch 133; real mouse wheel: scrollTop 1219 of max 1220; dialog height unchanged |
| REQ-17 | tiles | data | same | pass | sh 1353 > ch 133, `auto` |
| REQ-18 | focus | data | Settings one height | pass | General 615, Notifications 615, General 615 |
| REQ-18 | tiles | data | same | pass | 615 / 615 |
| REQ-18 | focus | daemon-down | same | pass | 615 / 615 |
| REQ-18 | focus | smallest-host | same, body scrolls | pass | 800x560: 524/524 (sh 955 > ch 522); 520x480: 444/444 (sh 989 > ch 442) |
| REQ-18 | focus | hidden panel | hidden panel unseen, unreachable | pass | hidden `#settings-notifications`: visibility hidden, 0 visible descendants; 40 Tab presses from General never landed in it |
| REQ-30 / E7 | focus note panel | data | `-append` text shown after the note | pass, see decision 1 | CLI exit 0; panel innerText `first line second line` |
| REQ-30 / E7 | pop-out `/note.html` | data | same, live | pass, see decision 1 | `first line second line third line` after a second `-append` |
| REQ-34 | focus | data (working session) | Mark as unread → 409 shows nothing | pass | right-click → "Mark as unread" (pointer): 409 `not_idle`; `#action-error`, `#banner`, `#launch-error` hidden; no visible `role=alert`, no toast; card stays `s-work`, wire `unread:false` |
| REQ-34 | tiles | — | | N/A — the card menu lives on the rail card; the Tiles view uses the same handler | |
| REQ-1–8, 15, 19–33 | — | — | | N/A — daemon/CLI behaviour with no display of its own; argv checked above as the oracle for REQ-2/3/7/11 | |
| §6 honesty | focus | daemon-down | daemon-down surfaced loudly | pass | `#banner` display block with the pane-noise sentence |
| §6 / §7 other rules | — | — | | N/A — the plan touches no gauge, mode, state word, cost or terminal surface | |

## Issues

### Critical

None.

### Major

1. **[web-impl]** A pick on the Resume tab changes the New tab's switch. Folder `lastPlugin` false: New shows the switch off; open Resume (its default pick ran with the plugin) and the switch turns on with the kept hint; go back to New and the switch is still on under the New hint, and Launch sends `plugin: true`. The user never touched the switch on New, so this launches a session with the plugin loaded (and its allow list in force) from a choice the New tab never offered. REQ-10 / Testable UI Elements say the New tab's switch shows the folder's `lastPlugin` (or the user's own change). A fix must make true: returning to New shows the folder's last choice, or the value the user set on New, never the Resume pick's value. — `web/src/features/launch.ts` (`onPickChange` → `plugin.set`), `web/src/features/launchplugin.ts` (one node, one checked state for both tabs)
   id: web/src/features/launch.ts:onPickChange:resume pick leaks to New | confidence: 95

   The e2e specs did not catch this: E4/E5/E8 never go back to New after a pick and then check the switch or the request. **[e2e-specs]** should add that journey (switch state on New after a Resume pick, and the `plugin` value sent).

### Minor

1. **[web-impl]** Daemon-down, after a failed Launch, the launch dialog is 22 px taller on New than on Resume. Sequence: daemon killed, open dialog ("Could not reach musterd." shows, New 689.59), Resume (689.59), New (689.59), click Launch ("Choose a directory to launch into."): New 711.59; Resume 689.59. The stack's `min-height` floor kept from the first Resume visit already counts the first error's 22 px, and the second error adds 22 px below it. A fix must make true: INV-4 holds in the daemon-down state after a failed Launch (one height on both tabs). — `web/src/features/launchresume.ts` (`activate` holds fields + `#launch-error` height; `deactivate` keeps `min-height`)
   id: web/src/features/launchresume.ts:activate:error height double counted | confidence: 90

### Decisions

1. **[orchestrator:decision]** `session note -append` puts a single `\n` before the text, and notes are rendered as markdown, so the panel and the `/note.html` pop-out show the appended text on the same line as the old note (`first line second line third line`). REQ-30 says "on a new line", which the raw note has but the display does not show. E7's spec regex (`/E7 existing note\s+E7 appended line/`) passes on a space either way.
   - **Option A — blank-line separator**: `-append` inserts `\n\n` (one newline when the note already ends with one). Shows up as a new paragraph in the panel, pop-out and peek. Cost: the raw note gets blank lines between appends; a daemon-impl change plus D22/E7 expectations.
   - **Option B — keep a single newline**: no change. The raw text is line-separated (good for an agent reading it back with `session note`), but a person reading the dashboard sees one run-on paragraph unless the appended text starts with markdown (a `- ` list item, a heading).

### Notes

1. **[note]** The Settings dialog hides its inactive panel with `visibility: hidden` instead of `display: none` (`#settings-form[hidden]`, `.notify-settings[hidden]`), so `[hidden]` computes to `display: grid` there. This is deliberate (one grid cell, the taller panel sets the height). Measured harmless: no descendant computes `visible`, and Tab never reaches the hidden panel.
2. **[note]** The card menu offers "Mark as unread" on a working session, and clicking it does nothing visible (409, silent, as REQ-34 asks). Not a defect against this plan. Flagging only that the item can be clicked to no effect.
3. **[note]** Outside this plan: daemon-down, Launch on New shows "Choose a directory to launch into." instead of a reachability message. That behaviour comes from before this plan (the browse root never loaded), and the plan's standing case says only "Launch fails as it does today".
4. **[note]** Not measured: Settings after a viewport resize, and the plugin row with a custom model row open. The one-height rule was measured instead on resize (launch dialog) and after a New-tab error.
