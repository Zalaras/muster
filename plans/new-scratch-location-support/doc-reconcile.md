# Doc Reconcile: new-scratch-location-support

**Verdict**: reconciled
**Pack**: kb: pack 10012 words (budget 30000)
**Features derived**: reader, canary (plan header: reader; Touches: canary)

## Claims

| Feature | Claim | Verified against | Action |
|---|---|---|---|
| reader | Scratchpad section cites both scratchpad facts for the folder shape | `internal/claudecode/files.go:wellFormedScratchpad`, `underSessionsFolder` | edited |
| reader | File-route citation moved off the superseded served-paths ADR to reader-scratchpad-accepted-by-shape-not-version | ADR `supersedes` field | edited |
| protocol | scratchpadDir: well-formed = parent named for session_id OR `s/<12 digits>/scratchpad`, by shape on every daemon; both facts cited | `files.go:wellFormedScratchpad` | edited |
| protocol | "parent named for the hook's session_id" only rule | — | deleted |

## Contradictions
None

## For the orchestrator
None. No canary spec sentence changed.

## Checks
gen-kb regenerated 4 contract.md files; check-kb: 771 records, 34 features, 0 problem(s), all checks pass. reader/spec.md: 1069 words.
