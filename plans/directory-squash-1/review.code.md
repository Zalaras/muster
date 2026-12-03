# Correctness review: directory-squash-1

**Plan**: directory-squash-1
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 18205 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes — `web/src/render/mainhead.ts:91-92` writes `--loc-cap` as `natural + CAP_HEADROOM` (0.75 px) | Yes — `web/render/focus.spec.ts` "a short folder and branch show in full with sub-pixel room to spare", assertion 1 (slack ≥ 0.5), 16 instances (2 scenarios × 1512/1100 px × scale 1/1.5/2/2.2). Red before the fix (render-tests.md: 16 failed, slack 0), green after (gate 21: 608 passed = 592 + 16) | pass |
| REQ-2 | Yes — 0.75 px headroom ≤ 2 px | Yes — same test, slack ≤ 2 pin | pass |
| REQ-3 | Yes — follows from REQ-1 | Yes — same test, `.rf`/`.rb` text Range width ≤ element box, for `api`/`main` (`focus-header-tiny`) and `muster`/`main` (`groups-focus-header`) | pass |
| REQ-4 | Yes — only the written value changed; early return, cap removal and `stackMeta`'s `min(var(--loc-floor), …)` untouched | Yes — existing render sweeps `focus.spec.ts:529` (2000→600 px, INV-1–4, INV-8), `focus.spec.ts:572` (640 px, 300-char title), `card-location.spec.ts:426` (blank-`.loc` 1 px limit) all in the green 608; E2E `focus-header.spec.ts:223` sweep green in the scoped run | pass |
| DIAG | `kb for web/src/render/mainhead.ts` names `kb:diagram/web-components` (module/directory level); a constant inside one function changes nothing it depicts | — | pass |

## Build & Tests

E2E tests: pass (92, scoped to 6 files: added-dirs, card-location, effort-header, focus-header, focus-marker, sessions) · Daemon tests (race): pass (01-build/02-lint clean; no Go change) · Web tests: pass (3779 tests, 134 files) · Render tests: pass (608) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues; biome 1 pre-existing warning in untouched `src/features/notify.test.ts`, exit 0) — all read from $GATES_LOG_DIR (0 failed lines)

Other gate lines, all pass: renderfix tag, render-lint clean, contrast (61 pairs × 3 themes, 0 failures), features inventory, versions fresh, e2e-honest, kb check (767 records, 0 problems), e2e-lint clean, features-scope (focus / card-location), comment-checks clean, comment ledger (no added blocks), suite docs, size-warn 0 hits, e2e-level census (warnings pre-existing, none in a file this plan touched), render fixtures up to date (132 scenarios).

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| R1 | `make render-test` | pass (608 passed; gate 21-render-test.log) |
| W1 | `make web-build` | pass (gate 03-web-build.log) |
| W2 | `make web-test` | pass (3779 passed; gate 04-web-test.log) |
| W3 | `make web-lint` | pass (1 pre-existing warning, exit 0; gate 07-web-lint.log) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass — sweep batch, so the open `TODO.md:165` entry is the loop's to tick on `main`; the one `deviation:` line has `→ kb:adr/focus-location-cap-carries-sub-pixel-headroom`, present, `proposed`, `refs: plan:directory-squash-1`, and describes what shipped (0.75 px, `stackMeta` reuse); no `doc-delta:` lines in the logs; Doc Delta "No doc change" holds — `docs/features/focus/spec.md:25` "each line as wide as its text" is now what the code does |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| RV1 | The rounded cap is the only change to the fit: `fitMainheadMeta` still removes the cap first, still returns early while the `↳` block is shown on one row, and `stackMeta` still wraps the same value in `min(var(--loc-floor), …)` | pass | `git diff main..HEAD -- web/src/render/mainhead.ts`: +`CAP_HEADROOM` const, the `setProperty` call now writes `natural + CAP_HEADROOM`; `removeProperty("--loc-cap")` is still line 1 of the function, `if (!claudeAt.hidden && onOneRow(root)) return;` unchanged, `stackMeta` unchanged and reads the property `fitMainheadMeta` just wrote. The cap is "rounded" by a fixed 0.75 px, not `Math.ceil + 1` — see the deviation, ADR'd |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — web-only change, no Claude Code format knowledge |
| 2 | Terminal-output state parsing | pass — n/a |
| 3 | Blocking hook handler | pass — n/a |
| 4 | Bare tmux / resize-pane | pass — n/a |
| 5 | Payload logging | pass — n/a |
| 6 | Empty-gauge dishonesty | pass — no data-absent branch touched |
| 7 | Identity on `session_id` | pass — n/a |
| 8 | Settings trespass | pass — n/a |
| 9 | Real `claude` outside canary/probes | pass — render tier, no daemon |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[orchestrator]** The plan's `**Description**` ("the measured width cap … is rounded up with a pixel to spare") and its Affected Files line for `mainhead.ts` ("rounded up to a whole pixel with one pixel to spare") describe option A, which the deviation rejected; what shipped is a fixed 0.75 px headroom (kb:adr/focus-location-cap-carries-sub-pixel-headroom). If the Description feeds the landing subject or body, it should say "carries 0.75 px of headroom" so the landed record does not claim a whole pixel.
   id: plans/directory-squash-1/plan.md:Description:rounded-up-a-pixel | confidence: 80

### Notes

1. **[note]** The 0.75 px headroom leaves 0.25 px between it and `blankProblems`' 1 px blank-track limit (`web/render/helpers/card-location.ts:307`). Every sweep is green at device scale 1–2.2. The ADR's Consequences already record that a shortfall larger than 0.75 px in the developer's own Chrome would bring the cut back, and that the fix then belongs to the blank-track limit, not this constant.
2. **[note]** Edge case 4 (the developer's own Chrome with system SF Mono) is still untested by design (§ Findings). REQ-1's slack assertion is the accepted proof, and its red run showed it fail (slack 0) before the fix.
3. **[note]** The plan's REQ-4 Proof names the sweep "in `web/render/focus.spec.ts`". A sweep with the same title is also in `web/e2e/focus-header.spec.ts:223`. Both ran green. Whether the two duplicate each other is `review-maintainability`'s to judge, and that reviewer is skipped this cycle.
