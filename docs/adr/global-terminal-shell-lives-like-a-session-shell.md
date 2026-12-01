---
id: global-terminal-shell-lives-like-a-session-shell
type: decision
status: accepted
date: 2026-12-01
summary: One global shell in ~, spawned by HTTP and attached by a socket that never spawns, dies and is counted wherever session shells are, no session env.
features: [global-terminal, surfaces, lifecycle, update]
tags: [tmux]
files: []
tests: []
refs: [plan:global-terminal, kb:adr/surfaces-shell-is-attach-target-not-session, kb:adr/surfaces-shell-spawn-http-then-attach-ws, kb:adr/surfaces-shell-dies-at-kill-shutdown-too, kb:adr/surfaces-shell-pane-carries-no-session-env]
supersedes: []
---
**Context.** The global shell is a plain shell like a session's terminals, but no session owns it. The prototype's socket spawned on attach, and its tmux name was one reconcile would report as unknown and never kill.

**Options.** (A) Give it its own lifetime: persist it, adopt it on restart, keep it out of the shell counts. (B) Make it obey every session-shell rule.

**Decision.** B. `POST /api/global-shell` spawns it and `/ws/global-shell` only attaches, so a spawn failure has a body the dashboard can render. It runs in the daemon user's home directory with no `MUSTER_SESSION`. It dies on `exit`, at reconcile, on a kill shutdown and on Update-and-restart. The on-exit prompt, the kill pass, reconcile and restart-impact all include it (restart-impact as `globalShell`), and `leave` leaves it running.

**Consequences.** The set of shell tmux names that reconcile and `ShellNames` share grows by one name. Restart-impact gains a boolean, and the restart confirm lists `Terminal`. The global shell needs no SQLite or `/ws` representation.
