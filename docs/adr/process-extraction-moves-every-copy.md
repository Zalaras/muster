---
id: process-extraction-moves-every-copy
type: decision
status: accepted
date: 2026-12-13
summary: The change that creates a shared owner moves every existing copy onto it; a change touching code that hand-rolls an existing owner moves that code too.
features: []
tags: [pipeline, user-decision]
files: [docs/conventions.md, .claude/skills/plan-work/SKILL.md, .claude/skills/fix/SKILL.md, .claude/agents/review-maintainability.md]
tests: []
refs: [kb:adr/process-second-user-extracts-owner]
supersedes: []
---
**Context.** The isolation audit (`plans/_audit/isolation-2026-12/report.md`) found two causes of
duplicated capabilities. One, a second user borrowing instead of extracting, is
kb:adr/process-second-user-extracts-owner. The other: a helper was extracted later and older copies
were left. `render/hovertip.ts` was extracted (0e547a30) while the rail card's tip module (cardtip, since moved onto it) kept its own
timer and refresh, which now differ; `render/popover.ts` was extracted (fc7599f4) while the restart
panel kept hand-rolled dismissal, which does not close on scroll or resize.

**Options.** (A) Leave old copies to later cleanups. (B) The extracting change moves every copy,
and the maintainability reviewer looks for left-behind and hand-rolled copies.

**Decision.** B, the developer's choice. The change that creates a shared owner `rg`s for every
existing copy and moves each onto it; a change editing code that hand-rolls an existing owner moves
it. `/plan-work` and `/fix` research list the copies; the maintainability reviewer files a copy left
behind, or a hand-rolled one in a touched file, as a Minor for the impl agent.

**Consequences.** An extraction grows by its migrations, and a small fix in a file with a
hand-rolled copy grows by one move. Existing copies found by the audit are backlog until worked.
