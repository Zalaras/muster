---
id: notifications-card-stack-below-the-view-header
type: decision
status: accepted
date: 2026-12-01
summary: The in-page card stack sits top right below the view's own header, never over its controls; open menus and the banner paint above it.
features: [notifications, focus, tiles]
tags: [ux, consensus]
files: []
tests: []
refs: [plan:notifications, plans/notifications/decisions/card-stack-placement/decision.md]
supersedes: []
---
**Context.** The plan placed the in-page stack top right below the masthead. Review cycle 1 measured the card over the Focus mainhead's action cluster (`claude | shell | ▾ | docs`, `⋯`) and, in Tiles, over the density toolbar. A card is a live click target that brings its session forward, so a click aimed at the cluster as a card arrives changes the focused session.

**Options.** A: keep the plan's placement (a dismissible 48px card for ≤ 8 s). B: move the stack where it covers no control.

**Decision.** B. In Focus the stack sits top right of the main slot, below the mainhead and below the effort strip when it shows; in Tiles, below the density toolbar. Open menus and popovers (`⋯`, Terminals) and the daemon-down banner paint above the stack.

**Consequences.** The most-used Focus controls are never under a card. Tiles remains the weakest view: the card can still cover the first tile's header (a drag handle) and the top-right tile's terminal for its 8 s.
