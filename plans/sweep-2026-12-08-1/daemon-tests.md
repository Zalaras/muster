# Daemon Tests: sweep-2026-12-08-1

**Plan**: sweep-2026-12-08-1
**Verdict**: authored
**Pack**: kb: pack 13181 words (budget 30000)

## Summary

Red-first. Tests written: 4 (2 red, 2 green by design) in `internal/claudecode/plugin_test.go`. `go build`, `go vet` and `make lint` clean.

## Tests

| File | Test Name | Criterion | What It Tests | Status |
|------|-----------|-----------|---------------|--------|
| `plugin_test.go` | TestWritePlugin_LeavesAnUnchangedPluginUntouched | D1 | back-dated mtimes survive a second write | red (assertion) |
| `plugin_test.go` | TestWritePlugin_ConcurrentReaderSeesACompleteFile | D1 | reader never sees missing/partial file across 200 rewrites of stale folder | red (missing=11496 partial=1) |
| `plugin_test.go` | TestWritePlugin_LeavesOnlyTheEmbeddedFiles (extended) | D1, D2 | emptied skills/old gone, stray .settings.json.tmp-* pruned | green by design (guards new prune) |
| `plugin_test.go` | TestWritePlugin_CaseVariantOnDiskKeepsEmbeddedFilesReadable (review cycle 1, Major 1) | D1, REQ-3 | pre-existing `skills/CLI/` dir and same-content `Settings.json`: every embedded file readable at its embedded path after WritePlugin, PluginPresent true; skips on a case-sensitive volume | red (assertion, both subtests) |
| `plugin_test.go` | TestWritePlugin_ReplacesADirectoryOccupyingAFilePath | D1 | directory at settings.json replaced by the file | green by design (guards new conflict handling) |

## Handoff Received

None

## Notes

Edge cases 1 and 2 pass today because RemoveAll clears everything; they guard the new per-file path. The plan accepts that.

## Test Run Output

```
--- FAIL: TestWritePlugin_LeavesAnUnchangedPluginUntouched
    expected: 2026-12-08 14:02:48 +0200 SAST
    actual  : 2026-12-08 15:02:48.53704543 +0200 SAST   (settings.json, plugin.json, SKILL.md)
--- FAIL: TestWritePlugin_ConcurrentReaderSeesACompleteFile (12.31s)
    Should be zero, but was 11497   Messages: missing=11496 partial=1
```

## Review cycle 1: Major 1 red output

Two subtests added; each skips when the temp dir is case-sensitive (runtime probe). Both fail on assertions today (`go vet` and `make lint` clean):

```
--- FAIL: TestWritePlugin_CaseVariantOnDiskKeepsEmbeddedFilesReadable
    --- FAIL: .../directory_variant_skills/CLI
        open .../plugin/skills/cli/SKILL.md: no such file or directory
    --- FAIL: .../same-content_file_variant_Settings.json
        open .../plugin/settings.json: no such file or directory
        PluginPresent: Should be true
```
