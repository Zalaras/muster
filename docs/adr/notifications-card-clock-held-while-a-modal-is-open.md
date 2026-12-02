---
id: notifications-card-clock-held-while-a-modal-is-open
type: decision
status: accepted
date: 2026-12-01
summary: An in-page card's 8 s clock is held while a modal dialog is open; the stack stays below modals in the z-order.
features: [notifications]
tags: [ux, consensus]
files: []
tests: []
refs: [plan:notifications, plans/notifications/decisions/cards-under-modals/decision.md, kb:adr/notes-readout-above-popped-panel-only-while-down]
supersedes: []
---
**Context.** Review cycle 1 found a card arriving while a modal was open sat under the backdrop, could not be clicked, and expired unseen after 8 s — a Send test from inside Settings reported "Shown in page" for a card the developer only saw dimmed.

**Options.** A: hold the visibility clock while a modal is open. B: put the stack in the top layer above modals.

**Decision.** A. "Can see it" (REQ-19) means the tab is visible and no modal dialog is open; until then a card stays drawn and its 8 s does not run, and a card already showing when the modal opens gets a fresh 8 s once it closes (review cycle 2). The chime plays once, when a card is first drawn with no modal open, so a card that arrives under a modal chimes when the modal closes.

**Consequences.** Measured in Chromium 159: a top-layer popover above a `showModal()` dialog paints but stays inert (hit test and focus go to the dialog), so B could not have made the card clickable. The accepted z-order — top-layer dialogs first — is unchanged.
