---
id: global-terminal
type: spec
status: active
date: 2026-12-01
summary: The Terminal view — one plain shell in the home directory that belongs to no session, a third masthead segment that is never persisted.
features: [global-terminal]
tags: [ux, tmux]
go: [internal/server/globalterminal*.go, internal/session/globalshell*.go]
web: [web/src/features/globalterminal*.ts, web/e2e/helpers/global-terminal.ts, web/render/global-terminal.spec.ts, web/render/helpers/global-terminal.ts]
e2e: [web/e2e/global-terminal.spec.ts]
protocol: [global-shell.ensure, global-shell.ws]
refs: [kb:adr/global-terminal-view-per-window-not-persisted, kb:adr/global-terminal-shell-lives-like-a-session-shell, kb:adr/surfaces-shell-spawn-http-then-attach-ws, kb:adr/surfaces-shell-pane-carries-no-session-env, kb:adr/surfaces-shell-dies-at-kill-shutdown-too, kb:adr/surfaces-one-live-client-per-attach-target, kb:adr/views-focus-and-tiles-peers]
---
The developer gets a shell that belongs to no session, for quick jobs such as a `brew install`,
without borrowing a session's terminal.

## The view

The masthead view switcher holds a third segment, **Terminal**, after Focus and Tiles
(kb:spec/views). Choosing it shows the Terminal view in place of Focus or Tiles: a header reading
`Terminal` with its directory `~`, above one full-width terminal pane with keyboard focus already
in it. While it shows, its segment is pressed, Focus and Tiles are not, and the Tiles density
control is hidden; the New session button stays.

Terminal is per-window and never persisted (kb:adr/global-terminal-view-per-window-not-persisted).
Choosing it sends no prefs change; choosing Focus or Tiles from it shows that view and sends one
only when the choice differs from the persisted view. The toggle chord pressed from Terminal
returns to the persisted view. A reload or a new window opens on the persisted view.

## The global shell

There is one global shell. It runs the user's interactive shell in the daemon user's home
directory with no Muster session environment (kb:adr/surfaces-shell-pane-carries-no-session-env),
spawned by `kb:anchor/global-shell.ensure` and attached over `kb:anchor/global-shell.ws`, which
never spawns (kb:adr/surfaces-shell-spawn-http-then-attach-ws). It is not a session: no row, card,
state or wire message.

Switching away and back shows the same shell, its output and any running command intact. A second
window that opens Terminal takes the shell over, and the first shows the click-to-reclaim overlay
(kb:adr/surfaces-one-live-client-per-attach-target). When the shell exits, the pane reads
`shell ended — click to start a new one`; clicking it, or choosing Terminal again, starts a fresh
shell in `~`. While the daemon is down the pane shows the disconnected overlay and reattaches when
it is back — to a fresh shell if a restart killed the old one.

## Lifetime

The global shell lives like a session shell (kb:adr/global-terminal-shell-lives-like-a-session-shell,
kb:adr/surfaces-shell-dies-at-kill-shutdown-too): it dies on `exit`, at reconcile on start, on a
kill shutdown and on Update-and-restart; the on-exit prompt counts it and `leave` leaves it
running; the Update-and-restart confirm names it `Terminal`. No session's End or Remove touches
it, and its exit touches no session.

## Does not

Restore across daemon restarts, run more than one global shell, take a directory or a name, or
show a busy indicator.
