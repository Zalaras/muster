# Plan: sweep-2026-12-08-1

**Format**: 2
**Status**: blocked
**Shape**: fix
**Work Type**: daemon
**E2E Scope**: none
**Fixture plan**: none
**Render fixtures**: none
**Features**: launch
**Description**: A daemon start brings the Claude plugin folder up to date file by file — each file replaced atomically, an unchanged file left untouched, anything not in the embedded plugin removed — instead of deleting and rewriting the whole folder.

## Symptom

### e1 — Plugin folder rewritten on every daemon start

> - [ ] **Plugin folder rewritten on every daemon start** — Every daemon start deletes and rewrites
>   the Claude plugin folder, so a running session that reads it at that moment can see a missing or
>   half-written file. Expected: a running session always sees a complete old or new copy of each
>   file, and an unchanged plugin is not rewritten. From `plans/muster-plugin-harness/`.

No GitHub issue.

## Findings

Full research: `plans/sweep-2026-12-08/research/e1.md`, `## Answers` included.

**Reproduced** with two throwaway tests compiled in via `go test -overlay`: calling `WritePlugin`
twice moves `settings.json`'s mtime and gives the folder a new inode; a reader looping over
`skills/cli/SKILL.md` while `WritePlugin` ran 2000 times saw it missing 499727 times and
half-written twice.

**Cause.** `internal/claudecode/plugin.go:30` does `os.RemoveAll(dest)` on `<data-dir>/plugin/`,
then walks the embedded FS recreating each directory (`os.MkdirAll`) and file (`os.WriteFile`,
which truncates then writes in place). Every file is absent between the remove and its write,
partially visible during it, and nothing compares with what is on disk. The sibling
`writeScriptAtomically` already uses `atomicfile.Write`, which
skips an identical write and otherwise does temp file + fsync + rename
(kb:adr/ingest-wrapper-scripts-replaced-atomically).

**Governing decision.** kb:adr/launch-plugin-rewritten-each-start-missing-fails-launch: every start
makes `<data-dir>/plugin/` match the running binary; hand edits do not survive a restart. The fix
keeps both outcomes and only changes how.

**Developer's answers.** Per-file atomic writes (`atomicfile.Write` per embedded file), then delete
what is no longer in the embedded plugin; per-file rename, not a folder swap; keep 0o700 dirs /
0o600 files. A few-millisecond mix of old and new files across the folder during an update is
accepted. Whether Claude Code re-reads plugin files mid-session stays unmeasured and out of scope.

## Requirements

### Must Have

- **REQ-1**: Calling `WritePlugin` on a folder that already holds the embedded plugin leaves every
  file untouched — no file's mtime moves. (e1) → D1
- **REQ-2**: While `WritePlugin` replaces an older plugin, a concurrent reader of any embedded
  file always reads either the complete old bytes or the complete embedded bytes — never a missing
  file, never a partial one. (e1) → D1
- **REQ-3**: After `WritePlugin` the folder holds exactly the embedded files: a file or directory
  not in the embedded plugin (a dropped skill, its emptied directory, a hand-added file, a leftover
  temp file) is removed; the rest of the data dir is untouched; dirs are 0o700 and newly written
  files 0o600. (e1) → D1, D2

## Affected Files

### Daemon (daemon-impl)

- `internal/claudecode/plugin.go` — REQ-1/2/3: no `RemoveAll` of the folder first; each embedded
  directory created 0o700, each embedded file written through `atomicfile` with 0o600,
  removing a conflicting entry first when an embedded file's path is a directory on disk (or an
  embedded directory's path is a file); then walk `plugin/` and `RemoveAll` every path that is
  neither an embedded file nor an ancestor directory of one.

## Proof

- **e1** — `internal/claudecode/plugin_test.go` (daemon-tests):
  - `TestWritePlugin_LeavesAnUnchangedPluginUntouched` — write, back-date every file's mtime by an
    hour, write again; red today on `assert.Equal(t, before.ModTime(), after.ModTime())` for each
    embedded file (it moves by the back-dated hour).
  - `TestWritePlugin_ConcurrentReaderSeesACompleteFile` — a goroutine reads every embedded file in
    a loop while `WritePlugin` runs N times against a folder re-seeded with older content (e.g.
    "stale") before each call so every call really rewrites; every read must equal the old or the
    embedded bytes; red today on `assert.Zero(t, missing+partial)`.
  - `TestWritePlugin_LeavesOnlyTheEmbeddedFiles` extended to assert the emptied `skills/old`
    directory is gone (green today, guards the new prune).

## Edge Cases

1. An embedded file's path is occupied by a directory on disk (or the reverse) → D1 (extend
   `TestWritePlugin_LeavesOnlyTheEmbeddedFiles`: a directory at `settings.json` is replaced by the file)
2. A stray `.settings.json.tmp-*` left by an interrupted write is pruned → D1 (shared with edge case 1)
3. The data dir outside `plugin/` is untouched → D1 (shared with edge case 1; existing `TestWritePlugin_LeavesTheRestOfTheDataDirAlone`)

## Acceptance Criteria

### Automated Checks

```checks
D1 go test -count=1 -race -run 'TestWritePlugin|TestPluginPresent' ./internal/claudecode/
D2 go test -count=1 ./internal/claudecode/ ./internal/server/ ./cmd/musterd/
D3 make lint
```

### Reviewer-Verified

- `WritePlugin`'s signature and its callers are unchanged.
- No protocol message, field or anchor changes; no web change.

## Doc Delta

**launch** — becomes true: every daemon start brings `<data-dir>/plugin/` up to date from the
binary file by file (each file replaced atomically, an unchanged file not rewritten, anything not
in the binary removed). Stops being true: `docs/features/launch/spec.md` "which the daemon rewrites
from the binary on every start" (reword to "brings up to date from").

**diagram** (`docs/diagrams/daemon-components.md`) — the `Rel(cc, atomicfile, "wrapper scripts")`
label becomes `"wrapper scripts, plugin"`.

## Out of scope

- Measuring whether Claude Code re-reads `--plugin-dir` / `--settings` files mid-session.
- A per-version plugin folder (offered, not taken).
