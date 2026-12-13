# Prompt: retire the fake-DOM unit tests

Paste into a new session in the primary checkout (`main`), after `plan/test-consolidation` has landed:

---

Retire the hand-built fake DOMs in our Vitest unit tests. This changes production code in `web/src`, so it goes through the pipeline, not ad-hoc edits.

Background:
- The 2026-12-12 test audit, `plans/_audit/test-audit-2026-12-12/audit-web.md` § 2.1, found 19 unit files with hand-built DOM stand-ins (about 1,300 lines). The worst are `web/src/render/sessions.test.ts`, `masthead.test.ts`, `mainhead.test.ts`, `tiles.test.ts`, `settings.test.ts`, `dragreorder.test.ts`, `locationpanel.test.ts`, `hovertip.test.ts` and `effortstrip.test.ts`.
- `web/scripts/unit-lint.sh --census` now warns on 32 such files and lists them all.
- These tests assert DOM structure that render tests and E2E often already cover, and they break on refactors.
- The rule is in `docs/conventions.md` § Writing tests: Vitest is pure logic only, and what the DOM shows is a render test. See kb:adr/process-tests-grow-by-rows-and-shrink-by-replacement and kb:adr/process-test-levels-journey-property-logic.

What I want:
1. For each file in the census, sort its tests into three groups: (a) the claim is already asserted by a render or E2E test (cite it), so delete; (b) it is a display claim with no render coverage, so move it to `web/render/`; (c) the logic is tangled in DOM code, so extract a pure function in `web/src` (web-impl) and unit-test that function without a DOM.
2. Write the triage up before any code changes, and show it to me: per file, counts for (a), (b) and (c), plus the extractions (c) needs.
3. Then route it the way CLAUDE.md says: work that changes the shipped artifact but not the protocol is `/fix`, so propose the `## Tweaks` entry text for me to file in TODO.md, with the batches. Or, if you think it needs `/spec` and `/plan-work`, say why.
4. Success: `unit-lint.sh --census` reports 0 DOM stand-ins, the claims are still covered (render or unit), and `make check`, `make web-test`, `make render-test` and the full E2E sweep are green.

Explain the triage in short plain prose before asking me to choose anything.
