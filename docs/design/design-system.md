# Muster — design system

Chosen 2026-08-16: **direction A, "instrument"** (`docs/design/mockups/a-instrument.html`,
tiled view in `d-tiled.html`). B and C are kept as rejected alternatives, not live options.

This file is the concrete rule set the reviewers check UI work against — `review-work` the greppable token and markup rules, `review-browser` what §6 and §7 look like in the running app. Behaviour lives in
`docs/design/ux-flows.md`; `SPEC.md` stays authoritative for what the product does.

## 1. Tokens and themes

Rewritten 2026-09-02 (plan `new-ui-design-colors`, closes #3). Two layers:

1. **Semantic tokens** — the vocabulary below. A component rule may reference **only these
   names**. Never a hex, `rgb()`, `hsl()` or named colour in a component; if a needed colour
   isn't a token, add the token to *every* theme block first.
2. **Theme blocks** — one self-contained palette per theme, selected by
   `<html data-theme="…">`: `:root, :root[data-theme="instrument"]` (default), `[data-theme="dark"]`,
   `[data-theme="light"]`. **Adding a theme is adding one block** (plus its name in
   `web/src/theme.ts`'s registry) — never a component edit. Font stacks sit on a bare
   `:root`; they don't vary by theme.

The values live in the reference renders (`mockups/a-instrument.html`, `d-tiled.html` —
each has a theme switcher) and are transcribed verbatim into `web/src/style.css`. This file
defines the **roles**; it does not repeat the numbers.

| Token | Role |
|---|---|
| `--bg` | app background |
| `--bg-raised` | masthead, rail, tile chrome, dialogs |
| `--bg-hover` | hover + selected |
| `--well` | chrome recesses that follow the Muster theme: text inputs, previews, browse pane, empty placeholder, dead-session snapshot |
| `--line` | hairline rules between sections (decorative — exempt from the contrast bar) |
| `--line-control` | button borders, badge borders, drag/drop outline, the shell busy spinner's faint track ring (exempt — the label identifies the control) |
| `--edge` | boundaries that must be seen on their own, ≥ 3:1: inputs, selects, textarea, the segmented-control track |
| `--fg` / `--fg-muted` / `--fg-dim` | primary / secondary / metadata-and-label text |
| `--amber` `--rose` `--violet` `--teal` `--idle` | state (§3): Needs-Input / Failed / Planning / Working / Idle — **fixed hue families in every theme** (amber 25–45°, rose 345–15°, violet 235–270°, teal 165–195°, idle ≤ 20% saturation); a theme tunes only lightness |
| `--amber-line` `--rose-line` `--violet-line` `--teal-line` | state border tints: badge borders, Blocked/Failed tile borders (exempt — redundant carriers; the word and position carry state) |
| `--amber-note` / `--rose-note` | the card note's copy (Needs-Input reason / Failed reason) |
| `--amber-fg` | text on an amber fill (the one filled primary per surface) |
| `--banner-bg` / `--banner-line` / `--banner-fg` | daemon-down banner (§6.7), the update-restart banner included — never `--rose`; the post-update `Updated to v…` confirmation uses the neutral `.banner.neutral` modifier instead (`--bg-raised` ground, `--fg-muted` text, `--line-control` border) — information, not an alarm |
| `--warn` / `--warn-bg` / `--warn-line` / `--warn-fg` | the launch-mismatch warning (kb:adr/theme-warn-tokens-not-amber): the Focus header's effort-mismatch strip and the tint on the bracketed effort — not a state colour, never `--amber`; `--warn` stays in a 46–65° hue band disjoint from amber's |
| `--danger` / `--danger-line` / `--danger-fg` | destructive actions (§3: rose is never delete) |
| `--disabled-fg` / `--disabled-line` / `--disabled-bg` | every `.btn:disabled` (§5) — exempt from the contrast bar (inactive components) |
| `--find-match` / `--find-current` | the reader find bar's `::highlight()` grounds: every match / the current one — background only, never `color`, so diagram `<text>` matches paint too (kb:adr/reader-find-highlights-via-css-highlight-api); each pair ≥ 4.5:1 against `--fg` |
| `--diff-add-bg` / `--diff-add-word` / `--diff-del-bg` / `--diff-del-word` | the diff viewer's added and removed line grounds and the stronger word-level grounds inside a changed line; each ≥ 4.5:1 against `--fg`, never a state colour (kb:adr/diff-viewer-in-dashboard-comments-stay-local) |
| `--diff-sel` / `--diff-comment` | the diff viewer's selected-lines ground (≥ 4.5:1 against `--fg`) and the comment gutter bar (≥ 3:1 against `--bg` and `--bg-raised`); distinct from added, removed and word marking in every theme |
| `--term-dark-bg`/`-fg`, `--term-light-bg`/`-fg` | the two terminal pairs every theme supplies |
| `--term` / `--term-fg` | **the live pane's ground/foreground — chosen by `<html data-claude-family>`, not by the theme** (see below) |
| `--scrim` / `--bg-raised-95` | modal backdrop and overlays / the dead-surface pill (translucent; exempt) |
| `--mono` / `--sans` / `--disp` | type — system stacks only |

`--health-ok` / `--health-pending` / `--health-down` colour the masthead's daemon-health dot
(green, yellow, red) and nothing else. They take the mockups' `--green` role, deliberately
outside the state hue families, so the dot never reads as a session state (kb:adr/connection-health-dot).

**The terminal pair follows Claude Code, not Muster.** Claude Code draws its own TUI colours
for *its* theme (read from Claude Code's own global config by `internal/claudecode`, which alone knows the file and key), which Muster reads but never sets (§7.5 forbids
restyling pane contents). So `--term`/`--term-fg` resolve from `data-claude-family`:
`light` → the theme's light pair; `dark` or `unknown` → its dark pair — whichever Muster theme
is active. Chrome recesses use `--well` instead, so a light Claude never bleaches a dark
Muster's inputs.

**Themes shipped (v1):** **Instrument** — the 2026-08-16 direction-A palette, contrast-fixed
(the default); **Dark** — conventional web-style dark, neutral greys; **Light** — standard
light. Chosen in the Settings dialog (§5): *Follow Claude Code · Instrument · Dark · Light*.
*Follow* paints Light when Claude's family is light and Instrument otherwise, and keeps
following. The choice is `prefs.theme` (`kb:anchor/prefs.put`). Custom themes are
architecture only: a new block and a rebuild, not a loadable file.

**Contrast bar — WCAG AA on every theme, machine-gated** (`make contrast`, part of
`make check`; `web/scripts/contrast.mjs` + `contrast-pairs.json`). Tiered floors, raised
2026-09-03 (plan `ui-text-and-focus`, REQ-4, option A — the AA gate passed while the
metadata layer sat *at* the floor): `--fg-muted` ≥ 8:1, `--fg-dim` ≥ 7:1 on `--bg`,
`--bg-raised`, `--bg-hover` and `--well`; `--idle` and the four state hues (`--amber`
`--rose` `--violet` `--teal`) ≥ 6:1, and `--amber-note`/`--rose-note` ≥ 7:1, on
`--bg-raised` and `--bg-hover`; every other text pair keeps the prior ≥ 4.5:1 floor. ≥
3:1 for non-text UI that carries information alone: gauge fills on their track, `--edge`
on the surfaces it bounds, the amber focus ring, state dots and stripes on `--bg`. The
script also enforces the hue bands and "no literal outside a theme block". **Exempt
list** (each with its reason in the JSON): `--line` hairlines, `--line-control` button
borders, the four `--*-line` state tints, gauge tracks under a fill, disabled controls,
`--scrim`/`--bg-raised-95`. This is the one bounded accessibility exception (`kb:adr/nongoal-accessibility-i18n-multiuser-other-platforms`);
nothing else in that non-goal moves.

**No web fonts, no CDN links, no vendored font binaries.** The dashboard is localhost-only
and the dep tree is deliberately small; a font request is a network dependency and a
supply-chain surface for nothing. Display differs from body by weight (700–800) and tight
tracking (`-.01em` to `-.03em`), not by family.

## 2. Type roles

Tokenised 2026-09-03 (plan `ui-text-and-focus`, REQ-6/REQ-7): a seven-step `--fs-*` ramp
in rem, anchored to `--fs-root` (15px, up from the previous unlinked 14px body / 16px
browser default). Sizes below are each role's token(s) with the resulting px at the 15px
root; a per-viewer text-size control (a `prefs.textSize` enum moving `--fs-root`) is a
post-release TODO — v1 ships the tokens, not the control.

| Role | Family | Size | Notes |
|---|---|---|---|
| Session title, brand, pane heading | `--disp` | `--fs-md`–`--fs-xl` (13.35–17.1px), 700–800 | tight tracking; tile header `--fs-md`, rail card `--fs-base` (15px), mainhead `--fs-lg`, brand `--fs-xl` |
| Body | `--sans` | `--fs-base` (15px) | |
| Buttons, segmented controls | `--mono` | `--fs-xs` (11.25px) | |
| **All metadata, gauges, timers, paths, state badges** | `--mono` | `--fs-2xs`–`--fs-sm` (10.2–12.3px) | this is what makes it read as an instrument |
| Terminal | `--mono` | 12.5px / 1.65 | xterm.js owns this; don't restyle pane contents — untouched by the `--fs-*` ramp (REQ-8) |
| Section headers | `--mono` | `--fs-2xs`–`--fs-xs` (10.2–11.25px), `letter-spacing:.12em`, uppercase | |

Every number that changes over time — timers, percentages, token counts, resets —
gets `font-variant-numeric: tabular-nums`. Non-negotiable: digits that shift width make a
dashboard twitch.

## 3. State colour is meaning, never decoration

| State | Token | Where it appears |
|---|---|---|
| Needs-Input | `--amber` | 3px card stripe, badge, timer, tile border |
| Failed | `--rose` | same |
| Planning | `--violet` | same |
| Working | `--teal` | same |
| Started | `--fg-muted` | same |
| Idle | `--idle` | same |

Rules:

- A state colour may **only** mean that state. Amber is never "highlight", teal is never
  "link", rose is never "delete" — destructive actions use the `--danger` family (§1),
  never `--rose`.
- Colour is never the only carrier: every state also has a **word** (the badge) and a
  **position** (sort order). A colour-blind read of the rail must still work.
- A warning that is not a session state (the launch-mismatch strip and its effort tint) uses the
  `--warn` family (§1), never `--amber`.
- Exactly **one** primary action per surface may use a filled amber button. Everything else
  is a bordered ghost button.

## 4. The two views

Direction A has **two peer views**, not one view plus an extra. Both are first-class, both
are always reachable, and the switcher sits in the masthead beside the brand. A third
segment, **Terminal**, shows one global shell in `~`; it is a per-window display choice, never
persisted, and not a peer view of sessions.

| | View | Answers | Reference |
|---|---|---|---|
| **Focus** | rail of attention-sorted cards + one live pane | *who needs me, and let me deal with them* | `mockups/a-instrument.html` |
| **Tiles** | a tab per group over a grid of live tiles + off-screen row | *show me several at once* | `mockups/d-tiled.html` |

What is identical across both, and must stay identical: the **masthead** (brand, switcher,
5-hour bar, 7-day bar, model-week (selectable), refresh, daemon health), the **state colours and badges**, the
**attention ordering**, and the **degraded states**. A user should never have to re-learn
anything when switching.

What differs is only how sessions are laid out:

- **Focus** — the rail is vertical, one session is live, the rest are snapshots.
- **Tiles** — a tab bar of the groups; the chosen tab's live sessions, up to the tile limit,
  are live tiles (filled by attention on a tab's first visit, then slot-stable and
  user-ordered by dragging — ux-flows §3.7); every other session is a title chip in the
  one-line **off-screen row** along the bottom, and clicking a live chip brings that session on screen.

### 4.1 Switching

- The switcher is a segmented control (`Focus` | `Tiles` | `Terminal`), mono, `--fs-xs` (11.25px),
  sharing the button border treatment. The active segment takes `--bg-hover` and `--fg`.
- Keyboard: **⌘\\** toggles. `⌥⌘1–9` keeps its meaning in both views — focus session *n*,
  which in Tiles means promote it to a live tile. *n* is the rail's displayed order
  (ux-flows §3.4/§3.8; decision `cmd-n-ordering`, 2026-08-30). `⌥⌘0` jumps to the single
  highest-attention live session regardless of rail order or pinning (plan `shortcut-fixes`).
- The chosen view **persists across reloads and daemon restarts**. Coming back to a
  dashboard that silently changed layout is worse than either layout.

### 4.2 Switching moves geometry — it never duplicates it

This is the one rule that makes two views safe, and it is the same law as §7.1:

- A session is live on **exactly one surface at a time**. Switching Focus → Tiles moves
  ownership of each affected session's geometry from the pane to its tile, and back again
  on the way out.
- A view change therefore **resizes** real tmux windows. Debounce it (~100 ms), drive both
  `pty.Setsize` and `tmux resize-window`, and only touch sessions whose live surface
  actually changed.
- Sessions that are snapshots in both views are never resized at all.

## 5. Components

**Masthead** — brand, view switcher (`Focus` / `Tiles` / `Terminal`), the `New session` button (the only
launcher, present in both views), then right-aligned: 5-hour bar,
7-day bar, model-week (selectable), refresh, daemon health. Always visible in both views; account-level truth is never
behind a tab. It shows no model; the model shows per session only (kb:adr/usage-masthead-shows-no-model). Each
bar's reset reads `(HH:MM)` today and `(HH:MM Ddd)` otherwise, with the full date on hover
(kb:adr/usage-reset-time-bracketed). Daemon health is a 6px dot coloured by the `--health-*` tokens, its
state word visually hidden for screen readers and its detail on hover (kb:adr/connection-health-dot). Its text
never wraps. Below 1840px the gaps tighten and the bars drop to 40px; nothing truncates
(kb:adr/usage-masthead-narrow-width-shrinks-bars).

**Claude Code version readout** (`#claude-version`, plan `version-claude-interface`) —
`claude <installed>`, or `claude unknown` when the check failed or hasn't completed (its hover
text says so). The readout keeps one width, right-aligned, so a live change never moves the
controls beside it (kb:adr/connection-claude-version-readout-short-unknown-fixed-width). When the installed version falls outside the canary-verified range, a warning
glyph follows the version text; it carries **no state colour** (§3) — it inherits the
readout's own muted text colour — and its hover/`aria-label` text names whether Claude Code
needs updating or is simply newer than anything verified yet.

**Effort-mismatch strip** (`render/effortstrip.ts`, plan `effort`) — a full-width strip under the
Focus mainhead in the `--warn` family (§1): `--warn-bg` ground, a 3px `--warn` inset edge,
`--warn-fg` text. Its Dismiss is a ghost `.btn.sm` in `--warn-fg` on `--warn-line`, never
disabled, so a Dismiss while the daemon is down fails visibly. A dead session that never reported
an effort shows no brackets but keeps the width of ` (…)` reserved invisibly, so Stop and Resume
never move the header.

**Rail card** — 3px state stripe, then the title
(`--fg` on every surface that hosts the card, kb:adr/rail-card-title-foreground-token)
wrapping to as many lines as it needs (one line with an ellipsis only in compact density; the
full text is the hover `title`), then a mono state row (badge, timer, pin),
the repo block — `repo /` over `branch`, each line truncated at the end on its own, one line
`repo / branch` in compact density, its one-line text the hover `title` — then, only while
Claude is working in a different checkout, a dim `↳` block of the same shape naming that
checkout (`--fg-muted` glyph, `--fg-dim` text, never a state colour; reference
`mockups/claude-location/c-long-names.html`, kb:adr/rail-repo-line-wraps-at-slash), then the
context row (gauge, %, absolute tokens, compaction count), then the activity line whose text
`prefs.railActivity` chooses (turn-aware by default: your prompt while a turn is open, Claude's
reply once it closes; its full text is its hover `title` too), then either a **note** (amber left-border, for the reason it needs you)
or a **snapshot** (mono, `--well` ground, clipped). An unread idle session carries a neutral
7px `--fg` dot before the title and a read idle title drops to `--fg-muted`; neither uses a
state colour (§3). Density is `prefs.railDensity`, chosen from the icon segmented control in
the rail head: comfortable is the reference and clamps the activity line to three lines,
compact clamps the title and note to one line and drops the activity line, expanded lets the
activity line run to as many lines as it needs. The gauge track renders in all three
(kb:adr/rail-card-title-leads-and-density-ramp-corrected).
The card whose session the Focus pane is currently showing carries **`current`**
(plan `ui-text-and-focus`, REQ-1/REQ-2) — `--bg-hover` ground and a 1px inset `--edge` ring — a neutral treatment,
no state colour, since state colours are already spoken for (§3). Nothing in Tiles is "the session the Focus pane
shows". The rail card's title is plain text, not a rename trigger — renaming happens from
the Focus mainhead's heading or a tile's header in Tiles (REQ-13), one shared editor for
both. In **select mode** (plan `groups`) every card gains a leading checkbox in the stripe
column's gutter (`Select <title>`) and hides its pin; only a selected card stays draggable, and
dragging it carries the whole selection (kb:adr/rail-cards-drag-in-both-sort-modes-selection-together); a selected card
carries `.selected` — a neutral `--fg` stripe on `--bg-hover` ground, never a state colour (§3).
While the session has a note (plan `session-notes`) the repo line ends in a small notebook
**marker** (`.mk`, `--fg-muted`, never a state colour; its accessible name `Has a note`); hovering
it opens the shared hover tip with the note rendered read-only and cut off under a fade. A tile's header leads with a note glyph instead.

**Section header** (`.ghead`, plan `groups`; reference `mockups/groups/a-sections-select-mode.html`) —
sticky over its section's cards: caret button (20×20, a CSS-drawn triangle about 9×6 px pointing
down when expanded and right when collapsed, `--fg-muted`, `--fg` on header hover), a select-mode checkbox, the name (mono
`--fs-2xs`, uppercased by CSS, `--fg-muted`; Ungrouped's in `--fg-dim`), the summary and `⋯`. The summary is the member count then
one item per state present in attention order — needs input, failed, started, planning, working,
idle, ended — a 7px dot in that state's token (`--amber`, `--rose`, `--violet`, `--teal`,
`--fg-muted`, `--idle`; ended `--line-control`) followed by its number (kb:adr/rail-summary-dot-order-is-attention-order-idle-once).
An empty group's body is the line `empty — drop sessions here` on `--fg-muted`; the section
rules are `--line`. A collapsed section renders its header only. The Ungrouped header has the
same shape and no Rename, Ungroup or Delete.

