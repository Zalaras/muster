# Part 1 - review cycles per run (every plans/*/orchestration-state.json)

Cycles = len(review_verdicts) when present (matches review.md/review.cycleN.md), else len(step_attempts.review) (scanner definition, tools/runs/scan.go:263), else retry_counts.review+1 (estimate; Aug-early Sep states have no attempts). Wall-clock = updated_at - started_at (includes idle gaps between sessions); active = sum of step attempts durations (0 for old states). Kind: F = /orchestrate feature run, B = /fix sweep batch.

| date | run | kind | cycles | src | wall h | active h | final |
|---|---|---|---|---|---|---|---|
| 2026-08-22 | m0-skeleton | F | 1 | retry+1 | 1.1 | 0.0 | completed/approved |
| 2026-08-22 | m1-sessions | F | 3 | retry+1 | 0.0 | 0.0 | completed/approved |
| 2026-08-23 | m2-terminal | F | 2 | retry+1 | 16.8 | 0.0 | completed/approved |
| 2026-08-23 | m3-gauges | F | 2 | retry+1 | 1.8 | 0.0 | completed/approved |
| 2026-08-25 | m4-hook-quoting | F | 1 | retry+1 | 0.5 | 0.0 | completed/approved |
| 2026-08-26 | m4-reconcile | F | 2 | retry+1 | 3.6 | 0.0 | completed/approved |
| 2026-08-27 | m4-hook-lifetime | F | 2 | retry+1 | 7.7 | 0.0 | completed/approved |
| 2026-08-29 | move-tiles | F | 1 | retry+1 | 1.3 | 0.0 | completed/approved |
| 2026-08-30 | new-session-dialog | F | 3 | retry+1 | 2.0 | 0.0 | completed/approved |
| 2026-08-30 | order-sidebar | F | 2 | retry+1 | 1.5 | 0.0 | completed/approved |
| 2026-08-30 | usage-model-bar | F | 3 | retry+1 | 1.8 | 0.0 | completed/approved |
| 2026-08-31 | embed-dashboard | F | 1 | retry+1 | 0.6 | 0.0 | completed/approved |
| 2026-08-31 | issue-capture | F | 3 | retry+1 | 2.3 | 0.0 | completed/approved |
| 2026-08-31 | tmux-installation | F | 1 | retry+1 | 0.9 | 0.0 | completed/approved |
| 2026-09-02 | file-drop-fix | F | 2 | retry+1 | 1.7 | 0.0 | completed/approved |
| 2026-09-02 | new-ui-design-colors | F | 1 | retry+1 | 1.1 | 0.0 | completed/approved |
| 2026-09-02 | terminal-focus | F | 1 | retry+1 | 0.9 | 0.0 | completed/approved |
| 2026-09-03 | claude-status-fixes | F | 1 | attempts | 0.8 | 0.9 | completed/approved |
| 2026-09-03 | fix-auto-mode-select | F | 2 | retry+1 | 1.5 | 0.0 | completed/approved |
| 2026-09-03 | ui-text-and-focus | F | 2 | retry+1 | 2.9 | 0.0 | completed/approved |
| 2026-09-04 | shortcut-fixes | F | 2 | attempts | 0.9 | 0.7 | completed/approved |
| 2026-09-05 | plain-terminal-session | F | 2 | attempts | 1.8 | 2.3 | completed/approved |
| 2026-09-06 | v1-cleanup | F | 1 | attempts | 5.3 | 5.4 | completed/approved |
| 2026-09-07 | post-worktree-spike-issues | F | 2 | attempts | 1.1 | 1.3 | completed/approved |
| 2026-09-10 | auto-update | F | 2 | attempts | 2.3 | 2.8 | completed/approved |
| 2026-09-10 | canary-full-coverage | F | 2 | attempts | 2.0 | 1.7 | completed/approved |
| 2026-09-10 | version-claude-interface | F | 2 | attempts | 1.5 | 1.7 | completed/approved |
| 2026-09-11 | code-breakup | F | 2 | attempts | 1.9 | 2.5 | completed/approved |
| 2026-09-13 | markdown-viewing | F | 6 | attempts | 6.4 | 5.5 | completed/approved |
| 2026-09-14 | markdown-render-fixes | F | 3 | attempts | 1.4 | 1.2 | completed/approved |
| 2026-09-15 | mermaid-support | F | 5 | attempts | 4.2 | 4.7 | completed/approved |
| 2026-09-16 | general-cleanup | F | 1 | attempts | 4.2 | 4.2 | completed/approved |
| 2026-09-21 | terminal-fixes-cleanup | F | 3 | attempts | 11.4 | 11.9 | completed/approved |
| 2026-09-22 | frontmatter | F | 4 | verdicts | 2.9 | 2.5 | completed/approved |
| 2026-09-22 | rail-card-improvements | F | 2 | attempts | 2.3 | 3.0 | completed/approved |
| 2026-09-22 | rail-card-improvements-2 | F | 2 | attempts | 2.3 | 2.8 | completed/approved |
| 2026-09-23 | new-session-improvement | F | 4 | verdicts | 4.0 | 3.2 | completed/approved |
| 2026-09-25 | maintainability-regressions | F | 4 | verdicts | 4.5 | 4.5 | completed/approved |
| 2026-09-25 | settings-update-failures | F | 4 | verdicts | 10.8 | 10.3 | completed/approved |
| 2026-09-27 | resume-and-dangerously-allow | F | 3 | verdicts | 13.4 | 6.5 | completed/approved |
| 2026-09-30 | status-inconsistencies | F | 2 | verdicts | 9.3 | 9.1 | completed/approved |
| 2026-10-01 | stale-dirs-models-branches | F | 6 | verdicts | 6.9 | 6.2 | completed/approved |
| 2026-10-05 | groups | F | 3 | verdicts | 7.0 | 7.7 | completed/approved |
| 2026-10-06 | launch-inflight-guard | F | 2 | verdicts | 0.9 | 0.2 | completed/approved |
| 2026-10-12 | masthead-indicators | F | 2 | verdicts | 2.0 | 1.7 | completed/approved |
| 2026-10-12 | reader-expanded-persists | F | 3 | verdicts | 2.4 | 0.4 | completed/approved |
| 2026-10-12 | state-issues | F | 2 | verdicts | 2.0 | 1.6 | completed/approved |
| 2026-10-13 | title-crop-stop-resume-button | F | 2 | verdicts | 4.4 | 2.7 | completed/approved |
| 2026-10-13 | tmux-server-env-leak | F | 1 | verdicts | 0.2 | 0.2 | completed/approved |
| 2026-10-14 | focus-lands | F | 1 | verdicts | 8.9 | 8.1 | completed/approved |
| 2026-10-14 | model-catalog-sentence | F | 1 | verdicts | 0.5 | 0.2 | completed/approved |
| 2026-10-14 | rail-card-organise | F | 3 | verdicts | 5.2 | 4.2 | completed/approved |
| 2026-10-15 | cache-timing | F | 1 | verdicts | 1.9 | 0.0 | completed/approved |
| 2026-10-15 | claude-version-watch | F | 3 | verdicts | 6.9 | 1.4 | completed/approved |
| 2026-10-15 | effort | F | 2 | verdicts | 5.2 | 5.8 | completed/approved |
| 2026-10-15 | rename-claude-session | F | 2 | verdicts | 1.5 | 0.1 | completed/approved |
| 2026-10-16 | cache-hover | F | 2 | verdicts | 3.9 | 0.3 | completed/approved |
| 2026-10-16 | docs-search-bar | F | 4 | verdicts | 14.1 | 5.7 | completed/approved |
| 2026-10-19 | daemon-internals-fixes | F | 2 | verdicts | 1.8 | 0.1 | completed/approved |
| 2026-10-19 | launch-dialog-fixes | F | 2 | verdicts | 3.3 | 0.4 | completed/approved |
| 2026-10-19 | search-bar-text-length | F | 2 | verdicts | 1.1 | 0.5 | completed/approved |
| 2026-10-19 | see-added-dirs | F | 3 | verdicts | 5.7 | 6.1 | completed/approved |
| 2026-10-19 | shell-pane-fixes | F | 2 | verdicts | 2.3 | 0.3 | completed/approved |
| 2026-10-20 | session-notes | F | 4 | verdicts | 4.5 | 4.8 | completed/approved |
| 2026-10-22 | bugs-one-batch-1 | B | 4 | verdicts | 5.9 | 3.8 | completed/approved |
| 2026-10-22 | ws-close-code-1 | B | 1 | verdicts | 1.0 | 1.0 | completed/approved |
| 2026-10-23 | custom-port | F | 3 | verdicts | 2.6 | 1.8 | completed/approved |
| 2026-10-26 | remove-unread-right-click-1 | B | 3 | verdicts | 4.4 | 3.3 | completed/approved |
| 2026-10-26 | usage-bar-consistency | F | 2 | verdicts | 4.0 | 3.6 | completed/approved |
| 2026-11-03 | sweep-2026-11-03-1 | B | 1 | verdicts | 4.7 | 0.4 | completed/approved |
| 2026-11-03 | sweep-2026-11-03-2 | B | 2 | verdicts | 3.8 | 0.7 | completed/approved |
| 2026-11-04 | popped-out-note-enhance | F | 3 | verdicts | 6.3 | 5.5 | completed/approved |
| 2026-11-04 | restart-latest-claude | F | 2 | verdicts | 7.7 | 8.9 | completed/approved |
| 2026-11-06 | sweep-2026-11-06-1 | B | 1 | verdicts | 0.5 | 0.0 | completed/approved |
| 2026-11-06 | sweep-2026-11-06-2 | B | 1 | verdicts | 0.5 | 0.0 | completed/approved |
| 2026-11-12 | claude-tmp-files | F | 3 | verdicts | 4.2 | 4.6 | completed/approved |
| 2026-11-12 | sweep-2026-11-12-1 | B | 2 | verdicts | 1.1 | 0.4 | completed/approved |
| 2026-11-17 | sweep-2026-11-17-1 | B | 1 | verdicts | 0.5 | 0.2 | completed/approved |
| 2026-11-19 | better-terminal | F | 3 | verdicts | 6.5 | 6.0 | completed/approved |
| 2026-11-19 | diff-viewer | F | 3 | verdicts | 18.3 | 17.8 | completed/approved |
| 2026-11-20 | stale-terminals-list-1 | B | 2 | verdicts | 2.4 | 0.9 | completed/approved |
| 2026-11-20 | terminal-ended-rule-1 | B | 2 | verdicts | 1.2 | 0.5 | completed/approved |
| 2026-12-01 | cli-wrapper | F | 2 | verdicts | 3.1 | 2.0 | completed/approved |
| 2026-12-01 | global-terminal | F | 2 | verdicts | 9.3 | 7.1 | completed/approved |
| 2026-12-01 | notifications | F | 3 | verdicts | 8.3 | 7.8 | completed/approved |
| 2026-12-01 | sweep-2026-12-01-1 | B | 2 | verdicts | 6.3 | 0.7 | completed/approved |
| 2026-12-03 | directory-squash-1 | B | 1 | verdicts | 0.7 | 0.5 | completed/approved |
| 2026-12-03 | grouped-tile-view | F | 4 | verdicts | 9.5 | 8.7 | completed/approved |
| 2026-12-03 | new-scratch-location-support | F | 1 | verdicts | 4.3 | 0.4 | completed/approved |

