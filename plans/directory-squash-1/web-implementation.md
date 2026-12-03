# Web Implementation: directory-squash-1

**Plan**: directory-squash-1
**Mode**: initial
**Pack**: kb: pack 20604 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/src/render/mainhead.ts` | edited | `fitMainheadMeta` writes `--loc-cap` as the measured width plus `CAP_HEADROOM` (0.75 px); `stackMeta` reuses it unchanged |

## Decisions

- deviation: plan answer 1 suggested `Math.ceil(x) + 1`; that leaves 1 to 2 px slack, and the existing `blankProblems` helper (card-location, 1 px tolerance) failed 14 sweeps. A fixed 0.75 px headroom satisfies REQ-1 (>= 0.5) and REQ-2 (<= 2) and the 1 px tolerance. → kb:adr/focus-location-cap-carries-sub-pixel-headroom
- design: no new module or seam; one constant beside the function. Precedent grep: none needed.
- REQ-3, REQ-4: covered by the render proof and existing sweeps.

## Handoff

**Build status**: `npx tsc --noEmit` and `npm run build` exit 0
**E2E smoke**: no spec authored
Render tier: `make render-test` 608 passed (includes the 16 proof instances and the existing sweeps).
