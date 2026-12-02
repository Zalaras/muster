# Web Tests: Notifications

**Plan**: notifications
**Verdict**: pass
**Pack**: kb: pack 23396 words (budget 30000)

## Summary

Tests created: 134 new (3528 -> 3662 in the suite) | Passing: 3662 | Failing: 0
`npx tsc --noEmit`, `npm test` (129 files), `npm run build` and `npm run lint` all pass.

## Tests

| File | Test Name | What It Tests | Status |
|------|-----------|---------------|--------|
| `protocol/notifyprefs.test.ts` | absent keys / wrong shapes | defaults for missing keys, partial events, threshold set, whole-object rejection, prefs embedding | pass |
| `protocol/notify.test.ts` | parseMessage notify, presence, test response | session/usage/claudeCode events, null threshold, absent error, malformed rejects | pass |
| `features/notifycopy.test.ts` | composeNotice, stripeToken, permissionView, testResultText | copy table per event, missing session name, bare reset time, permission states | pass |
| `features/notifycards.test.ts` | createCardStack, titleWithCount | newest first, dedupe, hidden tab waits, chime once, 8 s expiry from first visible, title prefix | pass |
| `features/notifypresence.test.ts` | createPresenceReporter, newTabId | dedupe, forced resend, copy semantics, tab id shape and fallback | pass |
| `features/settingstab.test.ts` | settings tab storage | default General, round trip, foreign values, blocked storage | pass |
| `render/settings.test.ts` | tabs (REQ-15) | selectTab panels/aria/tabIndex, click, arrow-key wrap, unknown data-tab, no onChooseTab on programmatic select | pass |
| `sessions/format.test.ts` | formatResetsBare | bare clock equals formatResets minus brackets | pass |
| `features/notify.test.ts` | browser channel (W2), presence (W5) | one Notification per browser notify, silent = !sound, click focuses window and brings forward only a session still in state (edge case 23), not usage/claudeCode events, refused constructor swallowed; presence on helloArrived, not while disconnected, on visibility change | pass |
| `ws.test.ts` | wsUrl | ws/wss, `?tab=` query, encoding | pass |

## Handoff Received

- `web/src/render/settings.test.ts`: fake elements gained `tabs` (fake tab buttons) and `panels`; handlers gained `onChooseTab`; added the tab-selection describe block.
- Also needed beyond the handoff: `parsePrefs` now always adds `notifications`, so `protocol/messages.test.ts` and `protocol/prefs.test.ts` literal expectations and the shared `protocol/wirefixtures.ts` `validSnapshot.prefs` carry the default `notifications` object (26 failures before, 0 after).

## Notes

- W2 is covered by `features/notify.test.ts`: `initNotify` driven through a real `createApp()` with stubbed `Notification`/`document`/`window` globals, `../dom`, `../api/notify` and the render modules mocked, and `deps.focus.bringForward` a `vi.fn()`. No edit to notify.ts was needed.
- W5 ("never otherwise") is pinned twice: `notifypresence.test.ts` ("sends the first values, then nothing while they are unchanged", "dedupes against a copy") for the dedupe, and `notify.test.ts` ("does not report from the render tick while not connected", "reports again when visibility changes") for the wiring.
- Not unit-covered, by design: `features/notifysettings.ts`, `render/notify*.ts` are DOM/Notification/WebAudio wiring, covered by the render tier and E2E (`e2e/notifications.spec.ts`).
- The impl log reports 4 E2E failures (E4, E6, weekly, limit reset) as a spec helper defect (`HookFeed.persisted` counts extra event rows); not a web unit matter, left for the orchestrator.
- No `dupl` repetition kept on purpose.

## Test Run Output

```
Test Files  130 passed (130)
     Tests  3662 passed (3662)
```

## Fix Wave (review cycle 1)

**Verdict**: pass

Handoff repaired: `web/src/features/notify.test.ts` (14 sanctioned-broken tests) now stubs `document.querySelector("dialog:modal")`, a per-selector anchor fake for `requireElement` (`getClientRects`/`getBoundingClientRect`), mocks `./notifysettings` (initNotify now registers it), drops the stale `playChime` mock and stubs `window.AudioContext`. No assertion weakened.

Added (all pass; `npx tsc --noEmit`, `npm test` 3684/3684, `npm run build` exit 0, `npm run lint` exit 0, one biome warning on a `function` expression kept so `new AudioContext()` is constructible):
- `notify.test.ts`: card clock held under a modal (not started while open, starts on close, held card not expired under a modal, chime waits for close, silent card never chimes); `--notify-top` (52px floor, lowest anchor bottom + 8px, unlaid-out anchors ignored, floor holds, written only on change, rounding).
- `protocol/decode.test.ts`: `parseDefaulted` (absent, valid, wrong type, null, bad fallback).
- `protocol/notify.test.ts`: `NOTIFY_EVENTS` equals pref events + "test", every one decodes, unknown rejected; `isNotifyChannel` via message and test-response decode rejects "auto".

## Fix Attempt (review cycle 2)

**Verdict**: pass (cycle 2 fix wave; tsc, `npm test` 3694/3694 in 130 files, `npm run build` exit 0; lint's one warning is the deliberate `function` in the AudioContext stub, `notify.test.ts` `useArrowFunction`)

Changes:
- `notify.test.ts`: `../dom` mock now spreads `importActual` (adds `isShown`, `lowestShownBottom`; the 12 failing tests pass again, no assertion weakened). The old "held, not expired" test (asserted removal at close) is rewritten: card showing before the modal, 60 s modal, not swept while open, not swept at close, alive at close+7.9 s, gone at close+8 s. The two existing checks (not swept under modal; arrival-under-modal not swept at close) are kept.
- `settingstab.test.ts`: imports `isSettingsTab` from `../render/settings` (sanctioned wave-1 break).
- `notifycards.test.ts`: new `held tick` block: hold restarts stamped clocks (alive +7.9 s, gone +8 s), no hold expires on its own clock, waiting cards not stamped under a hold (chime at close), hidden tab after a hold keeps the restart pending.
- `dom.test.ts`: `isShown` (table) and `lowestShownBottom` (floor, hidden ignored, lowest wins).

**Pre-fix proof**: throwaway copy in the scratchpad (`.../scratchpad/prefix/web`) with `restartClocks(nowMs)` removed from `notifycards.ts`: 3 failures, e.g. `notify.test.ts > a card already counting keeps its full 8s after a modal closes over it` -> `AssertionError: expected true to be false` (card removed at close), and two `notifycards` held-tick tests. This tree untouched.
