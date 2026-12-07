---
id: launch-claude-uses-muster-through-per-launch-plugin
type: decision
status: accepted
date: 2026-12-07
summary: Claude learns the musterd CLI from a plugin Muster ships (muster:cli), loaded with --plugin-dir per opted-in launch and passed again on resume.
features: [launch, cli]
tags: [claude-code-format]
files: []
tests: []
refs: [kb:fact/plugin-dir-and-settings-flags-load-per-session, kb:fact/resume-needs-plugin-and-settings-flags-again, kb:adr/launch-plugin-permissions-allow-musterd-deny-prefs, kb:adr/process-plugin-evals-may-use-sonnet-and-opus]
supersedes: []
---
**Context.** #125 wants Claude to use Muster from inside a session. Measured 2026-12-07 (24 fresh
`claude -p` runs, note CRUD, Sonnet and Opus, all passed): plain CLI exploration averaged 8.7 s and
5.8 turns on Sonnet, an injected cheat sheet 3.5 s and 2.3 turns, a skill 6.0 s and 4.5 turns, at
about the same cost. Injected text rides every request of every session and is frozen at launch; a
skill costs its description until used, and one naming Muster fired on all three Muster prompts
and none of four plain notes prompts.

**Options.** (A) Explore the CLI every time. (B) Inject a system prompt. (C) A skill in
`~/.claude/skills`. (D) A skill written into the repo. (E) A plugin Muster ships and passes per
launch with `--plugin-dir`.

**Decision.** E. C reaches every Claude session and the developer's global config; D writes into
the user's repo. E reaches only sessions Muster launched with it opted in.

- Plugin `muster`, one skill `cli` (`muster:cli`): a short index of the whole CLI pointing at
  `musterd help <command>`, its description naming Muster.
- The plugin and its permissions file (kb:adr/launch-plugin-permissions-allow-musterd-deny-prefs)
  live in a `plugin` folder under `internal/claudecode/`, embedded and written to the data dir.
- The skill finds its session through `MUSTER_SESSION`, already the session id in every pane.
- The launch dialog's opt-in is kept on the session; resume and restart pass `--plugin-dir` and
  `--settings` again, since `--resume` keeps neither.

**Consequences.** The data dir must reach the CLI through the session's environment, or a
session under a daemon run with `-data-dir` calls the wrong daemon. A session resumed outside
Muster has no plugin. A change to the plugin's text cuts a release and goes through `/fix` with
an eval run as evidence.