## Monthly medians (by run start date)

| month | scope | n | median cycles | mean | runs with >=3 |
|---|---|---|---|---|---|
| 2026-08 | all | 14 | 2.0 | 1.93 | 4 |
| 2026-08 | F | 14 | 2.0 | 1.93 | 4 |
| 2026-09 | all | 27 | 2 | 2.48 | 9 |
| 2026-09 | F | 27 | 2 | 2.48 | 9 |
| 2026-10 | all | 28 | 2.0 | 2.43 | 11 |
| 2026-10 | F | 25 | 2 | 2.4 | 9 |
| 2026-10 | B | 3 | 3 | 2.67 | 2 |
| 2026-11 | all | 13 | 2 | 2.0 | 4 |
| 2026-11 | F | 5 | 3 | 2.8 | 4 |
| 2026-11 | B | 8 | 1.5 | 1.5 | 0 |
| 2026-12 | all | 7 | 2 | 2.14 | 2 |
| 2026-12 | F | 5 | 2 | 2.4 | 2 |
| 2026-12 | B | 2 | 1.5 | 1.5 | 0 |

## Before/after rule changes

| window | scope | n | median | mean | >=3 cycles |
|---|---|---|---|---|---|
| Sep 1 - Nov 3 | all | 57 | 2 | 2.42 | 20 |
| Sep 1 - Nov 3 | F | 52 | 2.0 | 2.44 | 18 |
| Sep 1 - Nov 3 | B | 5 | 2 | 2.2 | 2 |
| Oct 1 - Nov 3 | all | 30 | 2.0 | 2.37 | 11 |
| Oct 1 - Nov 3 | F | 25 | 2 | 2.4 | 9 |
| Oct 1 - Nov 3 | B | 5 | 2 | 2.2 | 2 |
| Nov 4 - Nov 11 (rule, no critic) | all | 4 | 1.5 | 1.75 | 1 |
| Nov 4 - Nov 11 (rule, no critic) | F | 2 | 2.5 | 2.5 | 1 |
| Nov 4 - Nov 11 (rule, no critic) | B | 2 | 1.0 | 1.0 | 0 |
| Nov 12+ (rule + critic) | all | 14 | 2.0 | 2.21 | 5 |
| Nov 12+ (rule + critic) | F | 8 | 3.0 | 2.62 | 5 |
| Nov 12+ (rule + critic) | B | 6 | 2.0 | 1.67 | 0 |
| Nov 4+ (all) | all | 18 | 2.0 | 2.11 | 6 |
| Nov 4+ (all) | F | 10 | 3.0 | 2.6 | 6 |
| Nov 4+ (all) | B | 8 | 1.5 | 1.5 | 0 |

