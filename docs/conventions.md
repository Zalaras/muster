# Code conventions

Patterns the build agents (and any session writing code) follow. Chosen 2026-08-16 with
the developer, deliberately *before* the first line of daemon code, so the multi-agent pipeline
never invents patterns mid-run. Library decisions are the `stack-` ADRs (`go tool kb ls --type adr`); this file is
the how-we-write-code companion. If a convention here needs to change, change it here
first — never diverge silently in code.

## Stack (settled — do not substitute)

| Concern | Choice |
|---|---|
| HTTP server | stdlib `net/http`, Go 1.22+ method/path routing (`mux.HandleFunc("POST /hook/{event}", …)`) |
| WebSocket | `coder/websocket` |
| Logging | `zerolog`, one root logger constructed in `main`, passed down (no package-level globals) |
| SQLite | `modernc.org/sqlite` driver, WAL mode, `database/sql` + hand-written SQL |
| Migrations | numbered `.sql` files, `//go:embed`-ed, applied at startup, forward-only |
| Assertions | `testify` (`require` for setup, `assert` for verdicts) |
| PTY / files | `creack/pty`, `fsnotify` |
| Git/GitHub | `os/exec` + `git` / `gh` CLIs — never go-git |
| Self-update signatures | `aead.dev/minisign` — verifies the release's `checksums.txt.minisig` against the key embedded in `internal/selfupdate` (plan `auto-update`, 2026-09-10). Import path corrected from the plan's `github.com/aead/minisign`: `go get github.com/aead/minisign@v0.3.0` fails ("module declares its path as: aead.dev/minisign but was required as: github.com/aead/minisign") — the module renamed its own path in `go.mod` while keeping the GitHub repo name; `go.sum` pins the real path |
| Frontend | Vite + TypeScript, **no framework**; xterm.js 6.0.0 / addon-fit 0.11.0 / addon-web-links 0.12.0 (pinned) |
| Record frontmatter | the `github.com/Zalaras/kb` module's hand-rolled strict flat scanner (scalars, inline and block lists; no YAML library — the schema is fixed and strictness is the point). `kb.yaml`, the tool's repo settings, is the one YAML file: `github.com/goccy/go-yaml` in strict mode, inside that module (kb:adr/stack-config-yaml-goccy-strict) |
| Web unit tests | Vitest (logic only); Playwright for E2E |

Each row's rationale is an ADR: `go tool kb ls --type adr | grep '/stack-'`.

## Go

- Accept interfaces, return structs. Interfaces live where they are *consumed*.
- Errors: wrap with `fmt.Errorf("…: %w", err)`; no silent failures; sentinel errors only
  where a caller genuinely branches on them.
- `context.Context` is the first parameter of anything that blocks, does I/O, or should
  die on shutdown. The daemon must shut down gracefully — nothing ignores ctx.
- Any `exec.CommandContext` that reads the child's stdout/stderr through a pipe (`Output()`,
  `CombinedOutput()`, or a `Stdout`/`Stderr` buffer plus `Run()`) must set `cmd.WaitDelay`
  before the call that drains the pipe. Without it, a grandchild still holding the pipe
  open — or a child that ignores its kill signal — makes the read block forever. `WaitDelay`
  bounds that wait: the timer starts when the context is done or when `Wait` sees the child
  exit, whichever comes first, and then force-closes the pipes. The grandchild case does not
  need the context to fire at all. One line, next to the command's own timeout.
- **Cyclomatic complexity ceiling of 15**, enforced by `gocyclo`. A long `switch` is the
  usual way past it — every `case` counts as a branch — so reach for table-driven dispatch
  before splitting a function that reads well. Extracting a cohesive block into a named
  helper is the other move. `applyInput` holds the only exemption
  (kb:adr/process-go-lint-complexity-ceiling-fifteen); adding a second needs the same bar.
- **Every `//nolint` names its linter and says why**, enforced by `nolintlint`, which also
  fails a directive that is not suppressing anything — for an **enabled** linter. A
  directive naming a linter the config never turned on passes silently (a `nolint:gosec`
  did, for six weeks), so a new `//nolint` must name a linter in `.golangci.yml`'s `enable`
  list. A suppression without a reason is a suppression nobody can re-evaluate.
- No `init()` magic, no package-level mutable state. Wiring happens in `main`.
- Middleware (auth token check) is a plain `func(http.Handler) http.Handler`.
- Tests: table-driven, `t.Run` subtests. Never rely on test execution order and never
  mutate state shared with other tests in the package.
