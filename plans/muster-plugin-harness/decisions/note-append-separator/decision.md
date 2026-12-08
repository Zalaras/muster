# Decision: note-append-separator

**Reached by**: user decision (2026-12-08, review cycle 1, browser Decision 1)
**Outcome**: Option A — blank-line separator.

## Question

`musterd session note -append` puts a single `\n` before the appended text. Notes render as
markdown, so the focus note panel, the `/note.html` pop-out and the peek show the appended text
on the same line as the existing note (`first line second line third line`).

## Options (quoted from review.md, browser Decision 1)

- **Option A — blank-line separator**: `-append` inserts `\n\n` (one newline when the note already ends with one). Shows up as a new paragraph in the panel, pop-out and peek. Cost: the raw note gets blank lines between appends; a daemon-impl change plus D22/E7 expectations.
- **Option B — keep a single newline**: no change. The raw text is line-separated (good for an agent reading it back with `session note`), but a person reading the dashboard sees one run-on paragraph unless the appended text starts with markdown (a `- ` list item, a heading).

## Decision

A. The appended text is separated from an existing note by a blank line: `\n\n` after a note
that does not end in a newline, `\n` after one that ends in exactly one newline, nothing extra
after one that already ends in a blank line. With no note, the appended text is the whole note.

## What must be true

- Each `-append` shows as its own paragraph in the note panel, the pop-out and the peek.
- D22 (Go) and E7 (E2E) assert the blank-line separator, so a single-newline join fails them.

Recorded as kb:adr/cli-note-append-separated-by-blank-line.
