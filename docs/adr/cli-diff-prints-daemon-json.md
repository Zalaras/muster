---
id: cli-diff-prints-daemon-json
type: decision
status: accepted
date: 2026-12-01
summary: The client's diff commands print the daemon's JSON rather than a readable patch; rendering one waits for the agent work that will use the client.
features: [cli, diff]
tags: [ux, deferred, user-decision]
files: []
tests: []
refs: [plan:cli-wrapper]
supersedes: []
---
**Context.** The diff routes return structured JSON: files, hunks and lines for the viewer to
draw. A person at a shell would rather read a patch, but git already prints one.

**Options.** (A) Render the diff as patch text in the client. (B) Print the daemon's JSON.

**Decision.** B, the developer's choice for now.

**Consequences.** The diff commands are complete as wrappers and useful to a script. A comment is
written by passing the documented JSON body, and ticks by their keys, exactly as the routes take
them. A readable rendering is decided again when the agent work that reads diffs through the
client is planned.