- Business logic never lives in HTTP handlers; handlers decode, delegate, encode.
- Everything Claude-Code-format-specific stays in `internal/claudecode/` (CLAUDE.md hard
  rule — the review agent treats a leak as a critical issue).
- **Doc comments must not contain `''` or a pair of backticks.** `gofmt` (Go ≥ 1.19)
  reformats *doc* comments — the comment block directly above a declaration — and
  rewrites two adjacent straight apostrophes to `”` (U+201D) and paired backticks to
  `“`. Reproduced on go1.26.6 (2026-08-25): `// escapes each quote as '\''` became
  `'\”`, silently, on `gofmt -w`. It bit three agents in one pipeline run. Describe a
  quoting rule in prose in godoc ("a single quote becomes quote, backslash, quote,
  quote") and keep the literal in code or in a comment *inside* the function body,
  which gofmt leaves alone. Non-ASCII quotes in a `.go` file are a bug, not style.

## TypeScript / web

- Strict TS, no `any`. Plain ES modules organized per feature; no framework, no
  state-management library.
- One WebSocket client module owns the daemon connection (reconnect with backoff);
  everything else subscribes to it. Never a second ad-hoc socket.
- DOM: build via small render functions / `<template>` elements; no innerHTML with
  interpolated data.
- Handle the three states every view has: no data yet (**render "unknown", never an
  empty gauge** — `kb:adr/usage-unknown-renders-word-not-track`), data, and daemon-down.
- Browser storage only through `safeLocalStorage()` / `safeSessionStorage()` in
  `web/src/storage.ts`, never the bare global. The accessor re-resolves the global on every
  call, so resolving it once at init and holding it is the pattern
  (`kb:adr/connection-storage-accessor-resolves-per-call`).
- An `app.on` listener that throws is reported and skipped; the bus still calls the rest
  (`kb:adr/connection-event-bus-isolates-throwing-listener`). Never rely on a throw to stop
  later listeners.
- Unit-test logic (protocol decoding, state derivation, formatting) with Vitest;
  interaction and rendering are Playwright's job.
- **Biome is the lint + format gate** (`make web-lint`, write half `make web-fmt`;
  `kb:adr/process-web-lint-format-biome`). Formatting is not a matter of taste here —
  width 100, double quotes, semicolons, trailing commas, and the formatter decides. Lint
  is the `correctness`, `suspicious` and `complexity` recommended sets only; React and
  a11y packs stay off, since there is no framework and no JSX.
- **Cognitive complexity ceiling 15**, the same number as Go's gocyclo ceiling. Come in
  under it by extracting a *named* helper, never by widening the ceiling and never by
  deleting a test case. Biome charges a nested function literal for the depth it sits at,
  so a matrix test comes down by hoisting the per-cell body to module scope. A
  `biome-ignore` needs its reason on the same line, and must sit immediately above the
  node — an intervening comment silently detaches it, which `suppressions/unused` then
  reports. The live suppressions are `protocol/`'s two wire validators (`session.ts` and
  `usage.ts`) and the empty destructuring pattern in `e2e/helpers/fixtures.ts` that
  Playwright requires.
- `web/src/style.css` belongs to the `contrast` gate alone; Biome does not format it.

## Composition roots

- `web/src/main.ts` and `internal/server/server.go` are the two composition roots: they build
  dependencies and register each feature in one line — no DOM lookups, listeners, state or
  handlers of their own.
- A new feature is a new module with an init (`web/src/features/<name>.ts`, exemplar
  `web/src/features/usage.ts`) or a new handler type with a `mount` (`internal/server/<name>.go`,
  exemplar `internal/server/usage.go`), registered in one line in the root.
- `web/src/render/` holds pure DOM builders; `web/src/features/` holds controllers;
  `web/src/sessions/` and `web/src/terminal/` hold pure logic.
- A DOM-free decision (a pure derivation, a view-model, composed text) that only one
  controller ever calls lives beside that controller in `features/`, not in `render/` —
  `render/` holds the DOM half only, taking the already-computed value as a parameter.
  When the same pure logic is genuinely about session data rather than one feature's own
  concern, it lives in `sessions/` instead.
- E2E spec files and `web/e2e/helpers/<feature>.ts`, and render specs and
  `web/render/helpers/<feature>.ts`, are named for the same feature seam. A locator or DOM helper
  both suites use has one owner, the render helper; the E2E helper re-exports it (under its own name
  if it must), never copies it (§ Design, one owner per concept; exemplar
  `web/e2e/helpers/claude-restart.ts`).

## Design

