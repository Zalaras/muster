# Maintainability review: sweep-2026-12-13-1

**Plan**: sweep-2026-12-13-1
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 20883 words (budget 30000)
**Scope**: 4 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (47+/26-)

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/render/focuskeep.ts | keyedreorder.ts, sessions.ts, railsections.ts, tiles.ts (dataset readers) | yes (shared line: "extractions sit beside their writers in the same module") | none | pass |
| web/src/render/focusview.ts | features/focus.ts (only caller), sessions.ts | yes (shared line) | none | Minor 2 |
| web/src/render/hovertip.ts | locationpanel.ts, grouppopover.ts, notes.ts, cardtip.ts (all `createHoverTip` users) | yes (shared line) | none | Minor 1 |
| web/src/render/sessions.ts | railsections.ts, sessions/sort.ts | yes (shared line, plus why the existing name was kept) | none | pass |

The change exports four pure functions so that unit tests can call them: `controlKeyOf`, `sizenoteState`, `tipAction` and `lastPinnedSessionId`. Two of them, `controlKeyOf` and `lastPinnedSessionId`, already existed and only became exported (with a narrower parameter type). The other two, `sizenoteState` and `tipAction`, were pulled out of `renderSizenote` and `refresh`.

Reuse check (question 1):
```
$ rg -n "\b(tipAction|TipAction|controlKeyOf|ControlKey|sizenoteState|lastPinnedSessionId)\b" src e2e render   (outside the defining files)
src/render/sessions.ts:387:  const lastPinnedId = lastPinnedSessionId(sessions);
src/render/hovertip.test.ts / sessions.test.ts / focusview.test.ts / focuskeep.test.ts  (test imports only)
$ rg -n "JSON\.stringify\([^)]*\) ===|=== JSON\.stringify" src --glob '!*.test.ts'
src/render/hovertip.ts:24:  return JSON.stringify(next) === openKey ? "keep" : "rebuild";
$ rg -n "one live client · geometry" src --glob '!*.test.ts'
src/render/focusview.ts:41  (single copy)
$ rg -n "lastPinned|\.pinned\)" src --glob '!*.test.ts'
src/render/sessions.ts:340-347 (the one definition); src/sessions/sort.ts:91-92 filters pinned for ordering, not the same question
```
None of the four duplicates existing code. Each is defined once and has one production caller. The NBSP (U+00A0) placeholder survived the move: main had the literal character, and it is now written as `" "`.

## Issues

### Critical

### Major

### Minor
1. **[web-impl]** `web/src/render/hovertip.ts:19-25` `tipAction(openKey: string | null, next: unknown)`: the function has a `"none"` result for `openKey === null`, and its only caller can never pass that. `refresh` returns early at `hovertip.ts:51` when `open === null`, and `Open<M>.key` is declared `string` at `hovertip.ts:16`, so `tipAction(key, current)` always gets a string. Because `next` is typed `unknown`, the caller also needs a second `current !== null` check (`hovertip.ts:57`) to narrow a value that the `"rebuild"` result already implies is non-null. A newcomer reading `TipAction` will look for where a tip is refreshed while closed and won't find one. Two of the six table rows in `hovertip.test.ts` test only that unreachable case. Cites conventions § Design "seams where a test needs one and nowhere else". A fix must make the function's input domain match what `refresh` can actually pass (no state that production code cannot produce), so the caller stops needing the extra null check.
   id: web/src/render/hovertip.ts:tipAction:unreachable-none-branch | confidence: 70
2. **[web-impl]** `web/src/render/focusview.ts:25-54`: `sizenoteState` was inserted between `renderSizenote`'s doc comment and `renderSizenote`, so that comment now documents `sizenoteState`. It still says the function "writes a literal NBSP … placeholder", which describes the DOM writer, not the pure function. `renderSizenote`, the exported writer, is left without a doc comment. Every other export in this file has one (`renderFocusMain` at :14, `setMainSlotHidden` at :21). The only caller also points readers at it: `features/focus.ts:276` says "`renderSizenote`'s `reserving` option", and `renderSizenote` no longer explains that option. A fix must make the `reserving`/NBSP explanation sit where `features/focus.ts:276` sends the reader, and make each of the two functions' docs describe what that function does (returns state vs writes it).
   id: web/src/render/focusview.ts:renderSizenote:doc-comment-detached | confidence: 75

### Notes
1. **[note]** These DOM-free decisions are exported from `render/`. Conventions § Composition roots puts single-controller DOM-free decisions in `features/`, and `web/src/render/CLAUDE.md` says a builder takes the computed value. Here, though, each function is called only by a builder inside its own module, not by a controller, and the logic was already in `render/` before this branch. The `design:` line gives the reason (beside their writers, no new module), and the reason holds. No change requested.
2. **[note]** The gates' size line ran with `node or web/node_modules/.bin/jscpd missing — TypeScript dupl skipped`, so this branch's TypeScript test files were not checked for duplication. The test diff is mostly deletions (−2829/+157), so the risk is low. The orchestrator may want to rerun with `npm ci` done so that the evidence is complete.
3. **[note]** `ControlKey` (focuskeep.ts:71) and `TipAction` (hovertip.ts:19) are now exported, but nothing outside their modules imports them. They are harmless as the public types of exported functions.
4. **[note]** Neither diagram needs to change: no new module and no new dependency edge (`kb:diagram/web-components`).
