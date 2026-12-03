# Review: directory-squash-1

**Plan**: directory-squash-1
**Verdict**: approved
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, browser | skipped: maintainability
**Part verdicts**: code approved, browser approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: directory-squash-1

**Plan**: directory-squash-1
**Part verdict**: approved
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

## Browser review

# Browser review: directory-squash-1

**Plan**: directory-squash-1
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 8192 words (budget 30000)
**Rig**: `make web-build build` at ef5db67c; scratch daemon from `helpers/fixtures.ts` `startDaemon({repoPoll:"200ms"})`, data dir `/var/folders/…/T/muster e2e-d09979e2-ioudkO` (space-bearing), tmux socket `<data dir>/tmux.sock` (`kill-server` run in `finally`), E2E stub `claude` (`-claude-bin`); headless Chromium under the gate lock; throwaway spec deleted, `git status` shows nothing of mine.

Gates log (cycle 1): 0 failed lines; `03-web-build` and `22-e2e` green, so the app I drove is the one that ships.

Scratch sessions: git checkouts named `api`/`main`, `muster`/`main`, `ple`/`setup` (the developer's two cases), a long folder `an-extremely-long-folder-name-for-the-squash-review`/`feature/a-rather-long-branch-name-here`, a plain non-git directory, an unbound `muster` session (no status line yet), a `muster` session with a 300-character title, and an `api` session moved by status line into `ple` (the `↳` case). Each bound with an enveloped `SessionStart` plus `envelopedStatusLineFull`. Device scales 1, 1.34, 2, 2.2. Widths 1512, 1100, 900, 640, plus a 2000→600 sweep in 16 px steps and back in 48 px steps at scales 1 and 2.2. Every cell was read twice, 1.2 s apart, so the second read comes after a render-tick refit. The table gives that second read.

Slack below = `.loc` computed `max-width` − (widest `.rf`/`.rb` text Range width + `.repo` `margin-right`).

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-1 | focus | data | cap ≥ 0.5 px over text + `·` room, ↳ hidden | pass | every short case (`api`, `muster`, `ple`) at every width × scale: slack 0.7500 (e.g. `muster` cap `73.5634px` against text 54.1875 + margin 18.6259). Long and plain cases with room: 0.7497 |
| REQ-1 | focus | data, swept | same, 2000→600→2000 px | pass | 119 steps × 3 sessions × 2 scales: slack 0.7344–0.75 wherever the cap is a plain px value |
| REQ-2 | focus | data | cap ≤ 2 px over the same | pass | max slack 0.75. `.loc` right = `.model` left (gap 0.000) at every cell, so no blank track opens |
| REQ-3 | focus | data | `api` folder and branch whole (Range ≤ box) | pass | 1512 px @1: `.rf` "api /" 33.875 ≤ 33.875, `.rb` "main" 27.0938 ≤ 33.875. Same at 1100/900/640 and every scale |
| REQ-3 | focus | data | `muster`/`main` whole | pass | `.rf` "muster /" 54.1875 ≤ 54.1875 at 1512/1100/900/640, scales 1/1.34/2/2.2 |
| REQ-3 | focus | data | developer's `ple`/`setup` whole | pass | `.rf` "ple /" 33.875 ≤ 33.875, `.rb` "setup" ≤ box at every width and scale (the research's `ple… / set…` case) |
| REQ-3 / e1 | focus | data | cut only when space truly runs out | pass | the long folder is whole at 1512/1100 (358.98 ≤ 358.98). It is cut only at 900 (box 331.56) and 640 (71.56, at the floor), where meta's right edge reaches the row end, and `mainheadFitProblems` = [] |
| REQ-3 | focus | no data yet (unbound, model `haiku (…)`) | whole | pass | `muster /` 54.1875 ≤ 54.1875, slack 0.75, all widths and scales |
| REQ-3 | focus | no data (plain dir, no repo, no `.rb`) | whole with room | pass | `.rf` 176.11 ≤ 176.11 at 1512–900, slack 0.7497. Cut only at 640, at the floor |
| REQ-4 | focus | data | INV-1–4, INV-8 hold across the sweep | pass | `mainheadFitProblems` = [] at all 714 swept cells and all 144 fixed cells |
| REQ-4 / Edge 2 | focus | data, 300-char title | stacked header writes `min(var(--loc-floor), <cap>)` | pass | 608/600 px: `--loc-cap` = `min(var(--loc-floor), 73.5634px)`, resolved `72.8105px` (the floor), `.meta` stacked, fit [] (see Note 1) |
| REQ-4 | focus | data, ↳ shown on one row | fit returns early, no cap | pass | moved session: `--loc-cap` unset on 91/119 sweep steps (↳ shown). Narrow widths: `repo-only`, cap 53.2509px, `.claude-at` computed `display: none`, fit [] |
| Edge 1 | focus | data | `api` under the 8ch floor drawn at its own width | pass | `.repo` box 33.875 (< 8ch 54.17), slack 0.75 |
| Edge 3 | focus | data | fractional scale | pass | 1.34 and 2.2 give the same values as 1 and 2 (slack 0.75, no line clipped) |
| Edge 4 | focus | — | developer's own Chrome and SF Mono | N/A — plan § Edge Cases 4: untested by design, the developer confirms by eye | |
| REQ-1–3 | focus | daemon-down | header unchanged, outage surfaced | pass | after SIGTERM: `#banner` not hidden, `display:block`, opacity 1, box 0,46 1512×32, "musterd unreachable — …". Header cap `73.5634px`, slack 0.75 before, after, and 1.2 s after. fit [] |
| Settled | focus | data | refit tick keeps the cap | pass | first read and the 1.2 s read give the same `--loc-cap` in every fixed cell |
| Hidden | focus | data | `[hidden]` `.claude-at` has `display:none` | pass | `claudeAt.hidden` true → computed `display: none` in every unmoved cell |
| REQ-1–4 | tiles | any | — | N/A — `--loc-cap` and `fitMainheadMeta` exist only in `#mainhead`. A grep of `web/src` finds the only caller in `features/focus.ts`/`render/mainhead.ts`. The tile header's `.thead .wh` carries no cap | |
| REQ-1–4 | pop-out (`/doc.html`) | any | — | N/A — the pop-out hosts the reader, not the Focus header | |
| Keeps focus / Operable | focus | — | — | N/A — the change adds no input or focusable control | |
| §6 / §7 honesty and terminal | focus | all | — | N/A — the diff touches only the cap arithmetic. The daemon-down banner was checked above | |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** In a stacked header beside an ellipsized 300-character title (624 px, and 608/600 px stacked; settled 1.3 s; scales 1 and 2), the readout sits at its 8ch floor. There `.rf` "muster /" reads 54.1875 px of text in a 54.1719 px box: an 8-character line is 1/64 px wider than `8ch`. Element screenshots at 624 and 608 px show "muster /" drawn whole, with no ellipsis, so nothing visible is wrong today. The shortfall is in `--floor: 8ch` (`style.css:962`), which this plan leaves alone (REQ-4). On `main` that path is the same or tighter: there the cap was 0.75 px smaller, below `--loc-floor`. It is outside this plan's scope. It is the place the same sub-pixel class could surface next.
2. **[note]** The deviation from the plan's suggested `Math.ceil(x) + 1` to a fixed 0.75 px headroom shows up as measured: slack is 0.75 px, not 1–2 px. It meets REQ-1 (≥ 0.5) and REQ-2 (≤ 2). Whether the ADR covers it is `review-work`'s.
