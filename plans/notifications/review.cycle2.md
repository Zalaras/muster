# Review: notifications

**Plan**: notifications
**Verdict**: needs-changes
**Cycle**: 2
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code needs-changes, browser needs-changes, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: Notifications

**Plan**: notifications
**Part verdict**: needs-changes
**Cycle**: 2
**Pack**: kb: pack 82913 words (budget 30000)

Delta re-review: `git diff 6e6b521b..HEAD` (9 commits, `10e4af8b`..`b76ff226`).

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 – REQ-12 | unchanged since cycle 1 (`notifyprefs.go` event switch and `protocol/notify*.ts` sets refactored to one table each — same paths, same order, same answers) | cycle 1 tests + `protocol/notify.test.ts` event/channel sets | pass |
| REQ-13 | Yes — `notify.go:observe` now ends in `settleLocked`, which records the session's current event silently whenever it differs from the row and no event was sent (resume, deaths after `quiesce`) | `TestNotify_RestartAfterObservedChangesAgreesWithMemory` (4 rows; pre-fix run: 3 fail, daemon-tests.md); D14, E11 | pass — correctness Major 1 (cycle 1) resolved |
| REQ-14 | Yes — writes only when the current event differs from the row; still one row per session | D15, REQ-14 E2E | pass (ADR wording: Minor 1) |
| REQ-15 – REQ-18 | unchanged (settings tab constants moved to `render/settings.ts`, re-exported) | cycle 1 tests + render R2 field-treatment/track tests | pass |
| REQ-19 | **Partly** — a card that arrives under a modal is held and starts its 8 s on close (`notify.ts:refresh` folds `dialog:modal` into `tick`'s visibility); a card already counting when a modal opens is removed the instant the modal closes | `notify.test.ts` modal block; new E2E journey (arrival under Settings); render R6 placement ×5 | **fail — Major 1, Major 2** |
| REQ-19 placement (Amended, decision B) | Yes — `placeStack` sets `--notify-top` below the lowest laid-out of banner, action error, mainhead, effort strip, density toolbar; stack z 40 under banner 46, menu 50, popover 55 | `notify.test.ts` `--notify-top` ×6; render: banner 1000/390px, Focus mainhead+effort, Tiles toolbar, menu above card, 20-card bound | pass |
| REQ-20 – REQ-22 | unchanged | cycle 1 tests | pass |
| Protocol | No wire change in the delta; `parseDefaulted` replaces two identical file-local helpers; `NOTIFY_EVENTS` = pref events + `test` (asserted); `NotifyChannel` still rejects `auto` (asserted) | `decode.test.ts`, `protocol/notify.test.ts` | pass |
| DIAG | `containers`, `context` (now show lsof and ps, "four local command lines"); `web-components` (directory level; render no longer imports features, still true); `daemon-components` (no new import) | — | pass |

## Build & Tests

E2E tests: pass (787 of 787, full — `SPECS=''`) · Daemon tests (race): pass (`make test` over cmd/musterd, cli, server, session, store, usage; D1 `go test ./...` all ok) · Web tests: pass (3684 in 130 files) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues; web-lint 1 Biome warning, exit 0) · Render: pass (588) — all read from `$GATES_LOG_DIR` (`gates-notifications-c2`, 0 failed lines)

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| build | `go build ./...` | pass |
| test | `make test PKG=…` | pass |
| lint | `make lint` | pass |
| web-build | `make web-build` | pass |
| web-test | `make web-test` | pass (3684) |
| renderfix-tag | `renderfix_tag` | pass |
| render-fixtures | `make check-render-fixtures` | pass (132 scenarios) |
| render-lint | `make render-lint` | pass |
| render-test | `make render-test` | pass (588) |
| web-lint | `make web-lint` | pass (1 warning: `notify.test.ts:86` useArrowFunction) |
| contrast | `make contrast` | pass (61 pairs ×3 themes, 0 failures) |
| features-inventory | `features_inventory` | pass — cycle 1 Critical 3 resolved |
| versions | `make check-versions` | pass |
| e2e-honest | `! rg -n 'test\.(skip\|fixme\|only)\(' web/e2e` | pass |
| kb-check | `make check-kb` | pass (749 records, 0 problems) |
| e2e-lint | `make e2e-lint` | pass |
| features | `go tool kb scope --plan notifications --touch` | pass (Features: notifications settings connection; Touches widened to actions groups tiles surfaces views) |
| comments | `comment-checks.py --gates` | pass |
| comment-ledger | `commentpass verify notifications` | pass (6 blocks kept) |
| size | `size-warn.sh --changed` | WARN (2 hits — review-maintainability's) |
| e2e-level | `e2e-lint.sh --census` | WARN (census; no warned file is this plan's) |
| e2e | `make e2e` | pass (787) |
| D1 | `make test` | pass (its own line, `go test ./...`) |
| D2 | `go build ./...` | pass (deduped to build) |
| D3 | `make lint` | pass (deduped) |
| D4 | `make check-render-fixtures` | pass (deduped) |
| W1 | `make web-build` | pass (deduped) |
| W2 | `make web-test` | pass (deduped) |
| R1 | `make render-test` | pass (deduped) |
| E1 | `make e2e` | pass (deduped to e2e) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass — both decisions landed as `proposed` ADRs with `refs: plan:notifications` and Amended notes in plan.md; design-system.md In-page notification entry matches the code (below the view header, banner/menus/popovers above, modals above, z 40); the Doc Delta's memory line ("a restart sends only what changed while the daemon was down") is now true; no `deviation:` line in any log; the web log's new `doc-delta: none` holds. `TODO.md:71` (#131) still open — cycle 1 Note 4 stands. |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | no `any` in new web code | pass | delta `+` lines in `web/src`, `web/e2e`, `web/render`: no `: any`, `<any>`, `as any`, `any[]`, no `innerHTML` |
| V2 | no notify message/body carries prompt, reply or payload | pass | `notifyMessage` and `composeNotice` untouched by the delta |
| V3 | tabs and stack match the prototype screenshots minus removals | deferred | visual — review-browser's part |
| V4 | decisions only from lifecycle state, liveness, adopted usage, Claude Code check | pass | `settleLocked` reads only `seenOf(sess)` (state, alive) and the memory row |
| V5 | design-system.md records Switch, Settings tabs at 920px, In-page notification | pass | entries present; In-page notification amended for both decisions |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — no Claude-Code field names in the delta |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass — ingest untouched |
| 4 | Bare tmux | pass — no tmux invocation in the delta |
| 5 | Payload logging | pass — no new log call |
| 6 | Empty-gauge dishonesty | pass — no gauge path touched |
| 7 | Session identity on `session_id` | pass — memory still keys on Muster `session.id` |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass — the new journey uses the stub rig |

## Delta

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| Critical 1 `[e2e-specs]` `web/e2e/helpers/groups.ts:routeGroupsFrames:ws route misses tab query` | resolved | `184ed86b` | diff read: all nine dashboard-socket routes now `/\/ws(\?.*)?$/` (actions:663, groups helper:388, masthead ×3, tiles:166, update:1495); the two `doc.html` pop-out `**/ws` routes untouched; no assertion changed; full e2e 787/787 |
| Critical 2 `[e2e-specs]` `web/e2e/views.spec.ts:prefs snapshot full object:missing notifications key` | resolved | `184ed86b` | diff read: the full default `notifications` object added to `shell.spec.ts` and both `views.spec.ts` literals, values equal to REQ-17's defaults; the only other change is a whitespace re-wrap of two `launchSession`/`post` calls |
| Critical 3 `[orchestrator]` `web/src/features/CLAUDE.md:features inventory:notify modules unnamed` | resolved | `5db14c77` | gate line `features-inventory` green this run |
| Major 1 `[daemon-impl]` `internal/server/notify.go:Start:scan fires unrecorded changes` | resolved | `99877fd7` | diff read: `observe` no longer returns when quiesced; a death after `quiesce` and a resume to idle both reach `settleLocked`, which records `eventOf(cur)` silently when it differs from the row and leaves the row alone for `""` (working), so a turn closing while down still fires. `TestNotify_RestartAfterObservedChangesAgreesWithMemory` crosses both doors into a second `Start` (three rows fail on the pre-fix tree per daemon-tests.md; the fourth guards over-recording). Nothing beyond the fix changed in `notify.go` except moving the presence lookup into `browserFor` (maintainability's seam) |
| Major 2 `[orchestrator]` `docs/diagrams/containers.md:command lines:lsof and ps missing` | resolved | `10e4af8b` | both diagrams show an "lsof and ps" system and relationship; context's summary and prose say four command lines; `containers` `files:` names `notifybrowser.go` |

The e2e agent's new modal-clock journey (`notifications.spec.ts`, "cards raised while Settings is open outlast their 8 s …") has no red run, so I read it against the code. It fails without the hold. `main.ts:132` runs `app.render` every second, and each frame calls `notify.ts:refresh` → `stack.tick`. Without `!isModalOpen()`, the visible tab stamps both cards on arrival and sweeps them by about 8 s. The `toHaveCount(2)` after the 9.5 s settle would then see at most one card, and the count only falls, so the retry cannot rescue it. The two post-close checks (2 cards at once, still 2 after 2 s) also fail against an implementation that sweeps on close. The web log's own probe agrees: "Modal open: 22 cards still after +12s; after Escape and +10.5s: 0". It covers only cards that *arrive* under the modal. Major 1 is about the other case.

## Issues

### Critical

None.

### Major

1. **[web-impl]** A card that is already counting when a modal opens is removed as soon as the modal closes, so the developer may have seen it for only a moment. Decision A says otherwise (`decisions/cards-under-modals/decision.md`: "a card that arrives (**or is showing**) while a modal dialog is open stays drawn under the backdrop, and its 8 s starts only once no modal is open"; kb:adr/notifications-card-clock-held-while-a-modal-is-open: "until then a card stays drawn and its 8 s does not run"; REQ-19 Amended). The cause is in `web/src/features/notify.ts:146` (`stack.tick(isTabVisible() && !isModalOpen(), …)`) and `features/notifycards.ts:tick`. When the modal opens, tick only skips the sweep. It leaves `visibleSince` unchanged, so the 8 s keeps running under the modal, and the first tick after close removes every card whose `nowMs - visibleSince ≥ 8000`. The unit test pins this: `notify.test.ts:313` "a card already counting is held, not expired, while a modal opens over it" stamps the card, opens a modal, advances 60 s, closes, then `expect(removedAfter(app)).toBe(true)` on the first render after close. Concrete case: a usage card has shown for 1 s when the developer opens Settings for 10 s; on close the card disappears at once, having been visible for about 1 s. A fix must make a card that is showing when a modal opens stay at least 8 s after the modal closes, as the decision says ("its 8 s starts only once no modal is open"). The fix must not change the hidden-tab behaviour (the title count counts only cards never seen) or the arrival-under-modal case the E2E journey covers.
   id: web/src/features/notify.ts:refresh:showing card expires on modal close | confidence: 90

2. **[web-tests]** `web/src/features/notify.test.ts:313` asserts the defect in Major 1 as correct behaviour: the card is removed on the first render after a 60 s modal closes. Its name says the opposite ("held, not expired"). No test covers a card that was showing before the modal opened and keeps its 8 s after close. Once web-impl fixes Major 1, this test must assert that the card survives the close and is gone 8 s later. Keep the two existing checks: the card is not swept while the modal is open, and a card that arrived under the modal is not swept at close.
   id: web/src/features/notify.test.ts:card already counting:pins expiry on close | confidence: 90

### Minor

### Notes

1. **[note]** `daemon-implementation.md` has no entry for the cycle-1 fix `99877fd7` (the settle rule, the `browserFinder` run seam, `browserFor`, and the one-table `notifyEventPrefs`); its last commit is `d5120a28`. The diff and daemon-tests.md's fix-wave section carry what a reader needs.
2. **[note]** A row written silently by `settleLocked` counts for REQ-21's 5 s flap window, because `sessionEventLocked` compares against `before.At` whatever wrote it. So a resumed session (settled to `turnFinished` at resume time) whose first turn closes within 5 s of the resume would not notify. Reaching that needs a prompt typed and answered within 5 s, normally from a focused dashboard tab where session events are quiet anyway. No change requested.
3. **[note]** The Doc Delta promotes no line for the two cycle-1 decisions (stack below the view header; card clock held under modals). Both are in design-system.md and their ADRs. Whether `docs/features/notifications/spec.md` should state them is doc-reconcile's call.
4. **[note]** The web-lint gate's one warning (`notify.test.ts:86` `useArrowFunction`) is deliberate: web-tests.md keeps a `function` expression so `new AudioContext()` is constructible in the stub.
5. **[note]** Cycle 1 Notes 1–3 and 5–6 stand unchanged; the delta did not touch them.

## Browser review

# Browser review: Notifications

**Plan**: notifications
**Part verdict**: needs-changes
**Cycle**: 2
**Pack**: kb: pack 16265 words (budget 30000)
**Rig**: `make web-build build` at b76ff226 (tree dirty only in `plans/`); one scratch daemon per test from `web/e2e/helpers/fixtures.ts` (space-bearing data dir `$TMPDIR/muster e2e-…`, private per-daemon tmux socket, E2E stub `claude`). Two throwaway specs drove headless Chromium through the committed `helpers/notifications.ts` browser stub. Both specs are deleted, no e2e daemon or tmux server is left running, and `git status --porcelain` shows nothing of mine.

Gates log (`gates-notifications-c2`): 0 failed lines; `e2e` reports 787 passed. The app I drove is the build those gates ran on.

## Delta

| Prior issue | Fix commit | Verified how |
|---|---|---|
| Major 1: a card covers the daemon-down banner text (`web/src/style.css:.notify-stack:top-over-banner`) | 7f1acc79 | **Fixed.** I killed the daemon with a card showing, in Focus and in Tiles at 1440, 1000 and 390. In every cell, no banner text rect intersects a card, and `elementFromPoint` at the centre of each text rect is never inside the stack. Banner `z-index` is 46 and the stack's is 40. At 390 in Focus, the banner spans y 46–108 and the card y 266–314. At 1000 in Tiles, the banner spans 46–78, the toolbar 78–116 and the card 124–172. |
| Minor 4 → decision `card-stack-placement` (B) | 7f1acc79 | **Holds, with one new defect below.** Focus 1440: mainhead 46–95, card 103–151 (`--notify-top` 103px). Under the card's whole area, no button, select or header element is the first element under the stack. With the effort strip shown (95–129), the card moves to 137–185. Tiles 1440: density toolbar 46–84, card 92–140. Going from Focus to Tiles and back moves the stack to 92 and then back to 103 on the next render pass. The `⋯` menu (z 50, 1236–1426 × 87–314) overlaps the card. `elementFromPoint` on each of its six items returns the item, never the stack. The Terminals panel (z 50, 1172–1432 × 84–150) is never painted over by the stack. |
| Minor 5 → decision `cards-under-modals` (A) | 7f1acc79 | **Partly.** Two cards raised while Settings is open (Send test with In page from inside the dialog, plus a permission hook) are still there 12.1 s later, under the dialog. `elementFromPoint` at a card's centre returns `DIALOG#settings-dialog`. After Close, they clear 9.4 s later. A card that was **already showing** when the modal opened does not get its 8 s after the modal closes: browser Major 1. |
| Minor 1 (threshold selects unstyled) | 7f1acc79 | Fixed: background rgb(13,15,22), text rgb(232,230,225), border rgb(106,114,134). They are dark in the 1440 screenshot. |
| Minor 2 (Deliver-through track stretched) | 7f1acc79 | Fixed: the track spans x 277–463 inside a 277–704 column. |
| Minor 3 (stack unbounded) | 7f1acc79 | Fixed: with 20 cards in Tiles 1440, the stack is 92–884, `max-height` 792px, `overflow-y: auto`, `scrollHeight` 1112 > `clientHeight` 792. A mouse wheel over the stack brought the last card's × to y 841. Clicking it took the count from 20 to 19. |

## Matrix

Only the delta cells are listed. The surfaces `git diff 6e6b521b..HEAD` touches are the stack's placement and layering, the stack's bound, the card clock under modals, and the two Settings polish rules. The pop-out has no stack (cycle 1 measured this), so it is N/A here too.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| Stack placement (B) | focus 1440 | data | below the mainhead, covers no header control | pass | mainhead 300–1440 × 46–95; card 1104–1424 × 103–151; no control under the card |
| Stack placement (B) | focus 1000 | data | below the mainhead | pass | mainhead 46–126 (two rows); card 664–984 × 134–182 |
| Stack placement (B) | focus 390 | data | below the mainhead | pass | mainhead 300–390 × 46–198; card 54–374 × 206–254; doc `scrollWidth` 390 = `clientWidth` (Note 1) |
| Stack placement (B) | focus 1440 | data, effort strip shown | below the effort strip | pass | strip 95–129; card 137–185 |
| Stack placement (B) | tiles 1440 / 1000 | data | below the density toolbar | pass | toolbar 46–84; card 92–140 at both widths |
| Stack placement (B) | tiles 390 | data | below the density toolbar | pass | toolbar 46–84; card 54–374 × 92–140; the first tile's `.thead` is under the card (the dissent the decision records; Note 2) |
| Settled after a view switch | focus → tiles → focus 1440 | data | stack top follows the host | pass | `--notify-top` 103 → 92 → 103px, each read 1.2 s after the click |
| Layering (B dissent 1) | focus 1440 | data | `⋯` menu paints above the stack | pass | menu z 50 over stack z 40; 6 of 6 items are the `elementFromPoint` top |
| Layering (B dissent 1) | focus 1440 | data | Terminals panel paints above the stack | pass | panel z 50; 0 sampled points inside it hit the stack |
| Banner unobstructed (§6.7) | focus 1440 / 1000 / 390 | daemon-down | no card over banner text | pass | banner 46–78 / 46–78 / 46–108; cards 135–183 / 166–214 / 266–314; 0 hits |
| Banner unobstructed (§6.7) | tiles 1440 / 1000 / 390 | daemon-down | no card over banner text | pass | banner 46–78 / 46–78 / 46–108; toolbar pushed to 78–116 / 78–116 / 108–146; cards 124–172 / 124–172 / 154–202; 0 hits |
| Stack bounded / reachable | tiles 1440 | data, 20 cards | every card reachable | pass | stack 92–884, `scrollHeight` 1112 / `clientHeight` 792, `overflow-y` auto; wheel then click on the last × → 19 cards |
| Clock held under modal (A) | focus 1440 | data, card arrives under Settings | stays while the modal is open; 8 s after close | pass | 2 cards at 12.1 s with Settings open; cleared 9.4 s after Close (tick granularity) |
| Clock held under modal (A) | focus 1440 | data, card showing when Settings opens | 8 s after close | **FAIL** | shown 5 s, Settings open about 4 s (card still there 9.1 s after shown), cleared **0.79 s** after Close (Major 1) |
| Under modal | focus 1440 | data | card inert under the dialog, as the decision accepts | pass | `elementFromPoint` = `DIALOG#settings-dialog`, `dialog:modal` true |
| REQ-19 | focus 1440 | data, no modal | 8 s clear unchanged | pass | cleared 8.8 s after it appeared |
| Threshold select field | dialog 1440 dark | data | field treatment | pass | `--well` ground, `--fg` text, `--edge` border; screenshot |
| Deliver-through track | dialog 1440 | data | hugs its labels | pass | track 277–463 in column 277–704 |
| All stack rows | pop-out | — | — | N/A — the pop-out has no `#notify-stack` (cycle 1); untouched by the delta | |
| §7 terminal rules | — | — | — | N/A — the delta touches no terminal surface | |

## Issues

### Critical

None.

### Major
1. **[web-impl]** A card that is already showing when a modal opens does not get its 8 s once the modal closes. It vanishes on the first render pass after Close. Measured: a test card was shown for 5 s, then Settings was opened for about 4 s. The card was still there 9.1 s after it was shown, so the hold worked while the modal was open. It cleared 0.79 s after Close. The decision outcome and the plan's REQ-19 amendment both say "a card that arrives **(or is showing)** while a modal dialog is open … its 8 s starts only once no modal is open". The cause, from reading the code: `stack.tick` in `web/src/features/notifycards.ts` sets `visibleSince` once and never clears it. Holding only stops expiry; it does not restart the clock. The committed spec ("cards raised while Settings is open…") raises its cards under the modal, so it could not fail for this. To fix: a card's 8 s must count from the moment the developer can see it again (tab visible and no modal), so a card that was showing when the modal opened lasts about 8 s after Close. A spec must cover a card shown before the modal opens.
   id: web/src/features/notifycards.ts:tick:showing-card-not-restarted | confidence: 90

### Minor

None.

### Notes
1. **[note]** At 390 px the rail takes 300 px, so the Focus main slot is only 90 px wide. The 320 px stack (`max-width: calc(100vw - 32px)`) therefore sits mostly over the rail card (54–374 × 206–254), not "top right of the main slot". No control is the first element under it. This is a degenerate width, and the decision does not address it.
2. **[note]** In Tiles at 390, the card covers the first tile's `.thead`, a drag handle. Decision B's dissent 2 records this and accepts it.
3. **[note]** Outside the delta: with the daemon down, clicking `#view-focus-btn` from Tiles left Tiles showing (the density toolbar was still shown and the mainhead was absent 1.2 s later). Clicking the same button while connected switched views. I did not investigate whether this is intended while the daemon is down.
4. **[note]** Not measured: the `#action-error` anchor in `STACK_ANCHORS`. No cell raised an action error, so the stack's placement below it is unmeasured.
5. **[note]** Rig observation in `review-work`'s area: `PUT /api/prefs` with `{"notifications":{"delivery":"inpage"}}` (a key that does not exist) returned a success status and left `channel` at `auto`. An unknown key is accepted silently.

## Maintainability review

# Maintainability review: notifications

**Plan**: notifications
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 22081 words (budget 30000)
**Scope**: delta, 17 files from `git diff 6e6b521b..HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (fix commits 99877fd7 daemon, 7f1acc79 web; b76ff226 comment pass)

## Delta

| Prior issue | Fix commit | Verified how |
|-------------|------------|--------------|
| Major 1: `notifyprefs.ts` `field<T>` copies `prefs.ts` `parsePrefsField<T>` | 7f1acc79 | One implementation is left. `rg -n "=== undefined \? fallback\|parsePrefsField\|function field<" web/src` finds only `web/src/protocol/decode.ts:73` (`parseDefaulted`). Both parsers call it: `prefs.ts:119-150` (7 fields) and `notifyprefs.ts:77-81` (5 fields). It sits in `decode.ts`, the shared-primitives home that the `prefs.ts` header names. **Fixed.** |
| Major 2: `render/` builders import `features/` | 7f1acc79 | `rg -n 'from "\.\./features/' web/src/render --glob '!*.test.ts'` returns nothing. Each render contract is now declared in `render/`: `NoticeCardView` (`render/notifycards.ts:1`, stripe precomputed, handlers take an id), `PermissionView` (`render/notifysettings.ts:12`) and `SETTINGS_TABS`/`SettingsTab`/`isSettingsTab` (`render/settings.ts:13-18`). The controller supplies `stripe: stripeToken(card.event)` (`features/notify.ts:129`). `features/notifycopy.ts:2` imports `PermissionView` from render, the same direction as `features/updateview.ts` → `render/update.ts`. **Fixed.** |
| Major 3: `notifybrowser.go` subprocesses have no run seam | 99877fd7 | `browserFinder{run func(ctx, name string, args ...string) ([]byte, error)}`. `newBrowserFinder()` sets `runBrowserCommand` (`notifybrowser.go:19-25`) and `notify.go:101` wires `newBrowserFinder().identify`. The seam's signature and constructor-default shape match `internal/locate/spotlight.go:18-30` (`run` field, `NewSpotlightFinder` sets `runMdfind`). A test now uses it: `notifybrowser_test.go:64` `&browserFinder{run: fakeBrowserRun(...)}`. The issue's third requirement, a `design:` line stating the module's place, is still missing. That gap is filed as Minor 1 under question 7, because the seam itself is in. **Fixed (seam); design: line open, Minor 1.** |

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/server/notify.go | notifydecide.go (`eventOf`), Start scan in same file | no Fix Attempt entry for `settleLocked`/`browserFor` | none | pass (notes 2, 5) |
| internal/server/notifybrowser.go | internal/locate/spotlight.go | no (`browserFinder`) | none | Minor 1 |
| internal/server/notifyhttp.go | prefs.go | n/a (handler now decode/delegate/encode) | none | pass |
| internal/server/notifyprefs.go | notifydecide.go constants | no (`notifyEventPref`) | none | Minor 1 |
| web/src/features/notify.ts | notes.ts (`visible`, `slotBounds`), actions.ts, groupsselect.ts, diff.ts, groups.ts | yes (stack placement, chime, sub-controller) | none (209 lines) | Minor 2, notes 1, 3, 4 |
| web/src/features/notifycopy.ts | updateview.ts | yes | none | pass |
| web/src/features/notifysettings.ts | groupsselect.ts | yes (sub-controller of notify.ts) | none | pass |
| web/src/features/settingstab.ts | diff.ts, storage.ts; `rg "^export \{.*\} from" web/src` | no reason for the re-export | none | Minor 3 |
| web/src/main.ts | (root) | n/a (registration removed) | none | pass |
| web/src/protocol/decode.ts | prefs.ts header | yes (Fix Attempt 2) | none | pass |
| web/src/protocol/notify.ts | notifyprefs.ts | n/a (derived lists) | none | pass |
| web/src/protocol/notifyprefs.ts | prefs.ts, decode.ts | yes | none | pass |
| web/src/protocol/prefs.ts | decode.ts | n/a | none | pass |
| web/src/render/notifycards.ts | render/update.ts | yes | none | pass |
| web/src/render/notifysettings.ts | render/update.ts | yes | none | pass |
| web/src/render/settings.ts | render/update.ts | yes | none | pass |
| web/src/style.css | `.fields select`, `.seg-track` | yes (z-index layering comment) | none | pass |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[daemon-impl]** The daemon fix wave (99877fd7) added two types and left no record in `plans/notifications/daemon-implementation.md`. That file has no `## Fix Attempt` section; its last entries are the original Decisions and Handoff. The two types are `browserFinder` (`internal/server/notifybrowser.go:19`) and `notifyEventPref`/`notifyEventPrefs` (`internal/server/notifyprefs.go:53-67`). Conventions § Design asks for a `design:` line for each new type, module or seam ("the shape chosen, why, and what it reused or matched"). Maintainability cycle-1 Major 3 also asked for the module's place (`internal/server` or an adapter package beside `locate`) to be stated. A fix must make Decisions carry these `design:` lines:
   - `browserFinder`: the sibling it matches (`locate.SpotlightFinder`) and why it lives in `internal/server`.
   - The event-pref table: why it is the single owner of the event-name-to-field mapping.

   id: internal/server/notifybrowser.go:browserFinder:no design line | confidence: 75

2. **[web-impl]** `web/src/features/notify.ts:66-68` `isShown(el)` is a second copy of `web/src/features/notes.ts:39-41` `visible(el)`:
   ```
   web/src/features/notes.ts:39:function visible(el: HTMLElement): boolean {
   web/src/features/notes.ts:40:  return !el.hidden && el.getClientRects().length > 0;
   web/src/features/notify.ts:66:function isShown(el: HTMLElement): boolean {
   web/src/features/notify.ts:67:  return el.getClientRects().length > 0;
   ```
   `placeStack` (`notify.ts:106-115`) repeats the loop of the precedent its own `design:` line names, `notes.ts:slotBounds` (`notes.ts:80-89`). Both loops take "the lowest visible bottom edge among the view-header elements" from their own hand-kept anchor list: notes uses `mainheadEl, effortStripEl`; notify uses `STACK_ANCHORS`, which adds `#banner`, `#action-error` and `#density-toolbar`. This touches § Design "Reuse before add" and "One owner per concept". If a new strip is added under the Focus header, both lists must change. This is a Minor and not a Major because the copied helper is a one-line idiom (`getClientRects().length` also appears inline at `notes.ts:81` and `render/cardtip.ts:49`) and the two anchor lists serve different areas. A fix must leave one "is this element laid out" helper that both controllers use. The fix should also either share the "bottom of the view header" measurement or state in `design:` why the two lists are kept apart.
   id: web/src/features/notify.ts:isShown:copies notes.ts visible | confidence: 60

3. **[web-impl]** `web/src/features/settingstab.ts:4` `export { isSettingsTab, SETTINGS_TABS, type SettingsTab } from "../render/settings"` is the only re-export in `web/src`. `rg -n "^export \{.*\} from|^export \* from" web/src --glob '!*.test.ts'` returns this one line. No module imports these three names through it. `features/settings.ts:10` takes only `readSettingsTab`/`writeSettingsTab`, and the only consumer is `features/settingstab.test.ts:3` (`isSettingsTab`). The result is two import paths for one symbol, and Fix Attempt 2 gives no reason for it. This diverges from every other `features/` module, which imports what it uses and exports only what it defines (§ Design "Match the siblings"). A fix must leave one import path for the tab list and its guard. If the re-export is dropped, `settingstab.test.ts` needs a one-line import change, which belongs to `[web-tests]`.
   id: web/src/features/settingstab.ts:re-export:only barrel re-export in web/src | confidence: 60

### Notes

1. **[note]** `features/notify.ts:34-36` `isModalOpen()` queries `dialog:modal`. The three existing "is a dialog open" checks use `dialog[open]`: `groupsselect.ts:108`, `diff.ts:137` and `actions.ts:294` (`isBlockingDialogOpen`, which excludes `#launch-dialog`). The difference has a reason: `kb:adr/notifications-card-clock-held-while-a-modal-is-open` says "modal", and the launch dialog must count. No shared owner exists, so nothing is filed. This is the fourth inline copy of the check, so the next one should be a helper.
2. **[note]** `notifyFeature.browserFor` (`notify.go:388-395`) reads the cache and writes it under two separate lock acquisitions, with the lookup between them. Interleaving: two presence PUTs for the same uncached tab both miss, both run `lsof`/`ps`, and both store their result. The two results are the same process lookup, so the last write wins with an equal value. The race is benign. Prior Minor 1's shape (one method owns the cache decision) is now in place.
3. **[note]** `STACK_ANCHORS` (`notify.ts:56-62`) uses `requireElement` on five element ids owned by other controllers: connection, actions, focus, focus and views. If one of those ids is renamed, `initNotify` throws at startup. That failure is loud, not silent, so it is acceptable. The `design:` line explains why the anchors are measured and not set per view in CSS.
4. **[note]** `placeStack` runs on every `refresh()`, which is every render frame. Each run calls `getBoundingClientRect` on up to five anchors, which forces layout reads per frame. The write is skipped when nothing changed. This is not a shape finding, only a cost to keep in mind if the render tick gets hotter.
5. **[note]** `notify.go` `Start` (`:131-149`) and the new `settleLocked` (`:178-187`) each state "record the current event when memory lacks it". Start's `!remembered` branch is `settleLocked`'s missing-row case. They differ when memory holds a different event, so this is overlap and not a copy. If the restart rule changes, a reader should check both places.
6. **[note]** Outside the delta: the gates' size log still has `internal/server/server.go:139:6: Function 'New' has too many statements (60 > 40) (funlen)`, and Decisions has no size line naming it. This was prior Minor 6, which the orchestrator checks.

## Struck by critic

- code Minor: 1. **[orchestrator]** kb:adr/notifications-memory-recorded-per-transition (proposed) no longer describes all of what shipped. Its Decision records memory "on every notifying transition" and, silently, only for "a session with no row at the restart scan". Its Consequences say "one write per notifying transition". Since `99877fd7`, `observe` → `settleLocked` also records silently whenever a change moves the session's current event without notifying: a resume to idle, a death after quiesce, `failed`→`idle`. That rule is what makes the ADR's own consequence true: "after a restart only what changed while the daemon was down notifies". The ADR's Decision needs one sentence for it. No `deviation:` line was logged for it (daemon-implementation.md has no fix-wave entry at all, see Note 1).
