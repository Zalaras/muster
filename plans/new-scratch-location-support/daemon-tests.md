# Daemon Tests: New Scratch Location Support

**Plan**: new-scratch-location-support
**Verdict**: pass
**Pack**: kb: pack 9893 words (budget 30000)

## Summary

Tests created: 14 new rows x 3 events + 2 subtests, 1 canary test rewritten | Passing: all | Failing: 0

## Tests

| File | Test Name | What It Tests | Status |
|------|-----------|---------------|--------|
| `internal/claudecode/files_scratchpad_test.go` | TestInterpretFiles_ScratchpadDirOnlyWhenWellFormedForItsOwnSession/{SessionStart,PreToolUse,PostToolUse}/new shape* | D1, D3: new shape accepted; trailing slash, dot-dot, relative, nested, wrong last element, 11/13 digits, non-digit, unicode digits, grandparent not s, no grandparent rejected | pass |
| same | .../the new shape names no session, so any session id accepts it | REQ-1 independent of session_id | pass |
| same | .../both shapes coexist per payload with no shared state | D2, edge cases 1-2 | pass |
| `test/canary/resume_test.go` | TestScratchpadDirPerSessionID | D4: shape keyed on installed version vs 2.1.335 (compile-checked with `go vet -tags canary`, not run) | compiles |

## Handoff Received

None (impl log listed no sanctioned breakage).

## Notes

Old-shape accept/reject rows and the null/empty/malformed cases already existed in the same test. E1 (REQ-6) is covered by the E2E spec.

## Test Run Output

make test: all ok. make lint: 0 issues. go build ./...: ok.
