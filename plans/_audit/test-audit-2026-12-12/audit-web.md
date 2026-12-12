# Audit: web unit (Vitest) and render (Playwright) test tiers

Date 2026-12-12, read-only, repo at `main` (18ffcd91). Scripts used: `measure.sh`, `counts.sh`,
`dups.py`, `shims.py`, `errlines.py`, `deadhelpers.py` in this scratchpad.

## 0. Headline numbers (measured)

| | lines | files | tests |
|---|---|---|---|
| Production `web/src` (ts/css/html, excl. tests) | 34,196 | | |
| Vitest unit `web/src/**/*.test.ts` | 29,524 | 140 | 2,116 `it/test` (+291 `.each` lines, 87 `for` loops) |
| Render `web/render/*.ts` + helpers | 22,550 | 31 specs + 20 helpers | 519 `test` |
| Combined test:prod | **1.52 : 1** | | |

Growth since 2026-11-01 (git numstat): unit +6,928 / −1,894; render +6,739 / −497. Tests are added
per plan and almost never removed or folded.

Things that are **healthy** and should not be "fixed":
- No snapshots (0 `toMatchSnapshot`), no `waitForTimeout` (0), 4 `setTimeout` in unit, fake timers used (10).
- Mocking is light: 18 `vi.mock`, 189 `vi.fn`, 3 `vi.spyOn` across 2,116 tests. Not over-mocked.
- Parameterisation is already common in logic files (291 `.each` lines). Structurally identical
  unit test bodies (≥4 lines, literals normalised) are only 45 clusters / 110 tests / ~465 redundant lines.
- Render locators lean user-facing: 418 `getByRole`, 62 `getByText`, 19 `getByTestId` vs 705 `locator(`.
- Render helpers are reused: only 3 truly dead exports (`launch-plugin.ts:KEPT_HINT`, `notes.ts:mainSlot`,
  `rail.ts:stripOrderIds`).
- Render CSS claims use computed style (82 `toHaveCSS`, 84 `getComputedStyle`), as the lessons demand.

So the size is **mostly real coverage of a large surface**, with four concentrated pockets of bloat
(sections 2.1–2.4), worth roughly 5–7k lines.

## 1. Guidance vs external best practice

### Stated (good, matches best practice)
- Cheapest-level-that-falsifies (ADR process-test-levels-journey-property-logic) — the same idea as
  the testing pyramid / "testing trophy".
- Render: web-first `expect`, real keys, no fixed sleeps, computed CSS over proxies, settled state
  only — consistent with Playwright's best-practices page (web-first assertions; avoid
  `expect(await x.isVisible())`; role/text/test-id locators).
- web-tests: "Duplicated test bodies become table rows", "grep for an existing helper first".
- render-tests: "Test user-visible behaviour, not implementation details" (Kent C. Dodds /
  Testing Library guiding principle: "the more your tests resemble the way your software is used…").
- web-tests: logic tangled in DOM is an `implementation-bug`, "never worked around with a DOM harness".

### Missing or contradicted
1. **The "no DOM harness" rule has no enforcement and is broken in 19 files.** `vitest.config.ts`
   has no DOM environment, so agents hand-roll one (section 2.1). Nothing in `render-lint.sh` /
   Biome / gates refuses `vi.stubGlobal("document", …)` or `class Fake*Node` in a `*.test.ts`.
2. **The `dupl` rule points at a check that does not run on TypeScript.** web-tests.md says "a `dupl`
   line in the gates' `WARN size` output that names your file is yours to collapse", but
   `size-warn.sh:56-79` runs `dupl` only via golangci-lint on Go, and its TS file-length pass excludes
   `*.test.ts`. No web test ever gets a duplication or size signal.
3. **No "test shared code once at its seam" rule.** Nothing says a thin wrapper's tests cover only
   what the wrapper adds. `src/api/http.test.ts:27-33` states the opposite on purpose: the shared
   decoder "is exercised end-to-end by every other `api/*.test.ts` file" (section 2.2).
