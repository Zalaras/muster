# Web Implementation: Notifications

**Plan**: notifications
**Mode**: initial
**Pack**: kb: pack 34544 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/src/protocol/notifyprefs.ts` | created | `notifications` prefs type, defaults, tolerant parser (REQ-8, 17) |
| `web/src/protocol/notify.ts` | created | `notify` message, presence and test responses (ws.notify, notify.presence, notify.test) |
| `web/src/protocol/prefs.ts`, `messages.ts` | edited | `Prefs.notifications`; `notify` joins the message union |
| `web/src/ws.ts`, `wsapp.ts`, `app.ts` | edited | `wsUrl(path, query)` for `/ws?tab=`; `onNotify` relayed as the `notify` app event |
| `web/src/api/notify.ts`, `api/prefs.ts` | created / edited | presence PUT, test POST; `PrefsRequest` takes a partial `notifications` |
| `web/src/features/notify.ts` | created | delivery controller: presence reports, browser notification, in-page stack, click-to-focus, title count, chime (REQ-6, 9-12, 19) |
| `web/src/features/notifycopy.ts`, `notifycards.ts`, `notifypresence.ts` | created | pure: copy table + Permission/test text; card stack model + title prefix; presence dedupe + tab id |
| `web/src/features/notifysettings.ts`, `render/notifysettings.ts` | created | Notifications panel controls and wiring (REQ-16, 18) |
| `web/src/features/settingstab.ts`, `settings.ts`, `render/settings.ts` | created / edited | tab row, last tab in localStorage (REQ-15) |
| `web/src/render/notifycards.ts` | created | one in-page card's DOM, the chime |
| `web/src/sessions/format.ts` | edited | `formatResetsBare` (the reset without brackets); `formatResets` wraps it |
| `web/index.html`, `web/src/style.css`, `web/src/main.ts` | edited | tab row, Notifications panel, `#notify-stack`; 920px dialog, switch, stack CSS; two registration lines and `?tab=` |
| `docs/design/design-system.md` | edited | Settings tabs at 920px, Switch, In-page notification (plan Affected Files, V5) |

REQ-1-5, 7, 13, 14, 20-22 are the daemon's; REQ-6, 8-12, 15-19 are here.

## Decisions

