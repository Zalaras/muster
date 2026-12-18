# Review: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Verdict**: needs-changes
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, browser | skipped: maintainability
**Part verdicts**: code approved, browser needs-changes

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 15115 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes — `internal/gitdiff/gitdiff.go:231` candidates `[TrimPrefix(target,"origin/"), main, master, target]`; `rev-parse --verify main^{commit}` never DWIMs to `refs/remotes/origin/main`, so a missing local branch falls through | D1 row "local default branch wins over origin's" (base = local main's short sha, 1 file); existing "origin/HEAD target wins over main" still reads `develop @ …` | pass |
| REQ-2 | Yes — `gitdiff.go:216` displays `name` verbatim (keeps `origin/`); `:205` strips `origin/` only for the "already on" comparison | D1 row "origin's default only with no local one" (`^origin/main @ [0-9a-f]+$`) | pass |
| REQ-3 | Yes — `web/src/render/diffchrome.ts:47` `buildBaseNote` (button `aria-label="How Branch picks its base"`, text `ⓘ`, rule text, `baseNow` span) appended right after the Scope group; `diffviewer.ts:70` fills `Now: <base>` only while `s.scope === "branch"` and a diff is loaded (`load` nulls `s.diff` on a scope change, so no stale Uncommitted base shows while Branch loads); CSS `:hover`/`:focus-within` in `style.css` `.dv-info*`. Shared by Focus and tile viewers (one `buildChrome` per viewer) | R1 (hover, then focus; position after `Branch`; `Now: main @ <sha>`) | pass (see Minor 1) |
| REQ-4 | Yes — `features/diff.ts:24` `scopeKey(id)` = `muster.diffScope.<id>`, read via `readJson`+`parseScope`, written via `writeJson` from `setScope` only; `open` loads `s.chosenScope ?? pickScope(summary)`; `sessionRemoved` → `removeItem` | R2 (Branch survives a Claude switch and a reload) | pass |
| REQ-5 | Yes — `open` uses the recorded scope regardless of its file count | R3 (`Uncommitted` pressed, `No changes`), R7 kept green | pass |

## Build & Tests

E2E tests: pass (25, scoped to 2 files: `e2e/diff-review.spec.ts`, `e2e/diff.spec.ts`) · Daemon tests (race): pass (5 packages in scope) · Web tests: pass (3664) · Render tests: pass (684) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues, web-lint clean) — all read from $GATES_LOG_DIR (33 lines, 0 failed; WARN size/e2e-level/test-cost are warn-only)

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D1 | `go test -count=1 -run 'TestRead_BranchScopeBases' ./internal/gitdiff/` | pass (28-D1.log) |
| D2 | `make lint` | pass (deduped to the gates' lint line) |
| R1 | `make web-build && … render/diff.spec.ts -g 'R1, REQ-3'` | pass (1 passed, render-lint clean) |
| R2 | `make web-build && … render/diff.spec.ts -g 'R2, REQ-4'` | pass (1 passed) |
| R3 | `make web-build && … render/diff.spec.ts -g 'R3, REQ-5\|R7, REQ-3'` | pass (2 passed) |
| W1 | `make web-lint` | pass (deduped to the gates' web-lint line) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass — sweep batch, the `TODO.md` tick is the loop's; no `deviation:` or `doc-delta:` lines in any log, so no ADR is owed; each Doc Delta sentence (local-first default-branch order, `origin/main @ <sha>` display, ⓘ naming the base, scope remembered per session across reload, pickScope before any choice) matches the code above |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | The ⓘ tip reads well in both themes and in a tile's viewer, and does not widen the toolbar | pass (code half); the on-screen half is review-browser's | `.dv-info-tip` is `position: absolute` under a `position: relative` wrapper, so the tip takes no toolbar width; the trigger adds one glyph + 8px padding − 6px margin. Colours are `--fg`, `--fg-muted`, `--bg-raised`, `--line-control`, `--scrim`, each defined in all three theme blocks; `make contrast` 0 failures in every theme. The same chrome is built for every viewer, so a tile gets it too |
| RV2 | The `muster.diffScope.<id>` key is removed on `sessionRemoved` (Edge Case 3) | pass | `web/src/features/diff.ts:187` `removeItem(storage, scopeKey(id))` inside `app.on("sessionRemoved", …)`, through the guarded `storage.removeItem` helper, same as the reader's `muster.reader.<id>` |
| EC4 | Uncommitted shown: the tip's `Now:` line is empty | pass | `diffviewer.ts:70` writes `""` unless `s.scope === "branch"`; `.dv-info-now:empty { display: none }` |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — no Claude Code format touched |
| 2 | Terminal-output state parsing | pass |
| 3 | Blocking hook handler | pass — no hook code touched |
| 4 | Bare tmux / resize-pane | pass — no tmux code touched |
| 5 | Payload logging | pass |
| 6 | Empty-gauge dishonesty | pass — the `Now:` line is hidden, not rendered blank or fake, when no branch base is known |
| 7 | Session identity on `session_id` | pass — scope key is the Muster session id |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass — gitdiff tests use scratch git repos only |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[web-impl]** The tip's id is a fixed string — `web/src/render/diffchrome.ts:53` sets `tip.id = "dv-info-tip"` and `:51` points `aria-describedby` at it, but one chrome is built per viewer and Tiles can hold several open viewers at once (`features/diff.ts:103` filters every on-screen open viewer). With two tile viewers open the document has two `#dv-info-tip` elements, and the second tile's ⓘ is described by the first tile's tip — a screen reader reads the other session's `Now: <base>`. A fix must make each ⓘ described by its own viewer's tip (a per-viewer id or an element reference), with no repeated id in the document.
   id: web/src/render/diffchrome.ts:buildBaseNote:duplicate tip id | confidence: 85

### Notes

1. **[note]** The ⓘ wrapper sits after the Scope group, not inside it as the plan's Affected Files sketched; the web log gives the reason (`.dv-seg` has `overflow: hidden`, which would clip the tip). REQ-3's "right after the `Branch` scope button" still holds in DOM and focus order, and R1 measures it on screen.
2. **[note]** When origin/HEAD names `origin/main`, the candidate list holds `main` twice; with no local `main` that costs one extra `rev-parse` per branch read. Shape is `review-maintainability`'s (skipped this cycle).
3. **[note]** R1 focuses the ⓘ with `locator.focus()`, not a Tab press; the tip is shown by `:focus-within`, which matches either way, so the assertion proves the keyboard path the plan names.

## Browser review

# Browser review: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 8329 words (budget 30000)
**Rig**: `make web-build build` at a950847f (dirty: orchestration-state.json only); scratch daemons from `web/e2e/helpers/fixtures.ts` (fresh per test, space-bearing data dir, private `-S` tmux socket inside it, shared E2E stub `claude`); headless Chromium 1280×800 (1100×760 for E), two throwaway specs `web/e2e/zz-review-browser*.spec.ts` under the gate lock, deleted afterwards; `git status --porcelain` shows nothing of mine.

Gates log (`gates-sweep-2026-12-18-1-c1`): 0 failed lines; `web-build` and `e2e` (25 passed) green, so the app I drove is the one that ships.

Scratch repos: **ahead** = `main` with a base commit, a bare `origin` cloned from it, `origin/HEAD → origin/main`, two unpushed commits on local `main`, then `feature` from local `main` with one commit (`feat.txt`). **origin-only** = ahead with local `main` deleted. **on-main** = ahead checked out on `main` with an untracked `dirty.txt`.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-1 | focus | data | Branch compares with the local default branch, `base` = `main @ <local sha>` | pass | local main fa5ce87, origin/main fe73832; toolbar `1 file · +1 −0 · against main @ fa5ce87`; oracle `GET …/diff?scope=branch` → base `main @ fa5ce87`, files `[feat.txt]` (the two unpushed commits' files are not listed) |
| REQ-1 | tiles | data | same, per tile | pass | tile A `Now: main @ 6d8e50e`, tile B `Now: main @ 80be643` (each its own repo's local main); 1 file each |
| REQ-1 | focus/tiles | no data | — | N/A — without a diff summary there is no button and no viewer to open | |
| REQ-2 | focus | data | only the remote resolves → `origin/main @ <sha>` | pass | toolbar `3 files · +3 −0 · against origin/main @ b220bd6`; `git rev-parse --short origin/main` = b220bd6; oracle base identical, files `[feat.txt, u1.txt, u2.txt]` |
| REQ-2 | tiles | data | same | N/A — the base string is the daemon's, identical in every host; REQ-1 tiles row shows the tile renders it verbatim | |
| REQ-3 | focus | data | ⓘ named `How Branch picks its base` right after `Branch` | pass | next button after Branch in DOM order = `How Branch picks its base`; Branch box 411–474, ⓘ box 481–501 on the same row (y 102–123 / 105–120) |
| REQ-3 | focus | data | hidden until hover/focus | pass | idle tip computed `display: none` |
| REQ-3 | focus | data | real-pointer hover shows rule text + `Now: <base>` | pass | tip `display: block`, `visibility: visible`, `opacity: 1`, box 481,120–801,216 inside viewer 300,95–1280,774; `elementFromPoint` at tip centre is the tip; text has "default branch", "the local one first, origin's only when there is no local one", "does not compare with the branch this one was made from", `Now: main @ fa5ce87` |
| REQ-3 | focus | data | keyboard focus shows the tip and keeps focus | pass | Branch focused, `Tab` → `activeElement` = ⓘ, tip `display: block`; same node (tagged) and tip still `block` after 1.3 s |
| REQ-3 | focus | data | does not widen the toolbar | pass | toolbar 980×36 with the ⓘ, 980×36 with `.dv-info` forced `display:none`; `scrollWidth == clientWidth` (980) |
| REQ-3 | focus | data | reads in all themes | pass | tip bg/fg/rule: instrument rgb(23,26,36)/rgb(232,230,225)/rgb(178,182,195); dark rgb(31,34,40)/rgb(232,233,235)/rgb(193,197,204); light rgb(251,250,247)/rgb(28,30,38)/rgb(65,69,79) — tokens, legible in each |
| REQ-3 | tiles | data | ⓘ after Branch, hover shows the tile's own base, contained | pass (visual) | 2 tiles 1–640 / 641–1279: tip boxes 183,149–503,245 and 822,149–1142,245, each inside its tile; painted on top; toolbar height 67 with and without the ⓘ (6-session grid caps at 2×2, so no tile is narrower than half the window) |
| REQ-3 | tiles | data | the ⓘ's accessible description is its own tip | **FAIL** | two open viewers both carry `id="dv-info-tip"` (count 2); tile B's ⓘ `aria-describedby` resolves to tile A's tip — description ends `Now: main @ 6d8e50e` while tile B's base is `main @ 80be643` (Major 1) |
| REQ-3 | tiles | data | keyboard focus kept | pass | tile B Branch focused, `Tab` → ⓘ, same node after 1.3 s, tip `block` |
| REQ-3 | focus | daemon-down | tip still readable, no false fresh value | pass | masthead `musterd unreachable — …`; before any re-read the tip shows the last read `Now: main @ fa5ce87` beside the viewer's own read; after a failed read on Branch the `Now:` line is empty (`display: none`) — no stale base claimed |
| REQ-3 | pop-out | any | — | N/A — the diff viewer has no pop-out host (`/doc.html` is the reader's) | |
| Edge 4 | focus | data | Uncommitted shown → `Now:` line empty | pass | after clicking Uncommitted, `.dv-info-now` text `""`, computed `display: none`; tip shows the rule only |
| Edge 1 | focus | data | already on the default branch | pass | on-main, Branch: `1 file · +1 −0 · against HEAD (a2ce739) — already on main`; tip `Now: HEAD (a2ce739) — already on main`; HEAD = a2ce739 |
| REQ-4 | focus | data | auto-pick is not recorded | pass | after opening (auto-picked Branch) `localStorage['muster.diffScope.<id>']` = null |
| REQ-4 | focus | data | click records; reopen after switching to Claude keeps it | pass | real click Uncommitted → key `"uncommitted"`; claude segment → viewer gone → reopen: Uncommitted `aria-pressed=true` |
| REQ-4 | focus | data | survives reload | pass | reload → reopen: Uncommitted pressed, key `"uncommitted"`; click Branch → key `"branch"`; close, reload, reopen: Branch pressed, `against main @ fa5ce87` |
| REQ-4 | tiles | data | per-session memory in a tile's viewer | pass | tile A: click Uncommitted, chip close, chip reopen → Uncommitted pressed; key A `"uncommitted"`, key B null, tile B still on Branch |
| REQ-4 | focus | daemon-down | click still records | pass | daemon SIGTERMed; click Uncommitted → pressed, key `"uncommitted"`, viewer reads `Couldn't read the diff: musterd unreachable` |
| Edge 3 | focus | data | removing a session forgets its scope | pass | key `"branch"` before; End + `DELETE /api/sessions/{id}` → 204; key null after the `sessionRemoved` push |
| REQ-5 | focus | data | recorded scope with no files still opens, `No changes` | pass | ahead repo has no uncommitted change; after recording Uncommitted, reopen (and reopen after reload) → Uncommitted pressed, `No changes` count 1 |
| REQ-5 | tiles | data | same | pass | tile A reopened on recorded Uncommitted with `No changes` (screenshot: `0 files · +0 −0 · against HEAD (…)`, `No changes`) |
| §6/§7 | all | all | honesty/terminal rules | pass | no cost, no Done, daemon-down banner shown; no terminal surface touched by this diff |

## Issues

### Critical

### Major
1. **[web-impl]** In Tiles with two viewers open, both tips carry the fixed `id="dv-info-tip"`, so the second tile's ⓘ `aria-describedby` points at the first tile's tip: its accessible description names the other session's base (measured `Now: main @ 6d8e50e` on a tile whose base is `main @ 80be643`). The same duplicate id exists whenever more than one viewer is in the DOM. — `web/src/render/diffchrome.ts` `buildBaseNote` — each viewer's tip needs an id unique in the document (e.g. suffixed with the session id) so each ⓘ is described by its own tip.
   id: web/src/render/diffchrome.ts:buildBaseNote:dv-info-tip-unique-id | confidence: 95

### Minor

### Notes
1. **[note]** Daemon-down, pre-existing and outside this diff: after the Uncommitted read fails, the side panel still lists the Branch read's `feat.txt` under Files while Uncommitted is pressed and the body says `Couldn't read the diff: musterd unreachable`. No change requested here.
2. **[note]** Theme legibility was measured by setting `data-theme` on `<html>` directly, not through the Settings dialog; the colours read are the computed token values for each theme.
3. **[note]** The no-data state for every row is N/A: the viewer (and so the ⓘ and the scope memory) exists only once a diff summary has arrived.
