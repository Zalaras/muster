---
id: reader-scratchpad-accepted-by-shape-not-version
type: decision
status: accepted
date: 2026-12-03
summary: Both scratchpad_dir shapes (per-session-id through 2.1.334, s/<12 digits> from 2.1.335) are accepted by path shape, never keyed on the installed version.
features: [reader]
tags: [claude-code-format]
files: [internal/claudecode/files.go]
tests: []
refs: [plan:new-scratch-location-support, kb:fact/scratchpad-dir-per-session-id, kb:fact/scratchpad-dir-under-s-folder, kb:fact/running-session-version-sources, kb:adr/reader-scratchpad-dir-from-hooks-persisted]
supersedes: [reader-served-paths-include-scratchpad, reader-served-paths-confined-to-directory-or-plan]
---
**Context.** Claude Code 2.1.335 moved a session's scratchpad from `<tmp>/claude-<uid>/<encoded cwd>/<session_id>/scratchpad` to `<tmp>/claude-<uid>/s/<12 digits>/scratchpad`, and the adapter dropped every new path. The red ritual's default repair keys the new behaviour on the classified installed version. A running session keeps the binary it started on (kb:fact/running-session-version-sources), so after an update one daemon holds sessions naming either shape.

**Options.** (A) Accept whichever shape a payload's path has, on every daemon. (B) Accept only the shape the installed version implies.

**Decision.** A: the adapter accepts the old shape (parent named the hook's own `session_id`) and the new shape, each by its own structure, regardless of the installed version. The reader's file route is otherwise as kb:adr/reader-served-paths-include-scratchpad decided, which this restates and replaces: a path is served when, with symlinks resolved on both sides, it is a .md under the directory, the plan path, or a .md under the session's scratchpad folder; everything else is one indistinguishable not-found, under the same 10 MiB ceiling on the read-only route.

**Consequences.** Sessions started before an update keep their tmp files. The new shape carries no session id, so the path no longer ties itself to a session, and "each folder is named for its own session id" no longer holds; the session-level rule that only a hook of the current Claude session id moves the folder (kb:adr/reader-scratchpad-dir-from-hooks-persisted) and the reader's symlink-resolving confinement remain the guards. B would blank the tmp files of every session still running on the older binary.