**Selection bar** (`#select-bar`) — fixed at the rail's foot while select mode is on: `n selected`
(or `Select sessions`) in mono `--fs-xs`, then Move to, Ungroup, Stop…, Remove…, a spacer, All
and Done as **Buttons** at `--fs-2xs` (one step under the ordinary button size, so the six fit the
rail's width); actions without a valid target are disabled, never hidden.

**Tile** (tiled view) — a two-line header: the state dot, note glyph, title, bypass chip, where
(the folder with `+N` while directories are added, then the branch; hovering it opens the location
panel), a bare `--fg-muted` `↳` glyph while Claude works in another checkout, context, timer, the
surface switch, ⤢ and ⋯; then the model with its effort in brackets, the group control and the state
word. Terminal body on `--term`, footer stating `live` or `stopped`, the tile's geometry and the diff
chip. The clicked tile is the **active** one (1px `--edge` outline, neutral). Blocked and failed
tiles take a coloured border (`--amber-line` / `--rose-line`); nothing else does. The header
is the tile's **drag handle** (`cursor: grab`; the terminal body never starts a drag); while
dragging, the source tile dims (`.dragging`) and the tile under the pointer takes a 1px inset
`--line-control` outline (`.drop-target`) — neutral tokens only, never a state colour (§3).
The state dot carries a `title` with the state word so a hover explains the colour. The
header's title is also a **rename trigger** (plan `ui-text-and-focus`, REQ-13, the same
editor the Focus mainhead uses): a click-and-release opens it, a click-and-drag still
reorders the grid; while an edit is open that header is `draggable="false"` so typing never
starts a drag.
While the session has a note the header carries the same notebook **marker** as the rail card,
immediately before the context readout, with the same hover.

