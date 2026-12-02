# Browser review: Notifications

**Plan**: notifications
**Verdict**: needs-changes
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
