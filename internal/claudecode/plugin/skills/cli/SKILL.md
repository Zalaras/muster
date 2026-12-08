---
name: cli
description: Muster CLI (musterd). Use when the user mentions Muster, musterd, the Muster dashboard or rail, or this session's Muster note ("session note"), title, group, pin, unread mark or terminals. Covers listing, launching and organising Muster sessions, the docs and diff Muster shows, usage and updates. Not for ordinary note-taking, notes files or to-do lists.
---
# Muster CLI

You are running inside Muster, which manages Claude Code sessions. `musterd <command>` talks to
its running daemon.

- **This session's id is !`printenv MUSTER_SESSION`** (the value of `$MUSTER_SESSION`).
  "This session", "my note", "my title" mean that id. Write the number itself in commands, never
  the variable: a command with a variable in it is not pre-approved. The word `this` stands for it
  where a command takes an id (`musterd session note this`). Other ids come from
  `musterd session list`. Check the id before any command that changes a session.
- **This is an index, not a manual.** For a command's arguments and flags, run
  `musterd help <command>` (for example `musterd help session note`) before first use. Never guess a flag.
- Every command takes `-json` for the daemon's raw answer. Exit codes: 0 done, 1 the daemon
  refused, 2 wrong usage, 3 no daemon reachable.

## Sessions
- `session list` — id, state, title and directory of every session
- `session note <id> [<text>]` — print the note, or replace it. Setting replaces the whole note:
  to edit, print it, then set the full new text. `-append <text>` adds a paragraph instead. Clearing is a flag.
- `session title <id> [<text>]` — print or set the title
- `session pin <id> on|off` · `session unread <id> on|off` (marking unread is refused for a session
  that is not idle, so never for this one while you are working)
- `session pane <id>` — the last screen captured from a session
- `session launch <dir>` · `session resume <id>` · `past <dir>` · `repos` · `models <model>...`
  — start or resume a session, and what to start it with
- `session order` · `session dismiss-effort-warning`
- `session end` · `session remove` · `session restart` — **needs approval**

## Groups (the rail's sections)
- `group list` · `group create <name> [<id>...]` · `group rename` · `group collapse` · `group order`
- `session group <groupId|none> <id>...` — move sessions into a group, or out of every group
- `group delete` — **needs approval**

## Terminals (a session's plain shells)
- `terminal list <id>` · `terminal open <id>` · `terminal new <id>` · `terminal name <id> <n> [<name>]`
- `terminal end` — **needs approval**

## Docs and diff (what Muster's reader and diff viewer show)
- `docs list <id>` · `docs read <id> <path>`
- `diff summary <id>` · `diff show <id>` · `diff review <id>`
- `diff comment` · `diff uncomment` · `diff tick` — review comments and ticks

## Daemon and usage
- `status` — version and address · `version` — this binary's version, no daemon needed · `state` — everything as JSON, large (pins, unread marks,
  groups, notes)
- `usage` · `usage refresh` — account usage
- `prefs` is closed to sessions. Don't work around it.

## Updates and issues
- `update check` · `update impact` · `issue capture` (a state snapshot for a bug report)
- `update apply` · `issue file` — **needs approval**

## Needs approval
`session end`, `session remove`, `session restart`, `group delete`, `terminal end`, `update apply`
and `issue file` end running work, install software or post publicly, so they are not
pre-approved: Claude Code asks the user when you run one, unless the user has already allowed
it. Run one only for the action and the target the user asked for. If it is refused, say what
you wanted to run and stop; never reach the same result another way. Ending, removing or
restarting `$MUSTER_SESSION` stops this conversation.
