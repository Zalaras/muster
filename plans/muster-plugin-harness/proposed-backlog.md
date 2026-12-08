# Proposed backlog — muster-plugin-harness

Proposals only; nothing here is filed in `TODO.md`. `/land` puts each to the developer.

### The plugin folder is rewritten non-atomically on every daemon start

- **Summary**: `WritePlugin` deletes and rewrites `<data-dir>/plugin/` each start; a live plugin session may read it mid-rewrite.
- **Source**: `review.md` § Below threshold — maintainability Major 3 `[daemon-impl]`, `internal/claudecode/plugin.go:WritePlugin:non-atomic beside atomic sibling` (confidence 70; not routed).
- **Change requested**: yes — "a running session that reads the plugin folder during a daemon start sees a complete old or new copy of each file. An unchanged plugin is not rewritten. Alternatively, Decisions states why this folder's readers differ from the wrapper scripts'." The reviewer notes whether Claude Code re-reads the files mid-session is unmeasured (an `/interface-probe` would settle it).
- **Suggested section**: Bugs
- **Pre-existing**: no — this branch adds `WritePlugin`.

### An ingest test's temp-dir cleanup fails under the full race run

- **Summary**: `TestHandleIngest_MissingSessionIDReturns200AndPersistsNothing` failed once in `make test-race`: TempDir cleanup "directory not empty".
- **Source**: this run's full sweep (`gates.sh --full-e2e --all`, 2026-12-08); re-run alone with `-race -count=30` it passed 30/30.
- **Change requested**: no — observed by the orchestrator; the branch touches neither the test nor `ingest.go`, and `server.Start` does not write the plugin.
- **Suggested section**: Tooling and docs
- **Pre-existing**: yes.

### The plugin's skill still says `-append` adds a line

- **Summary**: the shipped `cli` skill's `SKILL.md:23` says `session note -append` "adds a line"; it now adds a paragraph (blank line).
- **Source**: `review.cycle2` correctness Note (outside the delta); behaviour set by `plans/muster-plugin-harness/decisions/note-append-separator/decision.md`.
- **Change requested**: no — a `[note]`, the reviewer routed it here rather than to a wave.
- **Suggested section**: Tweaks
- **Pre-existing**: no — this branch changed the separator; the skill text predates it.

## Decisions (the developer, 2026-12-08)

1. The plugin folder is rewritten non-atomically on every daemon start — filed: TODO.md § Bugs, "Plugin folder rewritten on every daemon start".
2. An ingest test's temp-dir cleanup fails under the full race run — not doing.
3. The plugin's skill still says `-append` adds a line — fixed on the plan branch: `SKILL.md:23` now says "adds a paragraph". Not filed.
