---
id: focus-location-cap-carries-sub-pixel-headroom
type: decision
status: accepted
date: 2026-12-03
summary: The Focus header's measured location cap is written 0.75 px over the width it measured, not rounded up plus a pixel, so the 1 px blank-track limit holds.
features: [focus]
tags: [ux]
files: [web/src/render/mainhead.ts]
tests: [web/render/focus.spec.ts, web/render/card-location.spec.ts]
refs: [plan:directory-squash-1, plans/directory-squash-1/web-implementation.md, plans/directory-squash/research/e1.md, kb:adr/focus-header-readout-sized-by-text]
supersedes: []
---
**Context.** While the `↳` block is hidden, `fitMainheadMeta` caps the location readout at the repo block's measured width plus its separator room (`--loc-cap`). The cap was written with no tolerance: measured in headless Chromium it sat 0 to 0.0009 px over the text it holds, and a cap 0.05 px short ellipsizes a short folder and branch (`ple… / set…`) with hundreds of pixels of the row free — the symptom the developer saw in their own Chrome. The developer accepted giving the cap room to spare, with `Math.ceil(x) + 1` px as the example and "about 2 px" of extra blank as its cost.

**Options.** (A) `Math.ceil(x) + 1`: 1 to 2 px over the measured width. (B) A fixed headroom under 1 px added to the measured width.

**Decision.** B, at 0.75 px. The header's fit invariants allow `.loc` to be at most 1 px wider than its visible blocks and separators (`blankProblems` in `web/render/helpers/card-location.ts`), and A's 1 to 2 px breaks that limit; the implementer may not loosen a test. 0.75 px is about fifty times Blink's 1/64 px layout unit, the largest rounding the research found, and stays above the 0.5 px slack the plan requires and under the 1 px limit.

**Consequences.** Up to 0.75 px of blank follows the separator room, less than the developer accepted. `stackMeta` reuses the same value inside `min(var(--loc-floor), …)`. The shortfall in the developer's own Chrome was never measured; if it exceeds 0.75 px there the cut returns, and the answer is then the blank-track limit, not this constant.
