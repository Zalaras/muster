---
id: surfaces-switch-in-tile-header
type: decision
status: accepted
date: 2026-12-04
summary: The tile's claude | shell | ▾ | docs switch moves to the tile header, now two lines, back where the original spec put it.
features: [surfaces, tiles]
tags: [ux]
files: [web/src/render/tiles.ts, web/index.html]
tests: []
refs: [plan:grouped-tile-view, kb:adr/surfaces-shell-control-in-tile-footer]
supersedes: [surfaces-shell-control-in-tile-footer]
---
**Context.** The switch went to the footer because a header control truncated every title at the dense grid. The tile now has a two-line header (identity and controls; then model, group and state) and drops the footer action row.

**Options.** (A) Keep the switch in the footer. (B) Put it in the header beside ⤢ and ⋯, matching the Focus mainhead.

**Decision.** B, accepted in prototype round 2. The switch, ⤢ and ⋯ must stay inside the tile at both limits; the title gives way with its full text as hover.

**Consequences.** The footer holds only geometry, `live` and the diff chip.
