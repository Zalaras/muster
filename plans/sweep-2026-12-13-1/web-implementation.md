# Web Implementation: sweep-2026-12-13-1

**Plan**: sweep-2026-12-13-1
**Mode**: initial
**Pack**: kb: pack 28410 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/src/render/sessions.ts` | edited | `lastPinnedSessionId` exported, param narrowed to `Pick<Session,"id"\|"pinned">` |
| `web/src/render/focuskeep.ts` | edited | `controlKeyOf` takes a dataset record, exported (with `ControlKey`); `captureFocusedControl` passes `active.dataset` |
| `web/src/render/hovertip.ts` | edited | `tipAction` extracted; `refresh` switches on it |
| `web/src/render/focusview.ts` | edited | `sizenoteState` extracted; `renderSizenote` writes it |

## Decisions

- design: extractions sit beside their writers in the same module (REQ-2); no new module. Nothing to reuse: these are plain pure functions in the existing files.
- The plan's `lastPinnedId` name was not used; the existing name `lastPinnedSessionId` is exported (a rename would only churn call sites).
- No REQ-1/3/4/5 work: test-side.

## Handoff

**Build status**: `npx tsc --noEmit` and `npm run build` exit 0; `make web-lint` green; `npx vitest run src/render/` 341 passed, tests unchanged.
**E2E smoke**: no spec authored

Exports for web-tests tables:
- `lastPinnedSessionId(sessions: readonly {id:number; pinned:boolean}[]): number | undefined` (sessions.ts): empty list; none pinned (undefined); one pinned; several pinned (last in list order wins, not highest id); pinned first then unpinned.
- `controlKeyOf(dataset: {action?, id?, sessionId?}): ControlKey | null` (focuskeep.ts; `{sessionId:number, action:string|undefined}`): action+id gives key with action; sessionId only gives action undefined; action without id and no sessionId gives null; id without action gives null; empty gives null; non-numeric id with action falls through to sessionId or null; non-numeric sessionId gives null; action+non-numeric id plus valid sessionId gives root key; "NaN"/"Infinity" give null; "" id is Number("")=0, finite, key 0.
- `tipAction(openKey: string|null, next: unknown): "none"|"close"|"keep"|"rebuild"` (hovertip.ts): openKey null with null or a model gives none; open + null gives close; open + model whose JSON.stringify equals the key gives keep; differing gives rebuild; key-order difference in the model gives rebuild.
- `sizenoteState(geometry: {cols,rows}|null, reserving: boolean): {hidden:boolean; text:string}` (focusview.ts): geometry present (reserving either way) gives `{false, "80×24 · one live client · geometry owned by this pane"}`; null + reserving gives `{false, " "}` (exactly one NBSP); null + not reserving gives `{true, ""}`.

Test files needing changes: none.

## Fix Attempt 1 (review cycle 1)

**Failures addressed**: maintainability issues 1 and 2.
**Changes made**:
- `web/src/render/hovertip.ts`: `tipAction(openKey: string, next: unknown)` now returns only `"keep" | "rebuild"`; `refresh` handles `current === null` itself (close) before calling it, so no unreachable `"none"` state and no second null check.
- `web/src/render/focusview.ts`: `sizenoteState` doc now describes the pure decision; `renderSizenote` regained its doc carrying the `reserving`/NBSP explanation that `features/focus.ts:276` points to.
**Decisions**: none new.
**Gates**: `make web-lint` clean; `npx vitest run src/render/`: only `hovertip.test.ts` fails (3 rows, below); `npx tsc --noEmit -p .` reports only `hovertip.test.ts(19,22)`.

**Handoff for web-tests** (`web/src/render/hovertip.test.ts`): drop the two rows with `openKey: null` (expected "none") and the open-key + `next: null` row (expected "close"; that branch now lives in `refresh`). Keep the keep/rebuild/key-order rows; `openKey` is now typed `string`.
