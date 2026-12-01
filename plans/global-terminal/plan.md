# Plan: Global terminal and terminal links

**Created**: 2026-12-01
**Status**: completed
**Work Type**: full-stack
**E2E Scope**: new-specs
**Fixture plan**: global-terminal.spec.ts daemon (the global shell is daemon-global, tests assert prefs and restart or kill the daemon); terminal-links.spec.ts daemon (tests read the per-daemon open-command record and assert what it holds)
**Render fixtures**: empty, empty-tiles
**Features**: global-terminal, terminal-links, views, surfaces, update, shortcuts
**Touches**: lifecycle, connection, usage
**Description**: A Terminal view in the masthead switcher with one global shell in `~`, plus ⌘-click URLs and paths, copy on select and ⌘K in every Muster terminal.

## Overview

The masthead view switcher gains a third segment, **Terminal**, after Focus and Tiles. It shows
one full-width shell that belongs to no session and starts in the daemon user's home directory.
It is for quick jobs such as `brew install`. Terminal is a per-window display choice and is
never persisted. The persisted `prefs.view` stays `focus | tiles`, a reload lands on it, and
choosing Focus or Tiles from Terminal sends a prefs change only when the choice differs from
the persisted view. The global shell follows the same rules as a session shell. It is spawned
by an HTTP call and attached over a socket that never spawns
(kb:adr/surfaces-shell-spawn-http-then-attach-ws). It carries no Muster session environment.
It dies on `exit`, at reconcile, on a kill shutdown and on Update-and-restart, and the kill
prompt and the restart confirm both count it.

Every Muster terminal also gets VS Code-style conveniences. This covers the Claude pane, a
session's shells in Focus and in Tiles, and the global terminal:
- ⌘-clicking an `http(s)` URL opens it in a new tab.
- ⌘-clicking an absolute or `~/` path asks the daemon to open it with the Mac's default app.
  Apps, installers and executables are only revealed in Finder, never run.
- Hovering a link underlines it and shows a "⌘-click to open …" hint.
- Selecting text copies it, with a "Copied" notice.
- In shell terminals only, ⌘K clears the screen and the tmux history.

A prototype came first (`plans/global-terminal/prototype-log.md`, accepted 2026-12-01). Its
screenshot `plans/global-terminal/prototype/terminal-tab.png` is what review-browser compares
the Terminal view against. Its shape is not carried here.

## Requirements

### Must Have

**Journeys**
- [ ] REQ-1: Clicking **Terminal** in the masthead shows the Terminal view. It holds one live
  shell whose working directory is the daemon user's home directory, with keyboard focus
  already in the pane.
- [ ] REQ-2: Switching from Terminal to Focus or Tiles and back shows the same shell, with its
  earlier output and any running command intact.
- [ ] REQ-3: Choosing Terminal sends no `PUT /api/prefs`. Choosing Focus or Tiles from Terminal
  shows that view and sends `PUT /api/prefs {"view": …}` only when the choice differs from the
  persisted `prefs.view`. Choosing the persisted view leaves Terminal at once, with no echo
  to wait for.
- [ ] REQ-4: ⌘\ pressed while Terminal is shown returns to the persisted view and sends no
  prefs change. Elsewhere ⌘\ toggles Focus ↔ Tiles exactly as today.
- [ ] REQ-5: A reload, or a new window, opens on the persisted view, never on Terminal.
- [ ] REQ-6: A second window that opens Terminal takes the global shell over. The first
  window's pane shows the existing superseded overlay, and clicking it takes the shell back.
- [ ] REQ-7: When the global shell exits, the Terminal pane shows the overlay
  `shell ended — click to start a new one`. Clicking the pane starts a fresh shell in the home
  directory and attaches to it, and so does choosing Terminal again from another view.
- [ ] REQ-8: While the daemon is down, the Terminal pane shows the existing disconnected
  overlay. When the daemon is back, the pane reattaches by itself: to the same shell if it is
  still running, or to a fresh one if a daemon restart's reconcile killed it.
- [ ] REQ-9: The global shell's lifetime follows a session shell's:
  - it dies at reconcile on daemon start;
  - it dies on an `-on-exit=kill` shutdown;
  - it is counted in the on-exit prompt's shell count;
  - `-on-exit=leave` leaves it running;
  - `Remove` and `End` of any session never touch it.
- [ ] REQ-10: The Update-and-restart confirm names the global shell as `Terminal` whenever it
  is running, because a restart kills it.
- [ ] REQ-11: ⌘-clicking an `http://` or `https://` URL in any Muster terminal opens it in a
  new browser tab. A plain click opens nothing. This covers both a URL found in the text and a
  terminal hyperlink (OSC 8) an application emits.
- [ ] REQ-12: ⌘-clicking an absolute (`/…`) or home (`~/…`) path in any Muster terminal asks
  the daemon to open it, after dropping a trailing `:line` or `:line:col`. The pane's notice
  then reads:
  - `Opened <path>` when the daemon opened it;
  - `Shown in Finder <path>` when the daemon revealed it;
  - `Could not open <path>` on any error.
  A plain click does nothing.
