---
id: cli-note-append-separated-by-blank-line
type: decision
status: accepted
date: 2026-12-08
summary: musterd session note -append separates the added text from the existing note with a blank line, so each append renders as its own markdown paragraph.
features: [cli, notes]
tags: [user-decision]
files: [internal/cli/**]
tests: []
refs: [plan:muster-plugin-harness, plans/muster-plugin-harness/decisions/note-append-separator/decision.md, kb:adr/cli-note-append-read-then-write]
supersedes: []
---
**Context.** kb:adr/cli-note-append-read-then-write put appended text "on a new line". Notes
render as markdown, which joins lines separated by a single newline, so three appends showed in
the panel and the pop-out as one run-on paragraph.

**Options.** (A) Separate each append with a blank line. (B) Keep the single newline.

**Decision.** A, the developer's choice in review cycle 1. The client adds `\n\n` after a note
that does not end in a newline, `\n` after one ending in exactly one, and nothing after one that
already ends in a blank line. With no note the appended text is the whole note.

**Consequences.** The raw note carries a blank line between appends; an agent reading it back
with `session note` sees paragraphs rather than lines.
