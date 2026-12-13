# Web Implementation: sweep-2026-12-13-3

**Plan**: sweep-2026-12-13-3
**Mode**: initial
**Pack**: not recorded (small track, brief read from plan and fakedom-{a,b,c}.md § Extractions)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/src/sessions/card.ts` | edited | `tileFooter`, `tileChromeModel` |
| `web/src/render/tiles.ts` | edited | writers call both |
| `web/src/render/settings.ts` | edited | `radioChoice` (3 listeners), `adjacentTab` (keydown) |
| `web/src/render/dragreorder.ts` | edited | `dragStep` reducer + `DragState`/`DragInput`/`DragEffect`; listeners keep DOM work |
| `web/src/render/anchored.ts` | edited | `anchoredPosition`, `pointPosition`; placers read rects, write style |
| `web/src/sessions/effort.ts`, `render/effortstrip.ts` | edited | `effortStripSignature` moved/exported |
| `web/src/render/launch.ts` | edited | `launchFooterView`, `resumeFooterView` |
| `web/src/render/launchpast.ts` | edited | `pastHeadText` |
| `web/src/features/notify.ts` | edited | `notifyStackTop` |

## Decisions

- design: functions sit where the plan names them; `tileChromeModel` takes a structural `{now, maximised, active}` ctx so sessions/ imports nothing from render/ (`TileChromeContext` satisfies it). Precedent: `tileHeaderTimerText` beside it.
- design: `dragStep` owns only draggingId + focus snapshot; `dragItem`/`dropTarget` stay in the listeners (DOM refs). `drop` still clears DOM state before calling onMove/onDropZone, same order as before. `dragstart` input carries a non-null id (the listener already returns early on null).
- design: `radioChoice` guard is `(v: string) => v is T` (the existing guards take string).
- No displayed string, write order or drag outcome changed. Existing tests unchanged. REQ-1/REQ-3 are test-agent work.
- doc-delta: none.

## Handoff

**Build status**: `npx tsc --noEmit` and `npm run build` exit 0; `make web-lint` passes; `npx vitest run` 131 files / 3725 tests pass unchanged.
**E2E smoke**: no spec authored
None.

## Fix Attempt 1 (review cycle 1)

**Failures addressed**: Major 1 (dragStep owner split); Minor 1 (card view-model built twice per tile); Minor 2 (card.ts size); Minor 3 (effortStripSignature placement); browser note (JSDoc above launchFooterView / pastHeadText).
**Changes made**: `web/src/render/dragreorder.ts` — every `drag` assignment in `installDragReorder` is `dragStep(...).state` (mousedown, dragstart, drop, dragend); `clearDragState` became `clearDragDom` (DOM refs only); `DragInput` mousedown lost `fromHandle`. `web/src/sessions/card.ts` — `TileChromeModel.claudeNote`; `web/src/render/tiles.ts` reads `model.claudeNote`. `effortStripSignature` moved back to `web/src/render/effortstrip.ts` (exported). JSDoc restored above `renderLaunchFooter` (`render/launch.ts`) and `renderPastHead` (`render/launchpast.ts`).
**Decisions**:
- design: drag state has one owner, `dragStep`; the listeners keep only DOM refs (`dragItem`, `dropTarget`). `fromHandle` removed because the mousedown listener returns before the reducer on a non-handle target, so that branch was unreachable.
- design: tile chrome takes one view-model per tile per pass via `tileChromeModel` carrying `claudeNote`; precedent: `tileChromeModel` already built the view-model.
- design: `effortStripSignature` sits beside its builder like `tilestabs.ts`, `railsections.ts`, `restartpanel.ts` memo keys.
- size: `sessions/card.ts` stays at 520 lines on purpose — the added tile chrome/footer view-models are siblings of `tileHeaderTimerText` and the other tile text builders; splitting would scatter one surface's text derivation.

**Handoff**: `web/src/render/dragreorder.test.ts:28` passes `fromHandle` (field removed); `web/src/sessions/effort.test.ts:7` imports `effortStripSignature` from `./effort` (now `../render/effortstrip`). tsc errors only in those and pre-existing `e2e/rename.spec.ts(282)`.
