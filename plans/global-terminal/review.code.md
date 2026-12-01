# Correctness review: Global terminal and terminal links

**Plan**: global-terminal
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 65272 words (budget 30000)

Delta re-review: `git diff c3d31273..HEAD` (9 commits, 39 files). §1–§2 in full; §3–§6 over the
files that diff touches.

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 – REQ-5 | unchanged since cycle 1 | unchanged | pass (outside the delta) |
| REQ-6 | Yes. A superseded click on the global pane now goes `onEndedClick` → `start` → `ensureGlobalShell` → `reattach()` (`pane.ts:134-136`, `globalterminal.ts:46-52`). Session surfaces keep `attach()` because only `globalSurface` passes `onEndedClick` | E5 "taking the shell back from the superseded overlay after it exited in the other window…" (22-e2e.log:420 ✓) | pass |
| REQ-7 | Yes. A take-back after the shell died elsewhere now ends at a fresh shell, never `disconnected`. The ended click sets `pendingFocus`, so focus lands in the pane | E4 "clicking the ended overlay leaves keyboard focus in the pane…" (22-e2e.log:415 ✓), E5 above | pass (cycle-1 Major 1 resolved) |
| REQ-8 – REQ-10 | unchanged, except that `ShellNames`/`classifyTmuxNames` now ask one predicate, `tmux.IsMusterShellName` | `TestIsMusterShellName_Table`, `TestClassifyTmuxNames_GlobalTerminalIsAShellNameAndNeverRaisesTheWatermark`, existing D5/D7 | pass |
| REQ-11 | Yes. `terminal-features` is now `,xterm-256color:RGB:hyperlinks` (`tmux.go:143`), so OSC 8 survives tmux to xterm | `TestServerOptions_TerminalFeaturesIncludeHyperlinks`. E8 OSC 8 ×3 shell hosts (22-e2e.log:1168-1172 ✓); red was proven with the option removed (test-specs.md Fix Attempt 1) | pass on tmux ≥ 3.4; see Decision item 1 for 3.2/3.3 |
| REQ-12 | unchanged. `openpath.go` was refactored to decode → `openPath` → encode, and the wire is unchanged | D3 table green | pass |
| REQ-13 | Yes, per user decision B: `.jar .fileloc .inetloc` added to `revealExtensions`, and the plan, `docs/protocol.md` and the ADRs were amended | `TestHandleOpenPath_ClassifiesByTarget` +6 rows (upper/mixed case, near-miss `x.jars`) | pass |
| REQ-14 – REQ-18 | unchanged | unchanged | pass (outside the delta) |
| DIAG | `kb:diagram/web-components`, `kb:diagram/daemon-components` (`kb for` on every changed source file names only these two) | — | pass. Measured: `web/src/features` has 64 non-test `.ts` files, `web/src/terminal` has 12, `main.ts` has 25 `init*(` calls (24 on main), and the server has four WebSockets. The `terminal → api` edge now reads "locate drop, open path" |

## Build & Tests

