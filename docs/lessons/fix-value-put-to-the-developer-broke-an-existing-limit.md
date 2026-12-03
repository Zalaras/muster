---
id: fix-value-put-to-the-developer-broke-an-existing-limit
type: lesson
status: active
date: 2026-12-03
summary: Research put a 1 to 2 px rounding to the developer as the fix; an existing 1 px blank-track check forbade it, so the impl deviated and the plan was amended.
features: [focus]
tags: [pipeline]
roles: [retro]
files: [.claude/skills/fix/SKILL.md, web/render/helpers/card-location.ts, web/src/render/mainhead.ts]
tests: [web/render/card-location.spec.ts]
refs: [plan:directory-squash-1, plans/directory-squash-1/web-implementation.md, plans/directory-squash/research/e1.md, kb:adr/focus-location-cap-carries-sub-pixel-headroom]
---
**What happened.** Research for the squashed Focus header readout asked the developer to choose a
fix shape and recommended rounding the measured cap up (`Math.ceil(x) + 1`), stating its cost as
"about 2 px" of blank. The developer accepted it. The header's own fit check, `blankProblems`,
already refuses a readout more than 1 px wider than its content — in the helper the research named
for the Proof. The plan repeated the value and wrote "Existing tests this breaks: none". web-impl
found the conflict by running the render sweeps (14 red, by its log), shipped a fixed 0.75 px
instead, and the batch spent an extra render run, an ADR, a review Minor and a plan amendment on
it. No review cycle was lost, because both values sat inside what the developer had accepted.

**What would have caught it.** When research puts a concrete value or tolerance to the developer,
it greps the tests that measure the same property for their limits and states the fix inside
them, or asks which of the two moves. The batch's plan then fills "Existing tests this breaks"
from that grep, not from the research's silence.
