# Render Tests: Muster plugin harness

**Plan**: muster-plugin-harness
**Verdict**: pass
**Pack**: kb: pack 30777 words (budget 30000)

## Summary

Tests created: 23 | Passing: 23 | Failing: 0

Review cycle 1, wave 2 (after web-impl Fix Attempt 3, 879f124b): full `make render-test` 667 passed, 0 failed. The six height tests that failed in wave 1 (R3@1440x900, R3 browse-failed, R4, R8, R10@1440x900, daemon-down-after-Launch) pass. One test added, R3 "an error that appears or clears while Resume shows": red against the pre-fix code (879f124b~1, throwaway worktree, since removed) and green now.

Review cycle 2, wave 2 (after web-impl Fix Attempt, 9c265567): one test added, R2 "a switch changed on Resume survives a trip to New ..."; red against 9c265567~1 (throwaway worktree, removed): `toBeChecked` got unchecked after New -> Resume on the same pick; green now. Full `make render-test` 668 passed, 0 failed.

## Tests

| File | Test Name | Criterion | What It Verifies | Status |
|------|-----------|-----------|------------------|--------|
| `launch-plugin.spec.ts` | the New tab shows the Include Muster Claude Plugin switch, off, under Start in with the fixed hint (R1, REQ-9) | R1 | switch role/name, unchecked, below Start in, hint text | pass |
| `launch-plugin.spec.ts` | the Resume tab shows the one switch under Group with the folder hint (R2, REQ-12) | R2 | exactly one switch, below the Group select, folder hint, New hint returns | pass |
| `launch-plugin.spec.ts` | the launch dialog's height on Resume equals its height on New at WxH (R3, REQ-16) | R3 | dialog height New = Resume = New at 1440x900, 1000x700, 800x560, 520x480 | pass |
| `launch-plugin.spec.ts` | with the browse answered the launch dialog keeps one height across the tabs ... (R3, REQ-16) | R3 | one height when no browse-error line shows | pass |
| `launch-plugin.spec.ts` | with the browse failed the held height survives a return to New (R3, REQ-16) | R3 | browse-error line showing: New = Resume = New height, switch still clickable after the return | pass |
| `launch-plugin.spec.ts` | the Resume tab's empty-list line sits inside the same dialog height (R4, REQ-17) | R4 | empty line inside dialog, height equals New's | pass |
| `launch-plugin.spec.ts` | the Settings dialog's height on Notifications equals its height on General at every width (R5, REQ-18) | R5 | four viewports, both directions | pass |
| `launch-plugin.spec.ts` | with the daemon down the plugin row shows on both tabs and toggles (R6, REQ-9) | R6 | switch visible and checkable on New and Resume | pass |
| `launch-plugin.spec.ts` | at the smallest window the New hint wraps inside the dialog and the height rule holds (R7, REQ-16) | R7 | hint wraps (height > 1.5 lines), no horizontal overflow, in the dialog; heights equal | pass |
| `launch-plugin.spec.ts` | the Resume tab's fetch-error line sits inside the same dialog height (R8, REQ-17) | R8 | error line inside dialog, height equals New's | pass |
| `launch-plugin.spec.ts` | choosing the recent folder whose last launch had the plugin checks the switch ... (R9, REQ-10) | R9 | clicking the recents toggles the switch to each folder's `lastPlugin` | pass |
| `launch-plugin.spec.ts` | a past-sessions list longer than fits scrolls inside the pane and the dialog keeps New's height at WxH (R10, REQ-16, REQ-17) | R10 | with a 40-row list: dialog height New = Resume = New at 1440x900, 1000x700, 800x560, 520x480; `#past-list` scrollHeight > clientHeight, inside `.form-stack`, scrollTop advances without growing the dialog or its scrollHeight; back on New `.form-stack` has no pinned height and nothing clipped | pass |

| `launch-plugin.spec.ts` | New keeps the folder's choice after a Resume visit whose pick has the opposite value, and keeps a user change (R2, REQ-12) | R2 | recent plugin-on -> Resume (newest session plugin=false, switch off) -> New still on; uncheck on New, Resume pick plugin=true -> on, New still off. Red on pre-fix bundle (dca176f4~1): New unchecked after Resume | pass |
| `launch-plugin.spec.ts` | a toggle on Resume does not reach New (R2, REQ-12) | R2 | toggle on Resume does not change New, and a New toggle does not change Resume (regression guard; also passes pre-fix) | pass |
| `launch-plugin.spec.ts` | with the daemon down after a failed Launch the dialog has one height on New and Resume (R3, REQ-16) | R3 | click Launch (404) -> error shows; New height = Resume height, twice | pass |
| `launch-plugin.spec.ts` | an error that appears or clears while Resume shows keeps one dialog height on both tabs (R3, REQ-16) | R3 | Resume with two rows: Launch (resume POST 404) shows `#launch-error`, height = New's; picking another row clears it, height unchanged; error again, tab switch to New clears it, height = New's | pass (red pre-fix: Expected 684, Received 667.59 at the first Resume height check, where the browse-error line already shows on New) |
| `launch-plugin.spec.ts` | a switch changed on Resume survives a trip to New and back on the same pick; another pick replaces it; a reopen starts fresh (R2, REQ-12) | R2 | check on Resume, New, Resume: still on; pick another row: that row's value; Escape and reopen: the pick's own value | pass (red pre-fix: Expected checked, Received unchecked after the New trip) |

## Fixtures used

- `empty` — no sessions, no repos: dialog states R1-R4, R7, R8.
- `settings-tabs` — Notifications at its tallest: R5.
- `dead-session` — R6.
- `launch-plugin-remembered` — two repos, `lastPlugin` true and false: R9.

R10 answers `GET /api/past-sessions` with 40 generated rows (`answerPastSessionsMany`), through `page.route` on the `empty` fixture. R4 answers `GET /api/past-sessions` with an empty list and R9 answers `GET /api/browse` with a bare listing, both through `page.route` after `dashboard.open` (helpers in `helpers/launch-plugin.ts`). Neither is daemon state.

## Handoff

None


## Notes

Decisions read: none present.
At 800x560 and 520x480 the dialog itself scrolls (overflow auto) on New as well as Resume, so R10 asserts the list inside `.form-stack` and the dialog's scrollHeight not exceeding New's, not the list inside the dialog's visible box. `#launch-error` clears on the tab switch, so New-after-Resume is asserted by the unpinned stack height, not the error box.
Existing files from impact.md: no edits needed; the four failing ones are the bug 1 victims, the rest pass.
The harness defines no smallest supported window; the sweep uses 520x480 as the smallest.

## Test Run Output

```
render-lint: clean
  668 passed (3.4m)
```
(cycle 1) make render-test: 660 passed, 6 failed (R3@1440x900, R3 browse-failed, R4, R8, R10@1440x900, daemon-down-after-Launch); each Expected 689.59 or 684, Received 667.59 on the dialog height poll.

(cycle 1, wave 2) make render-test: 667 passed (3.3m), 0 failed.
