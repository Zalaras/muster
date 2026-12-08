---
id: cli-version-needs-no-daemon-so-has-no-routes
type: decision
status: accepted
date: 2026-12-08
summary: musterd version is the one client command with no daemon route; the command table allows an empty routes list for it.
features: [cli]
tags: []
files: [internal/cli/**]
tests: []
refs: [plan:muster-plugin-harness, plans/muster-plugin-harness/daemon-implementation.md]
supersedes: []
---
**Context.** Every client command until now called the daemon, and the command table's well-formedness test required each row to name at least one route. `musterd version` prints the binary's own version and must work with no daemon running.

**Options.** (A) Give `version` a route and ask the daemon. (B) Answer from the binary and let its row carry no routes.

**Decision.** B. The version Claude needs is the binary's, and asking a daemon would fail exactly when the client and daemon are the ones in doubt. The table test allows an empty `routes` for `version` only.

**Consequences.** A future daemon-free command needs the same allowance named in the test.
