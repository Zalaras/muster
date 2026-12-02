# Correctness review: Notifications

**Plan**: notifications
**Verdict**: approved
**Cycle**: 3
**Pack**: kb: pack 82949 words (budget 30000)

Delta re-review: `git diff e630b7bb..HEAD` (5 commits, `1ffcce73`..`5b03e50a`). Source changes are web-only: `web/src/dom.ts`, `features/notifycards.ts`, `features/notify.ts`, `features/notes.ts`, `features/settingstab.ts`. Tests changed: `dom.test.ts`, `notifycards.test.ts`, `notify.test.ts`, `settingstab.test.ts`, `e2e/notifications.spec.ts`. Logs changed: the four plan logs.

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 – REQ-18, REQ-20 – REQ-22 | unchanged since cycle 2 (no daemon or protocol file in the delta) | cycle 1–2 tests, all green this run | pass |
| REQ-19 (Amended, decision A) | Yes. `notifycards.ts:tick(visible, nowMs, held)`: while `held` (a `dialog:modal` is open) the stack does not stamp or sweep, and it sets `wasHeld`. The first tick after that which is both visible and not held calls `restartClocks(nowMs)`, so every stamped card's `visibleSince` becomes the moment the developer can see it again. Then the stack stamps unstamped cards (chime) and sweeps. A card that was showing when the modal opened now gets a full 8 s after close. A card that arrived under the modal is still stamped at close. The hidden-tab path is unchanged: `!visible` returns before the restart, and `waitingCount` still counts only unstamped cards. `notify.ts:139` passes `isTabVisible(), Date.now(), isModalOpen()` | `notify.test.ts` "a card already counting keeps its full 8s after a modal closes over it" (stamped, 60 s modal, alive at close, close+7.9 s, gone at close+8 s); the arrival-under-modal and chime-waits-for-close tests are kept; `notifycards.test.ts` held-tick block ×4 (incl. hidden tab after a hold); new E2E journey "a card already showing when Settings opens keeps about 8 s after Settings closes…" with a red run on `68af903f^` pasted in test-specs.md | pass — correctness Major 1 / Major 2 (cycle 2) resolved |
| REQ-19 placement (decision B) | `placeStack` now `max(STACK_TOP_FLOOR, lowestShownBottom(anchors, 0) + STACK_GAP)`. This gives the same result as the old loop: 52 px floor with no anchor shown, otherwise the lowest anchor bottom + 8. The one difference is that `isShown` now also excludes `[hidden]` elements | `notify.test.ts` `--notify-top` ×6 still green; `dom.test.ts` `lowestShownBottom` ×3; render placement specs green (588) | pass |
| Notes slot (`notes.ts:slotBounds`) | Same behaviour: `visible` moved to `dom.ts:isShown` verbatim, and the top loop became `lowestShownBottom([mainheadEl, effortStripEl], main.top)` | existing notes tests + full e2e | pass |
| Protocol | No wire change in the delta | — | pass |
| DIAG | `kb:diagram/web-components` (the only diagram `kb for` names for the five changed files). It is directory-level. No module was added or removed, and `dom.ts` stays the shared helper below features, so it is still true | — | pass |

## Build & Tests

