# E2E Test Specs: Notifications

**Plan**: notifications
**Mode**: fix (attempt 1)
**Pack**: kb: pack 25174 words (budget 30000)
**Verdict**: pass
**Tests created**: 28
**Live run**: 28/28 passing (notifications.spec.ts 25/25, notifications-restart.spec.ts 3/3); soaks 250/250 and 30/30

## Tests

At authoring every row was `collection-only`; validate attempt 1 ran them all live (see Live run cells and the Validate section below). Check run at authoring: E1 filtered run against the current tree fails exactly where the feature is absent (`waiting for the daemon to accept this tab's presence … Received has value: null`, `helpers/notifications.ts:220`), after the dashboard loaded with the browser stub installed — the harness works, the product does not yet. The stub itself was exercised in a throwaway spec (visibility, focus, permission, recorded notification, click, `window.focus` count: 1 passed), then removed.

| File | Test Name | Requirement | What It Verifies | Live run |
|------|-----------|-------------|------------------|----------|
| web/e2e/notifications.spec.ts | a permission hook while the tab is visible but unfocused produces exactly one browser notification titled Waiting for permission naming the session (E1, REQ-1, REQ-20) | E1, REQ-1, REQ-20, edge 2 | PermissionRequest plus the duplicate `Notification permission_prompt` yield one browser notification, body = session name, `silent` false, no prompt text or hook message in it, no in-page card | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | a permission hook while the tab is visible and focused produces nothing, and the same tab losing focus is notified of the next event (E2, REQ-9) | E2, REQ-9, INV-N2 | Nothing while visible+focused; after a presence change to unfocused a pane kill is delivered as Session ended (the absence is the quiet rule, not a dead pipeline) | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | a turn that closes produces Turn finished only once that event is switched on in Settings (REQ-2, REQ-7) | REQ-2, REQ-7, REQ-17 | Default-off Turn finished is silent; switching it on in Settings delivers it for another session; no reply text | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | a turn that ends in an API error produces Turn failed naming the session and the error token, never Claude's reply (REQ-2, REQ-20) | REQ-2, REQ-20 | StopFailure yields `Turn failed`, body `<name> · server_error` | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | killing one session's pane produces one Session ended naming it while the other live session is untouched (REQ-2) | REQ-2 (multi-session) | One `Session ended` for the killed pane; the bystander stays alive and unnotified | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | switching Waiting for permission off silences it while other events still notify, and switching it back on restores it (E3, REQ-7) | E3, REQ-7, INV-N3 | Off: permission silent, Turn failed still delivered; on again: delivered | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | with Notify me off no event notifies on the browser or in page, and switching it back on restores delivery (E4, REQ-7) | E4, REQ-7, INV-N3 | Permission, failure and usage events silent under Auto and under In page; back on, an in-page card appears | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | a notification setting changed in one window shows in a second open window and survives a daemon restart (E5, REQ-8) | E5, REQ-8 | Four controls changed by pointer and keys in window 1 move window 2 through the echo; an untouched one does not; all persist across a restart | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | 5-hour usage passing 80% produces one notification with its reset, a higher post in the same window produces none, and clicking it leaves the focused session alone (E6, REQ-3, REQ-6, REQ-9) | E6, REQ-3, REQ-6, REQ-9 | Paired status posts at 81 % then 95 %: one `5-hour usage at 80%` with `Resets at <reset>` while the tab is focused; click focuses the window, not another session | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | weekly usage passing 90% produces one notification, and a raised threshold reached later in the same window notifies again (REQ-3) | REQ-3, D8 | `Weekly usage at 90%` once; after raising to 95 % and posting 96 %, `Weekly usage at 95%` | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | a window that reached 100% notifies once when it resets, and a window that never did does not (REQ-4) | REQ-4, D9 | 5-hour full then new `resetsAt`: `5-hour limit reset` / `Sessions can run again`; the weekly window that never filled says nothing | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | clicking a session's browser notification brings that session forward and closes the notification (E8, REQ-6) | E8, REQ-6 | Click: Focus shows the notified session, `window.focus` called, notification closed | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | an in-page card shows for a session event, clicking its body brings the session forward and removes it, and its dismiss button removes it alone (REQ-6, REQ-11) | REQ-6, REQ-11 | In page: card (not a browser notification); body click focuses the session and removes it; `×` removes only the card | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | with In page chosen and the tab hidden the cards wait and the title counts them, then they show and clear once the tab is visible (E9, REQ-19) | E9, REQ-19 | `(1) `, `(2) ` title prefix while hidden; prefix gone, cards visible, then cleared on their own once visible | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | with two dashboard tabs open one hook produces exactly one notification across both (E10, REQ-10) | E10, REQ-10, INV-N1 | Total notifications across two tabs = 1, stays 1 | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | Auto delivers through the tab whose browser has allowed notifications even when another tab connected later (REQ-11) | REQ-11, D11 | Granted tab first, not-asked tab second: the browser notification lands on the granted tab; the other tab gets nothing | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | with the browser's permission denied and Auto chosen the hook produces an in-page card and no browser notification (E12, REQ-11) | E12, REQ-11 | Denied + Auto: one card, no `Notification` constructed | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | Send test notification delivers through the browser while the developer is looking and reports why nothing was sent with Notify me off (E13, REQ-12) | E13, REQ-12 | Status line and POST /api/notify/test answer agree: `browser`/null, then null/`off`; test ignores the focused-tab quiet rule | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | Send test notification with the browser not yet allowed reports it for Browser and shows a card for In page (E13, REQ-12) | E13, REQ-12 | Browser + default permission: `browser-not-allowed`; In page: `Shown in page`, card with test body | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | allowing notifications from Settings switches Auto from an in-page card to a browser notification (REQ-11, REQ-18) | REQ-11, REQ-18 | Not asked yet: card; Allow click: Allowed, Allow gone, presence says granted; next event is a browser notification | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | an event with no open tab waits and is delivered to a tab that opens within ten seconds (REQ-22) | REQ-22, D13 | Tab closed (daemon forgets it, 404 oracle), event raised, new tab opens: delivered | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | an event raised with no tab open for longer than ten seconds is dropped and not delivered to a tab that opens after (REQ-22) | REQ-22, D13 | 11 s with no dashboard tab, then a tab opens: nothing delivered | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | the same event re-entered within five seconds notifies once and again after five seconds (REQ-21) | REQ-21, D7 | permission, working, permission within 5 s: one; after 6.5 s: two | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | the daemon remembers one notification row per session, replaced by each new event and deleted with the session (REQ-14) | REQ-14, INV-N4, D15 | `notify_session` via sqlite: empty after a non-notifying hook; one row per session, replaced by the new event; removed with the session and stays removed | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications.spec.ts | every Notifications control keeps focus and its own node through a real key press and a render tick (focus identity) | Testable UI Elements focus rule | Tab, 3 radios, sound, 2 selects (type-ahead), 8 event switches, Allow, Send test, Notify me: focus and node tag survive a key press and a >1 s tick; the daemon's stored prefs equal the dialog's final state | ran-green — soak 250/250 (N=10) |
| web/e2e/notifications-restart.spec.ts | a restart re-sends nothing already sent or suppressed and sends one Session ended for a pane that died while the daemon was down (E11, REQ-13) | E11, REQ-13, INV-N5, D14 | One sent and one suppressed permission, daemon killed with a pane killed, restart: exactly one `Session ended`; a second restart sends none | ran-green — soak 30/30 (N=10) |
| web/e2e/notifications-restart.spec.ts | the installed Claude Code changing to a version Muster has verified produces one Claude Code updated naming both versions (E7, REQ-5) | E7, REQ-5, REQ-9 | First version recorded silently (kv oracle); restart with the stub answering the verified version: `<from> → <to> · verified` while the tab is focused; same version again: none | ran-green — soak 30/30 (N=10) |
| web/e2e/notifications-restart.spec.ts | the installed Claude Code changing to a version Muster has not verified says so in the notification (E7, REQ-5) | E7, REQ-5 | As above with a version above the verified ceiling: `· not verified by Muster yet` | ran-green — soak 30/30 (N=10) |

