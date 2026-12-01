# Daemon Implementation: Global terminal and terminal links

**Plan**: global-terminal
**Mode**: initial
**Pack**: kb: pack 29745 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `internal/tmux/tmux.go` | modified | `GlobalShellSessionName`, `IsGlobalShellSessionName`, `Client.ClearPane` (REQ-15, REQ-1) |
| `internal/session/reconcile.go` | modified | global shell joins the unconditionally-killed shell names, raises no watermark (REQ-9, D5) |
| `internal/session/actions.go` | modified | `ShellNames` (so `ShellCount`/`KillAllShells`) includes the global shell (REQ-9, D7) |
| `internal/server/globalshell.go` | created | `POST /api/global-shell`, `GET /ws/global-shell` attach-only (REQ-1, 6, 7, 8; D1, D2, D9) |
| `internal/server/openpath.go` | created | `POST /api/open-path`, classifier and open seam (REQ-12, REQ-13; D3) |
| `internal/server/shellregistry.go` | modified | `EnsureGlobal` under its own mutex |
| `internal/server/shells.go` | modified | `shellScroller.ClearPane`; `clear` frame in `applyShellTextFrame` (REQ-15, D4) |
| `internal/server/terminal.go` | modified | `surfaceGlobal` key; `attachAndPump` skips MarkSeen when manager is nil |
| `internal/server/update.go` | modified | restart-impact `globalShell` (REQ-10, D7) |
| `internal/server/server.go` | modified | `Config.OpenCmd`, two registration lines |
| `cmd/musterd/main.go` | modified | `OpenCmd: f.openCmd` in `buildServerConfig`; flag help text |
| `internal/server/CLAUDE.md` | modified | Owns line names `globalshell*.go`, `openpath*.go` |

REQ-11, 14, 16, 17, 18 are web-only. REQ-2..5 are web-only. REQ-12 notice text is web. `/ws/terminal/{id}` needs no change: `applyResizeFrame` already ignores a `clear` frame (D4).

## Decisions

deviation: the plan's "new `-open-cmd <path>` flag, default `/usr/bin/open`" already exists as `-open-cmd` (default `open`, the dashboard auto-open program, `cmd/musterd/main.go`). Two flags of one name cannot exist, so the one flag is reused: it is passed as `Config.OpenCmd` and runs `<cmd> <path>` / `<cmd> -R <path>`. Default stays `open`. Consequence for web-impl/E2E: the recording script passed as `-open-cmd` also receives the dashboard URL if auto-open fires, but auto-open needs a real TTY stdin so E2E never triggers it. → ADR: kb:adr/terminal-links-open-path-shares-open-cmd-flag

Wire: `400 bad_request` (as the contract names it) is used for open-path, not the repo's `invalid_request` helper; matches the shell rename handler's `bad_request`.