E2E tests: pass (788 of 788, full — the scope reached every spec file because `dom.ts` is everywhere-imported) · Daemon tests (race): pass (`make test` over cmd/musterd, cli, server, session, store, usage; D1 `go test ./...` all ok) · Web tests: pass (3694 in 130 files) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues; web-lint 1 Biome warning, exit 0) · Render: pass (588) — all read from `$GATES_LOG_DIR` (`gates-notifications-c3`: 30 lines, 0 failed, 2 warn-only)

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| build | `go build ./...` | pass |
| test | `make test PKG=…` | pass |
| lint | `make lint` | pass |
| web-build | `make web-build` | pass |
| web-test | `make web-test` | pass (3694) |
| renderfix-tag | `renderfix_tag` | pass |
| render-fixtures | `make check-render-fixtures` | pass (132 scenarios) |
| render-lint | `make render-lint` | pass |
| render-test | `make render-test` | pass (588) |
| web-lint | `make web-lint` | pass (1 warning: `notify.test.ts:87` useArrowFunction, deliberate) |
| contrast | `make contrast` | pass (61 pairs ×3 themes, 0 failures) |
| features-inventory | `features_inventory` | pass |
| versions | `make check-versions` | pass |
| e2e-honest | `! rg -n 'test\.(skip\|fixme\|only)\(' web/e2e` | pass |
| kb-check | `make check-kb` | pass (749 records, 0 problems) |
| e2e-lint | `make e2e-lint` | pass |
| features | `go tool kb scope --plan notifications --touch` | pass |
| comments | `comment-checks.py --gates` | pass |
| comment-ledger | `commentpass verify notifications` | pass (6 blocks kept) |
| size | `size-warn.sh --changed` | WARN (2 hits — review-maintainability's; `server.go:New` now has a `size:` line in daemon-implementation.md) |
| e2e-level | `e2e-lint.sh --census` | WARN (census; no warned file is this plan's) |
| e2e | `make e2e` | pass (788) |
| D1 | `make test` | pass (its own line, `go test ./...`) |
| D2 | `go build ./...` | pass (deduped to build) |
| D3 | `make lint` | pass (deduped) |
| D4 | `make check-render-fixtures` | pass (deduped) |
| W1 | `make web-build` | pass (deduped) |
| W2 | `make web-test` | pass (deduped) |
| R1 | `make render-test` | pass (deduped) |
| E1 | `make e2e` | pass (deduped to e2e) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. The delta adds no `deviation:` or `doc-delta:` line. The fix makes kb:adr/notifications-card-clock-held-while-a-modal-is-open ("until then a card stays drawn and its 8 s does not run"), REQ-19's Amended note ("its 8 s … start when the modal closes") and design-system.md:390 ("a card's 8 s does not run while a modal is open") true for showing cards as well. `TODO.md` (#131) still open — cycle 1 Note 4 stands. |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | no `any` in new web code | pass | delta `+` lines: no `: any`, `<any>`, `as any`, `any[]`, no `innerHTML` (test fakes use `as unknown as HTMLElement`) |
| V2 | no notify message/body carries prompt, reply or payload | pass | `composeNotice`/`notifyMessage` untouched |
| V3 | tabs and stack match the prototype screenshots minus removals | deferred | visual — review-browser's part |
| V4 | decisions only from lifecycle state, liveness, adopted usage, Claude Code check | pass | no daemon change in the delta |
| V5 | design-system.md records Switch, Settings tabs at 920px, In-page notification | pass | unchanged and still true (line 390) |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — web-only delta |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass — ingest untouched |
| 4 | Bare tmux | pass — no tmux invocation |
| 5 | Payload logging | pass — no log call |
| 6 | Empty-gauge dishonesty | pass — no gauge path touched |
| 7 | Session identity on `session_id` | pass |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass — the new journey uses the stub rig (`SessionRig`, `askPermission`) |

## Delta

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| Major 1 `[web-impl]` `web/src/features/notify.ts:refresh:showing card expires on modal close` | resolved | `68af903f` | Diff read. The hold is now a separate `held` argument instead of being folded into `visible`, and `wasHeld` → `restartClocks` resets each stamped card's `visibleSince` on the first visible, unheld tick. Asked: a card showing when a modal opens stays at least 8 s after close → yes (restart at the first render after close, ≤ 1 s). Hidden-tab behaviour unchanged → yes (`!visible` returns before the restart and leaves `wasHeld` pending; `waitingCount` reads only `visibleSince === null`, which the restart never sets). Arrival-under-modal unchanged → yes (unstamped cards are skipped by `restartClocks` and stamped by `stampVisible` at close, as before). Nothing else in the commit touches the clock. The rest of `68af903f` is maintainability Minors 2–3 (orchestrator-checked in `minor-check.md`). `visibleSince` is written only in `notifycards.ts`. |
| Major 2 `[web-tests]` `web/src/features/notify.test.ts:card already counting:pins expiry on close` | resolved | `73b68f77` | The test is renamed and rewritten. It stamps first (`app.render()` before the modal), opens a modal for 60 s and checks that the card is not swept. After close it checks: not swept, alive at +7.9 s, removed at +8 s. This fails on the pre-fix tree (web-tests.md pastes `expected true to be false`). Both kept checks are present: "does not start the clock while a modal is open…" (arrival under the modal) and "the chime waits for the modal to close". The `../dom` mock now spreads `importActual`, which only supplies the real helpers; no assertion changed. |

On the new E2E journey: it raises the card from a permission hook while the tab is visible, which touches the daemon, so it is at the right level. Settings is held 7 s after 3 s of showing (10 s, past the original 8 s). After close the test checks: present at once, present at +5 s, and gone within a 6 s timeout (shortened from 15 s, so a card that never clears fails). test-specs.md pastes a red run on `68af903f^` (`toBeVisible` at line 772 fails, card swept on close) and a 10× soak of the one test. The Repairs table entry for this attempt is "None", which matches the diff: it only adds lines to the spec.

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** `restartClocks` gives every stamped card a fresh 8 s at close, including one that had already shown for 7.9 s before the modal opened. That matches the ADR's wording ("its 8 s starts only once no modal is open") and the browser review's ask ("count from the moment the developer can see it again"). No change requested.
2. **[note]** The hold is sampled once per render frame (1 s). A modal opened and closed inside one frame is never seen, so the cards keep their clocks. That cannot cut a card's time by more than the frame, so no change requested.
3. **[note]** `placeStack`'s visibility test now also skips an anchor carrying `[hidden]` (the shared `isShown` is `notes.ts`'s old `visible`). The old notify copy measured any anchor with client rects. They differ only for a `[hidden]` element that an author `display` rule still lays out. None of the five anchors has an id-scoped rule in `style.css`, and the placement unit and render specs are green. This is maintainability's area if it matters.
4. **[note]** Cycle 2 Notes 2–5 and cycle 1 Notes 1–3 and 5–6 stand unchanged; the delta did not touch them. Cycle 2 Note 1 (the daemon log had no fix-wave entry) is closed by `1ffcce73`.
