---
id: process-notes-are-pure-observations
type: decision
status: accepted
date: 2026-12-14
summary: A review [note] is a pure observation; a wanted change is a Minor — agent-tagged on changed code, [orchestrator] "outside the delta:" otherwise.
features: []
tags: [pipeline, user-decision]
files: [.claude/skills/orchestrate/review-scale.md, .claude/skills/orchestrate/SKILL.md, .claude/skills/fix-batch/SKILL.md, .claude/agents/review-work.md, .claude/agents/review-browser.md, .claude/agents/review-maintainability.md]
tests: []
refs: [kb:adr/process-minors-verified-not-re-reviewed, kb:adr/process-every-note-gets-a-disposition, plan:sweep-2026-12-13-b-2]
supersedes: []
---
**Context.** sweep-2026-12-13-b's seven batches surfaced 21 backlog proposals, most of them review notes. Several were on code the batch itself changed — a confirm wired unlike its siblings, a test hard-coding placement numbers, an untyped action name, connection wording outside its new owner — and should have been fixed in the run; reviewers filed them as notes ("no change requested") even under the rule that a misplaced capability is a Minor. Outside-the-delta findings were notes by rule (kb:adr/process-minors-verified-not-re-reviewed: "a finding on untouched code is a `[note]` unless Critical"), so a note meant both "nothing to do" and "do this later".

**Options.** (A) Keep notes as both. (B) A note is a pure observation; anything asking for a change is a Minor.

**Decision.** B, the developer's choice ("Notes should be for pure observations"). On code the branch changed, a wanted change is a Minor or higher tagged to the owning agent and fixed in the run. On code it did not change, it is a Minor tagged `[orchestrator]` beginning "outside the delta:", which Completion proposes for the backlog; it never opens a cycle, so the cycle bound of kb:adr/process-minors-verified-not-re-reviewed holds. This replaces that record's "`[note]` unless Critical" wording for untouched code; the rest of it stands.

**Consequences.** More in-run Minors, each costing a fix wave, not a cycle; fewer proposals at `/land`, and those that arrive are labelled as requests. A note's usual disposition is "no action".
