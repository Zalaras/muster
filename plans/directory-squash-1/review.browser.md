# Browser review: directory-squash-1

**Plan**: directory-squash-1
**Verdict**: approved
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
