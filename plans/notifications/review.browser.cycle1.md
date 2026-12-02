# Browser review: Notifications

**Plan**: notifications
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 13232 words (budget 30000)
**Rig**: `make web-build build` at 5db14c77; per-test scratch daemons from `web/e2e/helpers/fixtures.ts` (data dir `$TMPDIR/muster e2e-…`, space-bearing; private per-daemon tmux socket; stub `claude` `$TMPDIR/muster e2e-stub-953c0b15a8cc21d6`); a throwaway spec drove headless Chromium with the committed `helpers/notifications.ts` browser stub. The spec was deleted afterwards, no daemon or tmux server was left running, and `git status` shows nothing of mine.

Gates log: `e2e` had 11 failures, none in `notifications*.spec.ts`. They are in `actions`, `masthead-indicators`, `update`, `tiles`, `groups-launch`, `rail-drag-groups`, `shell` and `views`. Most come from `**/ws` routes in other specs that no longer match `/ws?tab=…`, plus exact assertions on the prefs or snapshot object, which now carries `notifications`. That is `review-work`'s area. The app I drove is the build those gates ran on.

## Matrix

Hosts: the **Settings dialog** is a modal, so it looks the same over Focus and Tiles. I measured it at three viewport widths (1440, 800 and 390), and the 390 run used the light theme. The **in-page stack** sits fixed over **focus** and **tiles**. The **pop-out** (`/doc.html`) does not host notifications.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-15 | dialog 1440 | data | opens on General when storage is empty; General sections unchanged | pass | General `aria-selected=true`; `#settings-form` display grid, Notifications panel display none; screenshot matches `settings-general-tab.png` |
| REQ-15 | dialog 1440 | data | reopens on the last tab used | pass | Notifications chosen, Esc, reopened → Notifications `aria-selected=true`; also true after a daemon restart |
| REQ-15 / W4 | dialog 800 | storage throws (`localStorage` getter throws) | opens on General; tabs still switch | pass | General selected on open; clicking Notifications selected it |
| REQ-15 | dialog 1440 | data | tablist is keyboard-operable | pass | focus on Notifications tab + ArrowLeft → `activeElement` `settings-tab-general`, selected |
| UI Views (920px) / R7 | dialog 1440 | data | same width on both tabs | pass | General 260–1180 (w 920); Notifications 260–1180 (w 920); height 504 → 599 |
| UI Views | dialog 800 | data | capped at the viewport less 32px; one column | pass | dialog 16–784 (w 768); columns stacked at y 97 and y 439 (w 766); doc `scrollWidth` 800 = `clientWidth` |
| UI Views | dialog 800×700 | data | Send test and Close reachable | pass | dialog `overflow-y: auto`, `scrollHeight` 939 > `clientHeight` 662; Send test reached at y 593, foot 632–681 inside the dialog |
| UI Views | dialog 390 (light) | data | no horizontal overflow | pass | dialog 16–374; no descendant extends past its edges; doc `scrollWidth` 390 = `clientWidth`; `scrollHeight` 1044 / `clientHeight` 762, scrolls |
| UI Views / R2 | dialog 1440 | data | two columns | pass | columns 261–720 and 720–1179, both 470 px tall |
| REQ-16 / REQ-17 | dialog 1440 | data | controls and defaults | pass | enabled on, sound on, `auto` checked; permission, turnFailed, sessionEnded, fiveHour, sevenDay and claudeUpdated on; turnFinished and limitReset off; selects show 80% and 90% |
| REQ-16 | dialog 1440 | data | threshold disabled while its event is off (pointer) | pass | clicking the "5-hour usage passes" label → daemon `events.fiveHour` false, select `disabled`, colour rgb(90,96,112) |
| REQ-16 | dialog 1440 | data | threshold operable by keys | pass | Weekly select focused, typed `5` → value 50, daemon `sevenDayAt` 50, the second window shows 50; focus kept |
| REQ-16 | dialog 1440 | data | switch keyboard round trip and kept focus | pass | Tab from the Notifications tab reaches `notify-enabled` first; focus held across 1.2 s; Space → unchecked, daemon `enabled` false, focus still `notify-enabled` 1.2 s after the echo |
| Switch (UI Views) / R5 | dialog 1440 dark | data | on track `--fg-muted`, never `--amber` | pass | every checked switch background rgb(178,182,195) = `--fg-muted`; `--amber` is rgb(242,163,60); focus-visible outline is amber, the same as `.seg-track` |
| Switch / R5 | dialog 390 light | data | on track `--fg-muted` | pass | rgb(65,69,79) = light `--fg-muted` |
| V3 | dialog 1440 | data | Notifications matches the prototype minus its removals | FAIL | threshold selects are native white boxes on the dark dialog (Minor 1); the Deliver-through track stretches across the column (Minor 2) |
| REQ-18 | dialog 1440 | data, permission default | `Not asked yet` plus Allow | pass | state `Not asked yet`, Allow display block |
| REQ-18 | dialog 1440 | data | Allow (pointer) → Allowed, the macOS note, Allow hidden | pass | state `Allowed`; Allow display none; note "The browser itself may still be off in macOS settings."; presence re-reported `permission: granted` |
| REQ-18 | dialog 800 | data, denied | Blocked plus how to unblock, no Allow | pass | `Blocked`, Allow display none, note "Unblock notifications from the icon left of the address bar." |
| REQ-18 | dialog | data | browser named (Waterfox, Google Chrome, …) | not measured | Note 1 |
| UI States | dialog 390 | no data yet (presence response held) | Permission row shows `Browser` | pass | `#notify-browser` reads `Browser` while the PUT is held |
| UI States | dialog | daemon-down | dialog closes as today | pass | dialog `open` false 1.2 s after SIGTERM |
| REQ-12 | dialog 1440 | data | Send test, In page | pass (see Minor 5) | status `Shown in page`, one card in the stack |
| REQ-12 / E13 | dialog 1440 | data | Send test, Notify me off | pass | `Not sent — notifications are off` |
| REQ-12 | dialog 1440 | data | Send test, Browser, granted | pass | `Sent through the browser`; recorded Notification "Test notification" / "Muster notifications are working", `silent` false |
| REQ-8 / E5 | dialog, two windows | data | change in one window moves the other | pass | Turn finished clicked in window 1 → checked in both; Weekly 50 shown in window 2 |
| UI Views (stack) | focus 1440 | data | below the masthead, top right, inside the viewport | pass | masthead bottom 46; card 1104–1424 × 52–100 |
| UI Views (stack) | focus 1440 | data | what the card covers | FAIL | under the card: `#mainhead`, `.acts`, `.termsopen`, `.btn.icon.more` (Minor 4) |
| UI Views (stack) | tiles 1440 | data | placement | pass / FAIL | card 1104–1424 × 52–100, the same box; it covers `#density-toolbar` and a tile `.thead` (Minor 4) |
| UI Views (stack) | focus 390 | data | card inside the viewport | pass | card 54–374 × 52–113, no horizontal scroll |
| UI Views (stack) | focus 1440 | data, 20 waiting cards | every card reachable | FAIL | stack 52–1164 in a 900 px viewport, `overflow` visible; the last card starts at y 1116 (Minor 3) |
| Card stripe | focus | data | permission `--amber`, turnFailed `--rose`, sessionEnded `--idle`, test `--fg-muted` | pass | rgb(242,163,60) / rgb(231,127,127) / rgb(152,157,177) / rgb(178,182,195), each equal to its token |
| Copy table / REQ-20 | focus | data | title and body per the copy table; no prompt or reply | pass | `Waiting for permission`+`fix-tests`; `Turn failed`+`other-one · server_error`; `Session ended`+`fix-tests`; nothing from SECRET-PROMPT or SECRET-REPLY |
| REQ-6 | focus | data | clicking the card body brings the session forward | pass | `other-one` focused; clicked the `fix-tests` card → mainhead `fix-tests`; card removed |
| REQ-6 | tiles | data, in page | card click promotes the session | pass | grid [1,2,3,4] strip [5] → after clicking session 5's card: grid [1,2,3,5] strip [4] |
| REQ-6 / E8 | tiles | data, browser | notification click promotes the session and focuses the window | pass | grid [1,2,3,4]/[5] → [1,2,3,5]/[4]; notification `closed` true; `window.focus` called once |
| REQ-19 | focus | data, visible | card clears 8 s after it is visible (settled) | pass | turnFailed card gone 8.85 s after it appeared |
| REQ-19 / W3 | focus | data, hidden | cards wait; title counts them; prefix goes once visible | pass | hidden: `(2) Muster`, 2 cards, still 2 after 9 s; visible: `Muster`, both shown, then cleared |
| In-page dismiss | focus | data | × operable by keyboard | pass | focus + Enter → 2 cards became 1 |
| REQ-9 | focus | data, visible and focused | session event produces nothing | pass | failed turn while focused: no new browser notification, 0 cards after 2 s |
| UI States (stack) | focus 1440 / 1000 / 390 | daemon-down | cards already shown stay until timeout; banner unobstructed | FAIL | card stayed and cleared 8.3 s later (pass); at 1000 px the card (664–984 × 52–100) covers the banner text run 16–731 × 54–69; at 390 px it covers all three banner text lines (Major 1) |
| §6.7 | focus | daemon-down | daemon-down surfaced prominently | FAIL | same measurement as above (Major 1) |
| Reconnect | focus | daemon-down → up | presence re-reported after the new hello | pass | count of accepted presence reports went up after the restart (6 in total) |
| REQ-19 chime | focus | data | chime plays with the card | not measured | Note 2 |
| All stack rows | pop-out | — | — | N/A — the pop-out has no `#notify-stack`, opens no `/api/notify/*` request, and is never a target | `/doc.html`: 0 stack elements, 0 notify requests |
| §7 terminal rules | focus / tiles | data | one live client; scrollback; pane styling | N/A — the plan touches no terminal surface | |
| §6.1–6.6 | all | all | unknown gauge, bare %, permission_mode, Done, cost | pass | no notification text or card shows a gauge, percentage-only context, mode, "Done" or cost; usage copy is `5-hour usage at N%` with a reset time |

