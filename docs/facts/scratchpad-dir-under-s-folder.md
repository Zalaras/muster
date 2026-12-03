---
id: scratchpad-dir-under-s-folder
type: fact
status: active
date: 2026-12-03
summary: From 2.1.335 scratchpad_dir names <tmp>/claude-<uid>/s/<12 digits>/scratchpad; /clear moves to a new one, --resume returns, -p sends null.
features: [reader, ingest]
tags: [claude-code-format]
files: []
tests: [TestScratchpadDirPerSessionID]
refs: [kb:fact/scratchpad-dir-per-session-id, kb:fact/hook-payload-fields, kb:fact/running-session-version-sources]
verified: 2.1.335..canary
guard: TestScratchpadDirPerSessionID
---
From Claude Code 2.1.335 the scratchpad folder that `scratchpad_dir` names on every hook and
status-line post of an **interactive** session is:

`/private/tmp/claude-<uid>/s/<12 ASCII digits>/scratchpad`

Through 2.1.334 it was `<tmp>/claude-<uid>/<encoded cwd>/<session_id>/scratchpad`
(kb:fact/scratchpad-dir-per-session-id). The new path carries neither the working directory nor
the session id. The `tasks/` folder of background-task output and a new `started/` folder stay in
`<tmp>/claude-<uid>/<encoded cwd>/<session_id>/`, no longer beside `scratchpad/`.

Measured by `make canary` on 2.1.335 (2026-12-03), two interactive sessions plus a resume and a
`-p` run, and by listing `/private/tmp/claude-501/s/` on the same machine: every one of 20 folders
there had a 12-digit name. Everything else the old record measured still holds:

- **Created at startup.** The folder exists by the first status-line post.
- **`/clear` moves the session to a new folder.** `SessionEnd` names the old digits folder,
  `SessionStart{source:"clear"}` the new one; the old folder is kept.
- **`--resume <id>` returns to the original folder.**
- **`-p` sends `scratchpad_dir: null`.**

The digit count is held exactly at 12 by the adapter and the canary
(kb:adr/reader-scratchpad-new-shape-exact-twelve-digits), so a change in Claude Code's naming turns
the canary red instead of passing unexamined. Not measured: which shape a `--resume` on 2.1.335 of
a session first started on 2.1.334 names.
