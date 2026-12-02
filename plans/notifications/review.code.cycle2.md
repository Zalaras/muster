# Correctness review: Notifications

**Plan**: notifications
**Verdict**: needs-changes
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

1. **[orchestrator]** kb:adr/notifications-memory-recorded-per-transition (proposed) no longer describes all of what shipped. Its Decision records memory "on every notifying transition" and, silently, only for "a session with no row at the restart scan". Its Consequences say "one write per notifying transition". Since `99877fd7`, `observe` → `settleLocked` also records silently whenever a change moves the session's current event without notifying: a resume to idle, a death after quiesce, `failed`→`idle`. That rule is what makes the ADR's own consequence true: "after a restart only what changed while the daemon was down notifies". The ADR's Decision needs one sentence for it. No `deviation:` line was logged for it (daemon-implementation.md has no fix-wave entry at all, see Note 1).
   id: docs/adr/notifications-memory-recorded-per-transition.md:Decision:silent settle unstated | confidence: 80

### Notes

1. **[note]** `daemon-implementation.md` has no entry for the cycle-1 fix `99877fd7` (the settle rule, the `browserFinder` run seam, `browserFor`, and the one-table `notifyEventPrefs`); its last commit is `d5120a28`. The diff and daemon-tests.md's fix-wave section carry what a reader needs.
2. **[note]** A row written silently by `settleLocked` counts for REQ-21's 5 s flap window, because `sessionEventLocked` compares against `before.At` whatever wrote it. So a resumed session (settled to `turnFinished` at resume time) whose first turn closes within 5 s of the resume would not notify. Reaching that needs a prompt typed and answered within 5 s, normally from a focused dashboard tab where session events are quiet anyway. No change requested.
3. **[note]** The Doc Delta promotes no line for the two cycle-1 decisions (stack below the view header; card clock held under modals). Both are in design-system.md and their ADRs. Whether `docs/features/notifications/spec.md` should state them is doc-reconcile's call.
4. **[note]** The web-lint gate's one warning (`notify.test.ts:86` `useArrowFunction`) is deliberate: web-tests.md keeps a `function` expression so `new AudioContext()` is constructible in the stub.
5. **[note]** Cycle 1 Notes 1–3 and 5–6 stand unchanged; the delta did not touch them.
