---
id: notes-panel-opens-from-tile-glyph
type: decision
status: accepted
date: 2026-12-04
summary: A tile's note glyph opens the Focus note panel itself, anchored under that glyph; in Tiles the active tile's session is the one whose popped-out panel shows.
features: [notes, tiles]
tags: [ux, user-decision]
files: [web/src/features/notes.ts, web/src/render/tiles.ts]
tests: []
refs: [plan:grouped-tile-view, kb:adr/notes-popout-per-session-anywhere-in-window, kb:adr/notes-glyph-before-title-marker-on-repo-line]
supersedes: []
---
**Context.** Tiles had only a read-only note marker, and a popped-out panel was hidden in Tiles. The prototype tried an in-tile note drawer (rounds 2–4) and the developer rejected it in round 5 for reinventing the Focus note.

**Options.** (A) An in-tile drawer. (B) The one Focus note panel, opened from a glyph in the tile header.

**Decision.** B. Same rendering, editing, two-step Escape, Pop out and Open in window; the glyph again closes it, another tile's glyph moves it. In Tiles the active tile plays the focused session's part for which popped-out panel shows. This replaces the "hidden in Tiles" clause of kb:adr/notes-popout-per-session-anywhere-in-window and the tile-marker clause of kb:adr/notes-glyph-before-title-marker-on-repo-line.

**Consequences.** The tile header's note marker before the context readout is gone; the glyph leads the title as in Focus.
