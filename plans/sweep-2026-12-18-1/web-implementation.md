# Web Implementation: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Mode**: initial
**Pack**: kb: pack 17430 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/src/render/diffchrome.ts` | edited | ⓘ button `How Branch picks its base` + tooltip after the Scope group; `baseNow` ref (REQ-3) |
| `web/src/features/diffviewer.ts` | edited | fills `Now: <base>` while Branch shown; `setScope` records, `open` uses `chosenScope ?? pickScope` (REQ-3/4/5) |
| `web/src/features/diffviewerstate.ts` | edited | `chosenScope` field; `newViewerState` second arg defaults to null |
| `web/src/features/diff.ts` | edited | owns `muster.diffScope.<id>` (read/write JSON, `removeItem` on `sessionRemoved`) (REQ-4) |
| `web/src/style.css` | edited | `.dv-info*` styles, tip shown on `:hover`/`:focus-within`, tokens only |

## Decisions

- The ⓘ wrapper sits right after the Scope group, not inside it: the group has `overflow: hidden`, which would clip the tip.
- The tip's visibility is CSS only (`display: none` / `block`), with `.dv-info-now:empty` hidden; no JS `hidden`, so no `[hidden]` companion needed.
- design: scope memory mirrors the existing view memory in `features/diff.ts` (`VIEW_KEY`, `readJson`/`writeJson`, `rememberView` dep) and the `muster.reader.<id>` key removal on `sessionRemoved` (`rg "sessionRemoved" web/src/features` found reader/notes/focus doing the same); the viewer gets `initialScope`/`rememberScope` deps as it does for view. `chosenScope` lives in `ViewerState`, written only by `diffviewer.ts`.
- An auto-picked scope is never recorded; only a click on a scope button records.
- Size: no web file I touched is newly in size-warn.
- doc-delta: none beyond the plan's Doc Delta.

## Handoff

**Build status**: `npx tsc --noEmit` and `npm run build` exit 0; `npm run -s lint` clean; vitest 3664 passed; `make check-kb`, `make contrast` pass.
**E2E smoke**: no spec authored. Render: `diff.spec.ts` 59 passed (includes R1, R2, R3, R7).
None

## Fix Attempt 1 (review cycle 2)

**Failures addressed**: browser Major 1 / code Minor 1 — every viewer's ⓘ tip used the id `dv-info-tip`, so a second tile's ⓘ described the first tile's tip.
**Changes made**: `web/src/render/diffchrome.ts` — `buildChrome` takes the session id and threads it to `buildBaseNote`, which gives the tip `dv-info-tip-<id>` and points `aria-describedby` at the same string. `web/src/features/diffviewer.ts` passes `deps.id`. `buildBaseNote` is the only place the id is built and `createViewer` its only caller, so no other element repeats it.
**Decisions**: none new; the session id is numeric, so the id needs no escaping.
**Evidence**: `npx tsc --noEmit` and `npm run -s lint` clean, `make web-build` exit 0. `npx playwright test -c playwright.render.config.ts render/diff.spec.ts`: `59 passed (18.0s)`. The two-tile screen-reader repro was not re-measured in a browser; the id is unique by construction.