**Focus mainhead** — a fixed-width notebook **glyph** button (`.ng`, `Note`) leads the name: `--fg-dim`
at reduced opacity while the session has no note, `--fg` once it has one, on live and dead sessions; it
never gives way, and the give-way below runs with its width added before the title. It opens the
**Note panel**. Then the session name (a rename trigger whose hover `title` is the full name),
then the meta row: the same repo block as the rail card, each line as wide as its text with no
character cap (kb:adr/focus-header-readout-sized-by-text), the `↳` block while Claude is elsewhere
— drawn only when the whole header, right cluster included, fits on one row, otherwise removed
whole — then the model, which never truncates at any width. On a dead session the ended age sits
under the model, without a `·`, in a slot the header reserves whether or not it shows. The
right-aligned cluster holds the `claude | shell | ▾ | docs` surface switch, then one `⋯` icon button
named "Session actions" that opens the focused card's menu; the header has no Stop, Resume or
Remove button, so a longer title or readout never moves the cluster
(kb:adr/focus-header-holds-switch-and-session-menu).
As the header narrows it gives way in one order: the `↳` block hides whole; the cluster drops to
a second row as one item; the folder and branch lines ellipsize to their 8ch floor; only then
does the title shorten, never below its 6rem floor. In the narrowest headers, where the title
floor, the readout floor and the model no longer fit side by side, the model (and the ended age
under it) stacks under the readout while the title and readout stay side by side; below about
316px of header content the cluster tightens its padding
(kb:adr/focus-header-give-way-order-title-last,
kb:adr/focus-model-never-truncates-name-blocks-give-way). While the session has added directories the folder line drops its ` /` and ends in a `+N` suffix
in `--fg-muted` (`muster+2`), never ellipsized: the folder name shortens first. Resting the mouse on
the location group opens the location panel, a `.pop` tooltip appended to the body: a `Location`
heading, the launch checkout, a `↳` row for where Claude is while moved, then `Added directories · N`
with each directory's folder, `· <branch>` when it has one, over its full path (reference
`mockups/added-dirs/final.html`). The group carries no `title`.
Between the name (and its bypass chip) and the meta row sits the **group control** (`.ingroup`,
plan `groups`): a button reading the session's group name or `no group` with an `aria-hidden`
`▾`, mono `--fs-2xs`, 1px `--line-control` border, `--fg-dim` text, capped at 24ch with an
ellipsis; it opens the Move to **Menu**. A container query hides it whole while the header's own
content box is under 640px (kb:adr/focus-group-control-hides-below-640px-container-width).