4. **"Every host view" without a host-view fixture.** kb:lesson/surface-never-measured-against-its-host
   and layout-invariant-needs-its-width-range mandate every host view / every width, but there is no
   `forEachHost` / parameterised project or `test.extend` fixture to express it, so agents copy a test
   per host (section 2.3). Playwright's own answer is parameterised tests or projects; Vitest's is
   `test.for` / `test.extend`. Neither is named in either agent file or conventions.
5. **No retirement step.** `impact.md` tells testers to *adapt* existing tests the plan touches, never
   to *delete* what a new test subsumes or what moved tiers. Review-cycle findings each add a test
   ("Browser Minor 1", "review cycle 1 Major 1") and are never folded back.
6. **IDs in titles.** render-tests.md requires every test "titled with the criterion id and the REQ it
   serves"; 482/519 render titles and 380 unit titles carry plan-local ids (`REQ-6`, `E12`, `W13`)
   that collide across plans and mean nothing once the plan lands. The later ADR
   process-criteria-named-in-test-logs moved the binding to the *log*; the title rule now only adds
   noise (avg render title 122 chars) and keeps review-process history ("Fix Attempt 3",
   "cycle-3 Minor 4") in 19 render + 21 unit titles.
7. **Web-first reads not policed.** 158 `expect(await …)` and 114 one-shot reads (`.count()`,
   `.textContent()`, `.getAttribute()`, `.boundingBox()`) in render. Mostly safe because fixtures are
   static, but after a key press they do not retry (Playwright docs flag exactly this). `expect.poll`
   is used in places; no rule says when.

### Things pushing toward bloat
- Per-plan authoring by Sonnet/medium agents with a "≥1 test per criterion" floor and no ceiling,
  no cross-plan consolidation, no size signal on test files (gap 2).
- Lessons that widen every claim (every width × every host view × every theme) without a cheap way
  to express the matrix.
- Re-levelling (2026-10-20) copied tests to render without removing their unit-shim twins.

## 2. Measured findings with evidence

### 2.1 Hand-rolled DOM shims in "logic" unit tests — the biggest pitfall
- 19 unit files stub `document`/`HTMLElement`; 1,283 lines are fake DOM classes/factories
  (`shims.py`): `src/render/sessions.test.ts` 233 (FakeDomNode with a selector parser,
  `insertBefore`, `cloneNode`, focus, lines 21-265), `src/render/masthead.test.ts` 217 (**four**
  separate fakes in one file: `FakeDomNode:33`, `FakeVersionNode:345`, `FakeVersionElement:372`,
  `FakeDomNodeRich:510`), `src/render/mainhead.test.ts` 189, `tiles.test.ts` 86, `settings.test.ts` 77,
  `dragreorder.test.ts` 47, `locationpanel.test.ts` 46 (`class El`), `hovertip.test.ts` (`class El`
  again), `effortstrip.test.ts` (`class Node_`)… — at least 8 independent DOM re-implementations.
- These tests assert DOM structure: 201 unit `expect`s on `.className/.dataset/.getAttribute/
  .children/.hidden/.styleProps`, 56 of them in `src/render/sessions.test.ts`.
