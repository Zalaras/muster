# web/src/render — pure DOM builders, no state

**Owns**: the DOM half of every view: rail cards, tiles/tabs (`tilestabs.ts`), mainhead, masthead, dead surface, confirm dialogs, rename editor, drag wiring, drop guard, the reader (`reader.ts`, `readerstructure.ts`), its enlarge dialog (`diagramdialog.ts`) and find bar (`readerfind.ts`), and the rail's group sections, menus, hover popovers, selection bar and dialogs (`railsections.ts`, `menu.ts`, `grouppopover.ts`, `hovertip.ts`, `selectbar.ts`, `groupdialogs.ts`), the session note (`notes.ts`, `notespanel.ts`, `notesglyph.ts`), Terminals panel (`terminalspanel.ts`, `popover.ts`), restart (`restartpanel.ts`, `restartdialog.ts`), with `anchored.ts` placing those overlays and `options.ts` a select's options). No cross-call state here (rule below); session/reader derivation lives in `sessions/`/`reader/`, wiring in `features/`. A DOM-free single-controller decision lives in `features/`; a builder takes the computed value, never raw data (docs/conventions.md § Composition roots). **Features**: actions, connection, drop, focus, launch, notes, rail, reader, rename, tiles, update, usage.

**Render-state rule**: a builder holds only its own instance's state — never state keyed across calls by an external id; that belongs to the caller, which holds refs built once (`masthead.ts`'s model-week `<select>`, not a module-level `Map`).

**Invariants** (violations are review-Critical):
- Every displayed string comes from a pure view-model (`sessions.ts` reads `../sessions/card.ts`); a builder never composes a second copy of card text.
- No `innerHTML` with interpolated data; build via `<template>` clones and `textContent`.
- Nodes inside the render tick are reused, never rebuilt; a builder creates once and updates in place (kb:lesson/select-rebuilt-every-tick-passed-selectoption).
- An unknown gauge renders the word "unknown" and no track (kb:adr/usage-unknown-renders-word-not-track).
- Pointer and DnD listeners map events to session ids and call back; `features/` owns the reorder math (`dragreorder.ts`).

**Exemplar**: `confirm.ts` — elements/handlers in, a controller out, copy it (wiring: `confirm/dialog.ts`). `context.ts`: one builder, two renderers.

**Gotchas**:
- `insertBefore` on a mounted node detaches it and Chrome blurs the focused descendant; `focuskeep.ts` snapshots and restores, and `keyedreorder.ts` shares it across rail, tabs and grid.
- A `[hidden]` element with an author `display` rule stays visible (kb:lesson/display-rule-overrides-hidden-attribute).
- A shared class carries its CSS along: `.acts-row` hover-opacity hid the dead surface's Resume (kb:lesson/shared-class-css-hid-resume-button).
- `dead.ts` renders in Focus's `#dead-surface` and every tile clone; change the builder, not one host.
- `railsections.ts` indexes every card first, so a card changing section is adopted, not rebuilt.
- `reader.ts` rebuilds its tree/outline only when their flattened signature changes, so the tick never steals focus.
- `diagramdialog.ts`'s backdrop-close is `event.target === dialogEl` (a `::backdrop` isn't a node), so its children must fill the box.

<!-- kb:trailer -->
<!-- kb:hash 362ab65862bc41d8 -->
- **actions** — Stop, Resume, Remove and Restart a session, the pane snapshot for dead sessions, confirm dialogs. → `docs/features/actions/INDEX.md`
- **connection** — Token and cookie auth, the /ws hello and snapshot, protocol version, connection banner, Claude version readout. → `docs/features/connection/INDEX.md`
- **diff** — A session's code diff in the dashboard — a size-row button, Unified, Split and Review views, ticks and comments kept with the session. → `docs/features/diff/INDEX.md`
- **drop** — File drop pastes the original on-disk path into the pane. → `docs/features/drop/INDEX.md`
- **focus** — Focus view: mainhead, main slot, dead surface, default focus, focus marker. → `docs/features/focus/INDEX.md`
- **groups** — Rail groups: sections, header summary and popover, select mode, filter, group create, rename, ungroup and delete, persistence. → `docs/features/groups/INDEX.md`
- **issue** — Issue capture and GitHub issue creation from the dashboard. → `docs/features/issue/INDEX.md`
- **launch** — Launch dialog, repo browse and picker, trust prompt, project-scoped settings write, the claude argv. → `docs/features/launch/INDEX.md`
- **notes** — A persistent, markdown-rendered note per session, edited from the Focus header or a tile's glyph and peeked from the rail card. → `docs/features/notes/INDEX.md`
- **notifications** — Browser and in-page notifications for session, usage and Claude Code events, decided by the daemon and delivered by one dashboard tab. → `docs/features/notifications/INDEX.md`
- **past-sessions** — The launch dialog's Resume tab — a directory's Claude Code sessions listed from transcripts, the running-session guard, resume in the original mode. → `docs/features/past-sessions/INDEX.md`
- **rail** — Rail cards, attention versus manual order, pin, drag reorder, session count. → `docs/features/rail/INDEX.md`
- **reader** — The docs surface — a sanitized markdown reader for a session's plan and the .md files under its directory, with a file nav, outline and pop-out. → `docs/features/reader/INDEX.md`
- **reader-find** — The reader's own find bar — case-insensitive matches in the rendered document alone, highlighted without touching the sanitized body, in every reader host. → `docs/features/reader-find/INDEX.md`
- **rename** — Muster-owned session title override, inline rename in the mainhead and tiles. → `docs/features/rename/INDEX.md`
- **settings** — Settings dialog and the prefs it edits. → `docs/features/settings/INDEX.md`
- **shortcuts** — Keyboard chords routed to views, focus and tiles. → `docs/features/shortcuts/INDEX.md`
- **surfaces** — PTY bridge, xterm pane, the ephemeral shell surface, sizing, one live client per target. → `docs/features/surfaces/INDEX.md`
- **tiles** — Tiles view: a tab per group over a capped grid of live tiles, off-screen chip row, tab bar, inbox, tile drag. → `docs/features/tiles/INDEX.md`
- **update** — Release check, minisign-verified apply, in-place restart with sessions re-adopted. → `docs/features/update/INDEX.md`
- **usage** — Masthead usage bars, per-model weekly bar, per-session context gauge, usage poll and Keychain read. → `docs/features/usage/INDEX.md`
- 57 records name files in this directory: `go tool kb for <path>` lists them for one file.
<!-- /kb:trailer -->