**Buttons** — mono, `--fs-xs` (11.25px), 1px `--line-control` border, transparent ground. Filled amber
(`--amber` ground, `--amber-fg` text) for the single primary action. No border-radius above
2px anywhere in the app. **Disabled** (`.btn:disabled`, any variant): `--disabled-fg` /
`--disabled-line` / `--disabled-bg`, weight 400, `cursor: not-allowed`, and no hover change
(every `.btn` hover rule is `:hover:not(:disabled)`). **Ghost danger** (`.btn.danger`, e.g.
Remove) fills on hover — `--danger` ground, `--danger-fg` text — rather than colouring its
text, because no dark palette can hold both "white on `--danger`" and "`--danger` on
`--bg-raised`" at 4.5:1 with one token (decided 2026-09-02).

**Modal** — `--bg-raised` on the `--scrim` backdrop, 1px `--line-control` border, header
rule, footer rule. The launch dialog is 720px wide (its picker panes scroll internally);
confirm dialogs are 440px; the issue dialog is 560px, capped at 80vh (its preview scrolls
internally); the **Settings** dialog is 920px on both of its tabs (capped at the viewport less 32px, so switching tabs never resizes it; **General** and **Notifications**, a tab row under the title whose selected tab is underlined in `--fg`, never `--amber`, and the dialog reopens on the tab last used in that browser). General holds the theme picker (a segmented
control of four radios — Follow Claude Code · Instrument · Dark · Light — applied on change,
no Save) plus a one-line hint, and below it the **Updates** fieldset (running and available
version, the `Check for updates daily` checkbox, a `role="status"` line, and the **Update** /
**Update and restart** buttons — plan `auto-update`, 2026-09-10), then a Close button. While
a newer release is known and not yet installed, the masthead **Settings** button carries a
6px dot in `--fg-muted` and the name `Settings, update available`: the dot is a neutral cue,
never `--amber` or `--rose`, because an available update is information, not a session state
(§3). Reference: the Settings modal in `mockups/a-instrument.html`.

