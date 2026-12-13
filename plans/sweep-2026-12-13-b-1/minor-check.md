# Minor check: sweep-2026-12-13-b-1

Cycle 1, review commit `b7733ef4`. Each row read from `git diff b7733ef4..HEAD -- <file>` against the
issue's "what a fix must make true".

| Minor | Commit | Satisfied how |
|---|---|---|
| code Minor 1 (`tools/plugin-eval/run.go:exploreHint:session name hand-spelled`) | 8e08554c | `exploreHint` is a constant concatenation over `clientauth.SessionEnvVar`; the prompt text is byte-identical and it stays a `const`. Wave-1 gate green (`gates-sweep-2026-12-13-b-1-m1`, 0 failed). |
| code Minor 2 (`internal/cli/errors_test.go:TestExitErrorKeepsItsCause:no-uiToken message unpinned`) | d9a6164e | New subtest "tokens file without uiToken says so" in `TestExitErrorKeepsItsCause`: a file with no `uiToken`, exit 3, stderr contains `is not a Muster tokens file: no uiToken`. Wave-2 gate green (`gates-sweep-2026-12-13-b-1-m2`, 0 failed; D2 passes). |
