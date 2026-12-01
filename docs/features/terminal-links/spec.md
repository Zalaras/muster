---
id: terminal-links
type: spec
status: active
date: 2026-12-01
summary: VS Code-style conveniences in every Muster terminal — ⌘-click URLs and paths, copy on select, ⌘K clears a shell.
features: [terminal-links]
tags: [ux]
go: [internal/server/openpath*.go]
web: [web/src/terminal/links*.ts, web/src/terminal/copy*.ts, web/e2e/helpers/terminal-links.ts]
e2e: [web/e2e/terminal-links.spec.ts]
protocol: [terminal.open-path]
refs: [kb:adr/terminal-links-open-path-reveals-executables, kb:adr/terminal-links-open-path-reveals-launchers, kb:adr/terminal-links-osc8-needs-tmux-3-4, kb:adr/terminal-links-cmd-k-clears-history, kb:adr/stack-terminal-links-xterm-web-links-addon, kb:adr/stack-terminal-rendering-xterm-js, kb:adr/surfaces-shell-scroll-via-daemon-copy-mode]
---
Every Muster terminal — the Claude pane, a session's shells in Focus and in Tiles, and the global
terminal (kb:spec/global-terminal) — works like VS Code's terminal in four ways.

## Links

⌘-clicking an `http://` or `https://` URL opens it in a new browser tab; this holds for a URL in
the text and for an application's OSC 8 hyperlink on tmux 3.4 or newer (on tmux 3.2 and 3.3 it
shows as plain text; plain-text URLs and paths work on any version, kb:adr/terminal-links-osc8-needs-tmux-3-4). A plain click opens nothing, and no other
scheme opens. ⌘-clicking an absolute (`/…`) or home (`~/…`) path asks the daemon to open it
(`kb:anchor/terminal.open-path`), after dropping a trailing `:line` or `:line:col`; relative paths
are not detected. The daemon opens an existing folder in Finder and a file in its default app, but
only reveals an app, an installer, an executable, a jar or a `.fileloc`/`.inetloc` location file
in Finder and never runs it
(kb:adr/terminal-links-open-path-reveals-executables, kb:adr/terminal-links-open-path-reveals-launchers). The pane's notice reads `Opened <path>`,
`Shown in Finder <path>` or `Could not open <path>`.

Hovering a URL or path underlines it, shows a pointer, and sets the pane's tooltip to
`⌘-click to open <text>`.

## Copy on select

Selecting text puts it on the clipboard and the pane's notice shows `Copied`. An empty or
whitespace-only selection copies nothing.

## ⌘K clears a shell

⌘K in a shell terminal sends a `clear` frame (`kb:anchor/terminal.shell-ws`); the daemon clears the
screen to a fresh prompt and wipes the tmux history, so scrolling back finds nothing from before
(kb:adr/terminal-links-cmd-k-clears-history). The Claude pane never intercepts ⌘K — Claude Code
owns its keys.

## Does not

Detect relative paths, find inside a terminal, or run anything it opens.
