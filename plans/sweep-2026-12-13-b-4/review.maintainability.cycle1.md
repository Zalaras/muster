# Maintainability review: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 22529 words (budget 30000)
**Scope**: 13 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (`web/index.html` opened alongside for the `data-chord` spans)

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/render/hovertip.ts | grouppopover.ts, notes.ts, anchored.ts, popover.ts | yes (close region) | none | Minor 2 |
| web/src/render/cardtip.ts (deleted) | hovertip.ts, notes.ts, grouppopover.ts | yes (owner merged) | none | pass — `rg "mouseenter\|POPOVER_DELAY_MS\|setTimeout\(.*show"` over `web/src` now hits `hovertip.ts` only |
| web/src/render/sessions.ts | notes.ts, grouppopover.ts, hovertip.ts | yes (builder beside attach site) | none (428 lines) | Minor 1 |
| web/src/features/rail.ts | groups.ts, focus.ts | covered by the sessions.ts line | none | Minor 1 |
| web/src/render/grouppopover.ts | notes.ts, hovertip.ts | none needed (exposes the owner's `refresh`) | none | pass |
| web/src/render/CLAUDE.md | — | n/a | n/a | note 2 |
| web/src/shortcuts.ts | features/shortcuts.ts, features/launch.ts | yes (`chordLabel` takes a string) | none | note 1 |
| web/src/render/chords.ts (new) | crumbs.ts, options.ts, warmth.ts | yes (label function as parameter) | none | pass |
| web/src/features/shortcuts.ts | launch.ts, views.ts, focus.ts | yes | none | pass |
| web/src/features/groupscopy.ts | groups.ts, groupsdialogs.ts | yes | none | pass |
| web/src/features/groups.ts | groupscopy.ts, groupsselect.ts | yes | filelen 533 (main 532), no reason | Minor 3 |
| web/src/render/crumbs.ts | launch.ts, chords.ts | yes (kbd text a parameter) | none | pass |
| web/src/features/launch.ts | launchcrumbs.ts, launchgroup.ts | yes | filelen 890 (main 884), no reason | Minor 3 |

Reuse check for the new chord helpers (question 8, reverse): `rg -n "[⌘⌥⌃⇧]" web/src web/index.html --glob '!*.test.ts'` outside comments now hits only `web/src/shortcuts.ts:112-115` (the label builder itself) and `web/src/terminal/links.ts:54` (`⌘-click to open …`, a modifier-click hint, not a bound chord). Every displayed chord — the three `index.html` spans, the rail menu hint, the crumbs kbd — now reads the binding table. No copy left behind.

## Issues

### Critical

### Major

### Minor
1. **[web-impl]** The rail card's timer tip is shaped unlike its two siblings beside it. `web/src/features/rail.ts:65-66` builds the note hover through `createNoteMarkerHover(...)` (`render/notes.ts:68`, narrow `NoteMarkerHover` with `attach(marker, id)`) and, on the line above, the timer tip as a bare `createHoverTip(buildCardTipPanel)`. `web/src/render/sessions.ts:48-49` likewise gives `noteHover?: NoteMarkerHover` beside `cardTip?: HoverTip<string>` (the owner's raw interface, exposing `show`/`attachHover`/`refresh`/`close`). At `sessions.ts:281-282` the note marker attaches with `noteHover?.attach(marker, session.id)`, while the timer tip's model (`timer.getAttribute("aria-description") ?? ""`) and its close region (`card`) are written out at the call site. `render/grouppopover.ts:76` (`createGroupPopover`) wraps the owner the same way `notes.ts` does. The design line gives `notes.ts` as its precedent, but `notes.ts` wraps the controller as well as keeping the builder nearby, so the stated reason does not cover this divergence (`docs/conventions.md` § Design, "Match the siblings"). A fix must make one of these true: the timer tip is built by one named create function that returns a narrow interface owning its model and region, as the note and group tips are, so `CardOptions` and `rail.ts` stop handling `HoverTip<string>` directly; or the `design:` line gives a reason for the difference that the code supports.
   id: web/src/render/sessions.ts:cardTip:raw owner unlike siblings | confidence: 75
2. **[web-impl]** `web/src/render/hovertip.ts:30-31` (inside `close()`) and `:66-67` (the new `cancelPending()`) are the same two lines, `if (timer !== null) clearTimeout(timer); timer = null;`. The change added the helper but left the first copy in place (`docs/conventions.md` § Design, "An extraction moves every copy"). A fix must make `cancelPending` the only place the pending timer is cleared.
   id: web/src/render/hovertip.ts:cancelPending:duplicated timer cancel | confidence: 92
3. **[web-impl]** Two files this branch touches are over the file-length threshold, and Decisions gives no reason for either. The gates' `21-size.log` shows `WARN web/src/features/groups.ts:1: file is 533 lines (threshold 500)` and `WARN web/src/features/launch.ts:1: file is 890 lines (threshold 500)`. Both were already over on `main` (532 and 884 lines). `web-implementation.md` § Decisions says only "No size warning added by this change", which reports a measurement and gives no reason (`docs/conventions.md` § Design, "Size is read, not obeyed": "Exceeding one is fine with a reason in Decisions"). A fix must make true: each file has a reason in Decisions that the code supports, or a real restructure. A split that only silences the warning does not count (kb:adr/process-size-linters-warn-never-fail).
   id: web/src/features/launch.ts:file:filelen without reason | confidence: 85

### Notes
1. **[note]** `chordLabel(actionType: string)` (`web/src/shortcuts.ts:108`) accepts any string and returns `""` when nothing matches. The design line gives the reason: the page's `data-chord` values need no cast. That reason covers `fillChords` only. The two TypeScript call sites, `features/groups.ts:379` (`"new-group"`) and `features/launch.ts:379` (`"launch-parent-dir"`), could be typed against `ShortcutAction["type"]`. As written, renaming an action type would silently blank those labels and the compiler would not flag it. Also, `chordLabel("focus-nth")` returns the first digit binding (`⌥⌘1`).
2. **[note]** For review-work / doc-reconcile: the Owns line in `web/src/render/CLAUDE.md` correctly drops `cardtip.ts`, but it does not name the new `render/chords.ts`.