**Note panel** (`render/notespanel.ts`, plan `session-notes`; reference
`plans/session-notes/mockups/panel.html`) — `--bg-raised`, 1px `--edge` border; a header reading
`Note · <title>` (`--fg` label, `--fg-dim` title) with its controls as small `--line-control` boxes at
the top right, and an **unsaved** status in `--warn` once a save has failed to reach musterd, until one succeeds; in a
narrow panel the title gives way first, then the status shortens with an ellipsis, its full text the
hover `title`, so the controls always stay inside the box
(kb:adr/theme-warn-tokens-not-amber). The body shows the note rendered as the docs reader renders
markdown (frontmatter and mermaid included); one click edits the raw text in a standard **Form
field** textarea, saved automatically. Three forms: **anchored** under the glyph, closed by a click
away, the glyph, its Close control or Escape from inside it; **popped out**, a free-floating panel
that stays open while the terminal has focus, dragged by its header and resized from 4px edge and
10px corner handles inside its box, anywhere inside the browser window (over the rail, the masthead
and the Focus header too) and kept inside it through a window resize, never below 260×150; and the
**note window** (`note.html?session=<id>`, a popup), the note alone filling the window under a
`Note · <title>` header with the status and none of the controls. Popping out is per session: only
the focused session's panel shows, at that session's own rectangle, and the panel hides in Tiles
(kb:adr/notes-popout-per-session-anywhere-in-window). A first pop-out opens at 360×300, inset 24px
from the main slot's top right, clamped into the window. Each header carries three controls: Pop out,
Open in window, Close when anchored; Pop in, Open in window, Close when popped out. Before its first
`hello` the note window's status reads `connecting…` in `--fg-dim`, not `--warn`; once its session
is removed the body is replaced by `This session has been removed.` While its socket is reconnecting the
note window's status reads `musterd unreachable` in `--warn` (kb:adr/notes-own-window-is-a-third-page).
The popped panel draws below menus and hover popovers, and below the daemon-down banner, which stays
readable over any placement; it draws below the masthead's connection readout only while that
readout shows the outage, and above it otherwise
(kb:adr/notes-readout-above-popped-panel-only-while-down).