- [ ] REQ-13: The daemon opens an existing folder or ordinary file with the Mac's default app,
  so a folder opens in Finder. It **reveals** in Finder, and never runs, any of these:
  - an app bundle (a directory whose name ends `.app`);
  - a regular file with any execute permission bit set;
  - a file whose extension is, case-insensitively, one of `.app .command .tool .terminal .pkg
    .mpkg .workflow .action .prefpane .jar .fileloc .inetloc`. *Amended (user decision, review cycle 1 code decision item 1, `internal/server/openpath.go:revealExtensions:jar runs via open`): `.jar .fileloc .inetloc` added, see kb:adr/terminal-links-open-path-reveals-launchers.*
  A symlink is classified by what it points to.
- [ ] REQ-14: Selecting text in any Muster terminal puts the selection on the clipboard, and
  the pane's notice shows `Copied`. A selection that is empty or only whitespace copies
  nothing and shows no notice.
- [ ] REQ-15: ⌘K in a shell terminal clears it: a session shell in Focus or in a tile, or the
  global terminal. Afterwards the screen shows only a fresh prompt, and a wheel scroll back
  shows none of the earlier output. In a Claude pane ⌘K is not intercepted and behaves as it
  does today.

**Properties**
- [ ] REQ-16: While Terminal is shown:
  - the Terminal segment has `aria-pressed="true"`;
  - Focus and Tiles have `aria-pressed="false"`;
  - the Tiles density control is hidden;
  - the Focus and Tiles view containers are hidden.
  The New session button stays visible.
- [ ] REQ-17: The Terminal view has a header that reads `Terminal` and then its directory
  `~`, above a pane that fills the rest of the view's width and height.
- [ ] REQ-18: Hovering a detected URL or path in any terminal underlines it, shows a pointer
  cursor and sets the hint `⌘-click to open <text>` as the pane's tooltip. Leaving the link
  clears the tooltip.

### Should Have
- (none)

### Nice to Have
- (none)

## Protocol Contract

This is a delta against `docs/protocol.md`. At approval it is merged there under the anchors
named below.

### HTTP: POST /api/global-shell  (new anchor `global-shell.ensure`)
**Auth**: UI cookie (401 `unauthorized`).
**Request:** no body.

This ensures the global shell is running, much as `kb:anchor/sessions.shell` ensures a
session's first terminal. The shell is the user's interactive `$SHELL` (fallback `/bin/zsh`)
with the daemon user's home directory as its working directory. Its environment holds no
`MUSTER_SESSION`, and Muster writes no settings on its behalf. It runs in its own tmux session
on Muster's socket, which is not a `muster-<id>` session.

The call is idempotent: two windows calling it at once produce one shell. A shell that is
already running is returned untouched. It broadcasts nothing, and the global shell has no
representation on `/ws` and none in SQLite.

**Response 200:**
```json
{ "created": true }
```
- `created`: a boolean, `true` iff this call spawned the shell.

**Errors** (envelope per `kb:anchor/transport`):
- `409 directory_missing` — the home directory cannot be resolved or is not a directory.
  `{ "error": { "code": "directory_missing", "message": "/Users/d/gone no longer exists" } }`
- `500 shell_spawn_failed` — tmux refused the spawn. The message is a fixed phrase, and the
  tmux error goes to the daemon log only.
  `{ "error": { "code": "shell_spawn_failed", "message": "couldn't open a shell — tmux reported an error; see the daemon log" } }`

### WS: `/ws/global-shell` — the global shell PTY bridge  (new anchor `global-shell.ws`)

One socket per live global-terminal surface. It is bridged to a daemon-owned PTY running
`tmux attach` against the global shell's tmux session. **It only attaches**: this route never
spawns, and `kb:anchor/global-shell.ensure` is the only thing that creates the shell.

**Auth**: the UI cookie on the upgrade, plus the `kb:anchor/transport` Origin check.
Pre-upgrade errors are plain HTTP:
- 401 `unauthorized`;
- 409 `no_shell` — the global shell is not running.

**Frames**: exactly as `kb:anchor/terminal.shell-ws`, so the `scroll` frame is included,
together with the new `clear` frame below. The rules are the same:
- raw binary both ways;
- `resize` with the [20, 500] × [5, 300] clamps;
- `pty.Setsize` **then** `tmux resize-window`;
- copy-mode cancelled before input bytes are written to a pane in a mode;
- an unknown text frame is ignored and logged.

**Close codes**: `4000` `superseded`, `4001` `pane_ended` (the shell exited, or was killed
externally) and 1001 going away on daemon shutdown. Neither `4001` nor any other close touches
any session's liveness.

**One-live-client law**: the global shell is its own attach target. Two sockets on it supersede
each other exactly as `kb:anchor/terminal.ws` describes. It never supersedes, and is never
superseded by, any session's Claude socket or terminal socket. An attach marks no session as
seen.

### WS client→server text frame `clear` (on `kb:anchor/terminal.shell-ws` and `kb:anchor/global-shell.ws`)

