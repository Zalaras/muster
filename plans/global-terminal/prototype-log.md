# global-terminal — prototype log

Started 2026-12-01. Weekly usage at start: 30.0%.

## Description

A global terminal: a third tab beside Focus and Tiles at the top that opens a shell in `~`,
for quick jobs (a `brew install`) without borrowing a session's terminal. Plus, in every
Muster terminal: ⌘-click a link/URL to open it, and other conveniences in the same spirit
(VS Code's xterm-based terminal is the reference).

### Round 0 — 2026-12-01
- Asked: the description above.
- Changed: masthead has a **Terminal** segment after Focus | Tiles; it shows a full-width
  shell in `~` with a small header, and keeps its shell (and output) while you switch away
  and back. In every terminal: ⌘-click a URL opens it in a new tab; ⌘-click an absolute or
  `~/` path opens it with the Mac default app (folder → Finder), with a "⌘-click to open …"
  hover hint; selecting text copies it ("Copied" notice); ⌘K clears a shell terminal.

### Round 1 — 2026-12-01
- Asked: nothing more — "all good as is".
- Accepted: everything in Round 0 as it stands — the Terminal segment and its `~` shell kept
  across view switches, ⌘-click URLs and absolute/`~/` paths with the hover hint,
  copy-on-select with the "Copied" notice, ⌘K clearing a shell terminal.
- Not built, offered and not asked for: relative-path links, find in the terminal, a chord
  for the Terminal tab, more than one global terminal.

Screenshot: `prototype/terminal-tab.png`.

Weekly usage at end: 30.0%.
