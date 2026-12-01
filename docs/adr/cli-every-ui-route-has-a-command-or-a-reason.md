---
id: cli-every-ui-route-has-a-command-or-a-reason
type: decision
status: accepted
date: 2026-12-01
summary: Every route the daemon mounts for the dashboard has a client command or a listed reason it has none, and a test fails when a new route has neither.
features: [cli]
tags: [testing, user-decision]
files: []
tests: []
refs: [plan:cli-wrapper]
supersedes: []
---
**Context.** The client is meant to cover everything the dashboard can do. Routes are added by
feature work that has no reason to think of the client, so coverage would drift silently.

**Options.** (A) Cover today's routes and rely on review to keep up. (B) Hold coverage with a
test: each mounted route outside ingest and the static dashboard must appear in the command
table or in a left-out list that gives its reason.

**Decision.** B, the developer's choice.

**Consequences.** Adding a daemon route now means adding a command or a left-out entry in the
same change. The left-out list starts with the cookie exchange, the folder browser, the
dropped-file locator, the state stream and the two terminal sockets. The terminal sockets are
held, not rejected: attaching a live terminal from a shell is a later piece of work.