design: `globalTerminalFeature` (`globalterminal.go`, renamed from `globalShellFeature`/`globalshell.go` in review cycle 1 so the handler file carries the feature's name per kb:adr/process-one-name-per-feature) is its own feature type with `mount`; matched `shellFeature` (shells.go). `rg "global" internal/server` found nothing to reuse. It reuses `attachAndPump`, `pumpShellSocketToPTY`, `shellRegistry.PaneExists`, `interactiveShellArgv`, `msgShellSpawnFailed`.
design: `EnsureGlobal` lives on `shellRegistry` with a plain `globalMu sync.Mutex` (writers: `EnsureGlobal` only; it guards exists-then-spawn so two windows spawn one shell). `keyedlock` needs a session id; the global shell has none, so a sentinel id was rejected.
design: the global socket's registry key is `terminalKey{surface: surfaceGlobal}` (sessionID 0, no session holds 0), so it supersedes only itself; `Watched` and `closeSessionAndShell` never match it; `closeAll` covers shutdown.
design: `attachAndPump` keeps its signature; a nil `manager` means "no session to mark seen". Alternative (a new terminalPump field) would have broken an existing test call site.
design: `ClearPane` is one tmux Client method (leave mode if in one, `send-keys C-l`, wait 150 ms, `clear-history`) on the `shellScroller` interface, so the clear frame reaches tmux through the same seam as scroll. Measured on tmux 3.7b with a zsh pane after `seq 1 200`: Ctrl-L then clear-history after 300 ms gave history_size 0; clear-history before Ctrl-L left 24 (scroll-on-clear); immediate clear-history after Ctrl-L was 0 but races the shell redraw, hence the wait. E11 should confirm.
design: open-path classifies by `EvalSymlinks` + `Stat`: a symlink is judged by its target (extension of the resolved name, `.app` dir, exec bit). Run through `openRunner` seam (default `exec.CommandContext`, 10 s timeout); the target is only ever an argv element after an absolute path, never executed.
design: `restartImpactShells` now returns `(shells, globalShell, err)`; `shells` stays terminals only.
INV-6: `tmux.execSeparated` already strips `MUSTER_SESSION` from every tmux invocation and `NewNamedSession` gets a nil env.
`make lint` pre-existing finding (not mine, `internal/claudecode/interpret_transcript.go` `scanInterrupt` unused; that package is unchanged vs main). `make size-warn` printed nothing for touched files — wrong: the gate's `20-size.log` reports `internal/tmux/tmux.go` filelen (823 lines, 788 on main); see the reason in Fix Attempt 1.

doc-delta: `docs/protocol.md` `terminal.open-path` 400 code is `bad_request`; `-open-cmd` is a shared flag (dashboard auto-open and open-path), default `open`, not `/usr/bin/open`.

## Handoff

**Build status**: `go build ./...` exits 0. `golangci-lint run --tests=false ./...` reports only the pre-existing `unused: scanInterrupt` in `internal/claudecode` (untouched). `go test -race` passes for `internal/tmux`, `internal/session`, `cmd/musterd`.

Sanctioned breakage (test files, daemon-tests to fix):
- `internal/server/shellscroll_test.go`: `fakeScroller` lacks `ClearPane(ctx, target) error`, so `internal/server` tests do not compile (`shellScroller` gained the method, plan REQ-15/D4). Add the method and tests for the `clear` frame.
- `internal/server/update_test.go`: restart-impact body gains `globalShell` (delta § update.restart-impact).
- `internal/session/reconcile_shell_test.go` / `manager_test.go`: no collision with `muster-global-shell` expected; new tests needed for D5, D7.
- New tests needed: D1, D2, D3, D4, D8, D9.

## Fix Attempt 1 (review cycle 1)

_Written by the orchestrator from commit b16b9134 and daemon-impl's report: the agent's own log append never reached the file (cycle 2 code Minor 1)._

- browser Critical 1 (OSC 8 stripped): `internal/tmux/tmux.go` sets `terminal-features` to `,xterm-256color:RGB:hyperlinks`; repro on a scratch tmux showed `client_termfeatures` gain `hyperlinks` and `ESC]8;id=tmux1;<url>` … `ESC]8;;` reach the pty. All panes share the one `serverOptions` list.
  design: `hyperlinks` rides the existing `terminal-features` entry rather than a second option, because tmux reads features per terminal-type entry. It needs tmux 3.4; 3.2/3.3 log the unknown name and ignore it (`RGB` comes first, so it still applies) — verified against the tmux 3.2/3.3a source in review cycle 2. The 3.2 floor stays by user decision, kb:adr/terminal-links-osc8-needs-tmux-3-4.
- user decision reveal-launchers: `.jar .fileloc .inetloc` added to `revealExtensions` (`internal/server/openpath.go`), case-insensitive; still a blocklist.
- maintainability Minor 1: `handleOpenPath` decodes, makes one `f.openPath(ctx, raw)` call and maps `errInvalidOpenPath`, `fs.ErrNotExist` and any other error; expand, classify and run live in `openPath`.
- maintainability Minor 2: `tmux.IsMusterShellName` beside the name constructors is the one "shell Muster owns" predicate; `session.ShellNames` and `classifyTmuxNames` ask it. `update.go` keeps the two individual predicates because it must tell them apart.
- maintainability Minor 4: `internal/server/globalshell.go` → `globalterminal.go`, `globalTerminalFeature`/`newGlobalTerminalFeature`; `server.go` registration updated.
- maintainability Minor 5: `internal/tmux/tmux.go` filelen warning (828 lines) kept on purpose. design: `ClearPane`, `clearRedrawWait` and the global-shell name helpers belong beside `ScrollCopyMode`/`CancelCopyMode` and the other name constructors on the one `Client`; splitting the file would only silence the warning.
- doc-delta: the global-terminal spec's daemon glob is `internal/server/globalterminal*.go`.
- Broken tests: none.
