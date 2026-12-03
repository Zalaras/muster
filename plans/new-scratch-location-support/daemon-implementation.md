# Daemon Implementation: New Scratch Location Support

**Plan**: new-scratch-location-support
**Mode**: initial
**Pack**: kb: pack 12489 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `internal/claudecode/files.go` | modified | `wellFormedScratchpad` accepts old shape (parent == session_id) or new shape (`s/<12 ASCII digits>/scratchpad`), by shape not version (REQ-1..4); new helper `underSessionsFolder` |

## Decisions

- REQ-3 met: no version input anywhere in the check; both shapes per payload.
- New shape does not require a non-empty session_id (the path carries none); binding to the current Claude id stays in the server. Null/empty/relative/unclean/trailing-slash/nested/other-id/`/tmp/scratchpad`/11- or 13-digit/non-`s` grandparent all fail the same checks.
- design: `underSessionsFolder` is a small predicate beside `wellFormedScratchpad`; no digit-check helper existed in `internal/claudecode` to reuse. Manual rune loop over regexp, matching the file's stdlib-only style.
- `internal/claudecode/CLAUDE.md` has no scratchpad shape text; unchanged.
- doc-delta: none beyond the plan's.

## Handoff

**Build status**: `go build ./...` exits 0; `make lint` 0 issues; `go test -race ./internal/claudecode/...` ok.
None (existing scratchpad tests still pass; new accept/reject rows and the canary change belong to the test agents).
