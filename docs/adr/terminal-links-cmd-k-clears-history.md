---
id: terminal-links-cmd-k-clears-history
type: decision
status: accepted
date: 2026-12-01
summary: ⌘K on a shell surface sends a clear control frame; the daemon clears the screen and the tmux history; the Claude pane never intercepts ⌘K.
features: [terminal-links, surfaces]
tags: [tmux, ux]
files: []
tests: []
refs: [plan:global-terminal, kb:adr/surfaces-shell-scroll-via-daemon-copy-mode]
supersedes: []
---
**Context.** tmux owns scrollback and xterm keeps none, so a client-side clear cannot reach the history the wheel scrolls through. The prototype sent `Ctrl-L`, which left all the old output one scroll away. Terminal.app and VS Code's ⌘K also wipe the scrollback.

**Options.** (A) Send `Ctrl-L` from the client as input bytes. (B) Add a `clear` control frame that the daemon turns into a screen redraw plus tmux `clear-history`.

**Decision.** B, on `/ws/shell/{id}/{n}` and `/ws/global-shell`. The frame is ignored as unknown on `/ws/terminal/{id}`, and the dashboard never sends it from a Claude pane, because Claude Code owns its own keys.

**Consequences.** It adds one client→server control frame next to `scroll`, read through tmux's own commands and never through pane content. A foreground program receives the `Ctrl-L` bytes as it would from the keyboard.