**Menu** (`render/menu.ts`, plan `groups`; kb:adr/web-menu-component-single-builder) — a
`role="menu"` panel of `role="menuitem"` buttons anchored below its opener, or opened at the
pointer for a card's right-click menu: `--bg-raised`
ground, 1px `--line-control` border, sans `--fs-sm`, items `--fg` with `--bg-hover` on hover
and focus, a danger item in `--danger`, separators `--line`, an uppercase mono `--fs-2xs`
header row, a right-aligned mono chord hint. A button opener carries `aria-haspopup="menu"` and
`aria-expanded`; a card's menu (right-click, the context-menu key or Shift+F10) is named
`Actions for <title>` and its card carries neither. Escape, an outside pointerdown and a choice
close it and return focus to the opener or card; arrow keys move focus. One builder serves the
rail `⋯`, the header `⋯`, Move to, the mainhead group control and the card menu
(kb:adr/rail-card-right-click-menu-holds-session-actions).

**Terminals panel** (`render/terminalspanel.ts`, plan `better-terminal`;
kb:adr/web-menu-popover-shared-by-terminals-panel) — opened by the surface switch's narrow ▾,
the second user of the menu builder's popover part: anchored below the opener (above it when
there is no room), the Menu tokens, the same outside-pointerdown, Esc and choice closing with
focus back on ▾. A `role="dialog"` named `Terminals`, not a menu, because its rows hold their own
buttons and a text field: an uppercase mono `--fs-2xs` header, one row per running terminal —
the name (sans `--fs-sm`, ellipsized), `running` with the shell spinner or `idle` (mono
`--fg-muted`), ✎ (shown on row hover or focus-within) and × — the row on screen on `--bg-hover`,
then a separator and **+ New terminal**. The list scrolls past nine rows; New terminal stays
outside the scroll. ✎ swaps the name for a `--well` text field; × on a busy terminal asks first
through the confirm dialog. Beside `shell`, a mono `--fs-2xs` count pill on `--bg-hover` shows
the number of running terminals once two or more run; it is `aria-hidden`.

