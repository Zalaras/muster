# Spec: Global terminal and terminal links

**Plan**: global-terminal
**Created**: 2026-12-01
**Features**: new: global-terminal, new: terminal-links, views, surfaces
**Status**: Approved

## Goal

Give the developer a shell that belongs to no session — a **Terminal** segment beside Focus and
Tiles that opens a shell in `~` — for quick jobs such as a `brew install` without borrowing a
session's terminal. And make every Muster terminal easier to work with, VS Code-style: ⌘-click a
URL or a path to open it, selecting text copies it, ⌘K clears a shell.

Picks up two items of the `TODO.md` entry "Richer terminal functionality" (a global terminal
untethered from any session; richer shell interaction). Closes no GitHub issue.

## Background & Context

- Views today: two peer views, Focus and Tiles, switched in the masthead or by ⌘\, the choice a
  daemon-side pref adopted only from the `prefs` echo (kb:adr/views-focus-and-tiles-peers,
  kb:spec/views).
- A session's shell terminals are attach targets, not sessions: no row, card, state or wire kind,
  forgotten on restart (kb:adr/surfaces-shell-is-attach-target-not-session). They die on `exit`,
  Remove, reconcile and a kill shutdown, which also counts them in its prompt
  (kb:adr/surfaces-shell-dies-at-kill-shutdown-too). The pane carries no session environment
  (kb:adr/surfaces-shell-pane-carries-no-session-env).
- One live client per attach target (kb:adr/surfaces-one-live-client-per-attach-target).
- A shell pane's wheel scroll runs through tmux copy-mode with tmux mouse mode off, so browser
  drag-to-select keeps working (kb:adr/surfaces-shell-scroll-via-daemon-copy-mode); xterm keeps
  no scrollback of its own (kb:spec/surfaces "The bridge").
- Terminals render with xterm.js (kb:adr/stack-terminal-rendering-xterm-js), the same engine
  VS Code's terminal uses, which ships a link-detection add-on.
- `TODO.md` also files a **Monitor view** as a third view beside Focus and Tiles. This spec takes
  the third segment for Terminal; Monitor, when specced, becomes a fourth.

## Scope

**In Scope:**
- A Terminal segment in the masthead view switcher showing one global shell in `~`.
- In every Muster terminal (Claude pane, session shells, global terminal): ⌘-click URLs,
  ⌘-click absolute and `~/` paths, copy on select.
- ⌘K clears the screen in shell terminals (session shells and the global terminal).

**Out of Scope:**
- Relative-path links (`src/foo.ts`), which need the shell's current directory.
- Find inside a terminal.
- A chord for the Terminal segment.
- More than one global terminal, a directory picker for it, or naming it.
- ⌘K in the Claude pane (Claude Code owns its own keys).
- Restoring the global shell across daemon restarts.

## Requirements

**Journeys**
1. Clicking **Terminal** in the masthead shows a full-width shell whose working directory is the
   home directory, ready to type into with keyboard focus already in it.
2. Switching to Focus or Tiles and back to Terminal shows the same shell, with its earlier output
   and any running command intact.
3. ⌘-clicking a URL in any Muster terminal opens it in a new browser tab; a plain click does not.
4. ⌘-clicking an absolute or `~/` path that exists in any Muster terminal opens it with the Mac's
   default app (a folder in Finder), and a notice confirms it; a path that does not exist shows a
   "could not open" notice instead.
5. Selecting text in any Muster terminal puts it on the clipboard, with a short "Copied" notice.
6. ⌘K in a shell terminal clears its screen and leaves the prompt ready.
7. Choosing Focus or Tiles from Terminal returns to that view; choosing the view that was already
   persisted sends no prefs change.

**Properties**
8. While Terminal is shown, its segment is pressed, Focus and Tiles are not, and the Tiles density
   control is hidden.
9. The Terminal view has a header naming it "Terminal" with its directory `~`.
10. Hovering a link or path in any terminal underlines it and shows a "⌘-click to open …" hint.

## Edge Cases & Considerations

_Defaults approved by the developer 2026-12-01 (the prototype ran only the happy path):_

- **Reload / second window**: Terminal is per-window and not persisted; a reload lands on the
  persisted Focus or Tiles view. A second window opening Terminal takes the shell over and the
  first shows the usual "superseded — click to reclaim" overlay.
- **`exit` in the global shell**: the view shows the ended state; choosing Terminal again (or
  clicking the pane) starts a fresh shell in `~`.
- **Lifetime**: the global shell lives like a session shell — dies on `exit`, reconcile at start
  and a kill shutdown, and is counted in the kill prompt; `leave` leaves it running.
- **Daemon down**: the pane shows the disconnected overlay and reattaches when the daemon is back,
  like every other surface.
- **⌘\\** keeps toggling Focus ↔ Tiles; pressed while Terminal is shown, it returns to the
  persisted view.
- **Selection in a Claude pane** while Claude Code is redrawing: the copy is whatever was selected
  at release; no special handling.

## Acceptance Criteria
- [ ] Clicking Terminal shows a shell whose `pwd` prints the home directory, with focus in it.
- [ ] Output typed into the global shell is still there after Focus → Terminal.
- [ ] ⌘-click on a URL in the global terminal, a session shell and a Claude pane opens a new tab;
      a plain click opens nothing.
- [ ] ⌘-click on an existing `~/…` path opens it and shows a notice; a missing path shows
      "could not open".
- [ ] Selecting text in a terminal puts it on the clipboard and shows "Copied".
- [ ] ⌘K in a shell terminal clears the screen; in a Claude pane it does nothing new.
- [ ] With Terminal shown, its segment is pressed, the others are not, and density is hidden.
- [ ] Each edge case above behaves as written.

## Feature Spec Delta
**global-terminal** — new feature; `/plan-work` authors `docs/features/global-terminal/spec.md`.

**terminal-links** — new feature (⌘-click URLs and paths, copy on select, ⌘K in shells);
`/plan-work` authors `docs/features/terminal-links/spec.md`.

**views** — becomes true:
- The masthead view switcher has three segments: Focus, Tiles and Terminal (kb:spec/global-terminal).
- Terminal is per-window and never persisted; choosing Focus or Tiles from it sends a prefs change
  only when the choice differs from the persisted view.

**views** — stops being true:
- "The dashboard has two peer views, Focus (kb:spec/focus) and Tiles (kb:spec/tiles), switched
  from a segmented control in the masthead" — reworded to the two persisted views plus Terminal.

**surfaces** — becomes true:
- Every surface detects links and paths and copies on select (kb:spec/terminal-links).
- A shell's lifetime rules also cover the global shell (kb:spec/global-terminal).

**surfaces** — stops being true:
- nothing (body is at 928 of 1000 words; the two pointers above fit).

## References
- `plans/global-terminal/prototype-log.md` (rounds 0–1, accepted 2026-12-01)
- `plans/global-terminal/prototype/terminal-tab.png`
- `TODO.md` "Richer terminal functionality", "Monitor view"
- kb:adr/views-focus-and-tiles-peers, kb:adr/surfaces-shell-is-attach-target-not-session,
  kb:adr/surfaces-shell-dies-at-kill-shutdown-too, kb:adr/surfaces-one-live-client-per-attach-target,
  kb:adr/surfaces-shell-scroll-via-daemon-copy-mode, kb:adr/stack-terminal-rendering-xterm-js
