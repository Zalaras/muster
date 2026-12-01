# Correctness review: Global terminal and terminal links

**Plan**: global-terminal
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 65075 words (budget 30000)

## Requirements

| Req | Implemented | Tested | Status |
|-----|-------------|--------|--------|
| REQ-1 | Yes (`globalterminal.ts` enter/start, `globalshell.go` ensure, focus on open) | E1 (two tests), D1 | pass |
| REQ-2 | Yes (re-entry returns early while attached with no overlay) | E2 | pass |
| REQ-3 | Yes (`viewstate.ts` chooseTerminal/chooseView) | W1 (viewstate), E3 x2 | pass |
| REQ-4 | Yes (`toggleView`) | W1, E3 (persisted focus and tiles) | pass |
| REQ-5 | Yes (`terminalShown` client-only, init false) | E3 reload/new window | pass |
| REQ-6 | Yes (surfaceGlobal key, superseded overlay) | E5 x3, D (TakeoverSupersedesOnlyItself) | pass, but see Major 1 for the take-back path when the shell is gone |
| REQ-7 | Partly: exit while attached and re-entry pass; take-back after the shell died elsewhere shows the daemon-down overlay | E4 x4 | fail (Major 1) |
| REQ-8 | Yes (snapshot handler restarts on `disconnected`) | E7 x2 | pass |
| REQ-9 | Yes (reconcile, ShellNames/ShellCount/KillAllShells, closeSessionAndShell never matches) | D5, D7, E6 x2, E13 x2 | pass |
| REQ-10 | Yes (`globalShell` + `renderRestartImpact` lists `Terminal` first) | W4, D7, E2E restart-impact | pass |
| REQ-11 | Yes (web-links add-on + explicit OSC 8 `linkHandler`, both gated on `metaKey` and http(s)) | W2, E8 (5 hosts + https + schemes + re-entry) | pass |
| REQ-12 | Yes (path provider, `:line[:col]` strip, notices) | W2, E9 | pass |
| REQ-13 | Yes (`mustReveal`: EvalSymlinks, ext list, exec bit) | D3, E9 executables | pass (see decision item) |
| REQ-14 | Yes (`copy.ts` + document mouseup) | W3, E10 (3 hosts + blank) | pass |
| REQ-15 | Yes (`clear` frame → `ClearPane`: leave mode, C-l, 150 ms, clear-history) | D4 (shell + global), E11 (3 shell hosts + Claude) | pass |
| REQ-16 | Yes (`renderViewSwitcher`/`renderDensityControl` take `ShownView`) | R1, R2 | pass |
| REQ-17 | Yes (`index.html` section, `.terminal-view*` CSS) | R3 (1400, 1024) | pass |
| REQ-18 | Yes (root `title` via hover/leave on all three link sources) | E12, E8 | pass |
| DIAG | `kb:diagram/web-components`, `kb:diagram/daemon-components` | — | fail (Major 2) |

## Build & Tests

E2E tests: pass (808, full — the run was `make e2e SPECS=''`, 67 files) · Daemon tests (race): pass (`make test` scoped run all ok; D10 `go test ./...` all packages ok) · Web tests: pass (3605 in 127 files) · Daemon build: pass · Web build: pass · Lint: pass (golangci-lint 0 issues, biome clean) — all read from $GATES_LOG_DIR. Render: pass (569). `WARN size` (8 hits) is review-maintainability's.

## Acceptance Checks

