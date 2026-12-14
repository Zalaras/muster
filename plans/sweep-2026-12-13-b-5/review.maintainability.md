# Maintainability review: sweep-2026-12-13-b-5

**Plan**: sweep-2026-12-13-b-5
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 27439 words (budget 30000)
**Scope**: 18 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (16 TypeScript, 2 CLAUDE.md); `web/index.html` read alongside because the glyph move edits it

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/connection/words.ts (new) | confirm/dialog.ts, popout/link.ts (small capability folders), render/banner.ts | yes (leaf constants, folder per Q2) | none | pass |
| web/src/features/connection.ts | connectionhealth.ts, updaterestart.ts, render/banner.ts | n/a (edit) | none | pass |
| web/src/features/connectionhealth.ts | connection.ts, connectionrestore.ts | n/a (edit) | none | pass |
| web/src/features/diffbutton.ts | diff.ts, diffviewer.ts, diffplace.ts | yes (plural line) | none | pass |
| web/src/features/notes.ts | focus.ts (surface segment placed with `.prepend` on `#mainhead .acts`), notesview.ts | yes | none | pass |
| web/src/features/notesview.ts | notes.ts, notesedit.ts | yes | none | pass |
| web/src/features/restartnotice.ts | restartplan.ts, restart.ts | yes (plural line) | none | pass |
| web/src/features/restartplan.ts | restartnotice.ts | yes (plural line) | none | pass |
| web/src/features/updateview.ts | updaterestart.ts | yes (plural line) | none | pass |
| web/src/reader/notice.ts | find.ts, freshness.ts, paths.ts | yes (`LOST_TEXT`) | none | pass |
| web/src/render/CLAUDE.md | — | n/a | word budget, fixed in Fix Attempt 1 | pass |
| web/src/render/diffcomment.ts | diffchrome.ts, diffrows.ts | n/a (edit) | none | pass |
| web/src/render/notesglyph.ts (new) | surfaceseg.ts, notes.ts, readerstructure.ts (SVG_NS), tiles.ts | yes | none | Minor 1 |
| web/src/render/tiles.ts | surfaceseg.ts, sessions.ts, notes.ts | yes | none | pass |
| web/src/sessions/CLAUDE.md | — | n/a | none | pass |
| web/src/sessions/card.ts | format.ts, sections.ts | yes | filelen 520 (pre-existing, shortened here), reason holds | pass, note |
| web/src/sessions/format.ts | card.ts, cache.ts, usage.ts, context.ts | yes | none | pass |
| web/src/sessions/sections.ts | card.ts, format.ts | yes | none | pass |

Reuse checks run (each pasted result summarised where it is used below):

- `rg -n 'musterd unreachable|connecting…|reconnecting…' web/src web/index.html -g '!*.test.ts'` →
  only `src/connection/words.ts:1-3` plus two comments (`reader/notice.ts:16`, `features/reader.ts:578`). Every copy moved.
- `rg -n '(===|!==|==|>|<) ?1\b' web/src -g '!*.test.ts'` → only `sessions/format.ts:116` (the new
  owner) and three non-wording comparisons (`protocol/terminals.ts:28,40`, `features/launchcrumbs.ts:14`). Every
  one-vs-many branch moved; the old private `plural` in `diffbutton.ts` is gone.
- `rg -n '"ng\b|\.ng\b|note-glyph|ng has' web/src web/index.html -g '!*.test.ts'` → the owner
  (`render/notesglyph.ts:6,14`), the click guard (`features/notes.ts:189`), the symbol
  (`index.html:32`) and the rail marker's icon (`index.html:573`) — see Minor 1.

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[web-impl]** The new note-glyph owner leaves the rail card's copy of the same icon markup in
   the template. `web/src/render/notesglyph.ts:10-15` builds
   `<svg aria-hidden="true" focusable="false"><use href="#note-glyph"/></svg>`, and
   `web/index.html:573` still hand-writes the same element inside the rail card's `.mk` marker
   (`<span class="mk" …><svg aria-hidden="true" focusable="false"><use href="#note-glyph"/></svg>…`).
   The rail marker's presence rule (`render/notes.ts:46` `applyNoteMarker`, `marker.hidden = note === null`)
   also lives in a different render module from the new glyph's class rule (`render/notesglyph.ts:5`).
   The `design:` line's own grep includes `#note-glyph`, so it found `index.html:573`, but the line
   says "all replaced" and gives no reason for leaving this copy. Cites `docs/conventions.md`
   § Design, "An extraction moves every copy". A fix must make one of these true: (a) the rail
   marker's icon comes from the same owner (for example, an icon builder that `buildNoteGlyph`
   also uses); or (b) the `design:` line says why the rail marker is a separate control (a
   non-interactive peek marker, not the glyph button) whose icon stays in the template.
   id: web/src/render/notesglyph.ts:buildNoteGlyph:rail-marker-icon-copy-left | confidence: 60

### Notes

1. **[note]** `noteGlyphClass` now lives in `render/` and is called with raw `session.note`
   (`render/tiles.ts:113`). The old rule was `glyphClass` in the pure `tileChromeModel`
   (`sessions/card.ts`), next to the tile's own `className` rule (`sessions/card.ts:285`). This
   change is acceptable because the sibling `render/notes.ts:46` `applyNoteMarker` already
   derives the rail marker from raw `note` in `render/`, and the `design:` line explains the
   placement. The stated reason ("so `sessions/` imports nothing from `render/`") is weaker than
   it reads, though: a pure rule in `sessions/` would have needed no such import, because
   `render/` → `sessions/` is the normal direction (`render/mainhead.ts:3`, `render/dead.ts:17`).
2. **[note]** `plural`/`countOf` go into `sessions/format.ts`, which kb assigns to the `rail`
   feature. New users are `features/diffbutton.ts` (diff) and `features/restartplan.ts`,
   `restartnotice.ts` and `updateview.ts` (update). Outside the delta: `format.ts` was already the
   shared formatter home. `features/issue.ts:17`, `reader/freshness.ts:5`,
   `features/notifycopy.ts:3` and `render/launchpast.ts:10` import it, and the web-components
   diagram describes `sessions/` as holding "formatters". So no extraction is asked for here. If
   the run ever moves shared formatters out of the rail-owned folder, these two functions move
   with them.
3. **[note]** Outside the delta: connection wording now has two homes. One is the new
   `web/src/connection/words.ts`. The other is `render/banner.ts:16` `DAEMON_ABSENCE_CLAUSE`
   (the banner's daemon-down clause, used by `features/connection.ts:16` and
   `features/updaterestart.ts:47`). The banner clause is already single-owned and nothing
   disagrees, so this is only a candidate for the run to propose moving beside the other words.
4. **[note]** Diagram for doc-reconcile: the new `web/src/connection/` folder is a module that
   `kb:diagram/web-components` does not draw. Its incoming edges from `reader/`, `render/` and
   `features/` are also undrawn. The implementer flagged this in Decisions.
5. **[note]** Size: `web/src/sessions/card.ts` 520 lines (filelen). The file was already over
   500 before this change, and the change shortened it (`glyphClass` removed, `backgroundTaskCount`
   on `countOf`). The reason given in Decisions holds. The gates' TypeScript `dupl` pass did not
   run (`21-size.log`: "jscpd missing — TypeScript dupl skipped"), so duplication was checked
   only by the greps above.
