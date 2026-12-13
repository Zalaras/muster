# internal/claudecode — the Claude Code adapter boundary

**Owns**: every Claude-Code-format fact: hook payload keys, status-line JSON, `settings.local.json`'s path and entries, CLI argv, version pinning, the theme config file, the Keychain token and the OAuth usage API; also the wrapper-script contract layered on top of that format (the ingest URL path shape; the pane variable the wrapper reads is named by `clientauth.SessionEnvVar`) — a caller assembles a hook command from these before anything else about it is Claude-Code-specific, so the owner has to be findable in one place rather than reconstructed at each call site. Output is neutral domain values (`StateInput`, `StatusUpdate`, `LaunchParams`). No session state, HTTP or tmux here. **Features**: ingest, canary, launch, reader, rename, theme, usage.

**Invariants** (violations are review-Critical):
- A Claude Code payload key or event name appears in this package and nowhere else; other packages' tests build wire bodies through `claudecodetest` (kb:adr/ingest-wire-shaped-fixtures-via-claudecodetest).
- Every hook Muster registers, SessionStart included, is a `type:"command"` wrapper (kb:adr/ingest-all-hooks-command-wrappers, kb:fact/sessionstart-not-over-http).
- Settings land in the project-scoped `.claude/settings.local.json`, never the user's files (kb:adr/launch-settings-local-json-not-settings-json, kb:adr/launch-project-scoped-settings-not-config-dir).
- Shell quoting happens at the write boundary (kb:adr/ingest-shell-quote-at-write-boundary, kb:fact/hook-commands-are-shell-lines).
- Subprocesses run through an injectable run seam, set in each caller's own constructor-default type (`execFunc`, `modelCheckRun`, `versionChecker`); no test executes the real `security` or `claude` binary.
- Hook timeout is 2 s, never 5.

**Exemplar**: `status.go` — private wire structs, one `Interpret*` function, neutral exported types.

**Gotchas**:
- `plugin/` is the Claude Code plugin Muster ships (kb:adr/launch-claude-uses-muster-through-per-launch-plugin): `plugin.go` embeds it, the daemon rewrites it into `<data-dir>/plugin/` at every start, and `BuildArgv` passes it for a launch with the plugin on; a change to its text is measured with `make plugin-eval`.
- The status line's model is an object; SessionStart's is a bare string (kb:fact/status-model-is-object, kb:fact/sessionstart-model-optional-string).
- `rate_limits` is absent and context percentages are null before the first API response: unknown, not zero (kb:fact/unknown-before-first-response).
- `refreshInterval` is seconds (kb:fact/refresh-interval-seconds).
- `CLAUDE_CONFIG_DIR` breaks subscription OAuth (kb:fact/config-dir-breaks-oauth).
- A measured shape beats the official docs; record a new one as a fact before coding against it.

<!-- kb:trailer -->
<!-- kb:hash 46edbd27c3eeb000 -->
- **canary** — The verified Claude Code version range, canary tiers, and the fragments tools/versions regenerates. → `docs/features/canary/INDEX.md`
- **ingest** — Hook and status-line ingest endpoints, the envelope that binds an event to a Muster session, seq assigned at ingest. → `docs/features/ingest/INDEX.md`
- **launch** — Launch dialog, repo browse and picker, trust prompt, project-scoped settings write, the claude argv. → `docs/features/launch/INDEX.md`
- **past-sessions** — The launch dialog's Resume tab — a directory's Claude Code sessions listed from transcripts, the running-session guard, resume in the original mode. → `docs/features/past-sessions/INDEX.md`
- **reader** — The docs surface — a sanitized markdown reader for a session's plan and the .md files under its directory, with a file nav, outline and pop-out. → `docs/features/reader/INDEX.md`
- **rename** — Muster-owned session title override, inline rename in the mainhead and tiles. → `docs/features/rename/INDEX.md`
- **theme** — Muster theme preference and the Claude theme family poll. → `docs/features/theme/INDEX.md`
- **usage** — Masthead usage bars, per-model weekly bar, per-session context gauge, usage poll and Keychain read. → `docs/features/usage/INDEX.md`
- 119 records name files in this directory: `go tool kb for <path>` lists them for one file.
<!-- /kb:trailer -->
