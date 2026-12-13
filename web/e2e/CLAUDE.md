# web/e2e — Playwright specs, faked Claude

**Owns**: one `<feature>.spec.ts` per feature plus `helpers/<feature>.ts` locators and oracles. Claude Code is faked by hook and status-line POSTs from `helpers/payloads.ts`; a real `claude` runs only in `test/canary`. `helpers/fixtures.ts` and `web/playwright.config.ts` are web-impl's, never e2e-specs'. **Features**: actions, connection, drop, focus, ingest, issue, launch, lifecycle, rail, reader, rename, shortcuts, surfaces, theme, tiles, update, usage, views.

**Level**: a spec here is a journey — it launches, posts hooks, restarts or kills, and asserts what the daemon and the UI show together. A property of the display for a given state (layout, token, density, chord) is a render test under `web/render/` against a generated fixture, and e2e-lint rule 6 fails any test added on the branch, in any spec, that never touches the daemon (`// journey: <why>` in the block marks a daemon-served page it cannot see), and rule 7 warns on an added test whose only daemon contact is its launch (kb:adr/process-test-levels-journey-property-logic). How to write a test here: `docs/conventions.md` § Writing tests.

**Invariants** (review-Critical; `web/scripts/e2e-lint.sh` fails the run):
- Daemons come only from `helpers/fixtures.ts`: `daemon` per test by default, `startDaemon(opts)` for computed options, `fileDaemon()` only when every test is title-scoped (kb:adr/process-e2e-explicit-fixtures).
- Import `test`, `expect`, types from `./helpers/fixtures`, never `@playwright/test` (kb:adr/process-e2e-lint-mechanises-fixture-rules).
- No fixed sleep; waits are web-first expects, `settleFor()` only for a stays-unchanged check (kb:adr/process-e2e-one-load-policy).
- Assert the settled state, never the transient "session ended" overlay (kb:adr/process-transient-displays-not-oracles).
- Payload shapes come from measured captures, never invented (kb:lesson/two-wire-shapes-accepted-hides-disagreement).
- No spec reaches a real host: `helpers/usageapi.ts`, `helpers/ghapi.ts`, `helpers/releases.ts` fake usage, Issues and Releases.

**Exemplar**: `theme.spec.ts` + `helpers/theme.ts` — header records the fixture choice, locators by role and accessible name; copy this shape.

**Gotchas**:
- Every daemon owns its port, data dir and tmux socket; a stale server tests the wrong build (kb:adr/process-e2e-per-run-ports-and-sockets-no-reuse).
- A build beside `make e2e` rewrites the served bundle mid-sweep; re-run clean before believing a red (kb:lesson/concurrent-build-invalidates-running-e2e).
- A flake fix is proven by `make e2e-soak SPEC=<file> N=10`, never a widened timeout or retry (kb:adr/process-e2e-no-playwright-retries).
- `sessionCard()` matches by substring; `uniqueTitle()` on a shared daemon.
- A tile's rename button and an off-screen chip share an accessible name (the title); `offScreenChip()` excludes `article.tile *`, so scope locators to the host.

<!-- kb:trailer -->
<!-- kb:hash 96a07a877973b7ed -->
- **actions** — Stop, Resume, Remove and Restart a session, the pane snapshot for dead sessions, confirm dialogs. → `docs/features/actions/INDEX.md`
- **card-location** — The card's launch directory, its branch kept fresh by the repo poll, where Claude works when elsewhere, the directories added to it, and the bind's model name. → `docs/features/card-location/INDEX.md`
- **cli** — Client commands on the musterd binary that wrap the daemon's HTTP API — one command per dashboard route, run by a person from a shell. → `docs/features/cli/INDEX.md`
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
- **reader-find** — The reader's own find bar — case-insensitive matches in the rendered document alone, highlighted without touching the sanitized body, in every reader host. → `docs/features/reader-find/INDEX.md`
- **rename** — Muster-owned session title override, inline rename in the mainhead and tiles. → `docs/features/rename/INDEX.md`
- **shortcuts** — Keyboard chords routed to views, focus and tiles. → `docs/features/shortcuts/INDEX.md`
- **surfaces** — PTY bridge, xterm pane, the ephemeral shell surface, sizing, one live client per target. → `docs/features/surfaces/INDEX.md`
- **terminal-links** — VS Code-style conveniences in every Muster terminal — ⌘-click URLs and paths, copy on select, ⌘K clears a shell. → `docs/features/terminal-links/INDEX.md`
- **theme** — Muster theme preference and the Claude theme family poll. → `docs/features/theme/INDEX.md`
- **tiles** — Tiles view: a tab per group over a capped grid of live tiles, off-screen chip row, tab bar, inbox, tile drag. → `docs/features/tiles/INDEX.md`
- **update** — Release check, minisign-verified apply, in-place restart with sessions re-adopted. → `docs/features/update/INDEX.md`
- **usage** — Masthead usage bars, per-model weekly bar, per-session context gauge, usage poll and Keychain read. → `docs/features/usage/INDEX.md`
- **views** — Focus and Tiles switch, view containers. → `docs/features/views/INDEX.md`
- 17 records name files in this directory: `go tool kb for <path>` lists them for one file.
<!-- /kb:trailer -->
