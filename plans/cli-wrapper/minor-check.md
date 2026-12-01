# Minor check: cli-wrapper

Review cycle 2 (`review_commits[2]` = db2a93a5), read from `git diff db2a93a5..HEAD -- <file>`.

| Minor | Commit | Satisfied how |
|---|---|---|
| code Minor 1 (`internal/cli/client.go:locate:permission denied reads never-run`) | 99fd204e | `locate` uses the "has not run" wording only under `errors.Is(err, fs.ErrNotExist)`; any other read failure returns `unreachablef("cannot read %s in %s: %w", …)`, so the file and its cause are named and exit 3 stays. |
| code Minor 2 (`internal/cli/errors_test.go:TestExitErrorKeepsItsCause:title asserts unchecked claim`) | 13702e9b | The subtest now asserts `NotContains(res.stderr, "has not run")`, the same on `err.Error()`, and `Contains(res.stderr, "cannot read tokens.json in <dir>")`. |

Cycle 1's six Minors rode the cycle-1 fix wave and were confirmed by the cycle-2 delta re-review
(`review.md`: maintainability "Prior Minors" all done; correctness D15 met, guard fails on an
unreadable mount).