E2E tests: pass (813, full — `make e2e-run SPECS=''`, 67 files) · Daemon tests (race): pass (02-test all packages ok; D10 29 packages ok) · Web tests: pass (3605 in 127 files) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues; biome 501 files clean) — all read from $GATES_LOG_DIR (`gates-global-terminal-c2`, 0 failed lines). Render: pass (569). Contrast: 0 failures ×3 themes. `WARN size` (8 hits; `tmux.go` now 828 lines) is review-maintainability's.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D10 | `make test` | pass (23-D10.log, 29 packages ok, no FAIL) |
| D11 | `make lint` | pass (03-lint, 0 issues) |
| D12 | `go build ./...` | pass (deduped to the gates' build line, 01-build) |
| D13 | `make check-render-fixtures` | pass (07, 129 scenarios up to date) |
| W5 | `make web-build` | pass (04) |
| W6 | `make web-test` | pass (05, 3605) |
| R4 | `make render-test` | pass (09, 569) |
| E14 | `make e2e` | pass (22, 813 passed, full suite) |
| K1 | `make check-kb` | pass (15, 736 records, 0 problems) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass, with one stale glob (Major 1, `[orchestrator]`). The deviation line links `kb:adr/terminal-links-open-path-shares-open-cmd-flag`. The new `kb:adr/terminal-links-open-path-reveals-launchers` is `proposed` with `refs: plan:global-terminal`. `shortcuts` is in **Features**. The open-cmd `doc-delta:` line is folded into `doc-delta.md` at Step 7, per orchestrate SKILL.md § Step 7 |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | no `any` in new web code | pass | `rg ': any\b\|as any\|<any>'` over the delta's web files: the only hit is the word "any" in a test title (`global-terminal.spec.ts:309`) |
| V2 | Terminal view matches `prototype/terminal-tab.png` | pass (unchanged since cycle 1; no style or markup in the delta) | cycle-1 code read; the pixels are review-browser's |
| V3 | OSC 8 follows the ⌘-click rule | pass | `installLinks`'s explicit `linkHandler` is unchanged. It is now observably reached: E8 OSC 8 asserts the hover title `⌘-click to open <url>`, no tab and no `dialog` event on a plain click, one tab on ⌘-click, and an empty open-path record |
| V4 | open-path target only reaches the `-open-cmd` seam | pass | after the refactor, the only exec is still `f.run(ctx, f.cmd, args...)` (`openpath.go:106`). `args` is `[path]` or `["-R", path]`, and `path` is absolute from `expandOpenPath` |
| V5 | global `TerminalSurface` constructed/disposed only where allowed | pass | `surfaces.ts:420` `global ??= new TerminalSurface(...)` is still the only site. The delta adds no construct or dispose |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass. No Claude Code field names in the delta. The `session_id` hits in `actions.go`/`reconcile.go` are pre-existing log keys for Muster's own id |
| 2 | Terminal-output state parsing | pass. The new tests read `#{history_size}` and `#{client_termfeatures}` as tmux formats, as test oracles |
| 3 | Blocking hook handler | pass. No hook path touched |
| 4 | Bare tmux | pass. `musternames_test.go` runs `tmux -S <newTestSocket>` and `c.AttachArgv` (private socket). The daemon still goes through `Client.run`. No `resize-pane` |
| 5 | Payload logging | pass. `openpath.go` logs `err` and `open_cmd` only, the same as before the refactor |
| 6 | Empty-gauge dishonesty | pass. No gauge touched |
| 7 | Session identity on `session_id` | pass |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass. The new Go tests use `shellCommand()`/`sleepCommand()`, and the E2E uses the harness stub and shells |

## Delta

| Prior issue (id) | Status | Fix commit | Verified how |
|---|---|---|---|
| Major 1 `web/src/terminal/pane.ts:overlay-click-superseded:global take-back shows disconnected` `[web-impl]` | resolved | `4b8377c2` | Diff read: the superseded click on a surface with `onEndedClick` (only the global pane; `rg onEndedClick web/src` shows 2 files) calls the callback, which `start`s through `ensureGlobalShell`. Session surfaces are unchanged. The global pane has no other attach path: `surfaces.ts` only re-themes it. The E5 take-back-after-exit test is green in 22-e2e.log:420. It asserts a new pid, no disconnected overlay, and typing reaching the fresh shell |
| Major 2 `docs/diagrams/web-components.md:fence:module counts and edges stale` `[orchestrator]` | resolved | `59f9ce6d` | Fence counts match the tree (64 / 12 / 25 controllers, 24 stateful + 27 helpers). The daemon fence reads "four WebSockets" |
| Major 3 `plans/global-terminal/daemon-implementation.md:Decisions:deviation ADR link pending` `[orchestrator]` | resolved | `6d230998` | The line ends `→ ADR: kb:adr/terminal-links-open-path-shares-open-cmd-flag`, and the record exists |
| Major 4 `plans/global-terminal/plan.md:Doc Delta:open-cmd doc-delta unreflected` `[orchestrator]` | resolved (by procedure) | — | orchestrate SKILL.md § Step 7: "fold in every `doc-delta:` line from the implementation logs" into `doc-delta.md`. `plan.md` stays as approved |
| Decision 1 `internal/server/openpath.go:revealExtensions:jar runs via open` | settled (user decision B), implemented | `b4b9beec`, `b16b9134`, `f567f2a9` | `revealExtensions` holds `.jar .fileloc .inetloc`. Six new table rows (case-insensitive, near-miss) are present. `docs/protocol.md`, the plan's REQ-13/contract and both ADRs list the same twelve extensions |
| Hyperlinks claim (prompt): tmux 3.2/3.3 silently ignore the unknown `hyperlinks` feature | holds | — | Read from tmux source at tags 3.2 and 3.3a. `terminal-features` is `OPTIONS_TABLE_STRING` + `OPTIONS_TABLE_IS_ARRAY` with no value validation (`options-table.c:319`), so `set-option -as` succeeds. `tty_add_features` (`tty-features.c:262-265` in 3.2, `:291` in 3.3a) does `log_debug("unknown terminal feature: %s")` then `break`. `hyperlinks` comes after `RGB` in our entry, so RGB is still applied. `hyperlinks` first exists in 3.4 (`tty-features.c:105`). The consequence is Decision item 1 |

## Issues

### Critical
None.

### Major
1. **[orchestrator]** The plan's `## Doc Delta` still stages the global-terminal glob `go: [internal/server/globalshell*.go]`, but the cycle-1 fix renamed the file to `internal/server/globalterminal.go`, and no `internal/server/globalshell*.go` exists now. The spec frontmatter (`docs/features/global-terminal/spec.md:9`) and `.claude/rules/global-terminal.md` already read `globalterminal*.go`. Promoted verbatim, the delta line would point the spec at a glob matching nothing. A fix must make the `doc-delta.md` seeded at Step 7 carry `internal/server/globalterminal*.go`, or drop the line as already true.
   id: plans/global-terminal/plan.md:Doc Delta:globalshell glob stale after rename | confidence: 90

### Minor
1. **[daemon-impl]** `daemon-implementation.md` still reads `## Fix Attempt` / `None.`, but the cycle-1 wave (`b16b9134`) changed six daemon files. Those changes are the `hyperlinks` terminal feature, the open-path decode/`openPath`/encode split, the three launcher extensions, `IsMusterShellName`, and the `globalshell.go` → `globalterminal.go` rename. Its `design:` line still names `globalShellFeature` (`globalshell.go`). The log also gives no `design:` reason for the `hyperlinks` option or its tmux-3.4 dependency. A fix must add a Fix Attempt record listing what changed and why, including that `hyperlinks` only takes effect from tmux 3.4 and is ignored below it. It must also correct the renamed type and file in the `design:` line.
   id: plans/global-terminal/daemon-implementation.md:Fix Attempt:cycle-1 wave unrecorded | confidence: 95
2. **[daemon-tests]** `daemon-tests.md` has no record of the four tests the cycle-1 wave added (`f567f2a9`): `TestHandleTerminal_ClearFrameIsIgnoredNotFatalAndNeverClearsClaudeHistory`, `TestIsMusterShellName_Table`, `TestServerOptions_TerminalFeaturesIncludeHyperlinks` and `TestClassifyTmuxNames_GlobalTerminalIsAShellNameAndNeverRaisesTheWatermark`. It also lacks the six new open-path rows and the `globalshell_test.go` → `globalterminal_test.go` rename. A fix must add them to the results table with their run result.
   id: plans/global-terminal/daemon-tests.md:results:cycle-1 tests unrecorded | confidence: 95

### Decision items
1. **[orchestrator:user-decision]** OSC 8 hyperlinks work only on tmux 3.4 or newer, but Muster accepts tmux 3.2 (`internal/tmux/preflight.go:52` `MinVersion = 3.2`; README "tmux 3.2 or newer"). On 3.2/3.3 the `hyperlinks` feature name is accepted and ignored (tmux source, see the Delta row), tmux has no OSC 8 support, and the link shows as plain text with no hint and no ⌘-click. `docs/features/terminal-links/spec.md:20-21` states with no condition that ⌘-click "holds for … a hyperlink an application emits". Nothing breaks below 3.4; one REQ-11 clause just does not hold there. Option B changes the supported range beyond the plan's scope, so this goes to the developer.
   - (A) Keep the 3.2 floor and say so: the terminal-links spec (via doc-reconcile) and the README state that OSC 8 links need tmux 3.4+, and that below it they show as plain text. Costs one sentence each. Nothing changes for anyone on 3.2/3.3.
   - (B) Raise `MinVersion` to 3.4 (released 2024; Homebrew ships 3.5+, and this machine runs 3.7b). REQ-11 then holds everywhere Muster starts. It costs a preflight and README change outside this plan's scope, and anyone still on 3.2/3.3 is refused at startup.
   id: internal/tmux/tmux.go:serverOptions:hyperlinks needs tmux 3.4 | confidence: 85

### Notes
1. **[note]** The hyperlinks claim the prompt asked about holds: `set-option -as terminal-features` takes any string on 3.2/3.3, and `tty_add_features` logs the unknown name at debug and stops reading that entry. One consequence: any feature appended after `hyperlinks` in the same `xterm-256color:…` entry would be dropped on 3.2/3.3. Today nothing follows it.
2. **[note]** For review-maintainability (skipped this cycle): `PaneOptions.onEndedClick` now also handles the global pane's superseded click (`pane.ts:135`). The name says only "ended".
3. **[note]** For doc-reconcile: `docs/features/terminal-links/spec.md`'s reveal sentence ("an app, an installer or an executable") does not name the location files now revealed, and its `refs` do not list `kb:adr/terminal-links-open-path-reveals-launchers`. "Never runs it" is still true.
4. **[note]** `TestHandleTerminal_ClearFrameIsIgnored…` checks for "no clear" with a real-tmux proxy: `history_size` stays non-zero after a later echo round-trip. It does not assert on a recorded `ClearPane` call as the cycle-1 Minor suggested. The proxy does catch a synchronous clear on the Claude socket. Whether this meets the prior Minor is the orchestrator's check.
5. **[note]** E8 OSC 8 covers the three shell hosts only. The Claude-pane host is not covered because the harness stub cannot emit escape sequences (test-specs.md Handoff). The tmux option is server-global, so the Claude pane gets the same feature.