**Popover** (`render/grouppopover.ts`) — a `role="tooltip"` panel below a section header after
~350 ms of hover or on the caret taking focus: `--bg-raised`, 1px `--edge` border,
`pointer-events: none`, appended to `body` so the rail's clipping never cuts it. It names the
group and `n sessions`, then one row per state present (dot in the state token, state word,
count) over that state's session titles in `--fg-muted`; an empty group says `empty`.

**Form fields** — text inputs, selects and textareas sit on `--well` with a 1px `--edge`
border (≥ 3:1 on the surface they sit on — nothing else marks a field's extent).

**Switch** (plan `notifications`) — a native checkbox with `role="switch"`, drawn as a 30×16 track and a knob: off is a `--well` track with a `--edge` border, on a `--fg-muted` track, never `--amber` (the Needs-Input hue and the one filled primary). Focus-visible as the Segmented control; disabled takes the `.btn:disabled` family.

**In-page notification** (plan `notifications`) — a stack fixed top right below the view's own header, never over its controls (Focus: below the mainhead and the effort strip when shown; Tiles: below the tab bar), with open menus, popovers and the daemon-down banner above it and modal dialogs above it too — a card's 8 s does not run while a modal is open (kb:adr/notifications-card-stack-below-the-view-header, kb:adr/notifications-card-clock-held-while-a-modal-is-open); newest on top, 320px cards on `--bg-raised` with a 1px `--line-control` border and a 3px left stripe in the event's state token (permission `--amber`, turn failed `--rose`, turn finished and session ended `--idle`, usage, limit reset, Claude Code and test `--fg-muted`); a title line, a body line and a dismiss `×`. No icon.

**Segmented control** — mono, `--fs-xs` (11.25px), 1px `--edge` track border; native radio inputs
visually hidden inside their labels, the checked segment taking `--bg-hover` ground and
`--fg` text, focus-visible an amber 1px inset outline. Used by the Focus/Tiles view switcher,
the launch form's Model and Start-in rows, and the Settings dialog's theme picker. A
**disabled segment** (its radio `disabled`) takes `--disabled-fg` text, the `.btn:disabled`
family. The reader's body, focused by a keyboard switch to docs, keeps Chrome's default
focus ring — amber at pane scale would read as a Needs-Input border
(kb:adr/reader-body-keyboard-focus-keeps-ua-ring).

**Invalid field** — the standard form-validation idiom, used where a value is known to be
wrong but stays selected (the launch form's Model row, plan `maintainability-regressions`):
the control carries `aria-invalid="true"` and `aria-describedby` naming its message; the field
(a segment's label, or the text input) takes a 1px `--banner-line` outline and `--banner-fg`
text; the message is a `.field-error` paragraph directly after the field — mono, `--fs-xs`,
`--banner-fg`, prefixed with an `aria-hidden` `⚠` so the accessible text is the message alone
— and the form's submit is disabled while any field is invalid. The tone is `.launch-error`'s,
because `--rose` is the Failed state and `--danger` is destructive action (§3). No asterisk:
it means "required", not "invalid".

**Gauge thresholds** — a masthead usage bar takes `warn` and a context track takes `hot`
at **≥ 60% used** (settled by m3-gauges planning, 2026-08-23 — the mockups' 61%-warn /
23%-plain examples made concrete).

## 6. Honesty rules — these are correctness, not taste

`review-browser` treats a violation of any of these, observed in the running app, as a **Critical** finding, because each one
makes the UI assert something Muster does not know.

1. **Never render an empty gauge for unknown data.** Before a session's first API response
   `rate_limits` is an absent key and the context fields are `null`. Draw **no track at
   all** and write the word *unknown*. A 0%-filled track reads as "0% used".
2. **Never show a bare context percentage.** Always pair it with absolute tokens
   (`context_window_size` varies by model) and the compaction count (the gauge reads 0%
   after `/compact`).
3. **Never present `permission_mode` as authoritative.** Label it *last known*. Shift+Tab
   changes fire no hook and no status-line update.
4. **Never switch on `StopFailure.error` as an enum.** It is not pass-through from the API —
   an injected 400 surfaced as `"unknown"`. Show the raw value plus a human sentence.
5. **Never show "Done".** A turn ended; the task may not have. `Idle` plus last activity.
6. **Never show cost or spend.** Cut by design (`kb:adr/nongoal-cost-tracking`).
7. **Surface daemon-down loudly.** While it is down every managed pane fills with hook-error
   lines; the UI must explain that noise or it reads as sessions failing. The banner grounds
   on the dedicated `--banner-*` tokens (§1), never on `--rose` — per §3 a state colour may
   only ever mean its state, and the banner is about the daemon, not a session. After an
   update restart the window that saw it reads `Updating musterd to v… — restarting; hook
   output in open panes is Muster's absence, not session failure.` for up to 30 s, then the
   ordinary unreachable text; the same pane-noise explanation rides both.
8. **Stale is labelled, not hidden.** Hook delivery is lossy and unordered; when state may be
   stale, show its age rather than implying freshness.

## 7. Terminal rules — these are correctness too

1. **One live client per session.** A session may be live in the focused pane *or* in a
   tile, never both. Rail cards and off-screen chips render static state.
2. **The live surface owns the geometry.** Focusing moves ownership; it never duplicates it.
   Debounce resizes ~100 ms.
3. **Drive both `pty.Setsize` and `tmux resize-window`, in that order.** `resize-pane` exits
   0 and silently no-ops on a single-pane window.
4. **`scrollback: 0` in xterm.js.** tmux owns scrollback.
5. **Never restyle pane contents.** Claude Code draws its own TUI; the dashboard supplies the
   frame and nothing inside it. The one thing the frame *does* match is the **ground**:
   `--term`/`--term-fg` follow Claude Code's own theme family (§1), in every Muster theme,
   because a dark TUI drawn on a light ground (or the reverse) is unreadable and Muster
   cannot change what Claude draws. A theme switch re-themes live xterm instances in place
   (`term.options.theme`); it never recreates them.

## 8. Deferred, with the slot kept dark

- **Attention ribbon** (60-minute state timeline) — designed, deferred post-v1
  (2026-08-16). It needs a rolling state-history query and a timeline renderer for a signal
  the rail's time-in-state largely already carries. The `event` table stores what it would
  need, so it costs no schema change later. Visible in `a-instrument.html` behind the
  "Ribbon (deferred)" demo toggle.
**Not deferred, only sequenced:** the tiled view is part of the design (§4), not an
extra. It simply cannot be *built* before the PTY bridge, so M1 ships the Focus view and
the switcher arrives with M2. The masthead must be laid out from M1 as though the switcher
is there, so adding it moves nothing.

**Size row** (Focus, under the main slot, `#sizerow`) — holds the size note at its left and the diff button (`#diff-button`) flush right, mono `--fs-xs`, `--fg-dim`, tabular numerals. The row shows while either child shows and is exactly one size-note line tall; with no size note (docs, an ended session, the diff viewer) it shows holding only the button. Row visibility is CSS (`:has()`), so no render ordering decides it.