What "good code" means here, so an implementation agent can aim for it and the maintainability
reviewer can cite it by line. Principles, not prescriptions: a plan says *what*; the shape is the
implementer's, reported in its log's `## Decisions` as a `design:` line per new type, module or
seam (the shape chosen, why, and what it reused or matched).

- **Reuse before add.** Before writing a helper, type or module, `rg` for one that already does it
  and paste the grep in Decisions. What it finds is reused or generalised, never copied, whatever
  Decisions says.
- **Match the siblings.** A new module in a package or directory takes its neighbours' shape —
  constructor, seam, error path, naming — or says in Decisions why it diverges. A reader who
  knows one module should know them all.
- **One owner per concept.** A piece of state, a wire shape, a rule has one home; everything
  else asks it. Two places that must agree will not. This is a boundary rule, not a bug rule: a
  duplicate that still agrees, or a capability living in the wrong feature, is a finding before it
  has broken anything — single responsibility and one source of truth are the measure.
- **A capability with a second user gets its own owner** (kb:adr/process-second-user-extracts-owner).
  Code may live in its first feature's folder or package until a second feature needs it; the plan
  or batch that adds that second user moves it to a folder of its own (`web/src/<capability>/`,
  `internal/<capability>/`) with one entry point both call, holding its pure and DOM halves side by
  side — `render/` and `features/` stay one feature's own UI. The signs: one feature importing
  another's folder (`render/notes.ts` → `reader/markdown`), or two call sites chaining the same
  shared helpers in the same order.
- **An extraction moves every copy** (kb:adr/process-extraction-moves-every-copy). The change that
  creates a shared owner — a helper, a module, a constant — `rg`s for every existing copy of the
  idea and moves each onto it in the same change; a copy left behind drifts (the rail card's own
  tip did beside `render/hovertip.ts`; the restart panel beside `render/popover.ts`). A change that edits
  code still hand-rolling something an owner already provides moves it onto that owner.
- **Two backstops** (kb:adr/process-boundary-audit-and-import-warning): `size-warn` prints a
  `(xfeat)` warning for each dashboard import a branch adds from another feature's code, and
  `/boundary-audit` sweeps the whole repo for what got past the rules above — `/land` says when one
  is due.