## Issues

### Critical

None.

### Major
1. **[web-impl]** While the daemon is down, an in-page card covers the daemon-down banner's text. `.notify-stack` is fixed at `top: 52px`, but the banner spans y 46–78 at 1000 px and y 46–108 at 390 px. The stack has `z-index` 60 and the banner 46, so the card paints over the banner. At 1000 px it hides the end of the banner sentence; at 390 px it covers almost all of the three wrapped lines ("musterd unreachable — hook output…"). The card stays for 8 s after the daemon goes down. This is the occlusion kb:lesson/surface-reach-widened-without-layer-inventory warns about, and it weakens §6.7. Fix: while the banner is shown, the stack must start below it (or the banner must paint above the stack), so no banner text rect intersects a card at any width.
   id: web/src/style.css:.notify-stack:top-over-banner | confidence: 85

### Minor
1. **[web-impl]** The 5-hour and Weekly threshold selects are unstyled native controls: white boxes on the dark dialog (screenshot at 1440). `.notify-event select` sets only the font. The dialog's other selects get the `.fields select` treatment (`--edge` border, `--well` ground, `--fg` text), and the prototype draws them dark. Fix: give them the same field treatment.
   id: web/src/style.css:.notify-event select:unstyled | confidence: 80
2. **[web-impl]** The Deliver-through segmented track stretches across the whole column (x 277–704 at 1440), so `In page` becomes a wide button. `.seg-track` is `inline-flex`, but its parent `.notify-seg` is a column flexbox that stretches it. The prototype and General's two tracks hug their labels. Fix: `align-self: flex-start` (or the equivalent) on the track.
   id: web/src/style.css:.notify-seg .seg-track:stretched | confidence: 75