## Deleted Tests

None.

## Fixture Changes

- `web/e2e/helpers/notifications.ts` (new): the browser fake (`NotifyTab`: an init script replacing `window.Notification` with a recorder, pinning `document.visibilityState`/`hidden`/`hasFocus()`, counting `window.focus()`, and a presence tracker reading the tab's own `PUT /api/notify/presence` traffic), `SessionRig` (real `POST /api/sessions` plus enveloped `SessionStart`), hook sequences built from existing `helpers/payloads.ts` builders (`askPermission`, `failTurn`, `closeTurn`), `postUsage` (status-line pair from `envelopedStatusLineFull`), Settings/in-page locators from the Testable UI Elements table, and sqlite oracles (`notify_session`, kv).
- `web/e2e/helpers/daemon.ts` (additive): `restartWithStubVersion(version)` — `stubClaudeVersion` loses `readonly` and a method restarts the daemon with the stub `claude` answering a new version. Needed because the daemon's binary watch stats every 30 s (kb:adr/connection-claude-version-watched-and-pushed), which cannot be waited out inside the 15 s expect timeout; a restart with a different installed version is the journey the daemon's `notify.claudeCode` memory exists for.
- No payload shape added: every hook and status post comes from the existing builders (`rawPermissionRequest`, `rawNotification`, `rawStopFailure`, `rawStop`, `rawUserPromptSubmit`, `rawPostToolUse`, `envelopedStatusLineFull`), whose shapes trace to their fact records. No new wire shape was invented; the only synthesized values are the `resets_at` epochs (`4070908800` + 5 h / 7 d).

## Coverage

| Requirement | E2E Tests |
|-------------|-----------|
| REQ-1 / E1 | permission hook, visible but unfocused |
| REQ-2 | Turn finished (switched on), Turn failed, Session ended (multi-session) |
| REQ-3 / E6 | 5-hour usage; weekly usage with raised threshold |
| REQ-4 | limit reset |
| REQ-5 / E7 | two version-change tests (restart spec) |
| REQ-6 / E8 | browser click; in-page click and dismiss; usage click leaves focus (E6). Tiles "promoted" is not driven (see Handoff) |
| REQ-7 / E3 / E4 | permission off/on; Notify me off/on; Turn finished off→on |
| REQ-8 / E5 | two windows + restart; focus-identity test's stored-prefs cross-check |
| REQ-9 / E2 | visible+focused silent; usage (E6) and Claude Code (E7) notify while focused |
| REQ-10 / E10 | two tabs one notification |
| REQ-11 / E12 | Auto with granted, denied, not-asked tabs; Allow journey |
| REQ-12 / E13 | two Send test tests, status line cross-checked against the daemon's answer |
| REQ-13 / E11 | restart spec |
| REQ-14 | notify_session rows test |
| REQ-15, 16, 17 | render tier (R1–R4); defaults are also exercised (Turn finished off, the rest on) |
| REQ-18 | Allow journey (state word, Allow button, presence); wording per state is R-tier |
| REQ-19 / E9 | hidden tab cards; chime not observable (see Handoff) |
| REQ-20 | secrets absent in E1, Turn finished, Turn failed |
| REQ-21 | five-second flap test |
| REQ-22 | held and dropped tests |

## Handoff

- **Stub assumptions web-impl must honour (or validate repairs the stub):** the client reads `document.visibilityState` and `document.hasFocus()` and `Notification.permission` for presence; re-reports on `visibilitychange` (document) and `focus`/`blur` (window); constructs `new Notification(title, { body, silent })` and handles a click through `onclick` or `addEventListener("click")`, calling `window.focus()`; `Notification.requestPermission()` is called by Allow. The stub changes permission only through Allow (a change from outside the page is not simulated).
- **`web/e2e/helpers/daemon.ts` was edited additively** (`restartWithStubVersion`), not a forbidden file; flagged so the orchestrator can veto.
- **Existing specs the tab row may touch** (plan Affected Files): `update.spec.ts`, `claude-version.spec.ts` and others use a page-wide `getByRole("status")` for the connection readout, and `helpers/update.ts` `updateStatusLine(dialog)` is `dialog.getByRole("status")`; they stay unambiguous only while the Notifications panel is `hidden` (not merely unselected) on the General tab, so the Test result `role="status"` is excluded from the accessibility tree. Not edited: General is the default tab and nothing in `theme.spec.ts`, `update.spec.ts`, `rail-activity.spec.ts` or `masthead-update-dot.spec.ts` asserts the dialog's width.
- **Select type-ahead** (`keyboard.type("95")` on a focused `<select>`) is the real-key path for the threshold pickers; whether Chromium on macOS fires `change` for it is unmeasured until validate.
- **Not covered:** Tiles "promoted" on a session notification click (REQ-6's Tiles half; E8 is Focus only — needs more than four sessions or a strip card to be meaningful); the chime a card plays (REQ-19's sound half — no oracle without knowing the sound mechanism; the browser channel's `silent` flag is asserted instead); a click after the session was removed (edge 23, a W-level case).
- **Plan ambiguities resolved by choice:** the 5-hour/100 % usage notification is asserted with `fiveHourAt: 100` so its `<threshold>` is unambiguous; REQ-14's row is read from `notify_session (session_id, event)` as the plan's Schema Changes states.
- **Pre-commit guard:** the commit (599b5536) was not refused; the new spec files are not yet registered to a feature (`docs/features/notifications/spec.md` glob) — the orchestrator registers `web/e2e/notifications*.spec.ts` and `web/e2e/helpers/notifications.ts`.

## Test Run Output

```
$ npx playwright test --list
Total: 786 tests in 67 files          (28 in notifications*.spec.ts)
$ sh scripts/e2e-lint.sh
e2e-lint: clean
$ npx playwright test e2e/notifications.spec.ts -g "E1, REQ-1"
  1 failed — Error: waiting for the daemon to accept this tab's presence ... Received has value: null (expected: no presence endpoint yet)
```

## Notes

- Every test is a journey: it launches sessions, posts hooks or status lines, kills panes, restarts the daemon or round-trips the Settings controls against the daemon; the lint's daemon-touch census agrees (`e2e-lint: clean`).
- Negative assertions pair with a positive control in the same test (a later event still delivers), so an absence cannot pass on a dead pipeline.
- Timing: REQ-21 and REQ-22 use `settleFor` (6.5 s, 11 s) as the one sanctioned hold; REQ-22's dropped test costs about 15 s.


## Validate (attempt 1)

### Diagnosis of web-impl's lead

web-impl's smoke run (24/28) failed E4, E6, weekly threshold and limit reset inside `hooksApplied` -> `HookFeed.persisted` ("waiting for all N posted hooks to be persisted"). Reproduced first on the rebuilt tree (`make web-build build`): the same four failed (received 5 vs 3, 5 vs 1, 3 vs 1, 5 vs 1).

- `HookFeed.persisted` waits for `queryEvents(db, claudeId).length === feed.sent`; `feed.sent` counted only `feed.post()` hooks.
- `postUsage` (my `helpers/notifications.ts`) POSTed the status-line pair straight through `request.post(ingestURL("status"))`, bypassing the feed. The daemon persists every status post as an `event` row for that Claude id, so after N status posts the table held `sent + N` rows.
- The counts match exactly: weekly = 1 SessionStart + 1 `postUsage` x 2 posts = 3 (expected 1); E6 and limit reset = 1 + 2 x 2 = 5; E4 = 3 hooks + 1 x 2 = 5.
- Blame: neither the daemon nor the implementation: my helper's bookkeeping. `hooksApplied` is only used after `postUsage` in those four tests. A persisted row per status post is existing daemon behaviour this plan does not change.

### Repairs

| # | Test | Symptom | Root cause in my spec | Fix | Assertion still covers |
|---|------|---------|-----------------------|-----|------------------------|
| 1 | E4, E6, weekly usage, limit reset (4 tests) | `hooksApplied` timed out: persisted-row count exceeded `feed.sent` | `postUsage` posted status lines outside the `HookFeed`, so they were persisted but never counted | Added `HookFeed.postStatus()` (additive, `helpers/state-transitions.ts`: posts to `ingestURL("status")`, asserts 200, increments `sent`); `postUsage` sends both pair members through it and lost its unused `request` parameter (7 call sites updated). `hooksApplied` is unchanged: exact persisted-row count, then the same holds | REQ-7 (E4 silence with Notify me off), REQ-3/REQ-6/REQ-9 (E6), weekly threshold (REQ-3), REQ-4. The wait is now exact over hooks and status posts; no absence assertion was touched |

No assertion was deleted, skipped, or weakened.

### Runs

```
$ make web-build build
$ npm run e2e -- e2e/notifications.spec.ts e2e/notifications-restart.spec.ts
28 passed (3.2m)
$ npx tsc --noEmit -p .          # clean
$ npx playwright test --list     # Total: 786 tests in 67 files
$ make e2e-soak SPEC=e2e/notifications.spec.ts N=10
250 passed (7.7m)
$ make e2e-soak SPEC=e2e/notifications-restart.spec.ts N=10
30 passed (1.5m)
```

Debug runs used: 1 repro + 1 green. The gate lock was held by another worktree (`muster-global-terminal`) for several minutes; two attempts timed out on `gatelock: busy` (not a test failure) before it freed.

### Notes

- `web/e2e/helpers/state-transitions.ts` is a pre-existing shared helper edited additively (one new method); other specs using `HookFeed` are unaffected.
- Authoring Handoff unchanged: no locator repair was needed against the real markup; Tiles "promoted" on click, the card chime, and click-after-session-removed remain uncovered.


## Fix Attempt 1 (review cycle 1)

**Mode**: fix (attempt 1). **Verdict**: pass. **Tests created**: 29 in total (one added). **Live run**: all repaired files and both notification specs green; soaks below.

### Issues addressed

1. **Critical 1, nine tests route `**/ws` and miss `/ws?tab=<id>`** (the transport delta). Every dashboard-socket `page.routeWebSocket("**/ws", ...)` in `web/e2e` is now `page.routeWebSocket(/\/ws(\?.*)?$/, ...)`, the same pattern the render tier took in `dc27195f`. Enumerated with `grep -rn routeWebSocket web/e2e` (9 hits before): changed `actions.spec.ts` (:663), `helpers/groups.ts` (:388, shared by `groups-launch.spec.ts` and `rail-drag-groups.spec.ts`), `masthead-indicators.spec.ts` (:292, :324, :384), `tiles.spec.ts` (:166), `update.spec.ts` (:1495). Left as `**/ws`: the two `doc.html` pop-out routes (`resilience.spec.ts:202`, `update.spec.ts:1590`), whose socket carries no `tab` and which still match; both specs ran green. The regex is anchored on `$`, so it does not match `/ws/terminal/<id>` or `/ws/shell/<id>`. Blast radius: the one shared helper, `routeGroupsFrames`, is used by `groups-launch.spec.ts` and `rail-drag-groups.spec.ts`; both soaked.
2. **Critical 2, whole-object pins missing `prefs.notifications`.** `shell.spec.ts` (empty-daemon `/api/state` snapshot) and `views.spec.ts` (prefs object, in both the before and the after-PUT `toEqual`) gained the full default `notifications` object, copied from the contract's defaults (`docs/protocol.md` § prefs.put), not from the daemon's output. Nothing else in either literal changed. `biome format` also re-wrapped two over-long lines in `views.spec.ts` (whitespace only).

### Added journey (no tagged issue)

From web Fix Attempt 2 (card clock held while a modal is open, kb:adr/notifications-card-clock-held-while-a-modal-is-open); the render tier covers layout and stack position, not this clock.

| File | Test Name | Requirement | What It Verifies | Live run |
|------|-----------|-------------|------------------|----------|
| web/e2e/notifications.spec.ts | cards raised while Settings is open outlast their 8 s until Settings closes and then clear about 8 s later (REQ-19, REQ-12) | REQ-19 (card clock), REQ-12 | In page chosen in the open Settings dialog; Send test shows "Shown in page" and a permission hook is raised from a session while the dialog is open (tab visible, unfocused so the session event delivers): two cards. After a 9.5 s hold with the dialog still open both are still there; closing Settings leaves both there at once and after 2 s (the clock restarts, it did not run underneath), and both clear within the 15 s expect | ran-green — soak 260/260 (N=10) for the file |

The first draft was a Send-test-only test; e2e-lint rule 6 refused it (no daemon touch), and the journey is better with the session hook, which is the ADR's own scenario.

### Repairs

| # | Test | Symptom | Root cause in my spec | Fix | Assertion still covers |
|---|------|---------|-----------------------|-----|------------------------|
| 1 | the nine `**/ws`-routed tests (actions, groups-launch, rail-drag-groups x2, masthead-indicators x3, tiles, update) | route never installed, "route active" guard fails or live frames pass through | glob `**/ws` does not match `/ws?tab=<id>` | regex `/\/ws(\?.*)?$/` | Each test's assertions are untouched and cover what they did before |
| 2 | GET /api/state empty-daemon snapshot (shell.spec.ts); GET /api/state's prefs snapshot (views.spec.ts) | `toEqual` diff: received an extra `notifications` object | whole-object literal predates the `prefs.notifications` contract key | added the contract's default `notifications` object to the expected literals | kb:anchor/prefs.put: the full default object is now asserted, strictly stronger |

No assertion was deleted, skipped, or weakened.

### Runs

```
$ make web-build build
$ npx playwright test --list         # Total: 787 tests in 67 files
$ npm run -s lint; npx tsc --noEmit  # exit 0
$ npm run e2e -- shell views masthead-indicators tiles groups-launch rail-drag-groups   43 passed
$ npm run e2e -- actions update resilience                                              48 passed
$ npm run e2e -- notifications notifications-restart                                    29 passed
Soaks (make e2e-soak N=10): notifications 260 passed; shell 10; views 50; tiles 120;
masthead-indicators 90; groups-launch 80; rail-drag-groups 80; actions 130;
update.spec.ts: whole-file N=10 exceeded the 600 s Bash limit and was stopped; the one changed test
(reload on a mismatched-protocol reconnect, the :1495 route) soaked alone: 10 passed. The file's other
27 tests passed in the 48-test run above and are untouched.
```

### Handoff

- Not done: the deliberate-breakage proof for the new journey. I tried to disable `!isModalOpen()` in `web/src/features/notify.ts` for one run and the permission system refused an edit to product source. The decisive assertions are presence checks (both cards still there after 9.5 s with the dialog open) that cannot hold without the clock hold, since the cards otherwise clear at 8 s; the orchestrator or reviewer can confirm with the one-line break if wanted. `git status` shows no `web/src` change.
- `update.spec.ts` whole-file soak: see Runs; it needs a longer window than a foreground call allows.


## Fix Attempt 1 (review cycle 2)

**Mode**: fix (attempt 1, review cycle 2). **Verdict**: pass. **Tests created**: 30 in the two notification specs (one added). **Live run**: 30/30 passing (`notifications.spec.ts` + `notifications-restart.spec.ts`).

### Issue addressed

Browser Major 1 (no `[e2e-specs]` tag; the journey is mine): a card already showing when a modal opens must keep about 8 s after the modal closes. The existing "cards raised while Settings is open..." journey raises its cards under the modal, so it could not fail for this.

| File | Test Name | Requirement | What It Verifies | Live run |
|------|-----------|-------------|------------------|----------|
| web/e2e/notifications.spec.ts | a card already showing when Settings opens keeps about 8 s after Settings closes instead of clearing on close (REQ-19, REQ-12) | REQ-19 (Amended, decision A: a showing card's 8 s starts once no modal is open) | In page chosen; a permission hook raises the card while the tab is visible and no modal is open (daemon touched). After 3 s Settings opens and is held 7 s (past the card's original 8 s): the card is still there. Close: the card is present at once and at +5 s, and gone within 6 s more (about 8 s after Close; timeout shortened from 15 s so a card that lingers far past 8 s fails) | ran-green: `30 passed (1.3m)` for both files; soak `make e2e-soak ... N=10 GREP=...`: `10 passed (1.2m)` |

### Red proof (throwaway copy, never `web/src` here)

Extracted the parent of the web fix (`68af903f^`) with `git archive` into the scratchpad, symlinked `web/node_modules`, copied in the new spec, `make web-build build` there (its `notify.ts:146` still read `stack.tick(isTabVisible() && !isModalOpen(), Date.now())`), and ran the one test. It failed on the post-Close presence assertion:

```
Error: expect(locator).toBeVisible() failed
Locator: getByRole('region', { name: 'Notifications' }).getByRole('button', { name: /Waiting for permission/ })
Expected: visible   Timeout: 15000ms   Error: element(s) not found
  771 |     await settleFor(page, 5000);
> 772 |     await expect(card).toBeVisible();      (card swept on close; absent at close+5 s)
  1 failed (32.9 s)
```

The same test passes on this tree (post-fix). The throwaway copy was deleted afterwards.

### Runs

```
$ make web-build build
$ npx playwright test --list         # Total: 788 tests in 67 files
$ npx biome check e2e/notifications.spec.ts   # clean
$ npm run e2e -- e2e/notifications.spec.ts e2e/notifications-restart.spec.ts   30 passed (1.3m)
$ make e2e-soak SPEC=e2e/notifications.spec.ts N=10 GREP='already showing when Settings opens'   10 passed (1.2m)
```

### Repairs

None. No assertion was deleted, skipped, or weakened.

### Handoff

None.
