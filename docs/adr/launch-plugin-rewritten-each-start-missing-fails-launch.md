---
id: launch-plugin-rewritten-each-start-missing-fails-launch
type: decision
status: accepted
date: 2026-12-08
summary: The daemon rewrites the embedded plugin into the data dir on every start; a launch or resume needing it while it is missing fails, never starts without it.
features: [launch]
tags: [user-decision]
files: []
tests: []
refs: [plan:muster-plugin-harness, kb:adr/launch-claude-uses-muster-through-per-launch-plugin]
supersedes: []
---
**Context.** `--plugin-dir` and `--settings` take paths, so the plugin must exist on disk. A new binary may carry a new skill text or allow list.

**Options.** (A) Write once, keep it. (B) Rewrite on every start. (C) B, and if it is missing at launch, start Claude without it.

**Decision.** B. Every start replaces `<data-dir>/plugin/` with the embedded files, so the plugin always matches the running binary. A failed write is logged and the daemon starts; a launch or resume with `plugin` true while the folder is missing answers `500 launch_failed` naming the plugin. C was rejected: a session the user asked to have the plugin would silently lack it and its permission rules.

**Consequences.** Hand edits under `<data-dir>/plugin/` do not survive a restart.
