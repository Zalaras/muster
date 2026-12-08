# Maintainability review: Muster plugin harness

**Plan**: muster-plugin-harness
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 27086 words (budget 30000)
**Scope**: delta: 15 non-test files from `git diff bdce2f3f..HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Delta

| Prior issue | Fix commit | Verified how |
|-------------|------------|--------------|
| Major 1: `sessionIDs` copies `numbers` (`internal/cli/call.go`) | c921011b | `rg -n "func number\|func numbers\|func sessionIDs\|func parseList\|parseList\(" internal/cli` shows one loop, `parseList` (call.go:138). `numbers` (call.go:150) and `sessionIDs` (call.go:184) are one-line callers, and the per-element parse is their only difference. Fixed. |
| Major 2: `pluginOn` re-implements `decodeNullable`; the request is decoded five times, three sites drop the error; sentinel `errPluginNotBoolean` that no caller branches on | c921011b | `rg -n "pluginOn\|errPluginNotBoolean\|checkPluginPresent\|decodePlugin" internal --glob '!*_test.go'` finds only `decodePlugin` (launcher.go:93, which calls `decodeNullable[bool]`). It is called once per path: `checkLaunchRequest` (launcher.go:289) and `checkResumeRequest` (launcherpast.go:37). Each returns the decoded `bool` beside `launchGroup`, and `Launch` and `launchResume` read that value. No `_` discards remain. The sentinel is gone. The `len(raw) == 0` early return matches `resolveLaunchGroup`'s handling of `GroupID` (launchergroup.go:26). Fixed. |
| Major 3: `WritePlugin` rewrites `<data-dir>/plugin/` non-atomically beside an atomic sibling (confidence 70) | none | The merge put this below threshold and did not route it. It is filed as a proposal in `plans/muster-plugin-harness/proposed-backlog.md` (00183b55), with the open measurement question (an `/interface-probe`). `internal/claudecode/plugin.go` is not in the delta, and the `design:` line in daemon Decisions is unchanged. Not re-filed: the finding stands as written in cycle 1 and has been handed to `/land`. |

Prior Minors are the orchestrator's to check. For reference, the delta also moves `pluginMissing` into launcherrors.go with a `msgPluginMissing` const (launcherrors.go:44, :58), and removes the following: `call.version` (`c.io.Version`), the local `isNullableBoolean` (now in decode.ts:35), `PluginTab` (`LaunchTab` is used), and the second `.group-slot` block (style.css:4960 is the only one). `Launch` no longer appears in the size log.

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/claudecode/settings.go | — (comment only) | n/a | — | pass |
| internal/cli/call.go | its own `number`/`sessionID` | n/a (fix) | — | pass |
| internal/cli/cli.go | call.go `call` struct | yes (`Streams.Version`) | — | pass |
| internal/cli/cmd_misc.go | `runStatus` (same file) | yes | — | pass |
| internal/cli/cmd_session.go | `runTextField` (same file) | stale (see note 2) | — | note |
| internal/server/launcher.go | nullable.go, launchergroup.go, launcherrors.go, launcherpast.go | yes (RawMessage line) | filelen 682, no reason (prior Minor 6) | note |
| internal/server/launcherpast.go | launcher.go `checkLaunchRequest` | yes | funlen launchResume (pre-existing) | note |
| internal/server/launcherrors.go | its own constructors and `msg*` consts | n/a | — | pass |
| web/src/api/launch.ts | protocol/decode.ts | n/a | — | pass |
| web/src/features/launch.ts | launchgroup.ts, launchresume.ts | yes | filelen 880, reason holds (cycle 1) | pass |
| web/src/features/launchplugin.ts | launchgroup.ts | yes ("state owner for the switch value is launchplugin.ts") | — | note |
| web/src/features/launchpluginchoice.ts | sessions/permission.ts `LaunchTab` | yes | — | pass |
| web/src/features/launchresume.ts | focus.ts, notes.ts (ResizeObserver users) | yes (Fix Attempt 3) | — | Minor 1 |
| web/src/protocol/decode.ts | its own `isNullableString`/`isBoolean` | n/a | — | pass |
| web/src/style.css | `.group-slot` rules | n/a | — | pass |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[web-impl]** `web/src/features/launchresume.ts:203` wraps its observer in `if (typeof ResizeObserver !== "undefined")`. This is the only such guard in the tree: `rg -n "typeof ResizeObserver" web/src` returns this line alone. Every sibling constructs the observer unguarded: `focus.ts:163` and `:179`, and `notes.ts:345` (`const slotWatch = new ResizeObserver(relayoutPopped);`). Conventions § Design "Match the siblings". No unit test constructs `initLaunchResume` (`rg -ln "initLaunchResume|initLaunchModal" web/src --glob '*.test.ts'` is empty), so the guard protects no measured environment. The dashboard targets Chrome only. Fix Attempt 3 mentions the guard ("guarded by `typeof`") but gives no reason. A newcomer reading it will assume some runtime lacks the API and that the held-height rule degrades there. What a fix must make true: either the observer is constructed the way its siblings do it, or a `design:` line names the environment the guard serves.
   id: web/src/features/launchresume.ts:applyHold:unguarded-sibling divergence | confidence: 75

### Notes

1. **[note]** `checkLaunchRequest` (launcher.go:289-295) and `checkResumeRequest` (launcherpast.go:37-43) each spell the same two-step sequence: `decodePlugin(req.Plugin)`, then `l.requirePlugin(plugin)`, each with its own early return. Before the fix the pair lived once in `checkPluginPresent`. Both steps are shared helpers, so this is not a second implementation. A third launch path would still have to remember the pair.
2. **[note]** For review-work: the daemon Decisions line "`joinNote` adds a newline only when the note lacks one" (daemon-implementation.md:44) no longer describes `joinNote` (cmd_session.go:314), which now separates with a blank line. The decision is recorded in `plans/muster-plugin-harness/decisions/note-append-separator`. Also, daemon-implementation.md has no "Fix Attempt (review cycle 1)" entry for c921011b.
3. **[note]** `launchplugin.ts` now mirrors its checkbox into `newChecked`/`resumeChecked` and listens to the input itself. Its sibling `launchgroup.ts` states the opposite rule in its header: "The select is the state: its chosen value is read from the control, never mirrored". The divergence has a reason that holds, because one control cannot hold a value per tab, and Fix Attempt 1 names `launchplugin.ts` as the owner. The module still has no header comment saying so, while `launchgroup.ts` has one. A reader comparing the two will look for one.
4. **[note]** The input now has two `change` listeners in two modules, and they decide "which tab" from different state. `launchplugin.ts` reads its own `tab`, set by `place()`. `launch.ts:771` reads `resume.isActive()`. They agree because `launch.ts` calls `place()` on every tab switch. If one ever moves without the other, a toggle would be credited to the wrong tab.
5. **[note]** Cycle 1 note 6 still applies. `launchresume.ts` again holds `errorEl`, a second handle on the node `launch.ts` owns, and it is now also observed. The dialog-height rule (`heldTotal`, `applyHold`) is owned by the Resume sub-controller, which Fix Attempt 3 states as its design.
6. **[note]** `internal/server/launcher.go` is 682 lines (size log, filelen) and still has no reason in Decisions. That was prior Minor 6, which is the orchestrator's to check. The delta shrank the file by 11 lines.
