# Review: notifications

**Plan**: notifications
**Verdict**: approved
**Cycle**: 3
**Gates**: 0 failed
**Parts**: code, browser | skipped: maintainability
**Part verdicts**: code approved, browser approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: Notifications

**Plan**: notifications
**Part verdict**: approved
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

## Browser review

# Browser review: Notifications

**Plan**: notifications
**Part verdict**: approved
**Cycle**: 3
**Pack**: kb: pack 16265 words (budget 30000)
**Rig**: `make web-build build` at 11778181 (dirty only in `plans/`); one scratch daemon per test from `web/e2e/helpers/fixtures.ts` (space-bearing data dir `$TMPDIR/muster e2e-…`, private per-daemon tmux socket, E2E stub `claude`); headless Chromium driven by one throwaway spec on the committed `helpers/notifications.ts` browser stub. The spec is deleted, every fixture daemon was torn down by the fixture, and `git status --porcelain` shows nothing of mine.

Gates log (`gates-notifications-c3`): no failed line; `e2e` 788 passed and `render-test` 588 passed. The app I drove is the build those gates ran on.

## Delta

| Prior issue | Fix commit | Verified how |
|---|---|---|
| Major 1: a card already showing when a modal opens cleared on the first render pass after Close (`notifycards.ts:tick:showing-card-not-restarted`) | 68af903f (spec 5b03e50a) | **Fixed.** I re-measured it the way cycle 2 did, at 1440 in Focus. The card was shown, then left 5 s. Settings was then open for 4032 ms. The card was still there 9107 ms after it was shown, and `elementFromPoint` at its centre returned `DIALOG#settings-dialog`. It cleared **8755 ms after Close** (17893 ms after it was shown). In cycle 2 it cleared 0.79 s after Close. The new spec shows the card before the modal opens and asserts it is still visible 5 s after Close, so it would fail for the cycle-2 defect. |

## Matrix

Only the delta cells are listed. `git diff e630b7bb..HEAD` touches four surfaces: the card clock (`notifycards.ts` `tick` with `held`), the stack placement (refactored onto `dom.ts:lowestShownBottom`), the notes slot bounds (the same helper), and a `settingstab.ts` re-export (no visible surface). The pop-out has no stack (cycle 1), so its cells are N/A.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-19 amended: clock held under a modal | focus 1440 | data, card shown 5 s, then Settings 4 s | gets about 8 s after Close | pass | cleared 8755 ms after Close |
| REQ-19 amended | focus 1440 | data, card shown 7 s, then Settings 1 s | 8 s restarts at Close, not the remaining 1 s | pass | cleared 8650 ms after Close |
| REQ-19 amended | focus 1440 | data, card A showing when Settings opens, card B arrives under it | both get 8 s from Close | pass | A cleared at 8888 ms and B at 8889 ms after Close |
| REQ-19 amended | focus 1440 | data, Settings opened twice (2 s, then 3 s apart, then 2 s) | 8 s from the second Close | pass | cleared 9664 ms after the second Close (one render tick of slack) |
| REQ-19 amended, with the tab hidden | focus 1440 | data, card shown 2 s, Settings opened, tab hidden, Settings closed while hidden, 5 s, tab visible | the card waits while hidden and gets 8 s once visible | pass | still drawn after 5 s hidden; cleared 8214 ms after the tab became visible |
| REQ-19: hidden tab, no modal | focus 1440 | data, card shown 3 s, tab hidden 10 s, then visible | — | observed | cleared **4 ms** after the tab became visible (Note 1) |
| REQ-19 amended | focus 1440 | daemon-down: card shown, Settings open 2 s, SIGTERM | the dialog's close (from the disconnect) restarts the 8 s | pass | the dialog closed 25 ms after the kill started, as the existing `status` handler does; the card cleared 8178 ms later; banner 46–78, stack 135–183 below it |
| Stack placement (B), after the refactor | focus 1440 | data | below the mainhead | pass | mainhead 300–1440 × 46–95; stack 1104–1424 × 103–151, the same as cycle 2 |
| Stack placement (B), after the refactor | tiles 1440 | data | below the density toolbar | pass | toolbar 46–84; stack 92–140 |
| Settled after a view switch | focus → tiles → focus 1440 | data | the stack top follows the host | pass | 103 → 92 → 103, each read 1.2 s after the click |
| Banner unobstructed (§6.7) | focus 1440 | daemon-down | no card over the banner | pass | banner 0–1440 × 46–78; stack starts at 135 |
| Notes slot bounds, after the refactor | focus 1440 | data | the anchored panel opens inside the main slot | pass | main 300–1440 × 46–900; panel 314–714 × 81–153. The panel drops from the glyph inside the two-row mainhead (46–95). The removed `visible()` and the new `isShown()` have the same body (`!hidden && getClientRects().length > 0`), so the refactor leaves `slotBounds` unchanged. |
| Stack placement with the effort strip shown | focus 1440 | data | — | not re-measured | Note 2 |
| All stack rows | pop-out | — | — | N/A — the pop-out has no `#notify-stack` (cycle 1); the delta does not touch it | |
| Settings tab re-export removal | — | — | — | N/A — no visible consequence; the dialog's tabs worked in every cell above | |
| §7 terminal rules | — | — | — | N/A — the delta touches no terminal surface | |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes
1. **[note]** A card that was showing when the tab was hidden (no modal involved) clears at once when the tab becomes visible again. It does not get a fresh 8 s. Measured: the card was shown 3 s, the tab was hidden 10 s, and the card cleared 4 ms after the tab became visible. A modal hold now restarts the clock, but hiding the tab does not. REQ-19 asks only that a card which **arrives** while the tab is hidden waits, and that path is unchanged and passes the committed specs. So this is not a requirement failure. If the developer wants the two to match, it is a one-line product choice for the backlog. Cycle 2's Major 1 text did say "tab visible and no modal", but its subject was the modal.
2. **[note]** I did not re-measure the effort-strip anchor this cycle. It goes through the same `lowestShownBottom` call as the mainhead, which I did measure. Cycle 2 measured it at 137–185.
3. **[note]** Outside the delta: with the daemon down, the Settings dialog closes on its own (`web/src/features/settings.ts`, the `status` handler, already on `main`). A card under it therefore gets its 8 s from the disconnect. That is consistent with the amendment.
