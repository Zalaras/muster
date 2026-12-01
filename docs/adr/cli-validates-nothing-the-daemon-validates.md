---
id: cli-validates-nothing-the-daemon-validates
type: decision
status: accepted
date: 2026-12-01
summary: The client rejects only what it cannot shape into a request; every value rule stays in the daemon, whose message is what the user sees.
features: [cli]
tags: [ux]
files: []
tests: []
refs: [plan:cli-wrapper]
supersedes: []
---
**Context.** Each route already validates its input and answers with a message written for the
user. A client that checked the same values first would hold a second copy of every rule.

**Options.** (A) Validate in the client for faster, friendlier errors. (B) Send what was typed and
print the daemon's answer.

**Decision.** B. The client refuses a missing or surplus argument, an id that is not a number and
an on-or-off word that is neither. Everything else goes to the daemon unchanged.

**Consequences.** A rule changes in one place. The launch command requires a model and a starting
mode because the route does; it holds no defaults of its own, and the dashboard's pre-fill logic
is not copied. A relative launch directory is made absolute before sending, since only the client
knows what it is relative to.
