# Minor check — muster-plugin-harness

Each agent-tagged Minor of an approved review, read against `git diff <review_commits[N]>..HEAD -- <its file>`.

## Cycle 2 (review_commits[2] = 615d98bc)

| Minor | Commit | Satisfied how |
|---|---|---|
| browser Minor 1, `web/src/features/launch.ts:onPickChange:resume toggle reset on revisit` | 9c265567 | `onPickChange` returns early when the pick's `claudeSessionId` equals `appliedPickId`, so a re-activation re-selecting the same default row no longer calls `plugin.setResume`; a different pick sets `appliedPickId` and replaces the value; `resetForm` clears it, so a reopen starts fresh. Returning to Resume shows the user's last value for the same pick; only a new pick replaces it. Render coverage: wave 2 of this Minor wave. |
| maintainability Minor 1, `web/src/features/launchresume.ts:applyHold:unguarded-sibling divergence` | 9c265567 | The `typeof ResizeObserver !== "undefined"` guard is removed; the observer is constructed unguarded, like `focus.ts` and `notes.ts`. |
