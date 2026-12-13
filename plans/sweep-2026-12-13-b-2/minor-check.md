# Minor check: sweep-2026-12-13-b-2

Each agent-tagged Minor, the commit that answers it, and how its "what a fix must make true" was
read against the diff.

## Cycle 1 (fixed in the cycle's fix waves; the cycle-2 delta re-review read the same diffs)

| Minor | Commit | Satisfied how |
|-------|--------|---------------|
| code Minor 1 `[render-tests]` — `web/render/restart.spec.ts:Popover.reposition:content change unasserted` | 892286a4 | New render test "a content change while the panel is open places it again against the readout and leaves focus where it was": panel opened from `claude-restart-queued` in a 200px-high viewport, `claude-restart` pushed through `dashboard.send`, top asserted against the placement before and after, focus kept. Orchestrator mutation check: with `Popover.reposition()` stubbed to do nothing and the bundle rebuilt, `restart.spec.ts` ran `1 failed, 20 passed` — that test, `Expected: 8, Received: 33.5`; source restored, tree clean. |
| maintainability Minor 1 `[web-impl]` — `web/src/features/actions.ts:groupscopy-import:batch-copy-beside-one-caller` | 0f888186, 399a40ac | The six batch Stop/Remove copy functions are in `features/actionscopy.ts`; `features/actions.ts` imports nothing from `./groupscopy`; their unit cases moved to `actionscopy.test.ts` unchanged. Plan REQ-7 amended (3e0d693b). review.md (cycle 2) § earlier findings: resolved. |
| maintainability Minor 2 `[web-impl]` — `web/src/features/restart.ts:confirmIds:parallel-held-target` | 0f888186 | `wireConfirmDialog<readonly number[]>`: the ids go in at open and come back at confirm; `confirmIds` is gone. review-browser cycle 2 measured the request carrying exactly the dialog's ids. |

## Cycle 2 (approved; Minor wave, no re-review)

| Minor | Commit | Satisfied how |
|-------|--------|---------------|
| code Minor 1 `[render-tests]` — `web/render/popover.spec.ts:Tab and Shift+Tab close a plain menu:title overclaims never-in-terminal` | 8bd8d396 | `git diff 7e9d5ca0..HEAD -- web/render/popover.spec.ts` changes the title line only, to "Tab and Shift+Tab close a plain menu: Tab continues to the opener's next tabbable, Shift+Tab never lands inside the terminal (REQ-4)" — the two cases the test asserts. Assertions untouched; the spec ran 3 passed under the new title (render-tests.md Fix Attempt 2). |