- The comments admit the conflict: `src/render/sessions.test.ts:6-20` ("This Vitest environment has
  no jsdom (docs/conventions.md defers DOM construction to Playwright) … this builds a slightly
  richer shim"); masthead.test.ts:20-31 likewise.
- **Triple coverage.** The claims in `src/render/sessions.test.ts` (pin button `aria-pressed`,
  `pinned-last`, `aria-current`, `draggable`, `.r2c` location line) are also asserted in
  `render/rail.spec.ts`, `render/groups.spec.ts`, `render/card-location.spec.ts` and in
  `web/e2e/rail-order.spec.ts:172-304`, `e2e/card-location.spec.ts`, `e2e/focus-marker.spec.ts`.
- The shims are fragile in the Dodds sense: they break on any refactor of which DOM API a renderer
  calls (e.g. `sessions.test.ts:55-58`: "`updateSessionCardContent` writes `.title` directly … never
  needed on the shim until now"), while proving nothing about real layout.
- Still growing: the four biggest shim files got 19 commits since 2026-11-01.
- `src/render/*.test.ts` totals 6,828 lines in 24 files.

### 2.2 The shared HTTP error path is re-tested per endpoint
- Every endpoint wrapper routes through `src/api/http.ts` (`requestJson` etc.; error envelope parsed
  once in `parseApiError`/`parseErrorResponse`). `http.test.ts` has 2 tests.
- 107 tests across `src/api/*.test.ts` named "decodes a 4xx/5xx…", "falls back to a generic error…",
  "never throws…" — **1,238 lines** (`errlines.py`) re-proving the same shared decoder. Example:
  `src/api/launch.test.ts:814-880` — four 15–20 line tests that differ only in the error code/message
  literal fed to `fakeResponse` and expected back.
- Structural-duplicate clusters cluster here too: `api/update.test.ts:50,82,95,108`,
  `api/terminal.test.ts:84,97,121`, `api/issue.test.ts:206,219,251`, `api/sessions.test.ts:61/74,
  123/155, 191/204`, `api/reader.test.ts:284/316`.
- api test files: 3,831 lines for ~1,250 lines of api code (launch.test.ts 1,094 vs 266 prod = 4.1×).

### 2.3 Render tests copied per host view, and drifting
- `render/reader-find.spec.ts` (1,393 lines): the same scenario as a separate `test()` per host:
  `:651` / `:661` (3×2 / 2×2), `:671` / `:693` (Focus / 3×2), `:708` / `:738`, `:999` / `:1008`,
  `:1347` / `:1355` / `:1363` (Focus / 2×2 / 3×2). The file's own tail (`:1372-1393`) shows the right
  shape — a `for` over host × spot — adopted only for the newest cases.
- The copies **drift**: the Focus frontline test (`:671`) steps Enter twice and asserts
  `bodyScrollTop==0` and a message; the 3×2 copy (`:693`) steps once and drops both. The sideways
  test (`:708`) checks start-unscrolled and Shift+Enter wrap; its tile copy (`:738`) does not.
  Copy-per-host gives weaker coverage on the host most likely to regress.
- Helper duplication across `render/helpers/*.ts`: `boxOf` defined 5×, `tokenColor`,
  `tileSurfaceButton`, `terminalRegion`, `mainheadSurfaceButton` 2× each; in specs `titled` 3×,
  `sessionTitled` 3×, `titlesOf`, `railCards`, `openTiles`, `openTileReader`, `onlySession`,
  `groupNamed` 2× each.
- A test that tests the fixture, not the product: `render/reader-find.spec.ts:187` "every find-docs
  fixture records each document … (fixture identity)", plus similar in `launch.spec.ts` (3),
  `rail.spec.ts`, `reader.spec.ts`, `usage.spec.ts`. That belongs in `make check-render-fixtures`
  or the generator's Go test.
- Comment volume: 2,708 comment lines in render (12%) — file headers recounting re-levelling history
  (`rail.spec.ts:1-13`, `reader-find.spec.ts:1-21`) and 27 comments carrying review-cycle ids.

### 2.4 Redundancy inside logic tests (smaller)
- `src/sessions/sort.test.ts` (614 lines for 106 prod): `:39` and `:47` are subsumed by the full
  seven-group order at `:11`; "never mutates the input" is asserted 5× (`:55, :240, :437, :444,
  :454`). The sort is a good candidate for one property-based test (fast-check: output is a
  permutation, pinned block first, live before ended, comparator transitive) replacing ~20 examples.
- Render tier re-asserts sort logic through the DOM (`render/rail.spec.ts:558` ended order, `:1095`
  attention order) — one render test that the rail shows `orderRail`'s order is enough; the order
  table belongs to the unit tier.
- Clusters: `reader/frontmatter.test.ts:32,86,102,259,269` and `:42,145,154,163,184` (two 5–6
  member clusters), `shortcuts.test.ts:29,43,259,276`, `features/updateview.test.ts:250-274`,
  `reader/freshness.test.ts` (minutes/hours/days each a separate `it`), `reader/slug.test.ts`.

## 3. Recommendations, ranked by payoff

1. **Retire the DOM-shim tier** (`src/render/*.test.ts` + the other 19 shim files). For each test:
   if the claim is a display property already in `web/render/`, delete it; if it is logic, extract
   the pure function in `src/` (that is the convention) and keep a plain table test; if it is a
   render claim with no render test, move it there. Then add a lint (Biome `noRestrictedGlobals`-style
   rule or a grep in `render-lint.sh`/`make web-lint`) refusing `stubGlobal("document"|"HTMLElement")`
   and `class Fake…Node` in `*.test.ts`. Note this needs web-impl work (extraction), so it is a plan,
   not a test-only sweep. Payoff ~2,500–3,500 lines, plus fewer refactor-only breakages.
2. **Test the shared HTTP path once.** One table in `http.test.ts` over the envelope cases (valid,
   missing/garbled body, non-JSON, network, `paths` on 409 ambiguous); one `test.for` row per endpoint
   asserting method/URL/body and that an error passes through; per-endpoint tests keep only
   endpoint-specific decoding (success shapes, extra fields like `id` on 409 `already_open`). Add to
   conventions §Testing: "a wrapper's tests cover what the wrapper adds; shared code is tested at its
   seam". Payoff ~900–1,000 lines, test-only, low risk.
3. **A host-view matrix in the render harness** (web-impl owns `harness.ts`): an `openIn(host)`
   helper (Focus | tile 2×2 | tile 3×2 | pop-out where possible) and the rule "a claim that holds in
   every host is one test looped over `HOSTS`". Collapse reader-find/reader/diff/focus/notes copies;
   the drift in 2.3 disappears. Merge duplicated helpers (`boxOf`, `titled`, …) into one module.
   Payoff ~700–1,200 lines and stronger tile coverage.
4. **Make the size signal real for web tests.** Run a TS duplicate detector (e.g. jscpd) over
   `web/src/**/*.test.ts` and `web/render/**` in `size-warn.sh`, so the web-tests "dupl" rule refers
   to something; add test files to the file-length warning (warn only, per the warnings-not-caps
   feedback). Cheap, prevents regrowth.
5. **Drop IDs and process history from titles.** Since the criteria check reads the log
   (ADR process-criteria-named-in-test-logs), remove "titled with the criterion id and the REQ" from
   render-tests.md; titles state behaviour; ids live in the log table. Strip review-cycle comments
   and re-levelling history headers (the comment pass could cover test files). Payoff mainly
   readability, ~500–1,000 comment lines.
6. **Add a retirement step to impact.md handling**: testers list tests their new test subsumes and
   delete them, and fix waves fold a finding's test into the existing table rather than appending.
7. **Smaller**: property-based tests for `sort.ts`/`railorder.ts`; collapse the unit clusters in 2.4
   into `it.each`/`test.for`; move fixture-identity tests to the fixture check; replace one-shot
   `expect(await …)` after an interaction with `expect.poll` or a web-first matcher; delete the 3
   dead helper exports.

## 4. Estimated savings (without losing coverage)

| Area | Lines now | Removable / consolidatable |
|---|---|---|
| DOM-shim unit tests (rec. 1) | ~6.8k in `src/render/*.test.ts` + 1.3k shims elsewhere | 2,500–3,500 |
| Per-endpoint error tests (rec. 2) | 1,238 | 900–1,000 |
| Render host-view copies + helper dups (rec. 3) | reader-find/reader/diff/focus/notes ≈ 6k | 700–1,200 |
| Comments/history in tests (rec. 5) | 2,708 render + 1,078 unit comment lines | 500–1,000 |
| Logic-test clusters, sort redundancy, fixture-identity tests (rec. 7) | — | 500–800 |
| **Total** | 52k test lines | **~5,000–7,500 (10–14%)** |

The rest is real coverage. The bigger long-term win is stopping regrowth (recs 4–6): at the current
rate (+13.7k / −2.4k in six weeks) the suite outgrows any one-off clean-up.

## Sources
- [Playwright best practices](https://playwright.dev/docs/best-practices)
- [Vitest test context / `test.extend`](https://vitest.dev/guide/test-context), [Vitest API (`test.each`, `test.for`)](https://vitest.dev/api/)
- [Kent C. Dodds — Testing implementation details](https://kentcdodds.com/blog/testing-implementation-details)
- [Testing Library — guiding principles / intro](https://deploy-preview-601--testing-library.netlify.app/docs/intro)
