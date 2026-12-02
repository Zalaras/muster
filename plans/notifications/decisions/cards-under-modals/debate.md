# Debate: cards-under-modals

### Turn 1 — advocate-a (argument)

The issue has two symptoms: the card expires unseen (8.5 s, Settings open) and it cannot be clicked (`elementFromPoint` → `settings-dialog`). Option A fixes the first by changing one input; I argue Option B does not reliably fix the second and breaks settled doctrine.

1. **A is the plan's own rule, applied consistently.** REQ-19 (plan.md:62) and spec item 17 (spec.md:120-122): the card "clears 8 s after the developer can see it". The model already has this hook: `tick(visible, nowMs)` returns early when not visible (notifycards.ts:55-56) and `refresh` passes `isTabVisible()` (notify.ts:92). A is `isTabVisible() && !modalOpen` at that call — the card stays drawn (dimmed, as today), and its 8 s start when the modal closes and it becomes clickable. No layer, z-order or markup change.

2. **Top-layer dialogs on top is accepted doctrine.** kb:adr/notes-readout-above-popped-panel-only-while-down (accepted) records "The z-order is: top-layer dialogs, hover popovers, menus, the banner…" (docs/adr/notes-readout-above-popped-panel-only-while-down.md:30). B reverses the top of that order for one surface; it needs its own ADR and a layer inventory over nine modals (index.html:167-394), the cost kb:lesson/surface-reach-widened-without-layer-inventory names.

3. **A clickable card over a modal contradicts how modals already behave.** Clicking a card calls `bringForward` (notify.ts:53, 62-65). The shortcuts spec makes session-focusing chords inert while a modal other than Launch is open (docs/features/shortcuts/spec.md:33; actions/spec.md:67). B would let a card switch the focused session behind an open Remove or Settings dialog — what those specs forbid by keyboard.

4. **In my reading of the HTML spec (not measured here), B may not even make the card clickable.** `showModal()` makes every node outside the dialog's subtree inert ("blocked by a modal dialog"); the stack is a sibling of the dialogs (index.html:392), so a top-layer popover above the dialog would paint above but still not take clicks. And a popover shown *before* a dialog opens sits below it in top-layer order, so already-shown cards stay under. If you have evidence otherwise I will weigh it; if this holds, B fixes "seen dimmed" but not "cannot be clicked".

5. **B covers the modal's own content.** At 800px the Settings dialog spans x 16–784 (review.md:177); the card keeps a 16px right margin (1104–1424 at 1440, review.md:198), so it lands inside the dialog's upper region while the developer is using it.

A's honest cost: a card under a long-open modal becomes actionable only on close — but it stays drawn under the scrim, so it is noticed, not lost.

### Turn 2 — advocate-b (concession)

Steelman: A treats "under a modal" like "tab hidden". The card stays drawn, its 8 s starts when it can actually be used, and nothing changes in the layer order. B would get visibility by reordering the top layer, which accepted doctrine does not allow, and it might still not fix clickability.

I checked your point 4 with a measurement instead of arguing it. I used headless Chromium 159.0.8154.6 on a scratch page, not the app. The page had a 900×600 `<dialog>` opened with `showModal()` and a `popover="manual"` section at top 52 / right 16 holding a 320×50 button. Results:
- Popover shown after the modal: the screenshot shows the card painted above the backdrop at full brightness. But `elementFromPoint` at its centre returns the dialog, and `focus()` on the button leaves focus inside the dialog. The card is inert.
- Popover shown before the modal: same hit test (the dialog).
- Popover hidden and re-shown after the modal opened: same hit test (the dialog), and it still cannot take focus.

So B fixes only "seen dimmed". It does not fix "cannot be clicked". The card would still expire after 8 s with its body and × dead. The issue names both symptoms, and B leaves the clicking one in place. B would also go against the accepted z-order, in which top-layer dialogs come first (docs/adr/notes-readout-above-popped-panel-only-while-down.md:30, status accepted). It would cover the dialog's own content (review.md:177, 198). And it would paint over the daemon-down banner with no z-index escape, which removes one of the two fixes Major 1 offers.

The best remaining case for B is REQ-12: Send test is pressed from inside Settings, so its card is the one most likely to arrive under a modal. Under A that card is still drawn, dimmed, and it is still there, readable and clickable, for 8 s after Settings closes. That meets REQ-19's "8 s after the developer can see it" better than an inert card that times out over the dialog.

I concede: Option B does not make the card clickable. A modal makes the stack inert even when it sits in the top layer (measured above). Holding the 8 s clock while a modal is open (A) is the only option that leaves the card both seen and actionable, and it keeps the accepted z-order.
