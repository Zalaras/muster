---
id: no-drift-option-still-differed-on-a-measured-row
type: lesson
status: active
date: 2026-12-14
summary: An option offered as "zero behaviour drift" still differed from today on one row the research measured; the stop's summary did not carry it.
features: []
tags: [pipeline]
roles: [retro]
files: [.claude/skills/fix/SKILL.md]
tests: []
refs: [plan:sweep-2026-12-13-b-6, plans/sweep-2026-12-13-b/research/e10.md]
---
**What happened.** e10's research offered `Under(dir, p) && p != dir` for the reader's confinement check as "zero drift in the security path", one sentence after noting that a reader directory of `/` would start matching; its own table held that row. The stop put the option to the developer as "keep the exact current rule". The answer took both the expression and the goal, which disagree for `/`. The batch followed the expression and reported the residue afterwards, so a serving rule moved on one input with the developer told after instead of asked before.

**The lesson.** An option offered as "no behaviour change" is put with every measured row on which it still differs from today — in the stop's summary, not only in the research file.