| ID | Command | Result |
|----|---------|--------|
| D10 | `make test` | pass (23-D10.log, every package ok) |
| D11 | `make lint` | pass (03-lint, 0 issues) |
| D12 | `go build ./...` | pass (deduped to the gates' build line, 01-build) |
| D13 | `make check-render-fixtures` | pass (07, 129 scenarios up to date) |
| W5 | `make web-build` | pass (04) |
| W6 | `make web-test` | pass (05, 3605) |
| R4 | `make render-test` | pass (09, 569) |
| E14 | `make e2e` | pass (22, 808 passed, full suite) |
| K1 | `make check-kb` | pass (15, 735 records, 0 problems) |
| DOC | doc upkeep + Doc Delta vs what shipped | pass — every Doc Delta assertion holds in the code (three segments, per-window Terminal, prefs-only-on-change, ⌘\ from Terminal, links/copy on every surface, global shell lifetime, confirm names `Terminal`, `clear` frame already in `docs/protocol.md`). Six proposed ADRs present with `refs: plan:global-terminal`. No `TODO.md` entry to tick (the plan picks up part of "Richer terminal functionality", which stays open). Diagram and ADR-link gaps are Majors 2–4 |

## Reviewer-Verified Criteria

| ID | Criterion | Result | Evidence |
|----|-----------|--------|----------|
| V1 | no `any` in new web code | pass | `rg ': any\b|as any|<any>'` over every changed web file: no hit |
| V2 | Terminal view matches `prototype/terminal-tab.png` | pass (code read; the pixels are review-browser's) | `.terminal-view-head` is a strip with `border-bottom: var(--line)` on `--bg-raised`, title `font-weight: 600`, `.terminal-view-dir` mono `--fg-dim`, pane `flex: 1` full width; matches the screenshot's header and full-bleed pane |
| V3 | OSC 8 follows the ⌘-click rule | pass | `pane.ts installLinks`: `term.options.linkHandler = { activate: openUrl, hover, leave }` set explicitly, so xterm's confirm default never runs; `openUrl` returns unless `event.metaKey && isOpenableUrl(uri)` |
| V4 | open-path target only reaches the `-open-cmd` seam | pass | `openpath.go`: the only exec is `f.run(ctx, f.cmd, args...)` with `args` = `[path]` or `["-R", path]`; `path` is always absolute (`expandOpenPath`), so never a flag; the target is never argv[0] |
| V5 | global `TerminalSurface` constructed/disposed only where the manager allows | pass | the only `new TerminalSurface` sites are `features/surfaces.ts:301` and `:420` (`globalSurface`, `??=`, kept for page life, never disposed); `globalterminal.ts` holds it through the `GlobalPane` Pick |

## Hard-Rule Checklist

| # | Rule | Result |
|---|------|--------|
| 1 | Adapter boundary | pass — no Claude Code field names in any changed file |
| 2 | Terminal-output state parsing | pass — `capture-pane` only in E2E oracles (`tmuxVisibleRowCount`); `ClearPane` reads `pane_in_mode` via tmux format, not pane text |
| 3 | Blocking hook handler | pass — no hook path touched |
| 4 | Bare tmux | pass — daemon tmux calls go through `Client.run` (the `-L muster` socket); E2E helpers use `-S daemon.tmuxSocket` (per-test socket); no `resize-pane` |
| 5 | Payload logging | pass — open-path logs only the command name and action; the path is not logged |
| 6 | Empty-gauge dishonesty | pass — the Terminal view has no gauge; no-data state is an empty pane |
| 7 | Session identity on `session_id` | pass |
| 8 | Settings trespass | pass |
| 9 | Real `claude` outside canary/probes | pass — Claude panes in the new specs are the harness stub |

## Issues

### Critical
None.

### Major
1. **[web-impl]** Taking the global shell back after it has died elsewhere shows `disconnected — daemon down` while the daemon is up, and never recovers on its own. `web/src/terminal/pane.ts` overlay click → `if (this.overlayKind === "superseded") this.attach()` opens `/ws/global-shell` directly, bypassing `ensureGlobalShell`. When the shell has exited in the other window (or a daemon restart's reconcile killed it), the daemon answers the upgrade with 409 `no_shell` (`globalshell.go handleAttach`), the browser closes the socket with 1006, and `overlayForCloseCode(1006, "shellEnded")` gives `"disconnected"`. No snapshot arrives because the daemon never went down, so `globalterminal.ts`'s snapshot handler never restarts it. The pane stays wrong until the developer leaves Terminal and comes back. This contradicts REQ-7 (a shell that has exited shows `shell ended — click to start a new one`) and the plan's States, which reserve the disconnected overlay for a daemon that is down. A fix must make a take-back click on the global pane whose shell no longer exists end at the ended overlay or at a fresh shell in `~`, never at the daemon-down overlay while the daemon is up.
   id: web/src/terminal/pane.ts:overlay-click-superseded:global take-back shows disconnected | confidence: 85
2. **[orchestrator]** The diagrams depicting changed files are stale (doc-upkeep.md § Diagrams; there is no plan `## Diagrams` delta). `kb:diagram/web-components` says `features/` has "62 modules" (64 now: `globalterminal.ts` and `viewstate.ts` added), `terminal/` has "10 modules" (12 now: `links.ts` and `copy.ts`), the controller count leaves out `globalterminal`, and the `terminal → api` edge is labelled only "locate drop" although `pane.ts` now also calls `api/openpath`. `kb:diagram/daemon-components` gives `internal/server` "three WebSockets", but it now serves four (`/ws/global-shell` added). A fix must update both fences to what shipped.
   id: docs/diagrams/web-components.md:fence:module counts and edges stale | confidence: 90
3. **[orchestrator]** The daemon log's `deviation:` line (the `-open-cmd` flag is reused, default `open`) ends `→ ADR: pending` and not `→ kb:adr/terminal-links-open-path-shares-open-cmd-flag`, although that record exists (`proposed`, `refs: plan:global-terminal`) and describes what shipped. A fix must link the log line to the record.
   id: plans/global-terminal/daemon-implementation.md:Decisions:deviation ADR link pending | confidence: 95
4. **[orchestrator]** The daemon log's `doc-delta:` line (`terminal.open-path` 400 is `bad_request`; `-open-cmd` is a shared flag, default `open`, not `/usr/bin/open`) is not reflected in the plan's `## Doc Delta`. Both claims are already true of the docs: `docs/protocol.md` says `bad_request`, and no spec names the flag's default. The plan's Affected Files and Implementation Notes still say "a new `-open-cmd <path>` flag, default `/usr/bin/open`". A fix must amend the Doc Delta to record the line, or mark it as already true, so nothing is left unreconciled.
   id: plans/global-terminal/plan.md:Doc Delta:open-cmd doc-delta unreflected | confidence: 85

### Minor
1. **[daemon-tests]** D4's last clause, "the same frame on `/ws/terminal/{id}` is ignored and logged without closing the socket", has no test that sends `{"type":"clear"}` on the Claude socket. `terminal_test.go:380` proves this only for `scroll`. A regression adding a `clear` case to `applyResizeFrame` would wipe a Claude pane's history and stay green. A fix must add the `clear` frame to that test, asserting the socket stays open and no `ClearPane` call is made.
   id: internal/server/terminal_test.go:applyResizeFrame:clear on claude socket untested | confidence: 90
2. **[orchestrator]** `shortcuts` is under **Touches**, but this plan changed its behaviour, and no Doc Delta line covers its spec. ⌘\ from Terminal no longer toggles; it returns to the persisted view. ⌥⌘G is now inert in Terminal too (`features/shortcuts.ts`, a choice not in the plan). `docs/features/shortcuts/spec.md` still reads "Command-Backslash toggles Focus and Tiles" and "Option-Command-G … is inert in Tiles". Promote `shortcuts` to Features and add the two sentences to the Doc Delta.
   id: plans/global-terminal/plan.md:Touches:shortcuts behaviour changed | confidence: 85

### Decision items
1. **[orchestrator:decision]** Should the reveal list cover other types that macOS `open` runs? The contract promises "It never runs the target", but the classifier reveals only the plan's nine extensions plus exec-bit files and `.app` directories. On a Mac with a Java runtime, `open x.jar` hands the file to Jar Launcher, which runs it. `.fileloc`/`.inetloc` files can point `open` at a local executable. Neither type is on the list, and a `.jar` needs no exec bit. Not measured here.
   - (A) Keep the plan's list. It is exactly what REQ-13 and the ADR enumerate, and nothing ships unasked. The "never runs" sentence then overstates what the list guarantees, so it should be worded down to the list.
   - (B) Add `.jar` (and `.fileloc`, `.inetloc`) to `revealExtensions` and to the contract and ADR list. This keeps "never runs" true for the known launchers, at the cost of one more step to open a jar or a location file.
   id: internal/server/openpath.go:revealExtensions:jar runs via open | confidence: 60

### Notes
1. **[note]** D1's "cwd at the daemon's home directory", D6 (Remove leaves the global shell running) and D8 (no `MUSTER_SESSION`) have no daemon unit test. They are proven at E2E: E1 `pwd`, E6 in both views, and the "daemon started inside a Muster session" test. W1's echo, active-segment and rename-cancel clauses are likewise proven at E2E (`global-terminal.spec.ts` 150/278/309), not in `viewstate.test.ts`.
2. **[note]** Edge case 12's notice `Could not open ~user/foo` cannot be reached. `findPathLinks` never detects `~user/foo` (the path must start `/` or `~/` after a delimiter), so the client never POSTs it. The daemon's 400 for it is tested in D3.
3. **[note]** For review-browser: while Terminal is shown, ⌥⌘1–9 and ⌥⌘0 still act on the hidden Focus/Tiles view, and Terminal stays shown. The plan defines neither behaviour.
4. **[note]** `AppState.terminalShown` is written from a click. The plan and kb:adr/global-terminal-view-per-window-not-persisted call for this, but it sits against `web/src/features/CLAUDE.md`'s invariant "adopted from a `prefs` (or `groups`) broadcast, never optimistically from a click". That wording is review-maintainability's to weigh.
5. **[note]** E2E scratch daemons inherit the developer's real `HOME`, so the global shell in E2E starts the developer's interactive shell with their rc files in their real home directory. `-open-cmd` keeps every open recorded, not performed.
6. **[note]** Repairs honesty: the three rows in `test-specs.md` hold. Repair 1 moves the gesture onto `page.mouse` with Meta held. Repair 2 anchors `linkRow` so a literal inside a longer path is not matched. Repair 3, `endOfRow`, reads the bounding box inside the poll. No assertion was deleted, skipped or weakened. Soaks of both specs at N=10 are logged: 230 and 270 passed.