```jsonc
{ "type": "clear" }
```

The client sends it when the developer presses ⌘K on a shell surface. The daemon clears that
target's tmux pane:
- if the pane is in a mode, it leaves it first;
- the shell is asked to redraw an empty screen with its prompt (the bytes a `Ctrl-L` sends);
- the pane's tmux history is cleared.

Afterwards a `scroll` back finds no output from before the clear. The redraw arrives as
ordinary binary PTY output, and no server→client text frame is introduced. A `clear` on
`kb:anchor/terminal.ws` is an unknown frame there: it is ignored and logged, never fatal, and
the dashboard never sends one from a Claude surface.

### HTTP: POST /api/open-path  (new anchor `terminal.open-path`)
**Auth**: UI cookie (401 `unauthorized`).
**Request:**
```json
{ "path": "~/Documents/notes.md" }
```
- `path`: a string, absolute (`/…`) or home-relative (`~` or `~/…`). `~` expands to the daemon
  user's home directory. The client has already dropped any `:line[:col]` suffix.

The daemon stats the path, following symlinks, then does one of two things:
- **reveal** (`open -R`): when the target is an app bundle (a directory whose name ends `.app`),
  a regular file with any execute bit set, or a file whose extension is, case-insensitively,
  one of `.app .command .tool .terminal .pkg .mpkg .workflow .action .prefpane .jar .fileloc .inetloc`;
- **open** (`open`): anything else that exists, with folders opening in Finder.

It never runs the target.

**Response 200:**
```json
{ "action": "opened" }
```
- `action`: `"opened"` or `"revealed"`.

**Errors:**
- `400 bad_request` — the body is unparseable, `path` is missing or empty, or the path is
  neither absolute nor `~`-prefixed. `~user/…` counts here.
  `{ "error": { "code": "bad_request", "message": "invalid body" } }`
- `404 not_found` — nothing exists at the path.
  `{ "error": { "code": "not_found", "message": "no such file or directory" } }`
- `500 open_failed` — the open command failed. The message is a fixed phrase, and the error goes
  to the daemon log only.
  `{ "error": { "code": "open_failed", "message": "couldn't open the path; see the daemon log" } }`

### HTTP: GET /api/update/restart-impact — changed (anchor `update.restart-impact`)

The response gains one field:
```jsonc
{ "shells": [ { "sessionId": 3, "title": "fix auth" } ],   // unchanged: session terminals only
  "globalShell": true }                                     // new: boolean, true iff the global shell is running
```
`shells` keeps listing only session terminals. The global shell is reported only in
`globalShell`. Reconcile kills it like any terminal, so it belongs to the set a restart kills.

## Schema Changes

No schema changes required.

## UI Specifications

