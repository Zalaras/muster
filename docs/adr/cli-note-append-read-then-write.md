---
id: cli-note-append-read-then-write
type: decision
status: accepted
date: 2026-12-08
summary: musterd session note -append is a client-side read then write of the whole note; there is no append endpoint.
features: [cli, notes]
tags: [user-decision]
files: []
tests: []
refs: [plan:muster-plugin-harness, kb:adr/launch-claude-uses-muster-through-per-launch-plugin]
supersedes: []
---
**Context.** The note can only be replaced whole; Claude adding a line had to read, edit and resend it.

**Options.** (A) A new append endpoint. (B) The client reads the note and writes it back with the text added.

**Decision.** B. The note is already last-write-wins between windows (kb:spec/notes), so a client read-then-write adds no new kind of race, and the protocol stays as it is. The text goes after the existing note, separated by a blank line (kb:adr/cli-note-append-separated-by-blank-line); with no note it is the whole note.

**Consequences.** An edit saved in the dashboard between the read and the write is overwritten, as two windows saving already do.
