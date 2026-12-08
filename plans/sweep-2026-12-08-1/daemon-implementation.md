# Daemon Implementation: sweep-2026-12-08-1

**Plan**: sweep-2026-12-08-1
**Mode**: initial
**Pack**: kb: pack 17208 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `internal/claudecode/plugin.go` | modified | `WritePlugin` no longer `RemoveAll`s the folder; each embedded dir is made 0o700, each file goes through `atomicfile.Write` 0o600 (a non-regular entry at a file path, or non-dir at a dir path, is removed first), then `prunePlugin` removes every path not embedded (REQ-1/2/3) |

## Decisions

design: reused `atomicfile.Write` (skip-identical + temp/fsync/rename), matching sibling `writeScriptAtomically`; `rg` for another per-file sync helper found none. Two small helpers (`ensureDir`, `prunePlugin`) keep `WritePlugin` one walk plus one prune; the keep-set is a local map, no shared state.
Signature and callers of `WritePlugin` unchanged. No size warnings on touched files.

doc-delta: none beyond the plan's Doc Delta.

## Handoff

**Build status**: `go build ./...` exits 0; `make lint` 0 issues; all `TestWritePlugin*` green under -race; `go test ./internal/claudecode ./internal/server ./cmd/musterd` ok.
None

## Fix Attempt 2

**Failures addressed**: `TestWritePlugin_CaseVariantOnDiskKeepsEmbeddedFilesReadable` (both subtests), review cycle 1 code Major 1.
**Changes made**: `internal/claudecode/plugin.go` — `prunePlugin` keeps any path that is the same file (`os.SameFile` on Lstat) as a kept embedded target, via new `aliasesKept`. Prune compared exact-case strings, so on case-insensitive APFS a `CLI` dir or `Settings.json` (same inode as embedded `cli`/`settings.json`) was deleted. Both doors (directory variant, file variant) go through the one check; on a case-sensitive volume the variant is a different inode and is still pruned. Consumers of `prunePlugin`: only `WritePlugin`.
**Verification**: `go test -race ./internal/claudecode/` ok; all WritePlugin tests pass (case-variant subtests ran, not skipped); `make lint` 0 issues; no size warning for plugin.go.
**Decisions**: design: `aliasesKept` is a small helper in plugin.go; `rg SameFile internal` found no existing helper to reuse. No deviations.
