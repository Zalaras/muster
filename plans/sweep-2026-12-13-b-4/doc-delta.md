# Doc delta: sweep-2026-12-13-b-4

Seeded from plan.md § Doc Delta; the implementation log's one `doc-delta:` line names ownership
entries only and adds no sentence. The names below are the ones the implementation chose.

**groups** (`docs/features/groups/spec.md`) — becomes true: While open, the header popover follows
its header as the rail re-renders, shows its members' current states and closes when its header is
gone.

**shortcuts** (`docs/features/shortcuts/spec.md`) — becomes true: Every chord the dashboard shows —
the rail menu's New group hint, the launch dialog's heading and breadcrumb, the two empty-view
lines — is derived from the binding table (`chordLabel` in `web/src/shortcuts.ts`; the page's three
static chords are `data-chord` spans filled at start by `features/shortcuts.ts` through
`render/chords.ts`).

**No sentence changes** in the rail, notes or focus specs — check each against the tree: the rail
spec's timer-panel sentence (opens after 350 ms, follows the card, closes when the pointer leaves
or presses the card) stays true, now through `render/hovertip.ts` with the card as the close
region; the notes spec already says the marker's tip follows the cache timer's hover rules; the
focus spec's location panel sentence (rebuilt when its content changes, closed when there is no
session) stays true.

**diagram** (`docs/diagrams/web-components.md`, kb:diagram/web-components) — check against the
tree: `render/cardtip.ts` is deleted (the timer tip is `createTimerTip` in `render/sessions.ts`, a thin
wrapper over `createHoverTip` in `render/hovertip.ts` that owns its model and its card close
region, as `createNoteMarkerHover` and `createGroupPopover` do), and `render/chords.ts` is new.

**directory guide**: `web/src/render/CLAUDE.md`'s Owns line was edited by web-impl (no longer names
`cardtip.ts`); it does not name `chords.ts` — doc-reconcile decides whether it should.

**ownership** (done by the orchestrator before the gates): the rail spec's `web:` list drops
`web/src/render/cardtip*.ts`; the shortcuts spec's gains `web/src/render/chords*.ts`.

**wording forced by the dead-reference check** (done by the orchestrator): `docs/conventions.md`
§ Design and the Context of `docs/adr/process-extraction-moves-every-copy.md` named the deleted
module as their example of a copy left behind; both now name it in words, as history.

**From the review cycle** (after the fix waves; check against the tree): the two empty-view lines
in `web/index.html` wrap their whole sentence in one span, so the placeholder's flex row holds one
item and the spaces around the chord show; no spec sentence depends on it.

## Diagrams

kb:diagram/web-components: unchanged — compared its render/, features/ and shortcuts.ts boxes and edges against the tree; `cardtip.ts` and `chords.ts` are files inside `render/`, a module directory already drawn, and no edge was added or removed (features to shortcuts "chords" already exists).