- Both tab panels stay mounted; the inactive one is `hidden` (CSS `[hidden]` companions added for `#settings-form` and `.notify-settings`), so the Test result `role="status"` is out of the accessibility tree on General.
- Threshold of the two-column layout is a container query at 800px of the panel, not the Views text's "760px dialog": R2 requires one column at an 800px viewport, where the dialog is 768px. The viewport rule wins.
- Event switch names are the label text only; each threshold select is a sibling with its own `aria-label`, so switch names match the table. The Deliver-through descriptions are a `<dl>` under the segmented control, so radio names are exactly `Auto`/`Browser`/`In page`.
- Unsupported browsers (`Notification` absent) show state `Blocked` with its own note: the three state words are the table's.
- Presence is sent after every `hello` (forced) and on any change of the three values, read on `visibilitychange`, `focus`, `blur` and the render tick, only while connected. A failed PUT is not retried until the next hello or change.
- A switch or select moves from the prefs echo only (`setPrefs`); the native toggle on click is the browser's, as the radios already behave.
- design: `notify.ts` takes `{ focus: { bringForward } }` structurally (precedent: `launch.ts`'s `deps.focus`), so a notification click uses the one "bring a session forward" owner. Grep for a second owner (`rg "bringForward" web/src`) found only focus.ts and launch's caller.
- design: the in-page stack's node map lives in the controller (`notify.ts`), built once per card id and positioned with `reconcileKeyedOrder` (render/CLAUDE.md render-state rule); `render/notifycards.ts` only builds one card. Cards never change after build, so the tick writes no card node.
- design: card expiry and the title prefix run in the render tick through `refresh()` (the precedent for time-based UI is `connection.ts`'s tick), plus immediately on `visibilitychange`.
- design: `settingstab.ts` is pure storage over `storage.ts`'s `readJson`/`writeJson` (precedent: `features/diff.ts`); the dialog reads it on each open, so a tab chosen in another window shows next open.
- design: `PermissionView`/`testResultText` sit in `notifycopy.ts` with the notification copy (all user-visible strings of the feature in one pure module) rather than a seventh file.
- design: `notifyprefs.ts` split from `prefs.ts` to keep the eight-event table out of a file already near the complexity ceiling; `parsePrefs` only embeds it.
- design: `PrefsRequest` is `Partial<Prefs>` with `notifications` replaced by a deep-partial patch type.
- The chime is Web Audio, best effort (blocked before a gesture, silent when unavailable); not observable in E2E.
- No size warning on a touched web file (`make size-warn` shows none for web/src).
- doc-delta: design-system Modal sentence for Settings (440px, three sections) is rewritten here; plan's Doc Delta covers it.

## Handoff

**Build status**: `npx tsc --noEmit` and `npm run build` fail on sanctioned test files only: `web/src/render/settings.test.ts` (its fake elements lack `tabs`/`panels` and its handlers lack `onChooseTab`; the test needs the new fields and a tab-selection test). `npm run -s lint` and `make contrast` pass. For the smoke run the dashboard was built with `npx vite build` (tsc skipped) then `make build`.
**E2E smoke**: `npx playwright test e2e/notifications.spec.ts e2e/notifications-restart.spec.ts` — 24 passed, 4 failed (1.3m).
The 4 failures are a spec/helper defect, not product behaviour, for validate mode: E4 (notifications.spec.ts:287), E6 (:372), weekly (:410), limit reset (:435) all die in `hooksApplied` -> `HookFeed.persisted` (`helpers/state-transitions.ts:53`) with "waiting for all N posted hooks to be persisted", received more event rows than `feed.sent` (3 vs 1, 5 vs 3, 5 vs 1): the helper counts every event row of the Claude id, including rows the rig posts outside the feed.
Other test files needing change: `web/src/render/settings.test.ts` (above); `web/src/protocol/prefs.test.ts` and render fixtures may want a `notifications` assertion (they compile).
Registration for the orchestrator (check-kb "owned by no feature"): `web/src/features/notify*.ts`, `web/src/render/notify*.ts`, `web/src/protocol/notify*.ts`, `web/src/api/notify.ts`, and `web/src/features/settingstab.ts` (settings).

## Fix Attempt 1

**Failures addressed**: render-tests bug 2 — `.notify-settings` was itself the `container-type: inline-size` element, so its `@container (min-width: 800px)` rule could not match it and the panel stayed one column at every width (R2).
**Changes made**: `web/src/style.css` — `container-type: inline-size` moved from `.notify-settings` to `#settings-dialog.modal` (fixed 920px, capped at viewport less 32px), the nearest ancestor of the panel; the `@container` rule is unchanged.
**Blast radius**: `#settings-dialog` is the only element gaining containment; its General tab has no container queries. R7 (dialog width on both tabs) still passes.
**Measurement**: with bug 1's `**/ws*` route applied locally to `web/render/helpers/harness.ts` (reverted, not committed), `npx playwright test -c playwright.render.config.ts notifications.spec.ts`: 15 passed, including R2 (two columns at 1440, one at 800, no horizontal scroll). `npx tsc --noEmit` and `npm run build` exit 0.
**Decisions**: none new.

## Fix Attempt 2 (review cycle 1)

**Failures addressed**: browser Major 1 (card over the daemon-down banner), Minors 1-3 (unstyled threshold selects, stretched Deliver-through track, unbounded stack), Minor 4 (card stack placement, decision B), Minor 5 (card clock held under modals, decision A); maintainability Majors 1-2, Minors 3-5.
**Changes made**:
- `web/src/features/notify.ts`: `placeStack()` sets `--notify-top` on the stack to the lowest bottom edge (+8px, floor 52px) among `#banner`, `#action-error`, `#mainhead`, `#effort-strip`, `#density-toolbar` that are laid out, written only on change, run each refresh and on resize (precedent: `notes.ts:slotBounds`). `isModalOpen()` (`dialog:modal`) folds into the visibility input of `stack.tick`. `playChime` moved here from `render/`. `initNotify` now calls `initNotifySettings` itself.
- `web/src/style.css`: stack `top: var(--notify-top, 52px)`, `max-height` to the viewport plus `overflow-y: auto`, `z-index` 60 to 40 (below banner 46, menu 50, popover 55; modal dialogs are top-layer); `.notify-event select` gets the `.fields select` field treatment; `.notify-seg .seg-track { align-self: flex-start }`.
- `web/src/protocol/decode.ts`: `parseDefaulted` (was `parsePrefsField` and `field`); `prefs.ts` and `notifyprefs.ts` call it.
- `web/src/protocol/notify.ts`: `NOTIFY_EVENTS = [...NOTIFY_PREF_EVENTS, "test"]`; `NotifyChannel = Exclude<NotifyChannelChoice, "auto">`; `isNotifyChannel` uses `isNotifyChannelChoice`.
- `web/src/render/notifycards.ts`: declares `NoticeCardView` (stripe precomputed); handlers take the card id; `playChime` removed. `render/notifysettings.ts`: declares `PermissionView`; builder renamed `bindNotifySettings`. `render/settings.ts`: declares `SETTINGS_TABS`/`SettingsTab`/`isSettingsTab`; `features/settingstab.ts` imports and re-exports them. `features/notifycopy.ts` imports `PermissionView` type from render. No non-test `render/` file imports `features/` now.
- `web/src/features/notifysettings.ts`: controller renamed `initNotifySettings`; `web/src/main.ts` drops its second registration.
**Blast radius** (`rg` consumers): `--notify-top`/`.notify-stack` only `style.css`, `index.html`, `notify.ts`; `parsePrefsField` was file-local; `NoticeCard`/`playChime`/`initNotifySettings(Panel)` consumers listed above and `notify.test.ts` mock.
**Measurements** (scratch render probe, deleted): banner 46-78 at 1000px, card top 103; banner 46-108 at 390px, card top 204 (no overlap either width). Focus mainhead 46-95, card 103-151. Tiles toolbar 46-84, card 92-140. 21 cards: stack 103-884 in a 900px viewport, scrollHeight 1168 > clientHeight 781. Select bg `rgb(13,15,22)`, border `rgb(106,114,134)`, color `rgb(232,230,225)`. Seg track 277-463px (was 277-704). Modal open: 22 cards still after +12s; after Escape and +10.5s: 0. `npx playwright test e2e/notifications*.spec.ts`: 28 passed. tsc, build, lint, check-kb exit 0.
**Decisions**:
- design: `initNotifySettings` is a sub-controller of `initNotify` (like `groupsselect.ts` of `groups.ts`): it needs the `NotifyHandle` and the notify feature owns the panel, so `main.ts` registers one controller; the render builder is `bindNotifySettings`.
- design: the chime lives in `notify.ts` beside `new Notification` and `document.title`, not a new module (17 lines, one caller).
- design: stack placement by measuring anchors (not per-view CSS) because mainhead height wraps with width and the banner height varies 32-62px; state owner is `notify.ts` (`stackTop` string).
- Modal order consequence per ADR: the chime follows the card's clock and plays when the modal closes.
- doc-delta: none beyond the ADRs; design-system In-page notification entry already matches (z-index 40 below banner/menus, modals in top layer).

## Handoff (Fix Attempt 2)

**Build status**: `npx tsc --noEmit` and `npm run build` exit 0.
Test files broken: `web/src/features/notify.test.ts` (14 tests): its `document` stub has no `querySelector`/`getClientRects` and `requireElement` returns `{}`, so `isModalOpen()` and `placeStack()` throw; it also mocks `../render/notifycards` with `playChime`, now in `notify.ts` (stub `window.AudioContext` or accept the try/catch). Needs stack/anchor stubs plus new tests: card clock holds while a modal is open and starts on close; `--notify-top` follows banner/mainhead/effort strip/density toolbar bottoms.
New behaviours to assert (render/e2e): no card intersects the banner at 1000/390px; Focus card below mainhead (and effort strip), Tiles below density toolbar; stack bounded and scrollable at 20 cards; threshold selects dark; Deliver-through track hugs labels; cards do not expire while a modal is open.
Existing tests that may need renames only: any referencing `buildNoticeCard(card)` signature (now `NoticeCardView` + id handlers), `initNotifySettings` render builder (now `bindNotifySettings`) - none found by grep beyond notify.test.ts.
No new files; no `features/CLAUDE.md` edit needed.

## Fix Attempt 1 (review cycle 2)

**Failures addressed**: correctness Major 1 / browser Major 1 (card already counting when a modal opens is swept on close); maintainability Minor 2 (duplicate visible/isShown, repeated lowest-bottom loop); Minor 3 (re-export in settingstab.ts).

**Changes made**:
- web/src/features/notifycards.ts: tick(visible, nowMs, held = false). While held nothing stamps or sweeps and the stack remembers it; the first non-held visible tick restarts every stamped card's visibleSince, so a showing card gets a full 8 s after close. Unstamped (waiting) cards are untouched, so the hidden-tab title count and arrival-under-modal case are unchanged.
- web/src/features/notify.ts: stack.tick(isTabVisible(), Date.now(), isModalOpen()); placeStack uses lowestShownBottom; local isShown removed.
- web/src/dom.ts: isShown (moved from notes.ts visible) and lowestShownBottom(els, floor); notes.ts slotBounds uses both.
- web/src/features/settingstab.ts: re-export dropped.

**Decisions**:
- design: held flag lives in the card stack, the sole owner of visibleSince (rg visibleSince: only notifycards).
- design: helpers in dom.ts, the existing shared element-helper home (rg getClientRects: notes, notify, cardtip only).
- Repro: not run in a real browser. Scratch script on the stack: shown at 0, held 5 s to 9 s, closed at 10 s: alive at close+7.9 s, gone at close+8.0 s (review measured removal at close+0.79 s).

## Handoff (fix 1)

**Build status**: tsc/build fail on web/src/features/settingstab.test.ts only (line 3 imports isSettingsTab from ./settingstab; repoint to ../render/settings; my edit was refused by the role hook). Lint and make check-kb pass.
**Tests for web-tests**: notify.test.ts mocks ../dom with only requireElement; add isShown and lowestShownBottom (or importActual); 12 tests fail until then. notify.test.ts:313 must assert the card survives the close and is gone 8 s after (alive at +7.9 s). Add a notifycards test for tick(visible, now, held).
**E2E smoke**: not re-run (build gate blocked by the test-file type error).
