# internal/server — HTTP/WS handlers, one feature type per file

**Owns**: cookie-authed UI endpoints, `/ws` fanout, the ingest routes and the wire mapping from domain types to protocol JSON; `groups.go` holds the rail-group endpoints, the sessions-to-group move and the `groups` snapshot key and message; the `/api/sessions` routes are split by feature — `launchcreate.go` (create), `actions.go` (end, resume, remove, their batches, pane), `rail.go` (pin, unread, order), `rename.go` (title), `effort.go` (effort-warning dismiss), `note.go` (note), `restart.go` (restart batch and queue); `globalshell*.go` holds the global terminal's ensure route and attach-only socket, `openpath*.go` the open-path route behind the `-open-cmd` seam. Composition root is `server.go`: `New` builds each feature with `register(s, newXFeature(...))` and `routes()` mounts them; logic never lands there. **Features**: actions, connection, drop, ingest, issue, launch, lifecycle, notes, rail, reader, rename, settings, surfaces, theme, update, usage, views.

**Invariants** (violations are review-Critical):
- A handler is a method on its feature type, mounted via `mount(mux, guard)`, never on `*Server` (kb:adr/process-composition-roots-registration-only) — except `/healthz`, `GET /auth`, `GET /api/state` and `GET /ws`: they predate any feature (auth) or need every registered feature's `contribute` (`currentSnapshot`), which only the root can loop, so they stay core routes in `routes()`.
- Ingest enqueues and answers at once; the only request-path work is an in-memory parse plus a session-state read to build a `UserPromptSubmit` rename reply (kb:adr/rename-pushed-to-claude-once). Persistence and state transitions stay in the single worker (kb:adr/ingest-seq-assigned-at-ingest). A full queue drops and counts, never blocks.
- Raw hook and status posts never bind or rebind a session; only the envelope does (kb:adr/ingest-envelope-authoritative-binding).
- Wire shapes follow `docs/protocol.md`; a route comment cites its anchor as `kb:anchor/<area>.<name>`.
- No Claude-Code-format knowledge; call `internal/claudecode`. Hook payloads are never logged.
- Reconcile completes before the first snapshot is served (kb:adr/lifecycle-reconcile-before-first-snapshot).

**Exemplar**: `usage.go` + `usagewire.go` + `usagepoll.go` — feature struct, wire mapping, background poller; copy this shape for a new feature.

**Gotchas**:
- `Config` sub-structs are zero-value safe: `Poll <= 0`, an empty API URL or an empty update base URL disables that feature, and tests build `Config{}`.
- Status posts arrive in near-identical pairs; dedup is by value downstream (kb:fact/status-posts-arrive-in-pairs).
- Accepting two wire shapes for one field hides a contract error (kb:lesson/two-wire-shapes-accepted-hides-disagreement).
- A fixture reshaped to stay green changes the wire (kb:lesson/stale-fixture-reshaped-the-wire).

<!-- kb:trailer -->
<!-- kb:hash 064b105aa8bed68e -->
- **actions** — Stop, Resume, Remove and Restart a session, the pane snapshot for dead sessions, confirm dialogs. → `docs/features/actions/INDEX.md`
- **card-location** — The card's launch directory, its branch kept fresh by the repo poll, where Claude works when elsewhere, the directories added to it, and the bind's model name. → `docs/features/card-location/INDEX.md`
- **connection** — Token and cookie auth, the /ws hello and snapshot, protocol version, connection banner, Claude version readout. → `docs/features/connection/INDEX.md`
- **diff** — A session's code diff in the dashboard — a size-row button, Unified, Split and Review views, ticks and comments kept with the session. → `docs/features/diff/INDEX.md`
- **drop** — File drop pastes the original on-disk path into the pane. → `docs/features/drop/INDEX.md`
- **focus** — Focus view: mainhead, main slot, dead surface, default focus, focus marker. → `docs/features/focus/INDEX.md`
- **global-terminal** — The Terminal view — one plain shell in the home directory that belongs to no session, a third masthead segment that is never persisted. → `docs/features/global-terminal/INDEX.md`
- **groups** — Rail groups: sections, header summary and popover, select mode, filter, group create, rename, ungroup and delete, persistence. → `docs/features/groups/INDEX.md`
- **ingest** — Hook and status-line ingest endpoints, the envelope that binds an event to a Muster session, seq assigned at ingest. → `docs/features/ingest/INDEX.md`
- **issue** — Issue capture and GitHub issue creation from the dashboard. → `docs/features/issue/INDEX.md`
- **launch** — Launch dialog, repo browse and picker, trust prompt, project-scoped settings write, the claude argv. → `docs/features/launch/INDEX.md`
- **lifecycle** — The session state machine, liveness, reconcile on start, shutdown policy, resume to idle. → `docs/features/lifecycle/INDEX.md`
- **notes** — A persistent, markdown-rendered note per session, edited from the Focus header or a tile's glyph and peeked from the rail card. → `docs/features/notes/INDEX.md`
- **notifications** — Browser and in-page notifications for session, usage and Claude Code events, decided by the daemon and delivered by one dashboard tab. → `docs/features/notifications/INDEX.md`
- **past-sessions** — The launch dialog's Resume tab — a directory's Claude Code sessions listed from transcripts, the running-session guard, resume in the original mode. → `docs/features/past-sessions/INDEX.md`
- **rail** — Rail cards, attention versus manual order, pin, drag reorder, session count. → `docs/features/rail/INDEX.md`
- **reader** — The docs surface — a sanitized markdown reader for a session's plan and the .md files under its directory, with a file nav, outline and pop-out. → `docs/features/reader/INDEX.md`
- **rename** — Muster-owned session title override, inline rename in the mainhead and tiles. → `docs/features/rename/INDEX.md`
- **settings** — Settings dialog and the prefs it edits. → `docs/features/settings/INDEX.md`
- **surfaces** — PTY bridge, xterm pane, the ephemeral shell surface, sizing, one live client per target. → `docs/features/surfaces/INDEX.md`
- **terminal-links** — VS Code-style conveniences in every Muster terminal — ⌘-click URLs and paths, copy on select, ⌘K clears a shell. → `docs/features/terminal-links/INDEX.md`
- **theme** — Muster theme preference and the Claude theme family poll. → `docs/features/theme/INDEX.md`
- **update** — Release check, minisign-verified apply, in-place restart with sessions re-adopted. → `docs/features/update/INDEX.md`
- **usage** — Masthead usage bars, per-model weekly bar, per-session context gauge, usage poll and Keychain read. → `docs/features/usage/INDEX.md`
- 95 records name files in this directory: `go tool kb for <path>` lists them for one file.
<!-- /kb:trailer -->
