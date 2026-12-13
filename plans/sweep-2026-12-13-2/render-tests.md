# Render Tests: sweep-2026-12-13-2

**Plan**: sweep-2026-12-13-2
**Verdict**: pass
**Pack**: kb: pack 16635 words (budget 30000)

## Summary

Tests created: 0 new tests, 9 rows/steps added to 6 existing tests | Passing: 42 (the four specs) | Failing: 0

## Tests

| File | Test (existing, extended) | Criterion | What It Verifies | Status |
|------|------|-----------|------------------|--------|
| `usage.spec.ts` | connection readout is a status whose word is visually hidden | REQ-3, REQ-5 (masthead #2) | MutationObserver on `.sr-only` records nothing across `settleFor(1600)` on `usage-known` | pass |
| `usage.spec.ts` | a full status post fills both masthead gauge bars | REQ-3 (masthead #9) | `#usage-5h`/`#usage-7d` children are lbl, bar, num, resets | pass |
| `usage.spec.ts` | a fresh session and a fresh daemon render every gauge as unknown | REQ-3, REQ-5 (masthead #8) | `unbound-sessions`: same tagged `.num` node, no `.bar`, after ticks | pass |
| `usage.spec.ts` | the model select keeps focus and the same node across a render tick | REQ-3, REQ-5 (masthead #33) | `usage-model`: one `.bar`, one `.num`, one `.resets` after ticks | pass |
| `connection.spec.ts` | stub answering one patch above the verified ceiling | REQ-3 (masthead #16) | a later `verified` claudeCode frame from `usage-known` removes the glyph | pass |
| `connection.spec.ts` | renders the masthead, connection status and empty sessions state, and the alarm banner when the socket closes | REQ-3 (banner) | `empty` + ws close: `#banner` visible, "musterd unreachable", not `.neutral` | pass |
| `update.spec.ts` | a dev build shows the not-checked readout... | REQ-3 (update) | `empty`: Settings button has no `aria-label` and no `data-update` | pass |
| `actions.spec.ts` | Cancel and Escape close both End and Remove dialogs sending nothing, and a later failed action shows its own message | REQ-3 (actionerror) | two named `allowWrite` 500 answers; `#action-error` reads the second message after the first | pass |
| `actions.spec.ts` | ended copy reads 'ended now'... | REQ-3 (dead) | `dead-session`: cap Resume enabled, no title | pass |

## Fixtures used

- `usage-known`: known buckets, null `modelScoped`, `verified` claudeCode hello.
- `unbound-sessions`: null buckets.
- `usage-model`: model-week select.
- `empty`: dev install, no sessions; reused for the ws-close banner.
- `claude-version-above`: above-ceiling glyph.
- `three-states`: live cards for the two failing writes.
- `dead-session`: one dead session with a bound Claude id.

## Implementation Bugs

None.

## Handoff

None

## Notes

Nothing deleted. Rows whose target is E2E (masthead #3, update aria-busy, restart confirm, neutral banner) are e2e-specs'. No impact.md render-test file asserted changed behaviour. Review cycle 1: retitled the two tests above to say what they now check (titles only); `render-lint` clean, actions + connection specs 11 passed.

## Test Run Output

```
make web-build; npm run -s render:lint -> render-lint: clean
npx playwright test -c playwright.render.config.ts render/usage.spec.ts render/connection.spec.ts render/update.spec.ts render/actions.spec.ts
Running 42 tests using 4 workers
  42 passed (1.1m)
```
(An earlier run failed once on my own wrong status word, "ok" vs "verified"; fixed.)
