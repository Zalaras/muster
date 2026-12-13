# Web Implementation: sweep-2026-12-13-b-4

**Plan**: sweep-2026-12-13-b-4
**Mode**: initial
**Pack**: kb: pack 31171 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/src/render/hovertip.ts` | edited | refresh closes on null model or anchor gone, else re-places; `attachHover` takes an optional close region |
| `web/src/render/cardtip.ts` | deleted | the timer tip is now the owner |
| `web/src/render/sessions.ts` | edited | timer attaches via `attachHover(timer, model, card)`; exports `buildCardTipPanel` (`.cardtip`, `role="tooltip"`) |
| `web/src/features/rail.ts` | edited | `createHoverTip(buildCardTipPanel)`; render pass also refreshes the group popover |
| `web/src/render/grouppopover.ts` | edited | exposes `refresh` |
| `web/src/render/CLAUDE.md` | edited | Owns line drops `cardtip.ts` |
| `web/src/shortcuts.ts` | edited | pure `chordLabel(actionType)` from the binding table |
| `web/src/render/chords.ts` | created | `fillChords` fills `[data-chord]` spans |
| `web/src/features/shortcuts.ts` | edited | calls `fillChords` once at start |
| `web/src/features/groupscopy.ts`, `groups.ts` | edited | hand-typed constant gone; hint is `chordLabel("new-group")` |
| `web/src/render/crumbs.ts`, `features/launch.ts` | edited | kbd text is a parameter; launch passes `chordLabel("launch-parent-dir")` |
| `web/index.html` | edited | three chords become `data-chord="new-session"` spans |

## Decisions

design: the owner's close region is the optional third `attachHover` argument; with one, anchor leave only cancels a pending open, region leave/press closes, and re-entering an open anchor keeps it. No timer/note/group names in the owner. Precedent: the former `cardtip.ts` rules, merged.
design: `fillChords` lives in `render/chords.ts` taking the label function as a parameter, so `render/` imports nothing from `shortcuts.ts` (same direction as `renderCrumbs`); `chordLabel` takes a plain string and returns "" for an unbound action so the page's `data-chord` values need no cast.
design: the timer tip's panel builder sits in `render/sessions.ts` beside the attach site (as `notes.ts` does for the marker); no new module.
doc-delta: new file `web/src/render/chords.ts` needs a glob in the shortcuts (or rail) spec `web:` list, and `web/src/render/cardtip*.ts` must leave `docs/features/rail/spec.md` (check-kb currently reports both; records are the orchestrator's). → delta: none — both are `web:` list entries in spec frontmatter, done by the orchestrator (shortcuts gains `web/src/render/chords*.ts`, rail drops the deleted module); no document sentence changes
size: `web/src/features/groups.ts` (533) and `web/src/features/launch.ts` (890) were over 500 before this change (532, 884) and stay one module each on purpose: each is one dialog/section controller whose helpers share its closure state (launch: the picker, form and submit of one dialog; groups: the group menu, rename and drag wiring), so a split would only pass that state through parameters. This change added 1 and 6 lines.

## Handoff

**Build status**: `npx tsc --noEmit` and `npm run build` exit 0; lint clean; vitest 3641 passed.
**E2E smoke**: no spec authored. Render specs (groups, notes, usage, card-location, tiles-groups, shortcuts): 233 passed (1.1m).
`make check-kb` fails only on the two spec-glob records above (orchestrator's Records step). Test files needing changes: None.

## Fix Attempt 1 (review cycle 1)

**Failures addressed**: Browser Major 1 (chord spaces lost in `#main-empty`/`#tiles-empty`); Maintainability Minors 1-3.
**Changes made**:
- `web/index.html`: both empty lines wrap the whole sentence in one `<span>`, so the placeholder's flex row has one item and the spaces around the chord stay inline. These two are the only `data-chord` uses inside `.placeholder`. Measured in Chromium with the `.placeholder` rules: width of the space before the chord was 0 px with the chord as a bare flex child, 7.83 px with the sentence wrapped.
- `web/src/render/sessions.ts`, `features/rail.ts`: `createTimerTip()` returns a narrow `TimerTip { attach(timer, card), refresh, close }` owning its model (the timer's `aria-description`) and close region (the card), as `createNoteMarkerHover` and `createGroupPopover` do; `CardOptions.timerTip` replaces `cardTip`; `buildTimerTipPanel` is no longer exported. Names avoid the W3-banned spellings.
- `web/src/render/hovertip.ts`: `close()` calls `cancelPending()`, the only place the pending timer is cleared.
**Decisions**: design: the timer tip now follows `render/notes.ts` fully (wrapper plus builder beside the attach site). size: reasons for `groups.ts` and `launch.ts` stated in Decisions above.
**Gates**: tsc, lint, build exit 0; vitest 3644 passed; render specs usage/shortcuts/groups/notes/card-location 199 passed; W3 and W4 hold. No module added or renamed.