3. **[web-impl]** The stack has no height bound. With 20 cards that waited in a hidden tab, it runs from y 52 to 1164 in a 900 px viewport with `overflow: visible`. The cards below the fold cannot be read or clicked before they expire. Fix: bound the stack to the viewport (`max-height` plus scrolling, or cap the number of cards shown).
   id: web/src/style.css:.notify-stack:unbounded | confidence: 70
4. **[orchestrator:decision]** For 8 s, the card covers whatever sits at the top right of the view. In Focus that is the mainhead's action buttons (`.acts`, terminals opener, `⋯` more menu); in Tiles it is the density toolbar and the first tile's header. The plan specifies "top right below the masthead", so this follows the plan, but the plan lists no layer inventory. **Option A**: keep it as planned; the card is dismissible and lasts 8 s. **Option B**: move the stack where it covers no control (for example bottom right above the feedback bar, or below the Focus header).
   id: web/src/style.css:.notify-stack:covers-header-actions | confidence: 60
5. **[orchestrator:decision]** A card that arrives while a modal dialog is open sits under the modal's backdrop and cannot be clicked: `elementFromPoint` at the card's centre returns `settings-dialog`. Its 8 s clock still runs. Send test notification with In page reports `Shown in page`, but the card had gone 8.5 s later with Settings still open, so the developer only ever sees it dimmed. **Option A**: hold the visibility clock while a modal is open. **Option B**: put the stack in the top layer (popover) so it shows above modals.
   id: web/src/features/notify.ts:refresh:expires-under-modal | confidence: 65

### Notes
1. **[note]** REQ-18's browser naming was not measured. Headless Chromium's presence response is `{"browser": null}`, so the row correctly shows `Browser`, but no rig cell shows `Google Chrome` or `Waterfox`. The `lsof`/`ps` naming path is covered only by `review-work`'s reading and the daemon's unit tests.
2. **[note]** The chime (Play a sound with an in-page card) was not measured: headless Chromium plays no audio a page can observe. The browser channel's `silent: false` with sound on was measured.
3. **[note]** A card that waited in a hidden tab shows its event with no age when the tab becomes visible. For example, "Waiting for permission · fix-tests" could appear long after that session has moved on. That is close to §6.8 (stale is labelled), but REQ-19 asks for exactly this wait and the browser channel has the same property. No change requested; it is worth a sentence if the developer wants waiting cards to carry their time.
4. **[note]** The 11 gate e2e failures outside the notification specs (see the header) are `review-work`'s and `e2e-specs`' area. Running the dashboard I saw no matching user-facing regression: the masthead dot, banner, Tiles removal and Settings General tab all behaved as before. I did not re-measure those journeys.
