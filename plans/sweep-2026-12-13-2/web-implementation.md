# Web Implementation: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Mode**: initial
**Pack**: kb: pack 31179 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/src/sessions/usage.ts` | edited | Added `modelWeekOptions`, `selectNeedsRebuild`, `modelWeekStale` (pure) |
| `web/src/render/masthead.ts` | edited | `renderUsageModelWeek` calls them; private `namesEqual` removed (folded into `selectNeedsRebuild`) |
| `web/src/features/updateview.ts` | edited | Added `restartImpactText` |
| `web/src/render/update.ts` | edited | `renderRestartImpact` removed; `RestartConfirmController.open` takes the body text and writes it (no render-to-features import) |
| `web/src/features/update.ts` | edited | calls `restartConfirm.open(restartImpactText(result.value))` |

## Decisions

- REQ-2 done. REQ-4 (aria-busy) deliberately not touched, per instruction.
- design: pure functions live beside `buildUsageBucketViewModel` (sessions/usage.ts) and `buildUpdateViewModel` (features/updateview.ts), the existing derivation/renderer pairs; `rg namesEqual` found only the one use, now removed. `modelWeekStale` kept separate from `modelWeekOptions` (different input: the fetch error).
- Behaviour and strings unchanged; the existing fake-DOM tests still pass (3792/3792).
- No size warning added by this change.

- design: layering fix — `restartImpactText` stays in features/updateview.ts (its test imports it there); the controller (features/update.ts) computes the text and hands it to render, so render/ has no features/ import and the type cycle with `UpdateViewModel` is not extended. Observed: `grep '../features' src/render/update.ts` empty; tsc, build, vitest 3725/3725, `make web-lint` clean.

## Exported signatures (for web-tests)

```ts
// web/src/sessions/usage.ts
interface ModelWeekOptions { names: string[]; placeholderNeeded: boolean; hasWindows: boolean; bucket: ModelWindow | null }
modelWeekOptions(modelScoped: readonly ModelWindow[] | null | undefined, selectedModel: string): ModelWeekOptions
interface ModelWeekBuilt { names: readonly string[]; placeholderNeeded: boolean }
selectNeedsRebuild(prev: ModelWeekBuilt, next: ModelWeekBuilt): boolean
modelWeekStale(error: string | null | undefined): { stale: boolean; title: string | null }
// web/src/features/updateview.ts
restartImpactText(impact: RestartImpact): string
```

## Handoff

**Build status**: `npx tsc --noEmit` and `npm run build` exit 0; biome lint and unit-lint clean; `make check-kb` passes.
**E2E smoke**: no spec authored
None.
