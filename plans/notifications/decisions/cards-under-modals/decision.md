# Decision: cards-under-modals

**Outcome**: A — hold the visibility clock while a modal is open: a card that arrives (or is showing) while a modal dialog is open stays drawn under the backdrop, and its 8 s starts only once no modal is open and the tab is visible.
**Reached by**: consensus (advocate-b conceded in turn 2)
**Decisive argument**: advocate-b measured it, turn 2: in headless Chromium 159 a `popover="manual"` stack shown above a `showModal()` dialog paints above the backdrop, but "`elementFromPoint` at its centre returns the dialog, and `focus()` on the button leaves focus inside the dialog. The card is inert." So B fixes only the dimming, not the clicking, and it reverses the accepted z-order (kb:adr/notes-readout-above-popped-panel-only-while-down: top-layer dialogs first). A keeps the card "both seen and actionable" and the order intact.
**Dissent to honour**: None. Implementation consequence noted by advocate-a (turn 1): with the modal folded into the visibility input, the chime follows the card's clock and plays when the modal closes — for Send test from inside Settings the chime comes on close. Accepted as is.
**Landed in**: plans/notifications/plan.md (REQ-19 — Amended note), docs/adr/notifications-card-clock-held-while-a-modal-is-open.md, docs/design/design-system.md (In-page notification entry)
