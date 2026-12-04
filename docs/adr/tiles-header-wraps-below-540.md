---
id: tiles-header-wraps-below-540
type: decision
status: accepted
date: 2026-12-04
summary: A tile header narrower than 540 px wraps its switch, maximise and menu to a second line; the title gives way after the repo readout.
features: [tiles]
tags: [ux]
files: [web/src/style.css]
tests: [web/render/tiles-groups.spec.ts]
refs: [plan:grouped-tile-view, kb:adr/surfaces-switch-in-tile-header]
supersedes: []
---
**Context.** The two-line tile header's first line holds the state dot, note glyph, title, readout, timer and the switch, ⤢ and ⋯ cluster. At 3×2 on a 1280 px window it overflowed the tile, and review cycle 1 measured titles squeezed to a few characters while the repo readout kept its width.

**Options.** (A) Hide parts of the header when narrow. (B) Floor the title at 6rem and the readout at 8ch, let the readout shrink first, and wrap the cluster to a second line below a header width of 540 px.

**Decision.** B. Nothing is hidden; the cluster always stays inside the tile. 540 px is the width at which the floors plus the cluster still fit on one line (a 508 px header overflowed by 20 px at 460).

**Consequences.** A 3×2 tile on a 1280 or 1600 px window has a two-line header and the terminal correspondingly shorter.
