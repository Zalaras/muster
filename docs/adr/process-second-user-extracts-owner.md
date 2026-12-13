---
id: process-second-user-extracts-owner
type: decision
status: accepted
date: 2026-12-13
summary: Code may stay in its first feature's folder until a second feature uses it; the work adding that user extracts it to its own folder, one entry point.
features: []
tags: [pipeline, user-decision]
files: [docs/conventions.md, .claude/skills/plan-work/SKILL.md, .claude/skills/fix/SKILL.md, .claude/skills/fix-batch/SKILL.md, .claude/agents/review-maintainability.md, .claude/agents/daemon-impl.md, .claude/agents/web-impl.md]
tests: []
refs: [kb:adr/process-every-note-gets-a-disposition, plan:session-notes]
supersedes: []
---
**Context.** The markdown renderer was built for the docs reader in `web/src/reader/`. Frontmatter
and mermaid diagrams were added later, each split into a pure half in `reader/` and a DOM half in
`render/`, because § Composition roots splits code by layer, not by capability. Session notes
(83b3c756) then became the second user: `render/notes.ts` imports `reader/markdown` and chains
parse → frontmatter → diagrams itself, beside the reader's own chain in `features/reader.ts` and
`render/reader.ts`. The two chains have already drifted (link targets, diagram pass handling) and
any new body step has to be added twice. The session-notes maintainability reviewer saw it in
cycle 1 as a `[note]`, and no rule asked anyone to act.

**Options.** (A) Leave placement to each plan. (B) Extract at the second user, and have plans,
`/fix` research and the maintainability reviewer check for it. (C) Put every potentially shared
capability in its own folder from the start.

**Decision.** B, the developer's choice. The work that adds a second user moves the capability to
`web/src/<capability>/` or `internal/<capability>/` with one entry point both call, pure and DOM
halves side by side; `render/` and `features/` remain one feature's own UI. `/plan-work` puts the
extraction in the plan; `/fix` research names it; the maintainability reviewer files a missing
extraction as a Minor tagged to the impl agent, and copies that already disagree as question 1's
Major. C was rejected as guessing reuse before it exists.

**Consequences.** A plan that reuses another feature's code grows by the extraction. A Minor, not
a Major, so a missing extraction costs a fix wave, not a review cycle
(kb:adr/process-minors-verified-not-re-reviewed). Existing cases are backlog, not retrofitted by
this record.
