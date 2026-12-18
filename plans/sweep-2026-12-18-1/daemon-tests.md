# Daemon Tests: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Verdict**: authored
**Pack**: kb: pack 7637 words (budget 30000)

## Summary

Tests created: 2 | Passing: 0 | Failing: 2 (red, on assertions, as the plan's diagnosis says)

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `internal/gitdiff/gitdiff_test.go` | TestRead_BranchScopeBases/local_default_branch_wins_over_origin's | D1 | Branch base is local main, not the behind origin/main; 1 file | red |
| `internal/gitdiff/gitdiff_test.go` | TestRead_BranchScopeBases/origin's_default_only_with_no_local_one | D1 | With local main deleted, base reads `origin/main @ <sha>` | red |

## Handoff Received

None

## Notes

None. Both rows share a local `aheadOfOrigin` setup helper.

## Test Run Output

```
--- FAIL: TestRead_BranchScopeBases/local_default_branch_wins_over_origin's
    expected: "main @ 877c709"
    actual  : "main @ a98a8be"
    [...] should have 1 item(s), but has 3
--- FAIL: TestRead_BranchScopeBases/origin's_default_only_with_no_local_one
    Expect "main @ 53a87aa" to match "^origin/main @ [0-9a-f]+$"
```
