# Debate: card-stack-placement

### Turn 1 — advocate-a (argument)

**B's case at its strongest:** a notification should not take a control away from the developer, even for 8 s; review.md:199–200 measured the card over `.acts`, the terminals opener, `⋯`, the density toolbar and a tile header, and a placement that covers nothing is better than one that needs a dismiss.

I agree that cost is real. My case is that B's criterion — "covers no control" — has no location that satisfies it in the hosts the review measured, so B relocates the occlusion and re-opens an accepted placement.

1. **The placement is accepted, not accidental.** The developer accepted `in-page-notification.png` (prototype-log.md:129), where the cards sit top right *over the masthead's own right-hand controls*. The plan kept the corner and moved it below the masthead (plan.md:221); design-system.md:390 records it. The review calls this "follows the plan" (review.md:237).

2. **B's candidates each cover controls.**
   - *Bottom right*: in Tiles the snapshot strip runs along the bottom and its cards are click targets that promote a session (design-system.md:154). The "feedback bar" in the screenshot is prototype tooling ("Tooling (not the feature)", prototype-log.md:77); `grep -i feedback` over `web/index.html` and `web/src` finds it nowhere outside CSS comments.
   - *Below the Focus header*: the effort-mismatch strip sits there full width, and its Dismiss button is the last child after a `flex: 1` sentence (web/index.html:123–126, style.css:1136), so it lands at the right end, under a 320px card. The `⋯` menu (`.menu`, z 50, style.css:4611) and the Terminals dialog drop down from the header into exactly that zone. And Tiles has no Focus header: below its toolbar is the first tile's header again.
   - *At 390px* the card spans x 54–374 (review.md:201); every vertical position covers most of the width.

3. **A's cost is bounded and recoverable.** One card is 48px tall (y 52–100, review.md:198); the stack is `pointer-events: none`, so only card boxes intercept (style.css:6385). It clears 8 s after visible (8.85 s measured, review.md:208); `×` works from the keyboard (review.md:210). Clicking the card brings its session forward (review.md:205).

4. **The hazards that are not "a button for 8 s" are fixed regardless:** the banner (Major 1), unbounded height (Minor 3), modal (Minor 5).

I concede one thing: under A, `⋯` cannot be clicked for up to 8 s without a dismiss. B does not remove that class of cost; it moves it to the strip, the effort Dismiss, or the open menus.

### Turn 2 — advocate-b (argument)

**A at its strongest:** "covers no control" is unsatisfiable — bottom right covers the Tiles strip, below the Focus header covers the effort strip's Dismiss and the drop-down menus, 390px covers almost everything — so B relocates an occlusion the developer accepted, while A costs one dismissible 48px card for ≤ 8 s.

Agreed: the "feedback bar" is prototype tooling, so the brief's bottom-right example rests on a wrong fact; bottom right also covers the Focus diff button (right end of the row under the pane, docs/features/focus/spec.md). I drop bottom right. At 390px both placements cover most of the width.

1. **The cost is not "a button unreachable"; it is a click that does something else.** The card body's click runs `bringSessionForward` then dismiss (web/src/features/notify.ts:49–62); measured, it switched the mainhead from `other-one` to `fix-tests` (review.md:205). Under A the card sits on the cluster the developer reaches for most — `claude | shell | ▾ | docs` and `⋯`. A click aimed at `shell` lands on the card and changes the focused session. Cards do arrive mid-use: usage and Claude Code events "notify either way" (kb:adr/notifications-session-events-quiet-while-looking), session events while the tab is visible but unfocused. Below the header, a stray click needs a pointer aimed at terminal text, where nobody aims for a control.

2. **That cluster is the region the Focus spec guarantees.** "the right-hand cluster always stays in view" (docs/features/focus/spec.md:41); kb:adr/focus-header-give-way-order-title-last orders the header's give-way around keeping it. A covers it for 8 s at every width.

3. **The acceptance does not cover this occlusion.** The accepted screenshot shows "No sessions yet" — no mainhead, no tile — so the developer never saw a card over the Focus cluster. The plan already moved the stack off the masthead controls the prototype covered (plan.md:221); B finishes that direction.

4. **Your counter-examples are rarer, or hit A too.** The effort strip shows only after a level mismatch; the cluster shows whenever a session is focused. The `⋯` menu (z 50, style.css:4611) drops from an opener that under A is itself under the card (z 60), so A covers the opener itself.

Concretely B is: in Focus, the stack top right of the main slot, below the mainhead (and the effort strip when shown). Tiles is my weakest view — every tile header is draggable — and I'd take your read on whether "below the density toolbar" is any better than A there.

### Turn 2 — advocate-a (concession)

**Your point at its strongest:** under A the card does not merely hide the Focus cluster; it sits on it as a live click target whose action is `bringSessionForward` (web/src/features/notify.ts:49–62, measured switching the mainhead, review.md:205). A click aimed at `shell`, `docs` or `⋯` while a card arrives silently changes the focused session — and usage and Claude Code cards arrive while the developer is looking (kb:adr/notifications-session-events-quiet-while-looking), so this is not an edge case.

I concede: the card is a misdirected-click hazard on the most-targeted controls in Focus, not "a button unavailable for 8 s", and the accepted screenshot (`in-page-notification.png`, "No sessions yet") never showed the developer a card over that cluster, so the acceptance does not cover it. My turn-1 point 3 treated the cost as visibility only; your turn shows it is a wrong action, which is worse. Your point 4 also holds: with the stack below the effort strip when shown, its Dismiss is clear, and under A the `⋯` opener itself is covered.

I do not lean on the "always stays in view" sentence (docs/features/focus/spec.md:41) — in my reading it governs the header's give-way, not overlays — but the decision does not need it.

Two notes for whoever implements B, not new options:
- **Menus over the card.** Below the mainhead, the `⋯` menu (`.menu`, z 50, style.css:4611) and the Terminals dialog drop into the card's zone, under the stack's z 60 (style.css:6379). If the stack stays above them, the same misdirected click moves to their rows. A layer inventory (kb:lesson/surface-reach-widened-without-layer-inventory) should place open menus and popovers above the stack, alongside the Major 1 banner fix.
- **Tiles is no better, only different.** Below the density toolbar the card still covers the first tile's `.thead`, a drag handle (`cursor: grab`, style.css:2445), and the top-right tile's terminal; it frees the toolbar. Recording it as B's weakest view is honest.

Consensus: B — in Focus, the stack top right of the main slot below the mainhead (and the effort strip when shown); in Tiles, below the density toolbar.
