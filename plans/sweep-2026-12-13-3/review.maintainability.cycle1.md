# Maintainability review: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 29560 words (budget 30000)
**Scope**: 10 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/features/notify.ts | notifypresence.ts, notifycards.ts, features/CLAUDE.md | changes table only (short inline helper, matches features/CLAUDE.md "inline when short") | none | pass |
| web/src/render/anchored.ts | features/notesgeometry.ts, render/popover.ts, render/CLAUDE.md | changes table only | none | pass (Note 2) |
| web/src/render/dragreorder.ts | focuskeep.ts, keyedreorder.ts, reader/find.ts | yes | none | Major 1 |
| web/src/render/effortstrip.ts | tilestabs.ts, railsections.ts, restartpanel.ts | changes table only ("moved/exported") | none | Minor 3 |
| web/src/render/launch.ts | features/launch.ts, launchpast.ts | yes (plan placement) | none | pass (Note 1) |
| web/src/render/launchpast.ts | launch.ts, features/launchpastlist.ts | yes (plan placement) | none | pass (Note 1) |
| web/src/render/settings.ts | features/settingstab.ts, features/settings.ts, dom.ts, menu.ts | yes (`radioChoice`) | none | pass (Notes 1, 3) |
| web/src/render/tiles.ts | tilestabs.ts, sessions.ts, focusview.ts | yes | none | Minor 1 |
| web/src/sessions/card.ts | liveview.ts, livetabs.ts, effort.ts, sessions/CLAUDE.md | yes (precedent `tileHeaderTimerText`) | filelen 520 (main 481), no reason | Minor 2 |
| web/src/sessions/effort.ts | card.ts, render/effortstrip.ts | none | none | Minor 3 |

## Issues

### Critical

None.

### Major

1. **[web-impl]** `web/src/render/dragreorder.ts` — `dragStep` is introduced as the owner of the drag state, but `installDragReorder` only partly runs through it. That gives the drag state two owners (§ Design "One owner per concept … Two places that must agree will not"). The call sites are only lines 179, 192 and 242:
   ```
   ./render/dragreorder.ts:155:  let drag: DragState = IDLE_DRAG;
   ./render/dragreorder.ts:167:    drag = IDLE_DRAG;                                         // clearDragState
   ./render/dragreorder.ts:179:    drag = dragStep(drag, {                                    // mousedown
   ./render/dragreorder.ts:192:    drag = dragStep(drag, { kind: "dragstart", id }).state;
   ./render/dragreorder.ts:242:    const { effect } = dragStep(drag, { kind: "drop", targetId, zoneKey });
   ```
   - No listener ever sends the reducer's `dragend` case. The `dragend` listener (line 249) calls `clearDragState()`, which writes `IDLE_DRAG` directly.
   - The listener throws away the state `drop` returns, and `clearDragState()` resets `drag` instead.
   - The `mousedown` listener returns early when `!fromHandle` (line 178), so the reducer's `fromHandle: false` branch can never run.

   As a result, `dragreorder.test.ts:76` ("clears the snapshot on an aborted drag (dragend without drop)") tests a transition production never takes. Someone could change how the listener resets the state, and that test would stay green. A fix must make two things true:
   - Every assignment to `drag` inside `installDragReorder`, including on drop and dragend, comes from `dragStep`. The DOM refs `dragItem` and `dropTarget` can stay in the listeners.
   - `DragInput` has no variant or field that the listeners never send.

   id: web/src/render/dragreorder.ts:dragStep:reducer bypassed on reset | confidence: 90

### Minor

1. **[web-impl]** `web/src/render/tiles.ts:112` — each tile now builds its card view-model twice on every render pass. `tileChromeModel` calls `buildCardViewModel(session, ctx.now)` (`web/src/sessions/card.ts:283`), and `updateTileChrome` calls it again only to read `claudeNote`: `applyClaudeMarker(root, buildCardViewModel(session, ctx.now).claudeNote);`. Main built `vm` once in `updateTileChrome` and read both `stateClass`/`ended` and `claudeNote` from it. A fix must make `updateTileChrome` use one card view-model per tile per pass.
   id: web/src/render/tiles.ts:updateTileChrome:view-model built twice | confidence: 95
