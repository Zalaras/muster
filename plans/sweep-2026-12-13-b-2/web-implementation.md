# Web Implementation: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Mode**: initial
**Pack**: kb: pack 34243 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/src/confirm/dialog.ts` | created | The confirm-dialog owner: `wireConfirmDialog` (Cancel closes; Confirm closes then acts on the held target; open holds and shows) and `closeConfirmsOnStatus(app)`, the one close-on-status rule over every wired dialog |
| `web/src/render/confirm.ts` | edited | Stop/Remove and close-terminal wire through the owner; `closeAll` and `closeIfOpen` gone |
| `web/src/render/update.ts` | edited | update restart confirm wired through the owner; `close` gone |
| `web/src/render/groupdialogs.ts` | edited | delete-group dialog wired through the owner; `close` gone |
| `web/src/features/restart.ts` | edited | dialog through the owner; panel through `createPopover` (reposition on resize and outer scroll, keep on inner scroll, close on Tab); confirm goes through `actions.runBatch`; own listeners, open flag, placement and groupscopy import gone |
| `web/src/render/popover.ts` | edited | `reposition()` on `Popover` for a content change while open |
| `web/src/features/actions.ts` | edited | `runBatch` on `ActionsHandle`, used by batch Stop/Remove; status handler gone |
| `web/src/features/actionscopy.ts`, `groupscopy.ts` | edited | `batchReport` moved to actions' copy module |
| `web/src/features/groupsdialogs.ts`, `groups.ts` | edited | delete goes through `runBatch` (member ids only for "remove"); `settle` dep replaced; status handler keeps the new-group dialog only |
| `web/src/features/update.ts`, `terminalspanel.ts` | edited | status handlers: none left in update; terminals keeps only the popover close |
| `web/src/main.ts` | edited | one registration line, `closeConfirmsOnStatus(app)` |
| `web/src/features/groupscopy.test.ts` | import repointed | `batchReport` now imported from `./actionscopy` (allowed import-path repair) |

## Decisions

- design: `confirm/dialog.ts` is a capability folder with a module-level registry of wired dialogs, because render/ modules take no `App`; `rg "closeAll|closeIfOpen"` over features/render found the per-controller copies, all moved. `make check-kb` reports the folder as owned by no feature; the plan says the orchestrator registers the glob under actions.
- design: `open(target)` only holds and shows; callers fill their copy first (what a dialog shows stays in its render module).
- design: the restart panel keeps its static `#restart-panel` node (hidden in index.html); the popover appends it to body on open and removes it on close, `onClose` re-sets `hidden`.
- design: `Popover.reposition()` added (no-op for at-point popovers); precedent `terminalspanel.ts` for `reposition` + `keepOnInnerScroll`.
- design: `runBatch(ids, request)` on actions' handle; deps in restart/groups/groupsdialogs are typed structurally with just that method. Group delete maps `result.value.sessions` onto a `BatchResult` request; ungroup/move pass no ids.
- Q2 consequence (reported, not decided): Tab inside the restart panel closes it, so Ignore is reachable by pointer only.
- size: `features/groups.ts` is 534 lines, already over 500 before; this change added two.
- doc-delta: none beyond the plan's Doc Delta.

## Handoff

**Build status**: `npx tsc --noEmit` and `npm run build` exit 0
**E2E smoke**: no spec authored
Plan checks: W2, W3, W4, W6 print nothing; W5 matches; W1 `976 passed` across `src/features`; R1+R2 render run: `90 passed (25.1s)`; E1: `38 passed (29.4s)`.
`make check-kb` fails only on `web/src/confirm/dialog.ts: owned by no feature` (orchestrator registers the glob).
`web/src/features/actionsunread.test.ts` mock still carries `closeAll: vi.fn()` (harmless extra key). The `batchReport` unit cases still sit in `groupscopy.test.ts`; web-tests moves them to `actionscopy.test.ts`.

## Fix Attempt 1 (review cycle 1)

**Failures addressed**: browser Major 1 (Shift+Tab out of the restart panel lands in the terminal); maintainability Minor 1 (batch copy imported across features); Minor 2 (restart's parallel `confirmIds`).

**Changes made**:
- `web/src/render/popover.ts`: Tab with `closeOnTab` now closes the popover and focuses the opener (when connected) before the browser's default Tab runs, so focus continues from the opener in DOM order.
- `web/src/features/actionscopy.ts` / `groupscopy.ts` / `actions.ts` / `render/confirm.ts`: the six batch Stop/Remove copy functions moved beside their one caller; `actions.ts` no longer imports `./groupscopy`; headers updated.
- `web/src/features/restart.ts`: `wireConfirmDialog<readonly number[]>`; `showDialog(plan.ids)` hands the ids to the dialog owner and `confirm(ids)` receives them back; `confirmIds` removed.
- `web/src/features/groupscopy.test.ts`: import repointed only.

**Blast radius of popover.ts** (`rg createPopover`): `render/menu.ts` (closeOnTab true), `features/restart.ts` (true), `features/terminalspanel.ts` (false, unaffected).

**Measured after the fix** (temporary Playwright probe, removed; real daemon, focus view; `activeElement` after the key):
- Restart panel, Shift+Tab: closed, focus `button#settings-button`. Tab: closed, focus `SELECT Sort`. Before: `TEXTAREA Terminal input`.
- Card-actions menu, Shift+Tab: closed, focus on the previous button. Tab: closed, focus `TEXTAREA Terminal input`, because the terminal is the next tabbable after that opener in DOM order (unchanged for Tab).
- Specs `claude-restart`, `groups`, `popover`, `terminals`: `56 passed`.

**Decisions**:
- design: no new module; batch copy moves into the existing `actionscopy.ts` (precedent: `batchReport` moved there in this plan). The restart confirm target now lives in `wireConfirmDialog`'s held target, as `wireIdsDialog` does; the `ids.length === 0` guard stays in `confirm`.
- The Terminals panel keeps `closeOnTab: false`.
- doc-delta: none.

## Handoff (fix 1)

**Build status**: `npx tsc --noEmit` and `npm run build` exit 0; lint clean; vitest `src/features` 976 passed.
**Test files for wave 2**: `web/src/features/groupscopy.test.ts` still holds the bulk Stop/Remove cases; move them to `actionscopy.test.ts` and drop the `./actionscopy` import I added. render-tests: after Tab/Shift+Tab closes the restart panel, `document.activeElement` is the opener's DOM neighbour, never `.xterm-helper-textarea`; same for a menu with Shift+Tab.
