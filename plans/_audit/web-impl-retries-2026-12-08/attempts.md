# Attempts per step, every run whose state file keeps attempt history

One row per `orchestration-state.json` with `step_attempts` (2026-09-03 onward), read 2026-12-08. An attempt is one spawn of the step's agent: the first run or a fix-mode re-spawn. The last column is each web-impl attempt's minutes (`?` where a stamp is missing). `muster-plugin-harness` was still running.

| start | run | e2e-specs | daemon-impl | web-impl | daemon-tests | web-tests | render-tests | e2e-validate | review | web-impl minutes |
|---|---|---|---|---|---|---|---|---|---|---|
| 2026-09-03 | claude-status-fixes | 1 | 2 | 1 | 2 | 1 | 0 | 1 | 1 | 2 |
| 2026-09-04 | shortcut-fixes | 1 | 0 | 2 | 0 | 1 | 0 | 1 | 2 | 8, 3 |
| 2026-09-05 | plain-terminal-session | 3 | 1 | 3 | 2 | 2 | 0 | 1 | 2 | 19, 18, 4 |
| 2026-09-06 | v1-cleanup | 1 | 2 | 1 | 2 | 1 | 0 | 2 | 1 | 6 |
| 2026-09-07 | post-worktree-spike-issues | 1 | 2 | 1 | 1 | 1 | 0 | 1 | 2 | 18 |
| 2026-09-10 | canary-full-coverage | 1 | 2 | 0 | 3 | 0 | 0 | 0 | 2 |  |
| 2026-09-10 | version-claude-interface | 1 | 2 | 1 | 2 | 1 | 0 | 1 | 2 | 5 |
| 2026-09-10 | auto-update | 1 | 2 | 1 | 1 | 1 | 0 | 1 | 2 | 21 |
| 2026-09-11 | code-breakup | 1 | 3 | 2 | 2 | 1 | 0 | 1 | 2 | 33, 9 |
| 2026-09-13 | markdown-viewing | 6 | 1 | 8 | 1 | 2 | 0 | 2 | 6 | 49, 3, 7, 2, 5, 13, 6, 6 |
| 2026-09-14 | markdown-render-fixes | 3 | 0 | 3 | 0 | 2 | 0 | 2 | 3 | 18, ?, 4 |
| 2026-09-15 | mermaid-support | 3 | 0 | 3 | 0 | 2 | 0 | 1 | 5 | 48, 8, 2 |
| 2026-09-16 | general-cleanup | 1 | 3 | 1 | 3 | 1 | 0 | 2 | 1 | 9 |
| 2026-09-21 | terminal-fixes-cleanup | 3 | 1 | 3 | 1 | 3 | 0 | 2 | 3 | 46, 6, 5 |
| 2026-09-22 | rail-card-improvements | 2 | 1 | 2 | 1 | 1 | 0 | 1 | 2 | 23, 4 |
| 2026-09-22 | rail-card-improvements-2 | 2 | 2 | 1 | 1 | 1 | 0 | 1 | 2 | 16 |
| 2026-09-22 | frontmatter | 2 | 2 | 3 | 3 | 1 | 0 | 1 | 4 | 8, 6, 1 |
| 2026-09-23 | new-session-improvement | 2 | 3 | 4 | 4 | 2 | 0 | 2 | 4 | 12, 8, 3, 1 |
| 2026-09-25 | settings-update-failures | 5 | 5 | 4 | 4 | 2 | 0 | 2 | 4 | 16, 22, 11, 5 |
| 2026-09-25 | maintainability-regressions | 5 | 3 | 4 | 2 | 2 | 0 | 1 | 4 | 17, 17, 5, 9 |
| 2026-09-27 | resume-and-dangerously-allow | 3 | 4 | 4 | 3 | 2 | 0 | 2 | 3 | 44, 6, 21, 2 |
| 2026-09-30 | status-inconsistencies | 2 | 3 | 2 | 3 | 1 | 0 | 1 | 2 | 5, 0 |
| 2026-10-01 | stale-dirs-models-branches | 3 | 3 | 5 | 3 | 2 | 0 | 1 | 6 | 12, 7, 27, 2, 10 |
| 2026-10-05 | groups | 2 | 3 | 6 | 3 | 3 | 0 | 2 | 4 | 63, 1, 3, 12, 2, 1 |
| 2026-10-06 | launch-inflight-guard | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |  |
| 2026-10-12 | reader-expanded-persists | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |  |
| 2026-10-12 | masthead-indicators | 1 | 1 | 2 | 2 | 1 | 0 | 1 | 2 | 5, 0 |
| 2026-10-12 | state-issues | 1 | 2 | 0 | 2 | 0 | 0 | 1 | 2 |  |
| 2026-10-13 | tmux-server-env-leak | 0 | 2 | 0 | 2 | 0 | 0 | 0 | 1 |  |
| 2026-10-13 | title-crop-stop-resume-button | 2 | 0 | 3 | 0 | 2 | 0 | 1 | 2 | 39, 15, 17 |
| 2026-10-14 | rail-card-organise | 1 | 2 | 2 | 1 | 2 | 0 | 1 | 3 | 31, 28 |
| 2026-10-14 | model-catalog-sentence | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 1 |  |
| 2026-10-14 | focus-lands | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 2 | 469 |
| 2026-10-15 | rename-claude-session | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |  |
| 2026-10-15 | claude-version-watch | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |  |
| 2026-10-15 | effort | 2 | 3 | 2 | 3 | 2 | 0 | 1 | 2 | 32, 5 |
| 2026-10-15 | cache-timing | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |  |
| 2026-10-16 | cache-hover | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |  |
| 2026-10-16 | docs-search-bar | 4 | 0 | 6 | 0 | 1 | 0 | 2 | 4 | 6, 3, 2, 10, 3, 2 |
| 2026-10-19 | see-added-dirs | 1 | 3 | 2 | 2 | 2 | 0 | 2 | 3 | 28, 15 |
| 2026-10-19 | search-bar-text-length | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |  |
| 2026-10-19 | daemon-internals-fixes | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 3 |  |
| 2026-10-19 | shell-pane-fixes | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |  |
| 2026-10-19 | launch-dialog-fixes | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 2 | ?, ? |
| 2026-10-20 | session-notes | 2 | 4 | 4 | 1 | 3 | 3 | 1 | 4 | 32, 11, 1, 4 |
| 2026-10-22 | ws-close-code-1 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 1 |  |
| 2026-10-22 | bugs-one-batch-1 | 1 | 1 | 1 | 2 | 2 | 2 | 0 | 4 | 9 |
| 2026-10-23 | custom-port | 1 | 3 | 0 | 2 | 0 | 0 | 1 | 3 |  |
| 2026-10-26 | remove-unread-right-click-1 | 1 | 1 | 1 | 1 | 1 | 1 | 0 | 1 | 77 |
| 2026-10-26 | usage-bar-consistency | 2 | 2 | 2 | 3 | 1 | 1 | 1 | 2 | 2, 1 |
| 2026-11-03 | sweep-2026-11-03-1 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 1 |  |
| 2026-11-03 | sweep-2026-11-03-2 | 1 | 0 | 1 | 0 | 1 | 1 | 0 | 2 | ? |
| 2026-11-04 | restart-latest-claude | 2 | 3 | 2 | 3 | 1 | 3 | 1 | 2 | 112, 4 |
| 2026-11-04 | popped-out-note-enhance | 3 | 0 | 5 | 0 | 3 | 3 | 1 | 3 | 12, 8, 14, 7, 9 |
| 2026-11-06 | sweep-2026-11-06-1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |  |
| 2026-11-06 | sweep-2026-11-06-2 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |  |
| 2026-11-12 | sweep-2026-11-12-1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |  |
| 2026-11-12 | claude-tmp-files | 1 | 5 | 5 | 3 | 3 | 6 | 1 | 3 | 10, 0, 8, 12, 1 |
| 2026-11-17 | sweep-2026-11-17-1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 1 | 5 |
| 2026-11-19 | diff-viewer | 1 | 4 | 6 | 3 | 2 | 6 | 1 | 3 | 26, 20, 6, 36, 5, 6 |
| 2026-11-19 | better-terminal | 2 | 4 | 3 | 2 | 2 | 4 | 1 | 3 | 42, 4, 2 |
| 2026-11-20 | stale-terminals-list-1 | 0 | 1 | 0 | 1 | 0 | 0 | 0 | 2 |  |
| 2026-11-20 | terminal-ended-rule-1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |  |
| 2026-12-01 | cli-wrapper | 1 | 4 | 0 | 3 | 0 | 0 | 0 | 2 |  |
| 2026-12-01 | global-terminal | 2 | 2 | 3 | 2 | 1 | 2 | 2 | 2 | 36, 20, 1 |
| 2026-12-01 | notifications | 3 | 3 | 4 | 2 | 3 | 3 | 1 | 3 | 11, 1, 6, 2 |
| 2026-12-01 | sweep-2026-12-01-1 | 0 | 2 | 0 | 2 | 0 | 0 | 0 | 2 |  |
| 2026-12-03 | directory-squash-1 | 0 | 0 | 1 | 0 | 0 | 1 | 0 | 1 | 15 |
| 2026-12-03 | new-scratch-location-support | 1 | 1 | 0 | 1 | 0 | 0 | 1 | 1 |  |
| 2026-12-03 | grouped-tile-view | 1 | 4 | 5 | 1 | 4 | 4 | 4 | 4 | 34, 9, 15, 4, 17 |
| 2026-12-08 | muster-plugin-harness (running) | 2 | 2 | 6 | 2 | 1 | 6 | 2 | 2 | 10, 11, 66, 4, 52, 8 |

## Mean attempts per run that ran the step

| step | runs | attempts | mean |
|---|---|---|---|
| e2e-specs | 49 | 95 | 1.94 |
| daemon-impl | 48 | 113 | 2.35 |
| web-impl | 47 | 135 | 2.87 |
| daemon-tests | 47 | 96 | 2.04 |
| web-tests | 43 | 74 | 1.72 |
| render-tests | 16 | 47 | 2.94 |
| e2e-validate | 43 | 59 | 1.37 |
| review | 71 | 164 | 2.31 |
