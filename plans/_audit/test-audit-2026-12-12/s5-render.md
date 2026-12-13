# Step 5 (render): the render harness answers a named write

Branch `plan/s5-render`, worktree `../muster-s5-render`. Run unattended on 2026-12-12/13.

## What was built

- `web/render/helpers/harness.ts`: `dashboard.allowWrite(method, path, { status, body })` answers
  one write route (`path` is `/api/…` with `*` for one segment, or a RegExp over the pathname; only
  that method is answered, other methods fall back to the 404). Default answer is `204` with no
  body; a `body` is sent as JSON with `status` defaulting to 200. It can be called before or after
  `open` (before, it registers after the harness's own routes so it wins over the catch-all).
  `dashboard.writes()` returns every non-GET `/api/**` request since the fixture started, as
  `{ method, path, body }` with the body parsed when JSON, answered or not. The presence report
  (`POST /api/notify/presence`, harness plumbing sent after every hello) is left out.
- `web/render/helpers/diff.ts`: the three review writes now go through
  `allowReviewWrites(dashboard)` (three `allowWrite` calls) instead of a hand-rolled
  `page.route`; `tiles-groups.spec.ts`'s copy of the same route uses it too.
- ADR `kb:adr/process-render-harness-answers-named-writes` (accepted, 2026-12-12), refining
  `process-render-harness-diff-writes-default-404` without reversing it.
- Docs: `web/render/CLAUDE.md` (one line; 386 words, under the 400 budget),
  `.claude/agents/render-tests.md`, `.claude/agents/e2e-specs.md`, `docs/conventions.md` § Testing.

## Decisions

- **`writes()` records every write, answered or not.** A test that asserts "nothing was sent"
  (the inert chord) needs the 404'd writes too. Recording happens via `page.on("request")`, so a
  spec's own `page.route` override is still recorded. A forgotten `allowWrite` still fails a test
  whose UI depends on the answer: checked by renaming the POST route in the moved ⌥⌘G test, which
  then failed on the name field staying open (`Expected: 0, Received: 1`).
- **A reply body comes from a fixture.** `POST /api/groups` answers `201` with a Group; the moved
  test spreads the `groups-titled` fixture's recorded `Alpha` group with the typed name. The
  existing `trackMutations` / `trackMutationBodies` helpers in `helpers/groups.ts` and
  `helpers/rail.ts` were left as they are (out of scope; `writes()` can replace them later).
- **View switches in render** click the masthead button (its `PUT /api/prefs` answered and
  asserted) and then push the `prefs` frame a fixture recorded (`tiles-four` for Tiles,
  `shortcuts-rail` for Focus), as `issue.spec.ts` and `notes.spec.ts` already do.
- **The drag test's claim changed shape, not strength.** The rail redraws only from the daemon's
  upserts (no optimistic update, `web/src/api/sessions.ts`), so the render test asserts the exact
  order body each drop sent (`{ ids, pinnedCount: 0, groupId: null }`) rather than the redrawn
  rail. Each drag starts from the fixture's `[rail-a, rail-b, rail-c]`, so the three source states
  use upward drags with distinct expected orders. That the daemon applies a drag's order stays
  proven by `web/e2e/rail-order.spec.ts` (three `dragTo` journeys). The focusedId and terminal
  focus claims are unchanged.
- **The ⌥⌘G test's "nothing is created"** is now "no `/api/groups` write was sent", and "the
  daemon holds `By chord`" is now "the one POST carried `{ name: "By chord" }` and the field
  closed on the 201". That the daemon keeps a group created from the Focus header stays in
  `groups-focus.spec.ts` ("New group… in the Focus header's menu names a group …").

## Moved tests (old → new)

| Old (E2E, deleted) | New (render) |
|---|---|
| `web/e2e/groups-focus.spec.ts:168` "⌥⌘G is inert in Tiles and in Focus opens a new group with a focused name field (REQ-1, W11)" | `web/render/groups.spec.ts` same title, fixture `shortcuts-rail` (+ prefs from `tiles-four`, reply group from `groups-titled`) |
| `web/e2e/terminal.spec.ts:546` "dragging a rail card in manual mode reorders the rail without changing focusedId or moving focus, … (E6, REQ-7, INV-4 source states (i)–(iii))" | `web/render/rail.spec.ts` same title, fixture `shortcuts-rail` |

Counts (`playwright test --list`): E2E 628 → 626 tests; render 668 → 670.

Both E2E header comments now name where the moved claims live.

## Skipped candidates

- `past-sessions.spec.ts` "#launch-error clears when a new row is selected / switching tabs"
  (steps of "selecting a past-session row by keyboard keeps focus on the chosen row"): needs the
  browse listing and the past-sessions list for a directory, which no fixture records (`GET
  /api/browse` and the Resume list answer 404 in render). Needs a scenario.
- `launch.spec.ts:322` (aria-pressed marks while navigating the picker): the picker lists
  directories from `GET /api/browse`, not recorded in any fixture. Needs a scenario.
- `notes.spec.ts:655` (a new tab starts with the panel anchored): makes no write at all, so it is
  a plain render test rather than a use of this API; left for the census follow-up.

## Verification

```
make render-test            670 passed (4.3m)
make e2e SPECS='e2e/groups-focus.spec.ts e2e/terminal.spec.ts'
                            e2e-lint: clean / 11 passed (17.0s)
make render-lint            render-lint: clean
make e2e-lint               e2e-lint: clean
make web-lint               Checked 553 files in 550ms. No fixes applied.
make check                  exit 0 — golangci 0 issues; Test Files 140 passed, Tests 3881 passed;
                            contrast 0 failures; e2e-lint: clean; render-lint: clean;
                            render fixtures up to date (144 scenarios); kb: all checks pass
```

Note: a first `make check` log written to the shared scratchpad as `check.log` was overwritten by
the s5-lint agent's run (it showed that worktree's paths); the run above used a uniquely named log.