Binding design: `docs/design/design-system.md` §4 (the views), §4.1 (the switcher is a
segmented control, mono `--fs-xs`, with the active segment on `--bg-hover`/`--fg`) and §7
(terminal rules: `scrollback: 0`, the pane contents are never restyled, and the ground follows
Claude's family). Also binding is `docs/design/ux-flows.md` §3.8 (switching views). Visual
reference: `plans/global-terminal/prototype/terminal-tab.png`. §4's "two peer views" table and
§4.1's "`Focus` | `Tiles`" wording get updated by web-impl (Affected Files).

### Views
- **Masthead view switcher**: the existing `group` named `View` gains a third segment button,
  `Terminal`, after `Tiles`, with the same segment styling. Its tooltip is
  `A shell in ~, not tied to any session`.
- **Terminal view**: a peer container of the Focus and Tiles views, filling the same area. It
  holds:
  - a header strip with the title `Terminal`, followed by the directory `~` in mono `--fg-dim`;
  - one terminal pane below it at full width and the remaining height.
  The rail is not shown, because it belongs to Focus.
- **Every terminal pane** gains the link, hover, copy and (shell-only) ⌘K behaviours described
  above. That means the Focus Claude pane, the Focus shell, a tile's Claude and shell surfaces,
  and the Terminal pane. The notices reuse the pane's existing `role="status"` notice.
- **Update-and-restart confirm body**: the global shell counts as one shell titled `Terminal`
  and is listed first:
  - global shell only: `1 plain-terminal shell will close: Terminal. Claude sessions keep running and are re-adopted after the restart.`
  - with two session shells: `3 plain-terminal shells will close: Terminal, fix auth, untitled. Claude sessions keep running and are re-adopted after the restart.`
  - with none: unchanged.

### User Flows
1. Click **Terminal**. The view shows, keyboard focus goes into the pane and the shell starts,
   or is reattached if already running. Type `pwd` and the home directory prints.
2. Click **Focus**. Focus shows, and a prefs PUT is sent only if `prefs.view` was `tiles`.
   Click **Terminal** again and the same shell shows with its output.
3. Type `exit`. The pane shows `shell ended — click to start a new one`. Click it and a fresh
   shell in `~` attaches.
4. Run `echo https://example.com ~/Documents`. Hover the URL to see it underlined and the
   tooltip `⌘-click to open https://example.com`. ⌘-click it and a new tab opens. ⌘-click
   `~/Documents` and Finder opens it, with the notice `Opened ~/Documents`.
5. Drag-select text and release. The clipboard holds it and the notice reads `Copied`.
6. Press ⌘K. The screen clears to a prompt, and scrolling up shows nothing from before.

### States
- **No data yet**: there is no data to wait on. Until the spawn resolves, the pane is empty,
  with no gauge and no spinner. A spawn failure shows the reply's message in the pane's notice,
  as a session shell's spawn failure does.
- **Daemon down**: the existing `disconnected — daemon down` overlay, which reattaches on
  reconnect (REQ-8). Choosing Terminal while the daemon is down shows the same overlay.
- **Ended**: overlay `shell ended — click to start a new one` (REQ-7).
- **Superseded**: the existing `live view opened in another window — click to take back`
  overlay (REQ-6).

### Testable UI Elements

| Element | Role | Name / Text Pattern | Notes |
|---------|------|---------------------|-------|
| Terminal segment | `button` | `Terminal` | inside `group` `View`; `aria-pressed` true/false |
| Focus segment | `button` | `Focus` | existing |
| Tiles segment | `button` | `Tiles` | existing |
| Terminal view | `region` | `Global terminal` | a `<section aria-label="Global terminal">`; hidden unless Terminal is shown |
| Terminal view title | — | `Terminal` | inside the region's header; mono `~` beside it in its own element |
| Terminal view directory | — | `~` | its own element; `textContent` of the header is `Terminal~` (no space between siblings) |
| Pane notice (any terminal) | `status` | `Copied` / `/^Opened .+$/` / `/^Shown in Finder .+$/` / `/^Could not open .+$/` | the existing per-pane `role="status"` notice |
| Ended overlay (Terminal pane) | — | `shell ended — click to start a new one` | the pane's existing overlay element; click spawns and reattaches |
| Superseded overlay | — | `live view opened in another window — click to take back` | existing text |
| Disconnected overlay | — | `disconnected — daemon down` | existing text |
| Link hover hint | — | `⌘-click to open <link text>` | the pane root's `title` attribute while hovering |
| Restart confirm body | — | as UI Specifications › Views | existing element, new text when `globalShell` |

### Invariants

- **INV-1 (prefs only on a real change)**: choosing Terminal never sends `PUT /api/prefs`.
  Leaving Terminal sends one iff the chosen view ≠ the persisted `prefs.view`. Asserted from
  every source state:
  - persisted `focus` and persisted `tiles`;
  - leaving by segment click and by ⌘\;
  - with a `prefs` echo from another window changing `view` while Terminal is shown. Terminal
    stays shown, and leaving by ⌘\ then returns to the *new* persisted view.
  → W1, E3
- **INV-2 (exactly one view)**: at all times exactly one of the Focus, Tiles and Terminal
  containers is visible, and exactly one segment is pressed, the visible one's. Source states:
  focus, tiles, terminal-from-focus, terminal-from-tiles, and a `prefs` echo arriving in each.
  → W1, R1, R2
- **INV-3 (bystanders untouched)**: the global shell and its socket never supersede, end or
  resize a session's Claude or terminal socket, and the reverse holds too:
  - a session's `Remove`, `End` or terminal `DELETE` never touches the global shell;
  - the global shell's exit never changes any session's `alive`.
  Asserted with a live session that has a running terminal present. The hosting views are
  Terminal beside a Focus session and beside a Tiles session. → D6, E6
- **INV-4 (open never runs)**: for an app bundle, an executable file or a listed installer
  extension, `/api/open-path` reveals and never opens. This holds from every path form:
  absolute, `~/`, and a symlink to one. → D3, E9
- **INV-5 (one shell set)**: reconcile's kill, the on-exit count, the kill-shutdown kill and
  restart-impact never disagree about whether the global shell exists: all four include it.
  → D5, D7
- **INV-6 (no session env)**: the global shell's environment never holds `MUSTER_SESSION`,
  whatever environment the daemon was started in. → D8

The link, hover and copy behaviours are delivered in five host surfaces: the Focus Claude pane,
the Focus shell, a tile's Claude pane, a tile's shell, and the Terminal pane. E8 asserts ⌘-click
across all five, and E10 asserts copy in three of them.

#### Carried-over measurements
None. No fact record's value is applied under a changed configuration. The shell-scroll and
busy rules are reused unchanged on a new target.

## Affected Files

This is the planner's impact read, not a fence.

### Daemon (daemon-impl)
- new under `internal/server/globalshell*.go`:
  - REQ-1, REQ-7: `POST /api/global-shell` ensure and `GET /ws/global-shell` attach-only, with
    409 `no_shell`;
  - the `scroll` and `clear` frames, the one-live-client law and close codes.
- `internal/server/server.go`: one registration line for each new feature.
- `internal/server/shells.go` (or wherever the shell socket's text frames are read): REQ-15,
  `clear` on `/ws/shell/{id}/{n}`.
- `internal/server/terminal.go`: REQ-15. A `clear` frame on `/ws/terminal/{id}` stays an
  ignored unknown frame. Only confirm; this likely needs no change.
- `internal/tmux/`: REQ-15, the clear-history operation the `clear` frame needs. REQ-1, a
  name for the global shell's tmux session that reconcile and the shell set recognise.
- `internal/session/reconcile.go`: REQ-9, INV-5. Reconcile kills the global shell at startup
  rather than reporting it as an unknown `muster-` name.
- `internal/session/actions.go`: REQ-9, REQ-10, INV-5. `ShellNames`, `ShellCount` and
  `KillAllShells` include the global shell.
- `internal/server/update.go`: REQ-10, restart-impact's `globalShell`.
- new under `internal/server/openpath*.go`: REQ-12, REQ-13, `POST /api/open-path`, with the
  open command reached through a seam.
- `cmd/musterd/main.go` (flags): a new `-open-cmd <path>` flag, default `/usr/bin/open`. The
  daemon runs `<cmd> <path>` to open and `<cmd> -R <path>` to reveal. This is the E2E
  isolation seam (Implementation Notes).
- `cmd/musterd/onexit.go`: REQ-9. Only confirm that the prompt's count and the kill pass pick
  up the global shell through `ShellCount`/`KillAllShells`.
- `internal/server/CLAUDE.md`: the hand-written Owns line names `globalshell*.go` and
  `openpath*.go`.

### Web (web-impl)
- `web/index.html`: REQ-16, REQ-17, the Terminal segment and the Terminal view container.
- `web/src/features/views.ts`: REQ-3, REQ-4, REQ-5, REQ-16, INV-1, INV-2. A client-only
  "Terminal shown" state beside `app.state.view`, the prefs rule on leaving, and ⌘\ from
  Terminal.
- new under `web/src/features/globalterminal*.ts`: REQ-1, REQ-2, REQ-7, REQ-8. It ensures,
  attaches, reattaches on snapshot or reconnect, and handles the ended overlay. Its
  `TerminalSurface` is constructed through the surface manager's rule (web/src/terminal
  CLAUDE.md invariant).
- `web/src/terminal/pane.ts`: REQ-11, REQ-12, REQ-14, REQ-15, REQ-18. Link providers, hover
  tooltip, copy on select, ⌘K on shell surfaces, and a surface that is not tied to a session.
- `web/src/terminal/overlay.ts`: REQ-7, the ended text for the global pane.
- new under `web/src/terminal/links*.ts`: REQ-12, REQ-18. Pure path detection and the
  `:line[:col]` strip, with no DOM.
- new under `web/src/api/openpath*.ts` and `web/src/api/globalshell*.ts`: the two new
  routes.
- `web/src/api/update.ts`, `web/src/protocol/` (restart-impact type) and
  `web/src/render/update.ts`: REQ-10, `globalShell` and the confirm text.
- `web/src/style.css`: REQ-17, the Terminal view layout and header.
- `web/package.json` and `web/package-lock.json`: REQ-11. The xterm link add-on pinned per
  `docs/conventions.md` § Stack (the row is updated at approval).
- `web/e2e/helpers/daemon.ts`: pass `-open-cmd` **unconditionally** on every scratch daemon,
  pointing at a recording script that appends its argv as one line to a file in the scratch
  dir. Add a helper that reads that record, so no E2E run can open a real Finder window or app.
- `docs/design/design-system.md` §4 and §4.1, and `docs/design/ux-flows.md` §3.8: state the
  third segment, Terminal as a per-window, unpersisted view, and ⌘\ from Terminal.
- `web/src/terminal/CLAUDE.md` and `web/src/features/CLAUDE.md`: the hand-written Owns lines
  name the new modules.

### Existing tests this breaks
- web-tests: `web/src/render/update.test.ts`: the restart-impact text tests, whose input type
  gains `globalShell`.
- web-tests: `web/src/api/update.test.ts`: the restart-impact parse, which now needs
  `globalShell`.
- daemon-tests: `internal/server/update_test.go`: the restart-impact body gains `globalShell`.
- daemon-tests: `internal/session/reconcile_test.go`: any test asserting that a `muster-`
  name outside the two known shapes is reported unknown, if its fixture name collides with the
  chosen global-shell name. The impl log's `## Handoff` confirms this.
- e2e-specs: `web/e2e/views.spec.ts`: any assertion that the `View` group has exactly two
  buttons. The impl log confirms this.

## Edge Cases

1. Two windows click Terminal at once, and both POST ensure. One shell is spawned and both
   replies are 200; then the second attach supersedes the first. → D2, E5
2. The global shell is ended externally (`tmux kill-session`) while it is shown. The socket
   closes `4001` and the ended overlay shows. → E4
3. The global shell exits while Terminal is not shown. Choosing Terminal again spawns a fresh
   shell, never a stale ended overlay. → E4 (shared with edge case 2)
4. The daemon restarts while Terminal is shown. Reconcile kills the shell, and on reconnect the
   pane ensures and attaches a fresh shell in `~`. → E7
5. A `prefs` echo from another window changes `view` while Terminal is shown. Terminal stays
   shown, and leaving by ⌘\ goes to the new persisted view (INV-1). → W1
6. The developer clicks the already-pressed Terminal segment. Nothing changes, no request is
   sent, and an open rename is committed per kb:adr/views-active-segment-click-commits-rename.
   → W1 (shared with edge case 5)
7. Switching to Terminal with a rename open in Focus cancels it, as any view switch does.
   → W1 (shared with edge case 5)
8. ⌘-click on a path whose trailing `:12:3` is not part of the file name: the suffix is dropped
   before the POST. A file literally named `a:12` is not reachable this way, which is accepted.
   → W2
9. A lone `/` or `~`, or a path inside a URL (`https://x.com/a/b`), is not detected as a path
   link. → W2 (shared with edge case 8)
10. A relative path (`src/foo.ts`) is not detected. → W2 (shared with edge case 8)
11. A symlink to an executable is revealed, not opened. → D3
12. `~user/foo` is rejected 400 and the notice reads `Could not open ~user/foo`. → D3 (shared with edge case 11)
13. A path that does not exist gives 404 and `Could not open <path>`. → E9
14. An OSC 8 hyperlink from Claude Code follows the ⌘-click rule. A plain click opens nothing,
    and no confirm dialog appears. → untested: the fake claude binary emits no OSC 8 sequences,
    so V3 reads it.
15. A `file://` or `javascript:` URL is never opened by ⌘-click; only `http(s)` is. → W2 (shared with edge case 8)
16. Selecting text in a Claude pane while Claude Code redraws copies whatever was selected at
    release. → untested: there is no deterministic redraw to race, as the spec states.
17. The clipboard write is refused (permission denied): no `Copied` notice, and nothing
    throws. → W3
18. ⌘K while a command is running (`sleep 30`): the history is cleared, and the shell receives
    the `Ctrl-L` bytes as the running program does. There is no special handling. → untested:
    what a foreground program does with Ctrl-L is that program's.
19. ⌘K on a Claude pane sends no `clear` frame. → E11
20. A `clear` frame arrives on `/ws/terminal/{id}`: it is ignored and logged, and the socket
    stays open. → D4
21. A `scroll` frame arrives on `/ws/global-shell`: it scrolls the global shell's history
    exactly as on a session shell. → D4 (shared with edge case 20)
22. The home directory is missing: `POST /api/global-shell` returns 409 `directory_missing`,
    and the pane notice shows its message. → D2 (shared with edge case 1)
23. A daemon is started with `MUSTER_SESSION` in its environment: the global shell does not
    inherit it. → D8
24. A Remove of a session with running terminals, while the global shell runs, leaves the
    global shell untouched. → D6
25. The on-exit `ask` prompt with only the global shell running (no sessions) still prompts
    and counts 1 shell. → D7
26. `/clear` minting a new `session_id`, hook loss, reordering and no-data-yet nulls don't
    apply: the global shell has no session, no hooks and no state. → untested: there is no
    session-keyed rule in this plan.

## Acceptance Criteria

IDs are unique across the whole section.

### Daemon
- **D1**: `POST /api/global-shell` spawns the shell with its cwd at the daemon's home directory
  and returns `{"created": true}`. A second call returns `{"created": false}` and spawns
  nothing.
- **D2**: `POST /api/global-shell` returns 409 `directory_missing` in the transport envelope
  when the home directory is not a directory.
- **D3**: the open-path classifier reveals an app bundle, an executable file, each listed
  extension and a symlink to an executable. It opens a plain file and a folder. It rejects a
  relative or `~user` path with 400 and a missing path with 404, and runs the open command
  through the seam only.
- **D4**: the `clear` frame on `/ws/shell/{id}/{n}` and `/ws/global-shell` leaves a mode,
  sends the Ctrl-L bytes and clears tmux history. The same frame on `/ws/terminal/{id}` is
  ignored and logged without closing the socket.
- **D5**: reconcile at startup kills a running global shell and does not report it as an
  unknown session.
- **D6**: removing a session with a running terminal leaves the global shell's tmux session
  running.
- **D7**: `ShellNames`, `ShellCount`, `KillAllShells` and restart-impact's `globalShell` all
  include the global shell when it runs, and exclude it when it does not.
- **D8**: the global shell's environment holds no `MUSTER_SESSION` when the daemon's own
  environment does.
- **D9**: `GET /ws/global-shell` refuses with 409 `no_shell` when the global shell is not
  running.

### Web
- **W1**: the view-state logic sends a prefs patch on leaving Terminal iff the chosen view
  differs from the persisted one. It covers ⌘\ from Terminal, an echo arriving while Terminal
  is shown, an active-segment click, and the rename cancel on switching, from both persisted
  views.
- **W2**: path detection finds absolute and `~/` paths with their ranges and drops a trailing
  `:line[:col]`. It ignores a lone `/` or `~`, a relative path and a path inside a URL, and
  URL activation accepts only `http:` and `https:`.
- **W3**: copy on select ignores an empty or whitespace-only selection, and a refused clipboard
  write shows no notice and does not throw.
- **W4**: the restart confirm text lists `Terminal` first when `globalShell` is true, counting
  it in the shell total, and is unchanged when it is false.

### Render
- **R1**: under fixture `empty`, after clicking Terminal, the Terminal segment is pressed,
  Focus and Tiles are not, and the density control and the Focus container are hidden.
- **R2**: under fixture `empty-tiles`, after clicking Terminal, the Terminal segment is pressed,
  Tiles is not, and the density control and the Tiles container are hidden.
- **R3**: under fixture `empty`, the Terminal view's header reads `Terminal` with `~` beside it,
  and its pane spans the view's full width at 1400 and 1024 px.

### E2E
- **E1**: clicking Terminal shows the global shell with keyboard focus in it, and typing `pwd`
  prints the daemon's home directory.
- **E2**: output written in the global shell is still shown after Terminal → Focus → Terminal.
- **E3**: choosing Terminal and then the persisted view sends no `PUT /api/prefs`; choosing the
  other view sends exactly one; and a reload opens on the persisted view.
- **E4**: after `exit` in the global shell, the pane shows `shell ended — click to start a new
  one`, and clicking it gives a fresh shell whose `pwd` prints the home directory.
- **E5**: a second window opening Terminal shows the superseded overlay in the first, and
  clicking it there takes the shell back.
- **E6**: removing a session that has a running terminal while Terminal is open leaves the
  global shell's earlier output and prompt in place.
- **E7**: with Terminal shown, restarting the daemon shows the disconnected overlay and then a
  fresh attached shell once the daemon is back.
- **E8**: ⌘-clicking a URL opens a new page in each of the five host surfaces, and a plain
  click opens none. The hosts are the Terminal pane, the Focus shell, the Focus Claude pane, a
  tile's shell and a tile's Claude pane.
- **E9**: ⌘-clicking an existing `~/` folder shows `Opened <path>` and records an open. An
  executable file shows `Shown in Finder <path>` and records a `-R` reveal. A missing path
  shows `Could not open <path>`.
- **E10**: drag-selecting text puts it on the clipboard and shows `Copied` in the Terminal pane,
  a Focus shell and a Focus Claude pane.
- **E11**: ⌘K in the Terminal pane and in a session shell leaves only a prompt on screen, and a
  wheel scroll back shows none of the earlier output. ⌘K in a Claude pane leaves its content
  unchanged.
- **E12**: hovering a URL in the Terminal pane sets the pane's tooltip to `⌘-click to open
  <url>`.
- **E13**: an `-on-exit=kill` shutdown with the global shell running leaves no global-shell
  tmux session on the socket, and an `-on-exit=leave` shutdown leaves it running.

### Automated Checks

```checks
D10 make test
D11 make lint
D12 go build ./...
D13 make check-render-fixtures
W5 make web-build
W6 make web-test
R4 make render-test
E14 make e2e
K1 make check-kb
```

### Reviewer-Verified

- **V1**: there are no `any` types in new web code.
- **V2**: the Terminal view matches `plans/global-terminal/prototype/terminal-tab.png`: the
  header strip, the title weight, the dimmed mono `~` and a full-bleed pane.
- **V3**: an OSC 8 hyperlink in a pane follows the ⌘-click rule, so a plain click opens nothing
  and no confirm dialog shows (edge case 14). Read it from the link-handler wiring.
- **V4**: no code path passes an open-path target to anything but the `-open-cmd` seam, and no
  path runs the target itself.
- **V5**: the global shell's `TerminalSurface` is constructed and disposed only where the
  surface-manager invariant allows.

## Doc Delta

**global-terminal** — becomes true:
- `docs/features/global-terminal/spec.md` (new, authored at approval) states REQ-1 to REQ-10,
  REQ-15 and REQ-16 to REQ-17 as present-tense product truth:
  - the Terminal segment and view;
  - one global shell in the home directory with no session environment;
  - per-window and never persisted;
  - superseded, ended and disconnected behaviour;
  - the lifetime rules, and the restart confirm naming it.
  Its protocol list is `global-shell.ensure`, `global-shell.ws`.
- Frontmatter globs, staged for the orchestrator to add once the files exist:
  - `go: [internal/server/globalshell*.go]`
  - `web: [web/src/features/globalterminal*.ts, web/src/api/globalshell*.ts]`
  - `e2e: [web/e2e/global-terminal*.spec.ts]`

**global-terminal** — stops being true: nothing (new feature).

**terminal-links** — becomes true:
- `docs/features/terminal-links/spec.md` (new, authored at approval) states REQ-11 to REQ-15
  and REQ-18 as present-tense product truth:
  - ⌘-click URLs and absolute or `~/` paths in every terminal;
  - open versus reveal-in-Finder, and never running a target;
  - the hover hint;
  - copy on select;
  - ⌘K clearing a shell's screen and history through the `clear` frame.
  Its protocol list is `terminal.open-path`.
- Frontmatter globs, staged:
  - `go: [internal/server/openpath*.go]`
  - `web: [web/src/terminal/links*.ts, web/src/api/openpath*.ts]`
  - `e2e: [web/e2e/terminal-links*.spec.ts]`

**terminal-links** — stops being true: nothing (new feature).

**views** — becomes true:
- `docs/features/views/spec.md`: "The masthead view switcher has three segments: Focus, Tiles and
  Terminal (kb:spec/global-terminal)."
- `docs/features/views/spec.md`: "Terminal is per-window and never persisted; choosing Focus or
  Tiles from it sends a prefs change only when the choice differs from the persisted view, and
  the toggle chord from Terminal returns to the persisted view."

**views** — stops being true:
- "The dashboard has two peer views, Focus (kb:spec/focus) and Tiles (kb:spec/tiles), switched
  from a segmented control in the masthead or the toggle chord (kb:spec/shortcuts)". This is
  reworded to: the two persisted peer views, Focus and Tiles, plus the per-window Terminal view.

**surfaces** — becomes true:
- `docs/features/surfaces/spec.md`: "Every surface detects links and paths and copies on select
  (kb:spec/terminal-links)."
- `docs/features/surfaces/spec.md`: "A shell's lifetime rules also cover the global shell
  (kb:spec/global-terminal)."
- `docs/protocol.md` § `kb:anchor/terminal.shell-ws` documents the `clear` frame.

**surfaces** — stops being true: nothing. The body is at about 928 of 1000 words, and the two
pointers fit.

**update** — becomes true:
- `docs/features/update/spec.md`: "Shell surfaces do not survive, so the Update-and-restart
  confirm names them, the global shell as Terminal, from `kb:anchor/update.restart-impact`."

**update** — stops being true:
- "Shell surfaces do not survive, so the Update-and-restart confirm names them from
  `kb:anchor/update.restart-impact`." It is replaced by the sentence above.

## Out of scope

- Relative-path links (`src/foo.ts`): they need the shell's current directory.
- Find inside a terminal.
- A chord for the Terminal segment.
- More than one global terminal, a directory picker for it, or naming it.
- ⌘K in the Claude pane: Claude Code owns its own keys.
- Restoring the global shell across daemon restarts.
- A busy spinner or tick for the global shell: the spec asks for none.

Nothing here is filed to `TODO.md`. These are the spec's own exclusions.

## Implementation Notes

**Hints (non-binding):**
- The prototype's daemon half was about 100 lines. `shellRegistry.PaneExists`, the tmux
  `NewNamedSession`, `interactiveShellArgv()` and `attachAndPump` with
  `pumpShellSocketToPTY` already do almost all of it. The terminal registry keys on
  `terminalKey`, and a key no session can hold gives the global shell its own attach target.
- The name `muster-global-shell` carries `tmux.HasSessionPrefix`. Today that makes reconcile
  report it as *unknown* and never kill it (`classifyTmuxNames`,
  `internal/session/reconcile.go`). The name's parse has to join the shell set that
  `ShellNames` and reconcile share (`tmux.IsShellSessionName` today).
- tmux's `scroll-on-clear` (on by default since 3.3) pushes the cleared screen into history.
  So clearing history before the shell has redrawn after Ctrl-L can leave the old screen
  scrollable. Measure the order against E11 rather than reason about it.
- `@xterm/addon-web-links` 0.12.0 ran against xterm 6.0.0 in the prototype. Path links need a
  separate `registerLinkProvider`. For OSC 8 links, xterm's `linkHandler` option defaults to a
  confirm dialog on a plain click, so set it explicitly.
- `navigator.clipboard.writeText` works on `http://localhost`, which is a secure context.
- `render/update.ts`'s `renderRestartImpact` builds the confirm text. `RestartImpactShell` is
  the type to extend alongside it.

**Doc upkeep (orchestrator):**
- At Completion, flip the proposed ADRs below to accepted.
- doc-reconcile applies the Doc Delta.
- The new feature specs' frontmatter globs land once the files exist.
- `docs/conventions.md` § Stack names the link add-on; this is done at approval.

**Decisions** (written as `status: proposed` ADRs at approval):
- kb:adr/global-terminal-view-per-window-not-persisted: Terminal is a client-only third
  segment, never a `prefs.view` value. Leaving it sends prefs only on a real change.
- kb:adr/global-terminal-shell-lives-like-a-session-shell: one global shell in `~`, spawned by
  HTTP and attached over a socket that never spawns. It dies at reconcile, on kill shutdown and
  on restart, is counted wherever shells are counted, and carries no session env.
- kb:adr/terminal-links-open-path-reveals-executables: ⌘-click on a path opens through the
  daemon, and apps, installers and executables are revealed in Finder, never run.
- kb:adr/terminal-links-cmd-k-clears-history: ⌘K on a shell sends a `clear` control frame. The
  daemon clears the screen and the tmux history, and the Claude pane is never intercepted.
- kb:adr/stack-terminal-links-xterm-web-links-addon: URL detection uses xterm's own
  `@xterm/addon-web-links`, pinned beside addon-fit. Path detection is a hand-written link
  provider.
