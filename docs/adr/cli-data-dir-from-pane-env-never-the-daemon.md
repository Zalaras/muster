---
id: cli-data-dir-from-pane-env-never-the-daemon
type: decision
status: accepted
date: 2026-12-08
summary: Every Muster pane carries MUSTER_DATA_DIR; a client command with no -data-dir uses it, while the daemon's own data dir is never read from it.
features: [cli, launch]
tags: [user-decision]
files: []
tests: []
refs: [plan:muster-plugin-harness, kb:adr/launch-claude-uses-muster-through-per-launch-plugin]
supersedes: []
---
**Context.** Under a daemon run with `-data-dir`, a `musterd` command run inside one of its sessions reached the default data dir's daemon (a gap the plugin's evals found).

**Options.** (A) Pass the data dir only through the plugin's `--settings` env. (B) Put it in every pane Muster starts — Claude panes and shell terminals — and let the client read it.

**Decision.** B, so a command typed in a Muster terminal reaches the right daemon too, plugin or not. Precedence for a client command: `-data-dir`, then `MUSTER_DATA_DIR`, then the default. Starting the daemon ignores it, so a daemon started from inside another one's pane keeps its own data dir; `tmux.Client` scrubs it from its inherited env as it does `MUSTER_SESSION`.

**Consequences.** Shell terminals gain an env variable but still carry no `MUSTER_SESSION`.
