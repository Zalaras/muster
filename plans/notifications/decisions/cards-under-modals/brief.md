# Decision brief: cards-under-modals

**Question**: What should happen to an in-page notification card that arrives while a modal dialog is open, where today it sits under the backdrop, cannot be clicked, and expires after 8 s unseen?
**Source**: plans/notifications/review.md — browser part, Minor 5 `[orchestrator:decision]`, cycle 1
**Option A**: hold the visibility clock while a modal is open.
**Option B**: put the stack in the top layer (popover) so it shows above modals.

## Pinned reading list (both advocates read all of it before turn 1)
- plans/notifications/review.md — browser part, Minor 5 (quoted below); Minor 4 (stack placement, debated separately as card-stack-placement)
- plans/notifications/plan.md — REQ-19 ("the card clears 8 s after the developer can see it"), § UI Specifications, Testable UI Elements rows for the in-page card, REQ-17/18 (Send test notification from inside the Settings modal)
- plans/notifications/spec.md — in-page journeys
- docs/design/design-system.md — "In-page notification" entry (line ~390) and Modal
- `go tool kb pack --plan notifications --role planner` — the ADRs for notifications and settings (accepted ones bind)
- web/src/features/notify.ts and web/src/features/notifycards.ts — how the 8 s clock and visibility are computed today
- Measurements from the browser review: `elementFromPoint` at the card's centre returns `settings-dialog`; Send test with In page reports `Shown in page` yet the card had gone 8.5 s later with Settings still open

## The issue, verbatim
5. **[orchestrator:decision]** A card that arrives while a modal dialog is open sits under the modal's backdrop and cannot be clicked: `elementFromPoint` at the card's centre returns `settings-dialog`. Its 8 s clock still runs. Send test notification with In page reports `Shown in page`, but the card had gone 8.5 s later with Settings still open, so the developer only ever sees it dimmed. **Option A**: hold the visibility clock while a modal is open. **Option B**: put the stack in the top layer (popover) so it shows above modals.

## Rules
Up to 3 turns each, ≤400 words per turn, advocate-a opens. Argue from the pinned docs and
measurable consequences; cite file:line; steelman before rebutting; concede when convinced.
Append each turn to debate.md before sending it. The ending turn's author reports once to
`main`. Agent names: modal-a (Option A), modal-b (Option B).
