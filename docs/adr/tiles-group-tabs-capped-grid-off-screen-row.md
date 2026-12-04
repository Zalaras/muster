---
id: tiles-group-tabs-capped-grid-off-screen-row
type: decision
status: accepted
date: 2026-12-04
summary: Tiles is a tab per group over a grid of that tab's live sessions capped at the tile limit, with every other session a title chip in a one-line off-screen row.
features: [tiles, groups]
tags: [ux, user-decision]
files: [web/src/features/tiles.ts, web/src/sessions/live.ts, web/src/render/tiles.ts]
tests: []
refs: [plan:grouped-tile-view, kb:adr/tiles-live-top-n-snapshot-rest, kb:adr/tiles-sticky-live-membership, plans/tiles-redesign/mockups/opt-c-group-workspaces.html]
supersedes: [tiles-live-top-n-snapshot-rest]
---
**Context.** Tiles showed the top N sessions by attention over a strip of snapshot cards and ignored groups, so running several sessions of one piece of work meant the grid filled with whatever was neediest anywhere. Three mockups were drawn and option C, group workspaces, was prototyped on 2026-12-01.

**Options.** (A) Keep the flat grid and add a group filter. (B) A stage plus a bench of cards. (C) A tab per group (plus All and Ungrouped), the tab's live sessions in a grid capped at the limit, the rest as chips; pagination of a tab's tiles was also tried and dropped for a cap plus swapping.

**Decision.** C. The strip of snapshot cards becomes a one-line `off-screen` row of chips (state dot and title), live first, ended dashed. On a tab's first visit in a page load the grid fills in attention order; after that only the developer changes it, per tab.

**Consequences.** The grid no longer follows attention across all sessions; the inbox (kb:adr/tiles-inbox-counts-needs-input-and-failed) carries "who needs me elsewhere". Membership becomes per tab, still client-only and per window (kb:adr/tiles-order-ephemeral-per-window).
