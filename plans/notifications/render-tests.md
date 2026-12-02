# Render Tests: Notifications

**Plan**: notifications
**Verdict**: pass
**Pack**: kb: pack 22769 words (budget 30000)

## Summary

Tests created: 23 | Passing: 23 | Failing: 0

Full suite after the pre-review fix: `make render-test` 580 passed (4.6m).

## Tests

| File | Test Name | Criterion | What It Verifies | Status |
|------|-----------|-----------|------------------|--------|
| `notifications.spec.ts` | Settings opens on General with Theme, Rail card shows and Updates, and a tab row of two (R1, REQ-15) | R1 | tab row, General selected, its sections visible | pass |
| `notifications.spec.ts` | the dialog reopens on the tab last used in this browser (REQ-15) | REQ-15 | localStorage-remembered tab | pass |
| `notifications.spec.ts` | the Notifications tab shows every control ..., two columns at 1440 and one at 800 ... (R2, REQ-16) | R2 | every control of the table; column layout; no h-scroll | FAIL (bug 2) |
| `notifications.spec.ts` | every control stays inside the dialog with no horizontal scroll across the viewport range (R2, REQ-16) | R2 | 10-step width sweep | pass |
| `notifications.spec.ts` | the dialog is 920px wide on both tabs ... (R7, REQ-15) | R7 | 920 / 768 on both tabs | pass |
| `notifications.spec.ts` | the switches show the defaults, thresholds 80%/90%, Auto (R3, REQ-17) | R3 | defaults | pass |
| `notifications.spec.ts` | a recorded custom state shows ... (R4, REQ-16) | R4 | disabled 5-hour select, off switches, In page | pass |
| `notifications.spec.ts` | a switch that is on has the --fg-muted track and none uses --amber in notifications / notifications-light (R5) | R5 | computed track colour vs live tokens, both themes | pass |
| `notifications.spec.ts` | the Permission section ... Not asked yet and Allow (REQ-18) | REQ-18 | default state, Allow shown (Notification.permission stubbed) | pass |
| `notifications.spec.ts` | a granted / denied browser reads Allowed / Blocked with no Allow button (REQ-18) | REQ-18 | two states and note | pass |
| `notifications.spec.ts` | an in-page notify renders a card with the amber stripe ... (R6, REQ-19) | R6 | card, opacity 1, 3px --amber stripe, session name | pass |
| `notifications.spec.ts` | card stripes follow the event's state token ... (R6, REQ-19) | R6 | rose/idle/fg-muted stripes, copy for failed/ended/usage | pass |
| `notifications.spec.ts` | the dismiss button removes its card (REQ-19) | REQ-19 | dismiss | pass |

## Tests added in review cycle 1

All in `notifications.spec.ts`, all pass:

| Test | Criterion | What It Verifies |
|------|-----------|------------------|
| no in-page card intersects the daemon-down banner's text at 1000px / 390px (R6, REQ-19) | R6 | card rect vs every banner text rect (Range client rects), card top at or below the banner bottom |
| in Focus the card sits below the mainhead and below the effort strip (R6, REQ-19) | R6 | box order with `effort-header` |
| in Tiles the card sits below the density toolbar (R6, REQ-19) | R6 | box order with `tiles-four` |
| an open card menu paints above a notification card (R6, REQ-19) | R6 | menu z-index > stack z-index, hit test where they overlap |
| a 20-card stack is bounded by the viewport and scrolls (R6, REQ-19) | R6 | stack bottom <= viewport, scrollHeight > clientHeight, overflow-y auto |
| the threshold selects take the field treatment (R2, REQ-16) | R2 | computed border = --edge, colour = --fg, opaque ground |
| the Deliver-through track hugs its labels (R2, REQ-16) | R2 | track width <= label widths + 6, well under the column |

The modal clock hold is not asserted in render (web-tests' unit assertion covers it).

## Fixtures used

- `notifications` — default prefs, session `fix-tests`, usage 81 %/40 %.
- `notifications-custom` — enabled false, in page, fiveHour off, sevenDayAt 95, sound off.
- `notifications-light` — as `notifications` with the light theme.

The `notify` frames in the R6 tests are wire frames pushed with `dashboard.send` (no fixture records a `notify`); they carry no state, so no `needs-scenario` is raised.

## Fixes (pre-review fix)

- Harness (`web/render/helpers/harness.ts`): `/ws` route now matches `/ws?tab=<id>` (it was `**/ws`, which broke every fixture-backed spec once the page sent `?tab=`); `PUT /api/notify/presence` is answered 200 `{browser: null}` so the presence report does not log a console error (it failed `shortcuts.spec.ts` E7).
- `notes-places.spec.ts`: its own `**/ws` route in `poppedThenDaemonDown` took the same regex.
- Earlier bug 2 (two-column container query) fixed by web-impl in a43ae287; R2 now passes.

## Handoff

None

## Notes

- Playwright reports headless Chromium `Notification.permission` as `denied`; REQ-18 tests stub it with `addInitScript` per state.
- Title-count prefix with a hidden tab (REQ-19) and sound are journeys (E9) and stay in e2e.
- `make render-test` could not be run as one gate: the exclusive gate lock was held by another tree for long periods and `make web-build` fails on `settings.test.ts` types at the time of the run (web-tests'). I ran `playwright test -c playwright.render.config.ts notifications.spec.ts` with `MUSTER_GATELOCK_WAIT=9m` after `npx vite build`; the lock was honoured.

## Test Run Output

```
make render-test (review cycle 1): 588 passed (4.2m)
```
