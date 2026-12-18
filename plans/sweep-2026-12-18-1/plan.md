# Plan: sweep-2026-12-18-1

**Format**: 2
**Status**: completed
**Shape**: fix
**Work Type**: full-stack
**E2E Scope**: none
**Fixture plan**: none
**Render fixtures**: none
**Features**: diff
**Description**: The Branch diff compares against the local default branch (the remote's only when there is no local one) and an ⓘ beside `Branch` says so and names the base; the viewer reopens on the scope last chosen for that session, across a reload.

## Symptom

### e1 — The branch diff compares against the remote's default branch, not the local one

- [ ] **The branch diff compares against the remote's default branch, not the local one** — a
  branch made from local `main` with unpushed commits shows those commits in its Branch diff.
  Expected: the Branch diff compares against the local default branch, and the remote's only when
  there is no local one; the viewer says which it used and that it is not the branch this one was
  made from, as an ⓘ beside `Branch` (mockup B, `plans/diff-base/mockups/base-note.html`).
  Filed 2026-12-18.

No GitHub issue.

### e2 — The diff viewer forgets the chosen scope

- [ ] **The diff viewer forgets the chosen scope** — after choosing `Branch`, switching to
  another surface and reopening the diff, it opens on `Uncommitted` again. Expected: reopening the
  diff shows the scope last chosen for that session. Filed 2026-12-18.

No GitHub issue.

## Findings

Full research, `## Answers` included: `plans/sweep-2026-12-18/research/e1.md`,
`plans/sweep-2026-12-18/research/e2.md`. What binds is below.

### e1

**Reproduced** (a scratch test through `go test -overlay`, no tree edit): origin/HEAD → origin/main,
two unpushed commits on local `main`, `feature` from local `main` with one commit — the Branch diff
lists 3 files (the two unpushed commits' files beside the feature's own) and `base` reads
`main @ 162ed3d`, where 162ed3d is **origin/main**. With local `main` deleted the base still reads
`main @ …` though the remote ref was used.

**Cause.** `internal/gitdiff/gitdiff.go` `defaultBranch` puts origin/HEAD's target (`origin/main`)
before `main`, `master` and takes the first that resolves, so with an origin the remote ref always
wins. `resolveBase` then labels it with `strings.TrimPrefix(name, "origin/")`, dropping the
`origin/` from the display; the same trimmed name drives the "already on" check. No ADR pins the
origin-first order (it came from the diff-viewer prototype contract with no stated reason).

**Developer's answers (2026-12-18)**: the ⓘ just says Branch compares with the default branch
(local first, origin's only when there is no local one) and not with the branch this one was made
from, then `Now: <base>` verbatim — no amber, no structured field. `docs/protocol.md` prose (the
resolution order, the `base` examples) is amended in this fix; no field or type change.

### e2

**Reproduced** (scratch render spec, `diff` fixture): open viewer → click `Branch` → click the
Claude surface segment → open viewer again: `Branch` reads `aria-pressed="false"`.

**Cause.** `web/src/features/diffviewer.ts` `open(summary)` always loads `pickScope(summary)`,
discarding the scope the developer chose with `setScope`. One `Viewer` per session lives in
`features/diff.ts`'s `viewers` map, shared by Focus and the tile chip.

**Developer's answers (2026-12-18)**: the remembered scope survives a page reload for that
session; reopening on a remembered scope that now has no files opens it anyway (`No changes`).
Context: switching to Claude to ask a question and coming back to the review must keep `Branch`.

## Requirements

### Must Have

- **REQ-1**: With a local branch of the default branch's name, `Branch` compares against the merge
  base of `HEAD` and that **local** branch, even when origin/HEAD's target is behind it; `base`
  reads `<local name> @ <short sha>`. The order tried is: the local branch named by origin/HEAD's
  target, `main`, `master`, then origin/HEAD's target itself. (e1) → D1
- **REQ-2**: When only the remote ref resolves (no local default branch), `base` reads
  `origin/<name> @ <short sha>` — the `origin/` is kept in the display. The "already on" check
  still compares the current branch with the name without `origin/`. (e1) → D1
- **REQ-3**: The viewer's toolbar has a button named `How Branch picks its base` (shown as `ⓘ`)
  right after the `Branch` scope button; hovering or focusing it shows text saying Branch compares
  with this repo's default branch — the local one first, origin's only when there is no local one
  — and that it does not compare with the branch this one was made from, followed, while `Branch`
  is the shown scope, by `Now: <base>` with `base` verbatim from the diff. It works in Focus and
  in a tile's viewer alike. (e1) → R1
- **REQ-4**: Clicking a scope button records that scope for the session (keyed by the Muster
  session id) in `localStorage` under `muster.diffScope.<id>`; opening the viewer uses the recorded
  scope when there is one, and `pickScope(summary)` only when none was ever chosen. An auto-picked
  scope is never recorded. The record survives a page reload and is removed when the session is
  removed (`sessionRemoved`). (e2) → R2
- **REQ-5**: A recorded scope that now has no files is still the one opened, reading
  `No changes`. (e2) → R3

## Affected Files

### Daemon (daemon-impl)

- `internal/gitdiff/gitdiff.go` — REQ-1, REQ-2: `defaultBranch` candidate order (local name of
  origin/HEAD's target, `main`, `master`, then origin/HEAD's target); `resolveBase` keeps `origin/`
  in the display and strips it only for the "already on" comparison.

### Web (web-impl)

- `web/src/render/diffchrome.ts` — REQ-3: the ⓘ button and its tip element inside the Scope
  group after `Branch` (a ref on `ChromeRefs` for the "Now:" line).
- `web/src/features/diffviewer.ts` — REQ-3: fills the tip's `Now:` line from `s.diff.base` in
  `renderToolbar` while the shown scope is `branch` (empty otherwise). REQ-4, REQ-5: the viewer is
  told the session's recorded scope and records a clicked one (as it does the view); `setScope`
  records, `open` uses the recorded scope before `pickScope`.
- `web/src/features/diffviewerstate.ts` — REQ-4: a `chosenScope: DiffScope | null` field if the
  viewer needs it in state.
- `web/src/features/diff.ts` — REQ-4: owns the `muster.diffScope.<id>` key (read through
  `readJson` with a scope parser, written with `writeJson`), passes it to `createViewer`, and
  removes it on `sessionRemoved`.
- `web/src/style.css` — REQ-3: ⓘ and tip styles (`dv-` prefix), shown on `:hover`/`:focus-within`;
  colours from existing tokens in both themes.

### Tests (not impl)

- `internal/gitdiff/gitdiff_test.go` (daemon-tests) — rows in `TestRead_BranchScopeBases`.
- `web/render/diff.spec.ts` (render-tests) — the R1–R3 tests below.

## Proof

- **e1, daemon** — **daemon-tests**, two new rows in `internal/gitdiff/gitdiff_test.go`
  `TestRead_BranchScopeBases` (the existing row "origin/HEAD target wins over main" stays: its
  local `develop` is the local branch origin/HEAD names, so it still reads `develop @ …`):
  - "local default branch wins over origin's": repo on `main`, `refs/remotes/origin/main` set to
    the current commit and `refs/remotes/origin/HEAD` → it, then two more commits on local `main`,
    then `feature` from `main` with one file. Assert `branch.Base == "main @ " + <short sha of
    local main>` and `require.Len(t, branch.Files, 1)`. Red today: base is origin's sha, 3 files.
  - "origin's default only with no local one": as above, then delete local `main`. Assert
    `assert.Regexp(t, `^origin/main @ [0-9a-f]+$`, branch.Base)`. Red today: reads `main @ …`.
- **e1, web** — **render-tests**, `web/render/diff.spec.ts` in describe `viewer`: "an ⓘ after
  Branch says it compares with the default branch, not the branch this one was made from, and
  names the base (R1, REQ-3)": fixture `diff-branch-only`, open viewer (opens on Branch); the
  button `name: "How Branch picks its base"` is the element right after `Branch`; hover it → text
  containing "default branch", "does not compare with the branch this one was made from" and
  `Now: main @ <sha>` (the fixture's base) is visible; focus it by keyboard → the same text is
  visible. Red today: no such button.
- **e2** — **render-tests**, `web/render/diff.spec.ts` describe `viewer`:
  - "reopening the viewer shows the scope last chosen, after switching to Claude and after a
    reload (R2, REQ-4)": fixture `diff`; open → `Branch` → click the Claude surface segment →
    reopen → `Branch` `aria-pressed="true"`; then `page.reload()` → reopen → `Branch` still
    pressed. Red today (pasted in research: received `"false"`).
  - "a remembered scope with no changes still opens, reading No changes (R3, REQ-5)": fixture
    `diff-branch-only` (opens on Branch); click `Uncommitted` → Claude segment → reopen →
    `Uncommitted` pressed and `No changes` visible. Red today: reopens on Branch.
  The existing R7 test (fresh storage opens on Branch when Uncommitted is empty) and the
  `pickScope` unit table stay green.

## Edge Cases

1. Already on the default branch: still reads `HEAD (…) — already on main` → D1 `on the default branch it reads as HEAD and says so`
2. Repo with no origin: the `master` fallback is unchanged → D1 `master is the fallback default` (shared with edge case 1)
3. Removing a session forgets its remembered scope → untested: needs a session removal journey
   across a live daemon; the key and its removal follow the reader's `muster.reader.<id>` pattern
   and a reviewer reads it.
4. Uncommitted shown: the tip's `Now:` line is empty (the Branch base is only known while Branch is
   read) → untested: a reviewer reads it.

## Acceptance Criteria

### Automated Checks

```checks
D1 go test -count=1 -run 'TestRead_BranchScopeBases' ./internal/gitdiff/
D2 make lint
R1 make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/diff.spec.ts -g 'R1, REQ-3'
R2 make web-build && cd web && npx playwright test -c playwright.render.config.ts render/diff.spec.ts -g 'R2, REQ-4'
R3 make web-build && cd web && npx playwright test -c playwright.render.config.ts render/diff.spec.ts -g 'R3, REQ-5|R7, REQ-3'
W1 make web-lint
```

### Reviewer-Verified

- The ⓘ tip reads well in both themes and in a tile's viewer, and does not widen the toolbar.
- The `muster.diffScope.<id>` key is removed on `sessionRemoved` (Edge Case 3).

## Doc Delta

**diff** (`docs/features/diff/spec.md`) — becomes true: "Branch is the working tree against where
the branch left the default branch — the local one, or origin's only when there is no local one,
never the branch this one was made from; an ⓘ beside `Branch` says so and names the base used."
and "It opens on the scope last chosen for that session, kept across a reload, or before any choice
on `Uncommitted` when that has files, otherwise `Branch`". Stops being true: "It opens on
`Uncommitted` when that has files, otherwise `Branch`" as the whole rule.

**protocol** (`docs/protocol.md`, `kb:anchor/diff.summary` common prose and `kb:anchor/diff.read`
`base` comment) — becomes true: the default branch is the first that resolves of the local branch
origin/HEAD's target names, `main`, `master`, then origin/HEAD's target; `base` may read
`"origin/main @ <short sha>"`. Wire shape unchanged.

## Out of scope

Nothing.
