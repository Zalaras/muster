# Maintainability review: sweep-2026-12-13-b-1

**Plan**: sweep-2026-12-13-b-1
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 19049 words (budget 30000)
**Scope**: 8 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/clientauth/clientauth.go | (sole file in package); internal/atomicfile/atomicfile.go; internal/selfupdate/release.go (`TransportError{Err}`) for the error-type shape | yes (`ReadTokens`, `WriteTokens` / `NotTokensFileError`) | none | pass |
| internal/cli/client.go | call.go, errors.go, parse.go | covered by the `ReadTokens` line (cli keeps the four messages) | none | pass |
| internal/cli/call.go | client.go, errors.go | n/a (symbol swap) | none | pass |
| cmd/musterd/main.go | tokens.go, port.go, open.go | n/a (call-site swap) | funlen `parseFlags`, `runDaemon`; filelen 586. All pre-existing (585 lines on main) | pass, see Note 4 |
| cmd/musterd/tokens.go | main.go, port.go | n/a (deletion) | none | pass |
| internal/claudecode/settings.go | plugin.go (other `atomicfile.Write` caller) | n/a (constant moved out) | none | pass |
| internal/server/launcher.go | launcherrors.go, launchermodels.go | n/a (one-identifier swap) | funlen `ResumeLocked`; filelen 682. Both pre-existing and unchanged (682 on main) | pass, see Note 4 |
| internal/tmux/tmux.go | preflight.go | n/a (duplicate constant removed) | filelen 828, pre-existing (830 on main) | pass, see Note 4 |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** One owner check, and the diff passes it. Every production Go copy of the three ideas now goes through `internal/clientauth`. The `rg` evidence:
   - `"MUSTER_SESSION`: no non-test Go hit except `internal/clientauth/clientauth.go:16`. The `internal/tmux/tmux.go` duplicate and `claudecode.MusterSessionEnvVar` are both gone, and `tools/plugin-eval/{run,world}.go` moved onto `clientauth.SessionEnvVar`.
   - `"MUSTER_DATA_DIR"`: non-test Go hit only at `clientauth.go:15`.
   - `tokens.json` / `TokensFileName`: the only non-test reader is `internal/cli/client.go:30`, which calls `clientauth.ReadTokens`. The only writer is `cmd/musterd/main.go:438`, which calls `clientauth.WriteTokens`. `cmd/musterd/tokens.go`'s `writeTokensFile` is deleted, not left beside the new owner.

   `NotTokensFileError{Err}` with `Unwrap` matches the sibling shape in `internal/selfupdate/release.go:22` (`type TransportError struct{ Err error }`). The `writing %s: %w` wrapping matches `internal/server/launcher.go:678`.
2. **[note]** Outside the delta: `tools/runs/env.go:91` builds the default data dir by hand (`filepath.Join(home, "Library", "Application Support", "Muster", "muster.db")`). It is the same module, so it could call `clientauth.DefaultDataDir()`. Its comment says it mirrors orch-state.py, so this is a deliberate copy. The run can propose moving it. The `"MUSTER_SESSION"` literals in `test/canary/*`, `internal/cli/plugin_harness_test.go:18` (`const sessionEnv = "MUSTER_SESSION"`) and `scripts/sweep.py:149` are either test pins of the wire value or Python, so I am not counting them as copies.
3. **[note]** `WriteTokens` calls `os.Chmod` after `atomicfile.Write`. The stated reason holds: `atomicfile.Write` returns early on identical content, so a loosened mode would otherwise stay loose (`internal/atomicfile/atomicfile.go:11-13`). It is the only `atomicfile.Write` caller that compensates this way. `cmd/musterd/port.go:104` writes a 0600 file into the same data dir without the chmod. If a second caller ever needs the mode to stay fixed, that guarantee belongs in `atomicfile`. Nothing to change now.
4. **[note]** Size warnings on touched files: `cmd/musterd/main.go` (funlen `parseFlags` and `runDaemon`, 586 lines), `internal/server/launcher.go` (funlen `ResumeLocked`, 682 lines) and `internal/tmux/tmux.go` (828 lines). All of them are on main already. Each file changed by one identifier or import (main.go 585→586, launcher.go 682→682, tmux.go 830→828), and no warned function changed shape. I am not asking a symbol-swap batch for a reason for these.
5. **[note]** Diagram for doc-reconcile: `kb:diagram/daemon-components` still describes `clientauth` as "The tokens file's name and shape, and the auth cookie's name rule". It still has the `cmd → cli` "default data dir" edge and `Rel(cli, cc, "MUSTER_SESSION env var name")`. It does not show the new `claudecode → clientauth` and `clientauth → atomicfile` edges. `plans/sweep-2026-12-13-b-1/doc-delta.md` already stages all of this.
6. **[note]** For review-work (doc truth): `internal/claudecode/CLAUDE.md:3` still says the package owns "the wrapper-script contract … (the ingest URL path shape, `MusterSessionEnvVar`)". That constant is now `clientauth.SessionEnvVar`, and the doc delta does not list this file.
