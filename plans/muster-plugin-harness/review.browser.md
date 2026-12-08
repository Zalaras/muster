# Browser review: Muster plugin harness

**Plan**: muster-plugin-harness
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 14919 words (budget 30000)
**Rig**: `bin/musterd` built at 44daf2f8 (`make web-build build` under `bin/gatelock run --exclusive`; tree dirty only in `orchestration-state.json`); one scratch daemon per test from `web/e2e/helpers/fixtures.ts` (data dir `…/T/muster e2e-4c61d8fb-*`, space-bearing; private `-S` tmux socket inside it, removed on teardown, 0 left afterwards); E2E stub `claude` (`muster e2e-stub-953c0b15a8cc21d6/claude`); headless Chromium through one throwaway spec run in the foreground, deleted. Gates log `gates-mph-c2`: 0 failed lines.

## Delta

| Prior issue | Fix commit | Verified how |
|---|---|---|
| browser Major 1: a Resume pick changed the New tab's switch | dca176f4 (`launchplugin.ts` keeps separate New and Resume values; `setResume` on pick) | Folder `lastPlugin` false, pointer only, on Focus and on Tiles: New unchecked → Resume default pick checked, kept hint → New **unchecked**, New hint, 1 visible switch. Space on New → checked, `activeElement` `plugin-switch` before and after 1.2 s. Resume again, pick "Plugin off session" → unchecked, kept hint → New still **checked** (the user's New value). Click off → Launch body `plugin:false`, `/api/state` row `plugin:false`, pane start command has no `--plugin-dir`, folder `lastPlugin` false. Pass on both hosts. |
| browser Minor 1: daemon-down, after a failed Launch, New 22 px taller than Resume | 879f124b (`launchresume.ts` holds the total and subtracts the live error height, ResizeObserver on `#launch-error`) | Re-measured (orchestrator's Minor, surface in the delta): daemon SIGTERMed, open: New/Resume/New 689.59/689.59/689.59; after Launch 1: 689.59 ×3; after Launch 2: 689.59 ×3. Pass. |
| browser Decision 1 (settled A, blank-line separator) | c921011b, d7f64bd5 | `-append` twice on "first line": raw `"first line\n\nsecond line\n\nthird line"`; panel, `/note.html` window and rail-card peek each render separate `<p>`s. Edge cases: note ending `\n` → `"…\n\nb appended"`; ending `\n\n` → `"blank end\n\nb2"` (no third newline). Usage line: "add TEXT to the end of the note after a blank line". Pass. |

## Matrix

Delta surfaces only: the launch dialog's plugin row on both tabs (`launchplugin.ts`, `launch.ts`, `launchresume.ts`, `.group-slot` in `style.css`) and the note display (`-append` join). Cells on untouched surfaces (Settings one-height, REQ-34 card menu, REQ-17 wheel scroll) were measured in cycle 1 and not re-driven. Heights are `getBoundingClientRect().height` of the `<dialog>`.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-9 | focus | data | switch under Start in, New hint shown | pass | switch 381,667 (30x16); computed `block/visible/1`; hint y688–719 `block/visible/1`; 1 visible `role=switch` |
| REQ-9 | tiles | data | same | pass | same boxes, opened from Tiles (aria-pressed true) |
| REQ-9 | focus | keyboard | Space toggles, keeps focus over a tick | pass | `activeElement.id` `plugin-switch` immediately and after 1.2 s, checked false→true |
| REQ-9 | focus | daemon-down | row toggles | pass | banner `display:block` "musterd unreachable — …"; click false→true |
| REQ-10 | focus | data, after a Resume visit | New shows the folder's `lastPlugin` | pass | see Delta row 1 |
| REQ-10 | tiles | data, after a Resume visit | same | pass | see Delta row 1 |
| REQ-10 | focus | data, user set New on, then Resume pick off | New keeps the user's value | pass | New checked after Resume pick "Plugin off session" (focus and tiles) |
| REQ-10 | focus | daemon-down, after a Resume visit | New keeps the user's value | pass | New clicked on → Resume (folder hint, unchecked) clicked on → New checked |
| REQ-11 | focus/tiles | data | Launch carries the shown value | pass | body `plugin:false`, wire `false`, no `--plugin-dir` (both hosts) |
| REQ-11 | focus | data, Resume | Resume submit carries the shown value | pass | "Never in Muster" (folder true) clicked off → body `{resumeSessionId:"claude-plugin-never", plugin:false}`, argv `--resume claude-plugin-never --permission-mode default`, wire `false` |
| REQ-12 | focus | data | switch under Group in the resume slot | pass | parent `#launch-plugin` inside `#group-resume-slot`; slot 628–734 below list 493–627; switch y682.5 inside dialog 116–784 |
| REQ-12 | focus | smallest-host 520x480 | switch reachable | pass | list 406–544 `overflow-y:auto` sh1353 > ch138; switch scrolled to y360.6 inside dialog 18–462 |
| REQ-12 | focus | keyboard on Resume | Space keeps focus | pass | `activeElement` `plugin-switch` after 1.2 s |
| REQ-13 | focus/tiles | data | known pick sets switch + kept hint | pass | default pick: checked, "Kept from this session's earlier Muster launch." y704–719 visible; "Plugin off session": unchecked, kept hint |
| REQ-13 | focus | data, user change on Resume then a tab round trip | Resume keeps the user's change | **FAIL** | folder true: Resume default pick checked → Space → unchecked → New → Resume: **checked** again, kept hint (Minor 1) |
| REQ-14 | focus | data | unknown pick takes folder choice + folder hint | pass | "Never in Muster", folder true: checked, "This folder's last choice." |
| REQ-14 | focus | daemon-down | Resume shows folder hint | pass | Resume: unchecked, folder hint visible |
| REQ-16 | focus | data, 1280x900 | one height | pass | 667.59 New/Resume/New; filter-to-none 667.59 |
| REQ-16 | focus | smallest-host 520x480 | one height | pass | 444 ×3; filtered 444 |
| REQ-16 | focus | data, error appears on Resume (POST forced 500 by route) | one height | pass | error shown h36 on Resume: 667.59 (520: 444); cleared by a pick: 667.59; then New/Resume/New 667.59 ×3 |
| REQ-16 | focus | data, error on New, then again | one height across tabs | pass | 703.59 New/Resume/New after error 1 and after error 2 (520: 444 ×3) |
| REQ-16 | focus | daemon-down, after a failed Launch | one height | pass | 689.59 ×3 after Launch 1 and Launch 2 (was the cycle-1 Minor) |
| REQ-30 / E7 | focus note panel | data | each `-append` its own paragraph | pass | `<p>`s `["first line","second line","third line"]` |
| REQ-30 / E7 | pop-out `/note.html` | data, live | same, live | pass | `[…,"third line"]` then `[…,"fourth line"]` after a further `-append` with the window open |
| REQ-30 / E7 | rail card peek | data | same | pass | tooltip "read-only" `<p>`s `["first line","second line","third line","fourth line"]` |
| REQ-30 / E7 | tiles | — | | N/A — the tile glyph opens the same panel; peek and panel measured | |
| §6 honesty | focus | daemon-down | daemon-down surfaced loudly | pass | `#banner` display block |
| §6 / §7 other rules | — | — | | N/A — no gauge, mode, state word, cost or terminal surface in the delta | |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[web-impl]** A change the user makes to the switch on the Resume tab is undone by a trip to New and back. Folder `lastPlugin` true: Resume's default pick shows the switch on with the kept hint; Space turns it off (focus kept); click New, click Resume: the switch is on again with the kept hint, and nothing the user did re-picked the row. What is shown is what is sent (Resume then sent the shown value), so nothing launches against the user's eyes, but their choice is lost silently. A fix must make true: returning to Resume shows the value the user last set there for the same pick; only a new pick replaces it. — `web/src/features/launch.ts` (`onPickChange` → `plugin.setResume` fires again on re-activation), `web/src/features/launchplugin.ts`
   id: web/src/features/launch.ts:onPickChange:resume toggle reset on revisit | confidence: 70

### Notes

1. **[note]** The cycle-2 gates log (`gates-mph-c2`) holds 19 lines and none is `web-build` or `e2e`; I could not read a scoped E2E result from it. The binary I drove is my own `make web-build build` at 44daf2f8.
2. **[note]** The Resume-tab error cells used `page.route` to answer the launch POST with a 500, since a real resume of an ended session succeeds against the stub. The UI path from the response on (error line, hold) is the real one.
3. **[note]** Outside the delta: the cycle-1 notes (Settings `visibility:hidden` panels, "Mark as unread" offered on a working session, daemon-down Launch saying "Choose a directory to launch into.") still hold as observed; the last was seen again here.
