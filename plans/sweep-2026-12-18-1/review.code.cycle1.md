# Correctness review: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Verdict**: approved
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