2. **[web-impl]** `web/src/sessions/card.ts` — size-warn: `file is 520 lines (threshold 500) (filelen)`. The file was 481 lines on main, so this branch's `tileFooter`/`tileChromeModel` push it over, and `web-implementation.md` § Decisions gives no reason for the warning (§ Design "Size is read, not obeyed … fine with a reason in Decisions"). A fix must make one of these true: Decisions gives a reason that holds, or the file is genuinely restructured. A split made only to silence the warning does not count (kb:adr/process-size-linters-warn-never-fail).
   id: web/src/sessions/card.ts:tileChromeModel:filelen no reason | confidence: 95
3. **[web-impl]** `web/src/sessions/effort.ts:26` — `effortStripSignature` moved from `render/effortstrip.ts` into `sessions/`, with no `design:` line giving a reason. It is a DOM memo key: the builder writes it to `strip.dataset["signature"]`. Every sibling memo key stays private next to its builder in `render/`: `render/tilestabs.ts:56 function dotsSignature(tab: TileTab): string`, `render/railsections.ts:120`, `render/restartpanel.ts:54`. `sessions/CLAUDE.md` scopes that directory to "every derivation the views display", and a memo key is not displayed. A fix must do one of two things: keep the signature beside its builder like its siblings, or state in Decisions why this one differs (§ Design "Match the siblings … or says in Decisions why it diverges").
   id: web/src/sessions/effort.ts:effortStripSignature:memo key left render | confidence: 70

### Notes

1. **[note]** This branch adds eight DOM-free exports to `render/`: `anchoredPosition`, `pointPosition`, `dragStep`, `launchFooterView`, `resumeFooterView`, `pastHeadText`, `radioChoice` and `adjacentTab`. Two rules say this kind of logic belongs elsewhere:
   - `docs/conventions.md` § Composition roots: "A DOM-free decision … lives beside that controller in `features/`, not in `render/`".
   - `web/src/render/CLAUDE.md`: "a builder takes the computed value, never the raw data".

   Each helper is the extraction of logic that was already inline in its own builder, and the earlier sweep commit 5ca8b297 set the same precedent (`controlKeyOf`, `sizenoteState`, `tipAction`, `lastPinnedSessionId`, all in `render/`). The code therefore matches its siblings, and the rule text has stopped describing the directory. For doc-reconcile or the developer: either amend the bullet to cover "a pure helper only its own builder calls", or move the helpers. No agent change requested.
2. **[note]** `render/anchored.ts:25` `interface Size { width: number; height: number; }` is the same shape as `features/notesgeometry.ts:10` `export interface Size { width: number; height: number; }`. `render/` cannot import from `features/`, and the type is structural, so no change is requested.
3. **[note]** `adjacentTab` (`render/settings.ts:31`, `(index + step + count) % count`) uses the same wrap arithmetic as `reader/find.ts:55` `stepIndex(index, count, direction)`, `features/launch.ts:717/720` and `render/menu.ts:115`. Those copies are older than this branch, and the arithmetic was already inline in `settings.ts` on main. The extraction could have reused `stepIndex`, but no change is requested.
4. **[note]** `tileChromeModel`'s `glyphClass` (`session.note === null ? "ng" : "ng has"`) is also computed at `features/notes.ts:179`. Both copies existed before this branch (main's `tiles.ts` had the same inline line).
5. **[note]** The size gate skipped the TypeScript `dupl` check: `NOTE  node or web/node_modules/.bin/jscpd missing — TypeScript dupl skipped`. So no `dupl` data covers this branch's rewritten test files.
6. **[note]** No new module or dependency edge: every import in the diff was already present (`render/effortstrip.ts` → `sessions/effort.ts`, `render/tiles.ts` → `sessions/card.ts`). kb:diagram/web-components still holds.
