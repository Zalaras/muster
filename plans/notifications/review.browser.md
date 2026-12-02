# Browser review: Notifications

**Plan**: notifications
**Verdict**: approved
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
