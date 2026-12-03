# E2E Test Specs: New Scratch Location Support

**Plan**: new-scratch-location-support
**Mode**: validate (attempt 1)
**Pack**: kb: pack 12443 words (budget 30000)
**Verdict**: pass
**Tests created**: 2
**Live run**: 19/19 passing (reader-scratch.spec.ts)

## Tests

| File | Test Name | Requirement | What It Verifies | Live run |
|------|-----------|-------------|------------------|----------|
| web/e2e/reader-scratch.spec.ts | a SessionStart naming a new-shape scratchpad folder shows 1 tmp, and a /clear to a second new-shape folder drops the chip while a straggler from the old id naming the first never moves it back (E1, REQ-1, REQ-6, edge cases 3-5) | E1, REQ-1, REQ-6 | SessionStart naming `<tmp>/claude-501/s/<12 digits>/scratchpad` with one .md sets the folder, listing and `1 tmp` chip; row opens; SessionEnd + SessionStart{clear} to a second new-shape folder drops the chip; a straggler PostToolUse from the old id naming the first folder leaves the session on the second | 19/19 file run green; soak x10: 190 passed (1.7m) |
| web/e2e/reader-scratch.spec.ts | one daemon holds an old-shape session and a new-shape session at once, each showing 1 tmp for its own folder (REQ-1, REQ-2, REQ-3, edge cases 1-2) | REQ-1, REQ-2, REQ-3 | Two live sessions in one daemon, one per shape, each reports its own `scratchpadDir`, listing and `1 tmp` chip | 19/19 file run green; soak x10: 190 passed (1.7m) |

No regression pins: both tests assert the new shape being accepted, which fails against the current tree (`wellFormedScratchpad` drops it). Existing old-shape journeys in the file are unchanged and still cover REQ-2 / REQ-4's session-binding cases. REQ-4's per-shape reject rows (11/13 digits, non-`s` grandparent, etc.) are D3 unit rows, not journeys.

## Deleted Tests

None

## Fixture Changes

`web/e2e/helpers/reader-scratch.ts`, additive: `makeNewShapeScratchpad(digits)` builds `<root>/claude-501/s/<digits>/scratchpad` (throws unless exactly 12 digits); `NewShapeScratchpadFixture` type; `launchWithScratchpad`'s `scratch` param widened to `Pick<ScratchpadFixture, "dir"> | null` so either builder fits; header comment documents both shapes. Payload shapes are the existing builders plus the `scratchpad_dir` key; the new-shape path is as the plan's measured canary run states (kb:fact/scratchpad-dir-per-session-id records only the old shape; the new fact record is written by the orchestrator after the canary).

## Coverage

| Requirement | E2E Tests |
|-------------|-----------|
| REQ-1 | both new tests (SessionStart path; PreToolUse/PostToolUse acceptance is D1 unit) |
| REQ-2, REQ-3 | mixed-shape one-daemon test |
| REQ-4 | D3 unit (journeys keep the existing malformed/wrong-parent test in this file) |
| REQ-5 | canary (daemon-tests) |
| REQ-6 / E1 | new-shape /clear + straggler test |

## Handoff

None. Note for the orchestrator: kb:fact/scratchpad-dir-per-session-id measured only the old shape, so the new-shape fixture path rests on the plan's canary measurement; the 2.1.335 fact record (planned after the canary) is the field-level authority. The new-shape digits in fixtures (`261203000001`...) are synthetic 12-digit strings.

## Test Run Output

```
npx playwright test --list: Total: 845 tests in 69 files (both new titles listed)
web/scripts/e2e-lint.sh: e2e-lint: clean
```

## Notes

Fixture plan honoured: test-scoped `daemon` fixture, as the file's existing tests.

## Validate (attempt 1)

Rebuilt (`make web-build build`), ran `npm run e2e -- e2e/reader-scratch.spec.ts`: `19 passed (15.1s)`, both new-shape journeys included. Soak: `make e2e-soak SPEC=web/e2e/reader-scratch.spec.ts N=10`: `190 passed (1.7m)`. Suite-wide `npx playwright test --list`: clean.

## Repairs

None. No assertion was deleted, skipped, or weakened.

## Handoff (validate)

None.
