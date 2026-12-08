# Review: sweep-2026-12-08-1

**Plan**: sweep-2026-12-08-1
**Verdict**: approved
**Cycle**: 2
**Gates**: 0 failed
**Parts**: code | skipped: browser, maintainability
**Part verdicts**: code approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-08-1

**Plan**: sweep-2026-12-08-1
**Part verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 24338 words (budget 30000)

Delta re-review over `git diff 00395a44..HEAD`. The diff touches `internal/claudecode/plugin.go`, `internal/claudecode/plugin_test.go` and the plan's logs and state.

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes. `atomicfile.Write` skips identical bytes, so an unchanged file is not rewritten. This cycle did not change it | Yes. `TestWritePlugin_LeavesAnUnchangedPluginUntouched` | pass |
| REQ-2 | Yes. Files are replaced one at a time (temp file, fsync, rename), and the folder is no longer removed first. A case-variant entry on disk is no longer deleted after the write (`plugin.go:68-92`) | Yes. `TestWritePlugin_ConcurrentReaderSeesACompleteFile`, plus the new case-variant test, which checks that every embedded file can be read at its embedded path | pass |
| REQ-3 | Yes. `prunePlugin` removes every path that is not a kept target. It now also keeps any path that is the same file (`os.SameFile` on `Lstat`) as a kept target, so a case variant on a case-insensitive volume survives. On a case-sensitive volume a variant has its own inode and is still pruned | Yes. Covered by the dropped skill, emptied dir, hand-added file, stray temp file, dir-at-file-path and rest-of-data-dir tests, and now by `TestWritePlugin_CaseVariantOnDiskKeepsEmbeddedFilesReadable` (dir variant `skills/CLI`, same-content file variant `Settings.json`) | pass |

## Build & Tests

E2E tests: pass (98, scoped to 9 files: bypass, effort-launch, launch-defaults, launch-model-check, launch-opens-session, launch, permission-mode, plugin-launch, tiles-launch) · Daemon tests (race): pass (`23-test.log`, 10 packages ok) · Web tests: pass (3919 in 140 files) · Render tests: pass (668) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues; web lint clean). Everything here is read from `$GATES_LOG_DIR` (`gates-sweep-2026-12-08-1-c2`): 29 lines, 0 failed, 2 warn-only (size 0 hits; e2e-level census, which is `review-maintainability`'s).

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D1 | `go test -count=1 -race -run 'TestWritePlugin\|TestPluginPresent' ./internal/claudecode/` | pass (`27-D1.log`: ok, 26.4s) |
| D2 | `go test -count=1 ./internal/claudecode/ ./internal/server/ ./cmd/musterd/` | pass (`28-D2.log`: all three ok) |
| D3 | `make lint` | pass (deduped to the gates' lint line `02-lint.log`, 0 issues) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. This is a sweep batch, so the `TODO.md` tick (line 164, still open) is left to the loop on `main`. Fix attempt 2 logs no `deviation:` and no `doc-delta:` line. The Doc Delta's claim that "anything not in the binary [is] removed" now holds: a case variant on a case-insensitive volume *is* the embedded path, and every other entry is pruned |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | `WritePlugin`'s signature and its callers are unchanged | pass | The delta changes only `prunePlugin` and adds `aliasesKept`. `func WritePlugin(dataDir string) error` (`plugin.go:30`) is untouched, and the diff touches no caller |
| RV2 | No protocol message, field or anchor changes; no web change | pass | `git diff 00395a44..HEAD --stat` lists no file under `docs/` or `web/` |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass. The change stays in `internal/claudecode/` |
| 2 | No terminal-output state parsing | pass (not touched) |
| 3 | Non-blocking hook handler | pass (not touched) |
| 4 | tmux via `-L muster`; sizing | pass (not touched) |
| 5 | No payload logging | pass |
| 6 | Empty-gauge honesty | pass (no UI) |
| 7 | Identity on tmux target | pass (not touched) |
| 8 | No settings trespass | pass. Only the data dir's own `plugin/` is written |
| 9 | No real `claude` in tests | pass |

## Delta

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| Major 1 `[daemon-impl]` `internal/claudecode/plugin.go:prunePlugin:case-variant prune deletes embedded` | resolved | `ceaa5bdb` (tests `c86c3353`) | I read the diff. `prunePlugin` now `Lstat`s every kept target after the write walk. On a case-insensitive volume, `Lstat("…/skills/cli")` resolves to the `CLI` inode. The walk keeps any entry with the same inode, so `skills/CLI`, `skills/CLI/SKILL.md` and `Settings.json` survive. A hand-added file has a different inode and is still pruned, and on a case-sensitive volume each variant is its own inode and is still pruned. The fix changes nothing else: `WritePlugin` and `ensureDir` are byte-identical. The red output is in `daemon-tests.md`. I also ran `go test -run TestWritePlugin_CaseVariant -v` to confirm that both subtests **ran** rather than skipped on this volume: `--- PASS …/directory_variant_skills/CLI`, `--- PASS …/same-content_file_variant_Settings.json`. The test asserts embedded bytes at every embedded path plus `PluginPresent`, which is the outcome the issue asked a fix to guarantee |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** `aliasesKept` keys on inode, so a hand-made **hard link** to an embedded file (e.g. `ln settings.json extra.json` inside `plugin/`) now survives the prune, even though REQ-3 says a hand-added file is removed. Its content is identical to an embedded file, and only a deliberate `ln` can produce it, so no change is requested. A symlink is still pruned, because `Lstat` does not follow it.
2. **[note]** `skipUnlessCaseInsensitive` returns through `t.Skip` before removing its probe file. That file lives in `t.TempDir()`, so this is harmless.
