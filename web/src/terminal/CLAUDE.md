# web/src/terminal — xterm pane and bridge

**Owns**: the `TerminalSurface` in `pane.ts` (xterm.js instance, a Claude, shell or global-shell socket, one overlay element, ⌘-click links, copy on select, shell ⌘K) plus pure halves: close-code to overlay mapping, drop classification and path escaping, the shared `role="status"` notice, link detection and the open-path notice text (`links.ts`), copy-on-select policy (`copy.ts`), the pure per-session terminal list (`terminals.ts`), the `claude | shell | docs` control's reducer (`surfaceswitch.ts`) — its DOM half is `web/src/render/surfaceseg.ts`. Which surfaces exist is `web/src/features/surfaces.ts`'s decision. **Features**: drop, reader, surfaces.

**Invariants** (violations are review-Critical):
- Only the surface manager constructs or disposes a `TerminalSurface`; no render path opens a socket, never for an `alive:false` session.
- One live client per attach target: a session's Claude socket and shell socket coexist and never supersede each other (kb:adr/surfaces-one-live-client-per-attach-target).
- `4000 superseded` and `4001 pane_ended` are the only close codes with their own meaning; everything else reads as "disconnected" (kb:anchor/terminal.ws).
- Session state is never derived from terminal output; the pane and its snapshot are display only (kb:adr/actions-pane-snapshot-display-only).
- The terminal ground follows Claude Code's theme family regardless of the dashboard theme (kb:adr/theme-terminal-ground-follows-claude-family).
- Pure modules (`overlay.ts`, `drop.ts`, `notice.ts`) take no `HTMLElement` and no WebSocket.

**Exemplar**: `overlay.ts` + `overlay.test.ts` — a pure mapping beside the DOM module that calls it; copy this shape for new bridge logic.

**Gotchas**:
- The `4001` overlay lives about 25 ms before the dead surface replaces it; no test asserts it (kb:adr/process-transient-displays-not-oracles).
- `render/surfaceseg.ts`'s segment control is built once per host and mutated afterwards, never rebuilt on a render tick (kb:lesson/select-rebuilt-every-tick-passed-selectoption).
- Fit is observed, never pattern-matched from footer geometry (kb:lesson/tiles-never-refit-behind-pattern-match).
- Dropped paths escape Terminal.app-style: backslash before every space and metacharacter, non-ASCII untouched (`drop.ts`).
- Drop wiring (`dropwire.ts`) attaches to a surface from outside, through the small `DropSurface` interface — like `render/dragreorder.ts`'s `install*(root, ...)` shape, never built into `TerminalSurface`'s own constructor.
- `docs` never has a `TerminalSurface` (kb:adr/reader-docs-is-third-surface-segment) — `isSurfaceAttachable` always answers `false` for it; the reader lives in `web/src/features/reader.ts`/`web/src/render/reader.ts`, not here.

<!-- kb:trailer -->
<!-- kb:hash 2aa29e593db158e3 -->
- **drop** — File drop pastes the original on-disk path into the pane. → `docs/features/drop/INDEX.md`
- **surfaces** — PTY bridge, xterm pane, the ephemeral shell surface, sizing, one live client per target. → `docs/features/surfaces/INDEX.md`
- **terminal-links** — VS Code-style conveniences in every Muster terminal — ⌘-click URLs and paths, copy on select, ⌘K clears a shell. → `docs/features/terminal-links/INDEX.md`
- 15 records name files in this directory: `go tool kb for <path>` lists them for one file.
<!-- /kb:trailer -->
