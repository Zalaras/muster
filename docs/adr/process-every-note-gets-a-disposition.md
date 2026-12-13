---
id: process-every-note-gets-a-disposition
type: decision
status: accepted
date: 2026-12-13
summary: At the end of an /orchestrate run or a /fix batch, every review [note] from every cycle is proposed, resolved or given a no-action reason; repeats are merged.
features: []
tags: [pipeline, user-decision]
files: [.claude/skills/orchestrate/SKILL.md, .claude/skills/orchestrate/review-scale.md, .claude/skills/fix-batch/SKILL.md]
tests: []
refs: [kb:adr/process-backlog-entries-are-the-users-to-file, kb:adr/process-land-decides-proposed-backlog, kb:adr/process-second-user-extracts-owner, plan:session-notes]
supersedes: []
---
**Context.** A `[note]` is a reviewer's observation with no change requested. `/orchestrate`
Completion printed the final `review.md`'s notes and sent "one worth keeping" to
`proposed-backlog.md` at the orchestrator's discretion; `/fix-batch` had no note step at all. The
session-notes maintainability reviewer's cycle-1 note that the reader and notes assemble the
markdown renderer separately ("nothing makes the two compositions agree") was not repeated in
later cycles, so it never reached the final `review.md`, the summary or the developer.

**Options.** (A) Keep discretion. (B) File every note to `TODO.md`. (C) Give every note, from
every cycle, one disposition: proposed, resolved or no action with a reason.

**Decision.** C, the developer's choice. Both `/orchestrate` (Completion step 3) and `/fix-batch`
(§ 7) read every `review*.md`, archived cycles included, merge repeats, and record a disposition
for each; a note naming two places that must agree, or a duplicate, defaults to proposed. B was
rejected: filing stays the developer's (kb:adr/process-backlog-entries-are-the-users-to-file),
and `/land` already puts proposals to them (kb:adr/process-land-decides-proposed-backlog).

**Consequences.** Runs produce 2–14 notes; after repeats and resolved ones, `/land` sees a few more
one-line proposals per run. No note leaves a run without a recorded outcome.
