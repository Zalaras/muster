# Decision brief: card-stack-placement

**Question**: Where should the in-page notification card stack sit, given that at top right below the masthead it covers controls for the card's 8 s life?
**Source**: plans/notifications/review.md — browser part, Minor 4 `[orchestrator:decision]`, cycle 1
**Option A**: keep it as planned; the card is dismissible and lasts 8 s.
**Option B**: move the stack where it covers no control (for example bottom right above the feedback bar, or below the Focus header).

## Pinned reading list (both advocates read all of it before turn 1)
- plans/notifications/review.md — browser part, Minor 4 (quoted below), and Major 1 (the card also covers the daemon-down banner — a fix wave will address that Major regardless of this decision)
- plans/notifications/plan.md — § UI Specifications (Views, Testable UI Elements rows for the in-page card), REQ-19, R6
- plans/notifications/spec.md — the in-page channel's journeys
- plans/notifications/prototype-log.md and plans/notifications/prototype/in-page-notification.png — what the developer accepted in the prototype
- docs/design/design-system.md — "In-page notification" entry (line ~390), Modal, and the layer/z-index conventions it states
- `go tool kb pack --plan notifications --role planner` — the ADRs for notifications, settings, focus, tiles (accepted ones bind)
- Measurements from the browser review: card at `top: 52px`, z-index 60, 320px wide; in Focus it covers `.acts`, the terminals opener and the `⋯` more menu; in Tiles the density toolbar and the first tile's header; 20 queued cards run y 52→1164 in a 900px viewport (browser Minor 3)

## The issue, verbatim
4. **[orchestrator:decision]** For 8 s, the card covers whatever sits at the top right of the view. In Focus that is the mainhead's action buttons (`.acts`, terminals opener, `⋯` more menu); in Tiles it is the density toolbar and the first tile's header. The plan specifies "top right below the masthead", so this follows the plan, but the plan lists no layer inventory. **Option A**: keep it as planned; the card is dismissible and lasts 8 s. **Option B**: move the stack where it covers no control (for example bottom right above the feedback bar, or below the Focus header).

## Rules
Up to 3 turns each, ≤400 words per turn, advocate-a opens. Argue from the pinned docs and
measurable consequences; cite file:line; steelman before rebutting; concede when convinced.
Append each turn to debate.md before sending it. The ending turn's author reports once to
`main`. Agent names: stack-a (Option A), stack-b (Option B).
