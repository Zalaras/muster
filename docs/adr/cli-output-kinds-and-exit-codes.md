---
id: cli-output-kinds-and-exit-codes
type: decision
status: accepted
date: 2026-12-01
summary: Client output is id-first lines, raw text, the daemon's JSON, a bare new id, or nothing; a json flag always gives the daemon's body; exit codes 0 to 3.
features: [cli]
tags: [ux, user-decision]
files: []
tests: []
refs: [plan:cli-wrapper]
supersedes: []
---
**Context.** A person reads the client's output and a shell script cuts it up. Both need to know
what a command prints and how it reports failure without reading the code.

**Options.** (A) A hand-designed layout per command. (B) A small closed set of output kinds, with
one flag that always yields the daemon's own response body.

**Decision.** B. A list prints one item per line with its id first and fields tab-separated. A
text read prints the raw text. A nested answer prints as JSON. A create prints the new id alone.
Any other write prints nothing. Exit 0 is success, 1 a request the daemon refused or a batch with
failures, 2 a usage mistake, 3 a daemon that could not be reached.

**Consequences.** Output can be cut with standard tools, and a script tells "refused" from "not
running" by the exit code. A refusal prints the daemon's own message, never a rewording. An
answer that is not the error envelope prints the status and a hint that the running daemon may be
a different version, which happens after an update applied without a restart.
