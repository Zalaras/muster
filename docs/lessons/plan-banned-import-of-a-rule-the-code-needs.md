---
id: plan-banned-import-of-a-rule-the-code-needs
type: lesson
status: active
date: 2026-12-01
summary: A plan banned importing a package whose rule the new code needed and named no shared home; the rule was copied and review returned two Majors.
features: []
tags: [pipeline]
roles: [retro]
files: []
tests: []
refs: [plan:cli-wrapper, plans/cli-wrapper/review.cycle1.md]
---
**What happened.** The cli-wrapper plan's check D19 forbade `internal/cli` from importing
`internal/server`, while its Implementation Notes pointed the client at the cookie name rule in
`internal/server/auth.go` and at `tokens.json`, whose shape lived in `cmd/musterd`. The plan named
no shared home for either. The implementer restated both in the client and recorded the import ban
as the reason. Review cycle 1 returned two maintainability Majors: one concept, two owners.

**Cost.** A fix wave, a second gates run and a second review cycle: about 60 of the run's 185
minutes. The fix was a small shared package, `internal/clientauth`, that either side may import.

**Lesson.** When a plan forbids importing package X and the new code needs a rule or shape that X
defines, the plan names the shared home for it in Affected Files. An import ban with a hint
pointing across it reads to the implementer as permission to copy.
