# web/src/features — controllers, one per feature

**Owns**: one controller per feature, except **update** (`update.ts`, `updaterestart.ts`). Each `init<Name>(app, deps)` looks up elements, attaches listeners, subscribes via `app.on`, registers an `app.onRender` phase. `main.ts` registers each, one line; `app.ts` is the shared seam (store, `AppState`, bus, render frame). Shared logic: `sessions/`, `terminal/`; DOM: `render/`. A pure decision with one controller caller lives beside it — inline when short, else its own `<owner><concern>.ts` (pure: `actionscopy.ts`, `batchplan.ts`, `connectionhealth.ts`, `connectionrestore.ts`, `connectionversion.ts`, `groupscopy.ts`, `launchcrumbs.ts`/`launchgroupchoice.ts`/`launchpluginchoice.ts`/`launchmodels.ts`/`launchpastlist.ts`/`launchrestore.ts`, `notifycards.ts`/`notifycopy.ts`/`notifypresence.ts`, `railmenuitems.ts`, `restartnotice.ts`, `restartplan.ts`, `settingstab.ts`, `updateview.ts`, `viewstate.ts`, notes' `notesdrafts.ts`/`notesgeometry.ts`/`notespanelstate.ts`/`notessave.ts`/`notesview.ts`/`noteswindows.ts`, diff's `diffbutton.ts`/`diffmodel.ts`/`diffplace.ts`/`diffwords.ts`). `railmenu.ts`: card menu. `groups.ts` owns the rail's per-window state (filter, name editor, menus), hands sub-controllers their markup, and adopts the `groups` event; `rail.ts` calls its `renderChrome` first. `groupsselect.ts` is its select mode, `groupsdialogs.ts` its Delete/New dialogs. `launchgroup.ts`/`launchplugin.ts`/`launchresume.ts` are `launch.ts`'s Group-row/Plugin-row/Resume-tab sub-controllers, `readerfind.ts`/`readerscroll.ts`/`readerscratch.ts` `reader.ts`'s find bar/position/scratch. `effort.ts`: Dismiss; `hideended.ts`: Hide ended item. `notes.ts`: glyph, panel; `notespage.ts`: window; `notesedit.ts`: editing. `restart.ts`: panel, dialog. `notify.ts`: delivery; `notifysettings.ts`: Settings tab. `terminalspanel.ts`: Terminals panel; `globalterminal.ts`: Terminal. `diff.ts`: button, polling; `diffviewer.ts`: viewer, parts `diffcomments.ts`/`diffreviewui.ts`/`diffviewerstate.ts`. **Features**: actions, connection, focus, issue, launch, notes, notifications, rail, reader, rename, settings, shortcuts, surfaces, theme, tiles, update, usage, views.

**Invariants** (violations are review-Critical):
- `main.ts` holds no DOM lookup, listener, or module-level mutable state (kb:adr/process-composition-roots-registration-only).
- No controller imports a sibling; `deps` is typed structurally with the exact methods it calls.
- Each `AppState` field has one writer, adopted from a `prefs` (or `groups`) broadcast, never optimistically from a click.
- Every daemon call goes through `../api/`; one `WsClient` owns the connection.
- The name matches the server handler file, E2E spec prefix and helper (kb:adr/process-one-name-per-feature).
- Shortcuts dispatch on `matchShortcut`'s action, never on `event.key` (kb:adr/shortcuts-match-event-code-in-pure-module).

**Exemplar**: `usage.ts` — depends on no other controller; copy it, register in `main.ts`.

**Gotchas**:
- Init order is dependency order; a controller needing a later one takes a thunk (`() => surfaces`) invoked only from a click or render pass.
- Render phase order is behaviour-bearing, numbered in `main.ts`.
- A `prefs` handler compares the message against its own last value, not `app.state`, which it is about to overwrite (`views.ts`).
- `connection.ts` shows "connecting…" until the first `hello`, the banner only after (kb:adr/connection-banner-only-after-first-hello).
- A card's click listener is wired once: read live state (`groups.selecting()`) inside it.
- `deps` is always a named exported `<Name>Deps` interface, never inline; a thunk reaching a later-constructed controller is named `get<Noun>`; `init` returns a handle only when a caller uses it.

<!-- kb:trailer -->
<!-- kb:hash 6d87b1415f4b2539 -->
- **actions** — Stop, Resume, Remove and Restart a session, the pane snapshot for dead sessions, confirm dialogs. → `docs/features/actions/INDEX.md`
- **connection** — Token and cookie auth, the /ws hello and snapshot, protocol version, connection banner, Claude version readout. → `docs/features/connection/INDEX.md`
- **diff** — A session's code diff in the dashboard — a size-row button, Unified, Split and Review views, ticks and comments kept with the session. → `docs/features/diff/INDEX.md`
- **focus** — Focus view: mainhead, main slot, dead surface, default focus, focus marker. → `docs/features/focus/INDEX.md`
- **global-terminal** — The Terminal view — one plain shell in the home directory that belongs to no session, a third masthead segment that is never persisted. → `docs/features/global-terminal/INDEX.md`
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
- **theme** — Muster theme preference and the Claude theme family poll. → `docs/features/theme/INDEX.md`
- **tiles** — Tiles view: a tab per group over a capped grid of live tiles, off-screen chip row, tab bar, inbox, tile drag. → `docs/features/tiles/INDEX.md`
- **update** — Release check, minisign-verified apply, in-place restart with sessions re-adopted. → `docs/features/update/INDEX.md`
- **usage** — Masthead usage bars, per-model weekly bar, per-session context gauge, usage poll and Keychain read. → `docs/features/usage/INDEX.md`
- **views** — Focus and Tiles switch, view containers. → `docs/features/views/INDEX.md`
- 83 records name files in this directory: `go tool kb for <path>` lists them for one file.
<!-- /kb:trailer -->