# Part 2 - see part-A.md .. part-D.md for per-run finding tables (cause, plan section, evidence)

Approximate totals of blocking findings/forced-rework items, 2026-11-04+ (sums of the per-run summaries; unit sizes differ so treat as +-10%):
PLAN ~37 (32%), IMPL ~32 (28%), PIPELINE ~27 (23%), TEST ~18 (16%), REVIEW 2 (2%), SPEC 0.
Extra cycles (cycle>1) in 2026-11-04+ runs: ~21 (16 feature, 5 batch). Strictly plan-only avoidable: global-terminal c2 (borderline), sweep-2026-11-03-2 c2, terminal-ended-rule-1 c2, sweep-2026-11-12-1 c2 = 4; borderline-practical: cli-wrapper c2, claude-tmp-files c3 = +2.
Recurring PLAN patterns (runs): Doc Delta/ADR supersedes/Diagrams incomplete (restart, grouped, new-scratch, terminal-ended, sweep-11-03-1, sweep-11-12-1, popped) ; Requirements silent on a state/case, settled mid-run (popped, claude-tmp, notifications, grouped, restart, stale-terminals, sweep-11-12-1); Existing tests this breaks incomplete (restart, notifications, grouped, stale-terminals, directory-squash-1); Proof/acceptance not covering a REQ clause (sweep-11-03-2, terminal-ended, sweep-11-12-1, global-terminal); Render fixtures header gaps (restart, grouped, global-terminal, better-terminal borderline); Affected Files/no shared home (cli-wrapper, popped, claude-tmp); contract vs requirement contradictions (restart, popped/claude-tmp).
