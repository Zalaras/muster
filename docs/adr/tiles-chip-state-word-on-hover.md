---
id: tiles-chip-state-word-on-hover
type: decision
status: accepted
date: 2026-12-04
summary: An off-screen chip's state dot carries its state word as hover text only, so the chip's accessible name stays its title.
features: [tiles]
tags: [ux]
files: [web/src/render/tilestabs.ts]
tests: [web/render/tiles-review.spec.ts]
refs: [plan:grouped-tile-view, kb:adr/tiles-group-tabs-capped-grid-off-screen-row]
supersedes: []
---
**Context.** Review cycle 1 found the chip's state dot carried meaning by colour alone, against the design system's rule that state colours never stand alone. The tab dots carry a `title` with the state word.

**Options.** (A) Visible or screen-reader text on the dot. (B) A `title` on the `aria-hidden` dot.

**Decision.** B. Text or an aria name on the dot joins the chip's accessible name (`idle tile-5`), and the chip is named and found by its title alone, as the plan's Testable UI row and the shortcut and note tests locate it.

**Consequences.** The state word shows on hover; a screen reader hears the chip's title, and the session's state stays on its rail card and tab dot.