- **Small interfaces at the consumer; seams where a test needs one and nowhere else.** An
  interface earns its existence by having a second implementation or a test that needs the
  boundary (`docs/conventions.md` § Testing's run-func seam is the model).
- **A pattern earns its name by the problem it solves.** "Factory", "registry", "strategy" are
  fine when Decisions states the problem they answer here; introduced by label alone they are
  ceremony a newcomer has to unlearn.
- **Shared state names its writers and its guard.** Anything touched from more than one goroutine
  (or render pass) names its writers at its declaration and its log's `design:` line, and the race detector
  covers it (`make test-race`, a baseline gate; `make test` stays the fast run).
- **Size is read, not obeyed.** `funlen`, `dupl` and the 500-line file check are warnings
  (`make size-warn`; the gates run it scoped to the branch —
  kb:adr/process-size-linters-warn-never-fail). Exceeding one is fine with a reason in Decisions;
  the maintainability reviewer reads the warning and the reason together. The complexity
  ceilings (gocyclo 15, Biome cognitive complexity 15) stay hard.
- **Tests: duplicated bodies become table rows.** A helper or fixture is grepped for before it is
  written; a `dupl` warning naming a test file is the tester's to collapse or explain. Enforced:
  size-warn runs `dupl` on Go and jscpd (`web/scripts/test-dupl.mjs`) on the TypeScript tests.

## Testing (both sides)

- **A test lives at the cheapest level that can falsify its claim**
  (kb:adr/process-test-levels-journey-property-logic): daemon logic in Go (`D*`), web logic in
  Vitest (`W*`), **what the display shows for a given state** — layout, tokens, density, chords,
  the find bar, any host view or width — in a **render test** (`R*`: `web/render/`, Playwright in
  Chromium against a generated fixture, no daemon), and a **journey** that needs the daemon and
  the UI together — launch, hooks changing a card, resume, restart, kill — in E2E (`E*`). If the
  daemon is not needed to falsify it, it is not E2E; `web/scripts/e2e-lint.sh`
  rule 6 fails any test added on the branch, in any spec, that never touches the daemon (`// journey: <why>` in the block marks a daemon-served page it cannot see), and rule 7 warns on an added test whose only daemon contact is its launch; `--census` lists the existing daemonless ones.
- Render fixtures are **recorded from the daemon**, never written by hand
  (kb:adr/process-render-fixtures-generated-from-daemon): `make gen-render-fixtures` drives the
  real server in process through scenarios in `internal/server/renderfix_scenarios.go` and writes
  `web/render/fixtures/<scenario>.json`; `make check-render-fixtures` (in `make check` and every
  gate) fails when a daemon change alters them. A render spec takes state only through
  `loadFixture`, an unmocked `/api/**` answers 404 unless the test opts into one named write with
  `dashboard.allowWrite` (kb:adr/process-render-harness-answers-named-writes), the clock is pinned
  to the fixture epoch, and
  `make render-test` holds the gate lock exclusively under `web/playwright.render.config.ts`.
- E2E fakes Claude Code by default: synthesize hook / status-line POSTs from the shapes
  the fact records measured — fast, free, deterministic. A **real** `claude` may
  only appear in the canary suite and interface probes (haiku-only, per CLAUDE.md).
- Every E2E spec drives a scratch `musterd` it gets from `web/e2e/helpers/fixtures.ts`,
  never a shared or pre-existing server (a stale one silently tests the wrong build). The
  spec declares its shape: `daemon` (fresh per test) whenever any test asserts
  daemon-global state — rail/grid order or counts, prefs, usage, theme, recents,
  auto-focus on "the only session" — or restarts/kills the daemon; `startDaemon(opts)`
  when spawn options depend on a value computed in the test; `fileDaemon()` (one per file)
  only when every test is title-scoped. A plan's **Fixture plan** header records the
  choice per spec. `web/scripts/e2e-lint.sh` (run by `npm run e2e` and the gates) fails
  any spec that calls `startScratchDaemon`, imports `@playwright/test`, or sleeps.
- Waits inherit `playwright.config.ts`'s expect timeout (15 s) and test timeout (60 s);
  `workers` caps the daemons alive at once. A spec may *shorten* a timeout, with a comment
  saying why, never lengthen one; a fixed hold exists only as `settleFor()` for a
  stays-unchanged check. Rationale and measurements: `docs/history/design/test-strategy.md`.
- A Playwright run has the machine to itself: it holds the gate lock (`tools/gatelock`)
  exclusively from globalSetup in both Playwright configs (E2E and render), so a direct
  `npx playwright test` counts too; `make test` / `make test-race` hold it shared (unit runs may overlap each other,
  never a sweep — kb:lesson/concurrent-e2e-across-worktrees-goes-red). A busy lock waits and
  names its holder every 15 s; when the wait expires it exits 75 — rerun, nothing failed.
- The pipeline's gates run E2E **scoped** per cycle — `make e2e SPECS='…'` over the specs the
  plan's features own, the plan changed or named, and those its helper edits reach, never the
  whole suite (`gates.sh <plan> --e2e-scope` prints the set) — and the whole suite once per run:
  started when the review is approved, reused by Final Validation (`--full-e2e`), the only run that
  can complete a plan, and asked for again by `/land` on `main`
  (kb:adr/process-e2e-full-sweep-once-after-approval).
- Assert the state the UI *settles* in, never a display a later render pass replaces — the
  `4001` "session ended" overlay lasts ~25 ms before the dead surface (e2e-lint rule 4). A
  change that fixes or touches a flaky spec is proven with `make e2e-soak SPEC=<file> N=10`
  (concurrent repeats of one file, retries still 0) — never with a widened timeout or a retry.
- Every subprocess call gets an injectable run func on the type that owns it; the implementer
  adds it and tests cross the boundary through it (`internal/locate.SpotlightFinder`, `tmux`'s
  preflighter and its `Client`), never a `$PATH` shim — a fork per test is what made `make test`
  load-sensitive. The constructor sets the production run func, unexported; a function-shaped
  API is an exported no-seam wrapper over an unexported struct (`tmux.Preflight` →
  `preflighter`); same-package tests overwrite the field, other packages fake at their own
  consumer port, and the composition root never passes a run func
  (kb:adr/process-adapter-run-seam-constructor-default). Real tmux (per-test socket) appears only where the assertion is about a
  tmux-observable effect: PTY stream, geometry, liveness, pane env, server options.
- Don't test what the platform guarantees (SQLite constraint enforcement, tmux's own
  behavior, stdlib routing). Test Muster's behavior.
- The state machine, reconcile, and any JSON merge get exhaustive unit tests — they are
  the logic the whole tool rests on.

### Writing tests (per language)

How a test is written, once its level is settled above
(kb:adr/process-tests-grow-by-rows-and-shrink-by-replacement; evidence:
`plans/_audit/test-audit-2026-12-12/`). Every tier:

- **A new case is a row before it is a test.** Before writing a test, find the test or table
  that already covers the neighbouring case and add a row or a step to it. A fix wave adds a row
  to the table it is fixing, never a sibling test beside it. A criterion id may name a table row
  or a step; it does not need a test of its own.
- **One behaviour, tested once, where it lives.** Shared code (an error decoder, auth
  middleware, a per-view helper) is tested in its own file, with one row per caller there — not
  re-tested in every caller's file.
- **Replacing deletes.** A test that a new one makes redundant is deleted in the same commit and
  named in the log beside the test that now covers it. That is not weakening: a test is never
  deleted, skipped or narrowed to make the suite green.
- **Never wait out real time.** Fake the clock; a fixed sleep is a bug in the test.
  `make test-cost` (and the gates, after the sweeps) prints tests per tier against main and the
  slowest tests, so growth and cost are read, never enforced.
- **Titles say the behaviour.** No plan ids beyond the criterion id, no review-cycle history, in
  test names or comments — that history is in git.

**Go** (stdlib `testing`, `testify` asserts):

- Table-driven with `t.Run` subtests; the table is the spec. Shared setup is a builder or helper
  calling `t.Helper()`, with `t.Cleanup` for teardown. Enforced: `thelper` in `make lint` (a
  table row's inline check closure is exempt).
- `t.Parallel()` by default, in the test and its subtests. A test that cannot run in parallel
  (it uses `t.Setenv`, a package global or a fixed port) says why in one line. Enforced as a
  warning: size-warn's `paralleltest`; the line is `//nolint:paralleltest // <why>`.
- Timers, timeouts, tickers and backoff run inside `testing/synctest` (`synctest.Test`), never
  against the wall clock with `time.Sleep`. Enforced: `forbidigo` bans `time.Sleep` in
  `_test.go` (not `test/canary/`); a sleep that must stay is `//nolint:forbidigo // <why>`.
- Long expected output (markdown, JSON snapshots) is a golden file under `testdata/`, refreshed
  with `-update`. Parsers of untrusted input (hook payloads, transcripts) get a `Fuzz` target.

**TypeScript unit (Vitest)**:

- Pure logic only: no DOM and no hand-built DOM stand-in. Logic tangled in DOM code is moved into
  a pure module by web-impl; what the DOM shows is a render test. Enforced: a stand-in fails
  `web/scripts/unit-lint.sh` (in `make web-lint`) in any test file (`--census` lists them all). A
  cast that is a seam (a plain record into a pure helper, a mocked module's return) carries
  `// unit-lint: seam <why>` on its line or the line above; a `document`/`window` stub counts only
  in a file that builds elements (kb:adr/process-unit-lint-fails-on-dom-stand-ins).
- Repeated cases are `it.each` / `test.each` tables. Mock only module seams (`vi.mock`, `vi.fn`);
  fake time with `vi.useFakeTimers()`. Enforced: `unit-lint.sh` (in `make web-lint`) fails a
  non-zero `setTimeout` in a test file that does not fake timers.

**Playwright (render and E2E)**:

- Locators by role, label or test id (copy an existing locator for an existing control); web-first
  `expect` assertions, which retry; never `waitForTimeout`.
- **A claim true in several host views is one test body looped over the views**, through a shared
  helper — never a copy per view.
- **E2E is a journey with steps.** Tests that share a setup (launch, hooks) are one test with
  `test.step` per claim, not one test per claim each paying a daemon and a launch. A test whose
  only daemon contact is the setup launch, and which then only reads the display, is a render
  test.
- Time in the page is faked with `page.clock`. Daemon-side timers are shortened through daemon
  options, never waited out.

## Commits

Single-sentence semantic messages: `type(scope): imperative summary` — the eleven
standard types (the `@commitlint/config-conventional` list, settled 2026-09-01):
`build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style`,
`test`; scope optional. One extra, `review(<plan-name>)`, is legal **on plan branches
only** — it is the review agent's verdict commit and is squashed away by `/land`; it
never reaches `main`. One sentence, no body; if a commit needs paragraphs of
explanation, the explanation belongs in the docs the commit touches.

These types are **load-bearing**: `.github/workflows/release.yml` decides the release
from the commits since the last tag on every push to `main`.

| Type | Release |
|---|---|
| `feat` | minor |
| `fix`, `perf`, `refactor` | patch |
| everything else | none — the workflow exits green without releasing |

svu itself hardwires only `feat`→minor and `fix`→patch (measured 2026-09-01 against
v3.4.1, unchanged on the pinned v3.4.4; its config has no type→bump mapping), so `release.yml` carries a small
shim: when `svu next --v0` reports no bump but a `perf`/`refactor` commit exists since
the last tag, it forces `svu patch`.

**A releasing type needs a shipped change.** `feat`, `fix`, `perf` and `refactor` are
reserved for commits that change the **shipped artifact**: the `musterd` binary (any
package `go list -deps ./cmd/musterd` reaches, minus its `_test.go` files) and the
embedded dashboard (`web/src`, minus its `*.test.ts`). Everything else releases nothing,
however much it improved the repo:

| What the commit changes | Type |
|---|---|
| tests, E2E specs and helpers, `test/` | `test` |
| `tools/`, `internal/triage`, `kb.yaml` and the kb records — real code or its settings, but not in the binary | `chore` |
| `.golangci.yml`, `web/biome.json`, `Makefile`, dependencies | `build` |
| docs, `plans/`, `.claude/` | `docs` |

This is the qualifier the bump map always implied — it widened to `perf`/`refactor` so
that "a refactor that *ships changed behaviour*" would reach users — and the lint pass of
2026-09-12 is what happens without it stated: of the ten bullets published across v0.12.4
and v0.12.5, seven described test-only or tooling-only commits (`refactor: apply
mechanical lint autofix for intrange and testifylint`, `fix(test): assert, never require,
inside the attach-count poller`, `refactor(kb): bring the six record-tooling functions
under the complexity ceiling`, …). Two corollaries: a releasing type scoped `test` —
`fix(test)`, `refactor(test)` — contradicts itself, because the scope names the thing
changed; and on a commit that touches both sides, the shipped change picks the type and
the summary must describe **that**, since that is the half which publishes — prefer
splitting it in two.

**Keep a `feat`, `fix`, `perf` or `refactor` summary to 72 characters** (before any
`(closes #N)` tail). The cap binds exactly those four because such a subject is not only
for `git log` — **it is published verbatim as the release note.** `.goreleaser.yaml`
filters the changelog to `include: ^(feat|fix|perf|refactor)` — the notes show exactly
the types that cut the release, by construction, so the filter and this table cannot
drift apart. Some of this repo's early subjects run to 200–400 characters and the two
longest past 1,100 (measured 2026-09-01: a 1,155-char `docs` retro, `5d4e1d6`, and the
1,138-char `feat(m3)`, `3f1c7a3`); the feat one is published that way and is the reason
this limit exists. Do not copy them. Other types are not capped — a `docs(pipeline)`
subject may run long to carry a retro finding, since the include filter keeps it out of
the notes — but the one-sentence, no-body rule still binds every type.

**Breaking changes** (all measured 2026-09-01, svu v3.4.1, re-measured unchanged 2026-11-20 on v3.4.4, scratch repo):

- **`!` before the colon is the only sanctioned marker**, and it requires a deliberate
  human decision: the commit-msg hook rejects it unless `MUSTER_BREAKING=1` is set.
  Agents and skills never set that variable.
- **The `BREAKING CHANGE:` footer is banned from commit messages entirely**, and the
  hook rejects the phrase anywhere in a message. An earlier version of this file claimed
  the no-body rule made the footer inert ("silently ignored") — measured wrong, and
  doubly so: svu matches the phrase *anywhere* in the message (mid-sentence, hyphenated
  `BREAKING-CHANGE:` too), and commits carry bodies in practice (trailers on 47 commits,
  full retro paragraphs on `0b6f446`). Without the guards, a docs body merely
  *mentioning* the phrase would have forced a major.
- **On 0.x nothing can cut v1.0.0 by accident**: `release.yml` passes `svu next --v0`,
  which clamps every breaking marker to a minor bump while the current version is 0.x
  (measured: `feat!:` on v0.2.0 → v0.3.0). Cutting v1 is the deliberate act of removing
  `--v0` (TODO.md § v1 Release). So a `!` on 0.x is honest history — it marks the
  breakage and bumps minor like any `feat`; at v1 it resumes meaning major.

**All of this is machine-enforced** by `.githooks/commit-msg` — armed per clone with
`make hooks` (`git config core.hooksPath .githooks`), binding humans and pipeline agents
on every branch: known type (plus `review` off-`main` only), the phrase ban, and the
`MUSTER_BREAKING=1` gate on `!`. Three rules bind on `main` only, because only `main`
publishes and plan-branch subjects are squashed away: the 72-char cap, the `(test)` scope
contradiction, and the shipped-change requirement. That last one reads the staged paths
against a list of the ones that ship nothing; anything unrecognised counts as shipped, so
it can only ever miss a case, never block an honest release. `MUSTER_RELEASE=1` — same
shape as `MUSTER_BREAKING=1`, and equally a human's decision — overrides it for the rare
unshipped file that does change what users receive, such as release packaging or the
install path. Replayed over every releasing commit in this repo's history, the check
refuses exactly the seven test- and tooling-only ones and nothing else.

`.githooks/pre-commit` (same arming) guards **identity**: it refuses to commit while
`.git/config` carries a `[user]` override, so only the global `~/.gitconfig` identity can
author here. Worktrees share `.git/config` — a scratch identity set inside one poisons the
real repo (CLAUDE.md § Hard rules).

**Closing issues.** Issues on `Zalaras/muster` (filed from the dashboard's masthead `Issue`
button) are triaged into `TODO.md` by `/triage`, which files and labels them through a program
(kb:adr/triage-labels-from-validated-names); the commit that fixes one closes it with a
trailing `closes #N` in the summary line — e.g. `fix(launch): preflight tmux and name the
remedy (closes #2)`; lowercase, and one `closes #N` per issue. The subject carries no
`(plan <name>)` marker — the squash includes `plans/<name>/`, so the plan is recoverable
from the commit's own file list (decision 2026-09-01). The daemon itself creates
issues and never reads, labels, or syncs them (`kb:adr/issue-daemon-creates-issues-only`). `/land`
composes that subject from the plan's `closes_issues`, so the reference is not left to whoever
happens to run the merge; `/triage --audit` reports any issue still open whose entry is ticked (ticked entries live in
`docs/history/todo-done.md`), which is how a dropped reference gets caught. What may *become*
an entry is § Backlog, below.

## Backlog

`TODO.md` is the user's list. **Only the user files an open item into it**
(kb:adr/process-backlog-entries-are-the-users-to-file) — by hand, or through `/triage`, which
splices GitHub issues with a program rather than a model
(kb:adr/triage-program-not-model-between-github-and-todo). An agent or pipeline run has exactly
two legal writes: ticking a finished item and moving its block to `docs/history/todo-done.md`,
and copying verbatim an entry the user already approved in a plan's `## Out of scope`.

Everything else a run discovers is **proposed, not filed** — in `plans/<plan>/proposed-backlog.md`
for a pipeline run, or in its report for a skill that has no plan directory. A proposal records
who raised it and whether they asked for a change, so a reviewer's "no change requested" is still
visible when the user decides. Placement is a ranking judgement and stays the user's: a section
in the proposal is a hint, never a filing. `/land` puts each open proposal to the user before
the merge, files the ones they choose, and records every decision in the file's `## Decisions`
section; a `deferred` one comes back at the next `/land`
(kb:adr/process-land-decides-proposed-backlog).

Dropping a proposal is a complete outcome. Dropping a *filed* entry that carries an `issues/N`
link is not — triage state is derived from the file, so the issue reappears as untriaged
(kb:adr/triage-state-derived-from-todo).

## Issue labels

GitHub issues on `Zalaras/muster` carry labels on three axes, set 2026-10-15 (#43). An
issue gets **exactly one kind**, normally **one area**, and **any modifiers** that apply.
The axes exist so a program can apply them from the triage proposer's validated picks; a
model never writes a label name GitHub has not already defined.

| Axis | Labels | Rule |
|---|---|---|
| Kind | `bug`, `enhancement`, `question`, `chore` | Exactly one. `question` is an open exploration, not yet a change; `chore` is repo or process work that ships nothing. |
| Area | `rail`, `lifecycle`, `launch`, `focus`, `shell`, `tiles`, `masthead`, `documents`, `sessions`, `update`, `usage`, `settings`, `install`, `hooks`, `process` | The **surface the issue centres on** — the same rule `TODO.md` groups by — not the code that fixes it. Two when it genuinely straddles; none when the report is too vague to place. Add an area only when a new surface appears, never per feature spec. |
| Modifier | `ux`, `perf`, `regression`, `claude-code`, `needs-info`, `security` | Any number. `claude-code` marks an issue that hinges on Claude Code's own behaviour or version and so needs a fact record or probe before a fix; `needs-info` is for an outside report that cannot be acted on yet. |
| Resolution | `duplicate`, `invalid`, `wontfix` | GitHub's own; the only closes triage makes (kb:adr/triage-auto-close-never). |

Areas are one colour (`#1d76db`), modifiers another (`#fbca04`), so the issue list reads
by shape. Each label's description on GitHub is its definition; keep the two in step.

**Priority is never a label.** `TODO.md` order is the ranking, and a label copy of it
would drift — the same reason triage state is derived from the file rather than stored
(kb:adr/triage-state-derived-from-todo). The stock `priority`, `Feature`,
`documentation`, `good first issue`, `help wanted` and `accessibility` labels were
retired for that reason or as duplicates of the axes above.

`/triage` applies them: the proposer picks from these lists and `tools/triage apply` runs
`gh issue edit` with validated names only, after its commit
(kb:adr/triage-labels-from-validated-names); `TestLabelNamesAppearInConventions` holds the Go
lists to this table, so edit the table first. The daemon's involvement still ends at creation
(kb:adr/issue-daemon-creates-issues-only).

## Comments

Default to none. Add one only when the *why* is non-obvious (hidden constraint, subtle
invariant, workaround for measured Claude Code behavior — cite `kb:fact/<slug>`; a choice,
`kb:adr/<slug>`). Don't explain what well-named code already says; don't narrate history.
Enforced on the diff by the comment pass, never by the author
(kb:adr/process-comment-pass-owns-code-comments).

## Knowledge records

Project knowledge is typed Markdown records with strict frontmatter, read through
`go tool kb` — the `github.com/Zalaras/kb` module pinned in `go.mod`
(kb:adr/knowledge-kb-tool-is-a-separate-module); `make gen-kb` regenerates, `make check-kb`
gates. Layout:

```
kb.yaml                         the tool's repo settings: record dirs, closed lists, paths, budgets, pack scoping, refs and scope (kb:adr/knowledge-repo-values-live-in-kb-yaml)
docs/adr/<slug>.md              decision — accepted | proposed | superseded | rejected; supersedes: []
docs/facts/<slug>.md            fact — verified: <lo>..<hi|canary>; guard: <Test name> | none
docs/lessons/<slug>.md          lesson — roles: [pipeline roles that pay next time]
docs/diagrams/<slug>.md         diagram — kind: <context|container|component|domain|state|sequence|er|flow>; one mermaid fence
docs/runbooks/<slug>.md         runbook
docs/references/<slug>.md       reference (large generated or looked-up tables)
docs/features/<name>/spec.md    spec — its go/web/e2e/protocol frontmatter IS the feature registry
docs/features/<name>/{INDEX,contract}.md, docs/INDEX.md, .claude/rules/<name>.md   GENERATED
```

- A record answers one question: one decision per ADR, one measured shape or behaviour per
  fact, one cost-with-a-cause per lesson, one diagram per diagram record. Under the word budget
  `kb.yaml` sets (300; specs 800, runbooks 600), mermaid fence source excluded; a longer one is
  two records.
- Diagrams are mermaid only (kb:adr/knowledge-diagrams-are-mermaid-records): a fence's first
  keyword must be its kind's (`C4Context`, `C4Container`, `C4Component`, `classDiagram`,
  `stateDiagram-v2`, `sequenceDiagram`, `erDiagram`, `flowchart`). System-wide diagrams are
  records; a feature-scoped one sits inline in its `spec.md`. A diagram record's `files` globs
  name the code it depicts, so `kb for <path>` surfaces it — keep it true in the same commit
  that changes that code. `kb fences <file>` checks a plan or draft outside the record tree.
- Frontmatter is the contract `make check-kb` enforces (`id` == filename slug, `type`, `status`,
  `date`, `summary`, `features`, `tags` from the closed list, `files`, `tests`, `refs`); the
  body is prose. No tables of other records — the generated INDEX is the table.
- Cite as a token, `kb:<adr|diagram|fact|lesson|rule|spec|runbook|ref|anchor>/<slug>`, never by path,
  date or plan name; the token is valid in Go and TS comments, `describe()` strings and prose.
  Provenance goes in `refs` (`plan:<name>`, a capture path, a log file), not in the body.
- Never edit an accepted ADR's decision — write a superseding one. Never edit a generated file;
  `kb check` tells a stale file from a hand-edited one and names the remedy.
- `make gen-kb` after any record change, `make check-kb` before committing; generated files
  ride the same commit as the record. In a pipeline run only the orchestrator regenerates, and
  only between waves. `check-kb` also runs `kb refs --all`: a repo path, `make` target or
  `musterd` flag cited in a markdown line or a code comment must exist
  (kb:adr/knowledge-refs-and-scope-are-kb-subcommands).
