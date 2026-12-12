# Test audit — summary (2026-12-12)

Full reports: audit-go.md, audit-web.md, audit-e2e.md (same folder).

## Where testing guidance lives
No per-language best-practice doc. Guidance is split across `docs/conventions.md` § Testing (shared),
the four test-agent files, `test/CLAUDE.md`, `web/e2e/CLAUDE.md`, `web/render/CLAUDE.md`, and ADRs/lessons.
It covers *which level* a test belongs at well, but says little about *how to write* a test
(tables, parallelism, fake clocks, shared helpers), and several agent rules push toward adding tests
(criterion-per-test, never delete a test, fix waves add a sibling test).

## Verdict per tier
| Tier | Verdict | Removable | Bigger payoff |
|---|---|---|---|
| Go unit (65k) | Mostly real coverage | ~4–6k lines (6–9%) | Run time ~540 s → <150 s (t.Parallel, synctest) |
| Web unit + render (52k) | Mostly real coverage | ~5–7.5k lines (10–14%) | Drop fake-DOM unit tests |
| E2E (903 tests) | Regrown since October | ~180–240 tests merge or move down | Sweep 9–11 min → ~6–7.5 min (~4.5–6 with 6 workers) |

## Common patterns across tiers
1. Tests only accumulate: fix waves add a sibling test rather than a table row; nobody deletes tests that new ones make redundant.
2. The same behaviour is re-tested per item (Go prefs per field and per-route 401/404/400; web HTTP errors per endpoint; render tests per host view; E2E near-duplicate pairs).
3. Real time is waited out: Go has no synctest and 27 sleeps; E2E has ~234 s of fixed waits; render already fakes the clock.
4. Duplicate detection is warn-only for Go and missing for TS tests.
5. Test names and comments carry plan ids and review-cycle history.

## Recommended order
1. Write a short testing best-practice section per language (Go, TS unit, Playwright) in conventions.md and point the agents at it: tables first, add a row not a test, t.Parallel/synctest, page.clock, test.step journeys, no history in names.
2. Change the agent rules that cause growth (criterion-per-test, never delete, fix-wave sibling tests); tighten E2E lint rule 6.
3. Cheap mechanical wins: E2E JSON report + traces on failure; t.Parallel + tparallel lint; synctest.
4. Consolidation passes (one tier at a time): Go prefs/route tables; web HTTP-error table + per-view render helper; E2E merge into journeys and second re-levelling.
5. Fake-DOM unit-test retirement (needs web-impl changes, so a plan).
