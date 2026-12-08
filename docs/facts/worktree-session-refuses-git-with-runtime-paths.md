---
id: worktree-session-refuses-git-with-runtime-paths
type: fact
status: active
date: 2026-12-08
summary: In an EnterWorktree session, Bash naming git with -C <dir>, $(git …) or an env var like $TMPDIR is refused unrun; subagents too.
features: []
tags: [claude-code-format, pipeline]
files: []
tests: []
refs: [kb:fact/enter-worktree-moves-project-dir, kb:adr/process-session-enters-worktree-in-place]
verified: 2.1.339..2.1.339
guard: none
---
After `EnterWorktree` (`path:`, a worktree outside `.claude/worktrees/`), Claude Code checks
each Bash command that names `git`. One it cannot pin to the worktree is refused: the result is
an error, `PostToolUseFailure` fires, and **no part of the command runs**.

Refused, in the main session and a `general-purpose` subagent alike:

- `git -C . log` — "points git at a directory computed at runtime"
- `echo $(git rev-parse HEAD)` — "names git in a form too complex to verify"
- `git log; cat $TMPDIR/x`, `git log; ls $TMPDIR`, `X=$TMPDIR/y git log` — same

Allowed: `&&`, `;` and `|` chains; a quoted heredoc appended to a file, then `git add && git
commit` (even with `$TMPDIR` in the heredoc body); git beside `python3 <script>`, `make`, `go`
or a shell script; `cd sub && git`; a variable assigned in the same command; `$TMPDIR` inside
git's own quoted argument; `echo $HOME`. A hole: `cd $HOME && git log` ran git outside the
worktree.

A model that skips the result reports a refused command as run. Three muster-plugin-harness
fix-wave agents reported log sections lost this way (retro, 2026-12-08).

Evidence: probe instance 3, 2026-12-08, interactive Haiku session `4b6cd36e`, 38 Bash calls
(5 by subagents), 7 refused, reasons from `PostToolUseFailure`. Headless `-p` cannot test it:
`EnterWorktree` asks permission there, and `-p` denies it.

Raw probe capture (local only, not in git): `capture-3.jsonl`.
