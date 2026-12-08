# Review: sweep-2026-12-08-1

**Plan**: sweep-2026-12-08-1
**Verdict**: needs-changes
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code | skipped: browser, maintainability
**Part verdicts**: code needs-changes

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-08-1

**Plan**: sweep-2026-12-08-1
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 24338 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes. `atomicfile.Write` returns early on identical bytes, so an unchanged file is not rewritten | Yes. `TestWritePlugin_LeavesAnUnchangedPluginUntouched` back-dates the mtimes and asserts they did not move | pass |
| REQ-2 | Yes for every embedded path whose on-disk name matches exactly: each file is replaced through temp + fsync + rename, with no `RemoveAll` of the folder first | Yes. `TestWritePlugin_ConcurrentReaderSeesACompleteFile` was red on main (missing=11496 partial=1, daemon-tests.md) and is green in D1 | pass, except the case-variant path in Major 1 |
| REQ-3 | Partly. `prunePlugin` removes every path that is not in the keep set, but the keep set is compared case-sensitively while the macOS volume is case-insensitive (Major 1) | Yes for a dropped skill, its emptied dir, a hand-added file, a stray temp file, a dir at a file path and the rest of the data dir. File mode 0o600 is covered by `atomicfile`'s `TestWrite_FreshPathIsWrittenAtTheGivenMode`. Nothing covers a case-variant entry | **fail** (Major 1) |

## Build & Tests

E2E tests: pass (98, scoped to 9 files: bypass, effort-launch, launch-defaults, launch-model-check, launch-opens-session, launch, permission-mode, plugin-launch, tiles-launch) · Daemon tests (race): pass (`23-test.log`) · Web tests: pass (3919 in 140 files) · Render tests: pass (668) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues; web lint clean). All read from `$GATES_LOG_DIR` (`gates-sweep-2026-12-08-1-c1`), 0 failed lines.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D1 | `go test -count=1 -race -run 'TestWritePlugin\|TestPluginPresent' ./internal/claudecode/` | pass (`27-D1.log`: ok internal/claudecode 26.3s) |
| D2 | `go test -count=1 ./internal/claudecode/ ./internal/server/ ./cmd/musterd/` | pass (`28-D2.log`: all three ok) |
| D3 | `make lint` | pass (deduped to the gates' lint line `02-lint.log`: `golangci-lint run`, 0 issues) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass. This is a sweep batch, so the `TODO.md` tick (line 164, still open) belongs to the loop on `main`. The logs carry no `deviation:` line and one `doc-delta: none beyond the plan's Doc Delta`. Both Doc Delta targets exist as the plan quotes them: the spec at `docs/features/launch/spec.md:88` and the diagram at `docs/diagrams/daemon-components.md:126`. The code supports the delta's claims, apart from "anything not in the binary removed" on a case-variant name (Major 1) |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | `WritePlugin`'s signature and its callers are unchanged | pass | The diff leaves `func WritePlugin(dataDir string) error` untouched. `git diff main..HEAD --stat` touches only `plugin.go`, `plugin_test.go` and `plans/`. The callers `cmd/musterd/main.go:445` and `internal/server/renderfix.go:134` are unchanged |
| RV2 | No protocol message, field or anchor changes; no web change | pass | The diff touches no `docs/protocol.md` and no `web/` file |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass. The change stays inside `internal/claudecode/` |
| 2 | No terminal-output state parsing | pass |
| 3 | Non-blocking hook handler | pass (not touched) |
| 4 | tmux via `-L muster`; sizing | pass (not touched) |
| 5 | No payload logging | pass |
| 6 | Empty-gauge honesty | pass (no UI) |
| 7 | Identity on tmux target | pass (not touched) |
| 8 | No settings trespass | pass. The only file written is the data dir's own `plugin/settings.json` |
| 9 | No real `claude` in tests | pass |

## Issues

### Critical

None.

### Major

1. **[daemon-impl]** On the default case-insensitive APFS volume, `WritePlugin` deletes embedded files it has just written and still returns nil. The cause is in `prunePlugin` (`internal/claudecode/plugin.go:69-85`): it matches on-disk names against the `keep` map by exact string, but the write walk reached those same entries case-insensitively.

   **Directory case.** An existing `skills/CLI/` makes `ensureDir("skills/cli")` a no-op, and `atomicfile.Write` writes `SKILL.md` into `CLI/`. The prune then sees `…/skills/CLI`, which is not in `keep`, and runs `RemoveAll` on it, so `skills/cli/SKILL.md` is gone.

   **File case.** A `Settings.json` holding the embedded bytes makes `atomicfile.Write` skip, because it reads through the variant name. The prune then removes `Settings.json`, so `PluginPresent` is false and every launch with the plugin on gets a 500 until the next start.

   I reproduced both with an overlay test against this tree (`go test -overlay … -run TestRW_`):

   ```
   rw_case_test.go:22: skills/cli/SKILL.md after WritePlugin: err=stat …/plugin/skills/cli/SKILL.md: no such file or directory
   --- FAIL: TestRW_CaseVariantDir
   rw_case_test.go:41: PluginPresent after WritePlugin: false
   --- FAIL: TestRW_CaseVariantFileSameContent
   ```

   This breaks REQ-3 ("the folder holds exactly the embedded files … a hand-added file … is removed"). It also breaks REQ-2, because a reader of `skills/cli/SKILL.md` finds it missing for the whole daemon run. Main's `RemoveAll`-first code is immune.

   **Trigger.** A hand-added case variant, or a future binary that renames an embedded path by case only. It heals on the following start.

   **What a fix must make true.** After `WritePlugin` returns nil on a case-insensitive volume, every embedded file is readable at its embedded path, whatever case variants were on disk before. A `[daemon-tests]` test of the directory variant and the same-content file variant must guard it.

   id: internal/claudecode/plugin.go:prunePlugin:case-variant prune deletes embedded | confidence: 95

### Minor

None.

### Notes

1. **[note]** A plugin directory that already exists keeps its mode. `os.MkdirAll` never chmods an existing dir, and my overlay run showed a pre-existing `skills` dir at 0o755 still at 0o755 afterwards; main's `RemoveAll` recreated it at 0o700. The daemon itself only ever creates these dirs at 0o700, so only a hand `chmod` reaches this. Likewise an unchanged file keeps whatever mode it has, because `atomicfile.Write` skips identical bytes, which the plan accepts ("newly written files 0o600").
2. **[note]** No test in `plugin_test.go` asserts the 0o700/0o600 modes REQ-3 names. They are passed as literals to `MkdirAll`, which is platform behaviour, and to `atomicfile.Write`, which `TestWrite_FreshPathIsWrittenAtTheGivenMode` covers, so no change is requested.
