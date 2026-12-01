# Review: global-terminal

**Plan**: global-terminal
**Verdict**: needs-changes
**Cycle**: 1
**Gates**: 0 failed
**Parts**: code, browser, maintainability
**Part verdicts**: code needs-changes, browser needs-changes, maintainability approved

_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._

## Correctness review

# Correctness review: Global terminal and terminal links

**Plan**: global-terminal
**Part verdict**: needs-changes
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

## Browser review

# Browser review: Global terminal and terminal links

**Plan**: global-terminal
**Part verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 12797 words (budget 30000)
**Rig**: `bin/musterd` built at 1dada5ec (`make web-build build`), started by the committed `helpers/fixtures.ts` (`daemon` / `startDaemon`). Each daemon had its own space-bearing scratch data dir, its own private `-tmux-socket` killed at teardown, the E2E stub `claude` and the recording `-open-cmd` seam. Driven by two throwaway specs (deleted) in headless Chromium at 1400×800/900, 1280, 1024 and 390 px. Gates log c1: 0 failed lines, e2e 808 passed.

## Matrix

Hosts: **T** = Terminal view pane; **FC** / **FS** = Focus Claude pane / Focus shell; **TC** / **TS** = tile Claude / tile shell. The pop-out (`/doc.html`) is the notes doc and hosts no terminal, so every pop-out cell is N/A.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-16 | Terminal (from Focus) | no data | pressed segments | pass | `Focus=false, Tiles=false, Terminal=true` |
| REQ-16 | Terminal (from Focus) | no data | Focus/Tiles containers hidden, density hidden, New session visible | pass | computed `#view-focus none`, `#view-tiles none`, `#density-toolbar none`, `#view-terminal flex`, `#new-session-button block` |
| REQ-16 | Terminal (from Focus / Tiles) | data | same four claims | pass | identical computed values with a live session behind it, in both source views |
| REQ-16 | Focus | no data | `[hidden]` Terminal section really hidden | pass | `section[aria-label="Global terminal"]` hidden=true, display `none` (`.terminal-view[hidden]` companion rule works) |
| REQ-16 | masthead | no data | three segments fit, no overlap | pass | 1400: Focus 87–148, Tiles 148–209, Terminal 209–291, New session 305–404. At 1280/1024 masthead `scrollWidth == clientWidth` (1280/1024). Usage readouts start at 663 and 407 |
| REQ-16 | masthead | — | Terminal tooltip | pass | `title="A shell in ~, not tied to any session"` |
| REQ-17 | T | no data | header reads `Terminal` then `~` | pass | header textContent `Terminal~`. Title weight 600, system sans. `~` in ui-monospace, colour rgb(166,171,188) = `--fg-dim` #a6abbc |
| REQ-17 | T | no data | pane fills the rest, 1400 and 1024 | pass | 1400: section 0,46–1400,800, header 46–84, pane 0,84–1400,800. 1024: pane 0,84–1024,800. Doc scroll equals the viewport at both widths |
| REQ-17 / V2 | T | data | matches prototype `terminal-tab.png` | pass | screenshot: header strip on `--bg-raised` with a `--line` rule, 600-weight title, dim mono `~`, full-bleed pane. Header uses theme tokens in instrument, dark and light |
| REQ-1 | T | no data | one shell in `~`, focus already in the pane | pass | only `POST /api/global-shell` sent. activeElement is `xterm-helper-textarea` inside the pane, and still is after 1.5 s. tmux `pane_current_path` = `/Users/damian`; typed `pwd` printed it |
| REQ-1 | T | data | focus kept across a render | pass | a title PUT on the live session while Terminal had focus: activeElement still in the pane after 1.5 s, and typed text reached the global shell (Focus and Tiles sessions) |
| REQ-1 | T | daemon-down | choosing Terminal shows disconnected | pass | covered by the committed E7 spec. The overlay here, while down: display flex, opacity 1, box = pane box |
| §7 geometry | T | data | xterm = tmux after resize | pass | 1400: xterm 29 rows / 186 cols, tmux `186x29`. 1024: `136x29` both. Resize with a session behind it: `136x25` both |
| §7 geometry | FC / tiles | data | hidden surfaces not resized while Terminal is shown; correct on return | pass | the session stayed `146x32` (Focus) and `92x14` (tile) through a 1400→1024 resize while hidden. Back in Focus, tmux `96x22` = xterm 22 rows / 96 cols |
| §7 scrollback 0 | T | data | xterm keeps no scrollback; tmux history is reachable | pass | after `seq 1 200`, `.xterm-viewport` scrollHeight 696 = clientHeight 696. Wheel-up put tmux in mode 1, first row `RBL53 … [120/176]` |
| §7 one live client | T | data | one client on the global shell | pass | `tmux list-clients` = 1 with two windows, and 1 after take-back. The session's Claude target kept 1 client while Terminal was shown |
| REQ-2 | T↔Focus | data | same shell after switching | pass | the committed E2 spec covers it. Here the global client count stayed 1 and the pane was never re-ensured |
| REQ-3 | T | no data | choose Terminal: no PUT. Leave to the persisted view: none. Leave to the other view: one | pass | requests: `[POST /api/global-shell]`, then `[]`, then `[PUT /api/prefs]` (Terminal→Tiles) |
| Edge 6 | T | no data | re-click pressed Terminal | pass | no `/api/` request, view unchanged |
| REQ-4 | T | no data | ⌘\ with keyboard focus in the pane | pass | the pane held focus, Meta+Backslash went to Focus, `reqs=[]` |
| REQ-5 | T | no data | reload lands on the persisted view | pass | reload from Terminal with Tiles persisted: `Tiles=true`, `#view-terminal none` |
| REQ-6 | T (2 windows) | data | superseded overlay, take-back | pass | first window's overlay: display flex, opacity 1. Clients 1. tmux moved to window 2's `132x25` = its xterm. After the click, window 2 shows the overlay and tmux is back at `186x34` = window 1's xterm |
| REQ-7 | T | data | `exit` shows the ended overlay, settled | pass | after 1.5 s the overlay is still there: display flex, opacity 1, box = pane 0,84–1400,900. No global session in tmux |
| REQ-7 | T | data | clicking the ended overlay gives a fresh shell **you can type into** | FAIL | the fresh shell attached (prompt, `186x34` = xterm), but activeElement = `BODY`, so typed keys went nowhere (Minor 1) |
| REQ-7 | T | data | re-entry after exit gives a fresh shell | pass | Focus → Terminal after `exit`: fresh prompt, focus in the pane |
| REQ-8 | T | daemon-down | disconnected overlay and reattach (Focus and Tiles sessions behind it) | pass | banner `#banner` display block (`musterd unreachable …`). Overlay box = pane box, opacity 1. After restart: overlay `display:none`, 1 client, focus back in the pane |
| REQ-10 | Settings confirm | data | `Terminal` named first | pass | global shell only: `1 plain-terminal shell will close: Terminal. Claude sessions keep running …`. With two session shells: `3 plain-terminal shells will close: Terminal, fix auth, zz other. …` |
| REQ-11 (text URL) | T, FS, FC, TS, TC | data | ⌘-click opens a tab, plain click none | pass | every host: plain click gives tabs `[]`. A ⌘-click after a real pointer move gives `window.open(url,"_blank","noopener")` and a new page at the URL. Open record empty |
| REQ-11 (OSC 8) | T (shell) | data | ⌘-click on an OSC 8 hyperlink opens it | **FAIL** | the bytes xterm received were `RBOSCLINKTEXT\r\n` with no `ESC]8;;` sequence. tmux `client_termfeatures` = `bpaste,ccolour,clipboard,cstyle,focus,RGB,title` (no `hyperlinks`). Hover gives no pointer and no title. Plain and ⌘-click give no tab and no `window.open` (Critical 1) |
| Edge 14 | T | data | OSC 8 plain click opens nothing and shows no confirm | pass, vacuously | no dialog, no open, but only because the link never reaches xterm (Critical 1) |
| REQ-18 | T, FS, FC, TS, TC | data | hover underlines, pointer, hint; leaving clears it | pass | on hover: `title="⌘-click to open <url>"`, the URL span has computed `underline`, `.xterm-screen` cursor `pointer`. After leaving: title absent, no underline, cursor `text`. Path hover: `⌘-click to open ~/Library:12:3` on all five |
| REQ-12 | T, FS, FC, TS, TC | data | ⌘-click `~/Library:12:3` → `Opened ~/Library` | pass | the notice is in every host, display block, opacity 1, inside its host (T 0,877–1400,900 in pane 84–900; tile 2,439–699,463 in tile 1,85–700,492). Record `open /Users/damian/Library` (suffix dropped, `~` expanded) |
| REQ-12/13 | T | data | executable / `.app` revealed; missing path | pass | `Shown in Finder /tmp/mx-…/run.sh` (record `-R …/run.sh`). `Shown in Finder …/Foo.app` (`-R`). `Could not open …/missing.txt` with no record line |
| REQ-12 | T | daemon-down | ⌘-click a path | pass | the disconnected overlay (pointer-events auto) covers the whole pane, so the click never reaches a link and no record is made |
| REQ-14 | T, FS, FC, TS, TC | data | drag-select copies and shows `Copied` | pass | clipboard = `RBCOPYterminalpane` / `RBCOPYfocusshell` / `stub-echo:RBCOPYfocusclaude` / `RBCOPYtileshell` / `stub-echo:RBCOPYtileclaude`. Notice `Copied`, visible, inside the host |
| REQ-15 | T | data | ⌘K clears screen and history | pass | `seq 1 150`: history 119 → 0. One visible row (the prompt). Six wheel-ups show no `RBK` and do not enter tmux mode |
| REQ-15 | FS, TS | data | ⌘K clears | pass | one visible row. The marker is gone from the screen and from a wheel-up |
| REQ-15 | FC, TC | data | ⌘K not intercepted | pass | the marker is still on screen and after a wheel-up. 8 rows unchanged |
| any | pop-out | any | — | N/A — `/doc.html` hosts no terminal surface | |
| any | phone 390 | no data | page has no horizontal scroll | pass (page) | document scrollWidth 390. The masthead itself overflows (952 > 390) and clips past `New session`, as it did before this plan (Note 3) |

## Issues

### Critical
1. **[daemon-impl]** OSC 8 hyperlinks never reach any Muster terminal, so REQ-11's "a terminal hyperlink (OSC 8) an application emits" cannot be observed. In the Terminal pane, `printf '\e]8;;<url>\e\\RBOSCLINKTEXT\e]8;;\e\\\n'` arrived at xterm over the PTY socket as plain `RBOSCLINKTEXT\r\n`. The muster tmux client's `client_termfeatures` is `bpaste,ccolour,clipboard,cstyle,focus,RGB,title` with no `hyperlinks`, so tmux 3.7b drops the sequence. The web side's `linkHandler` (pane.ts `installLinks`) is never reached: hovering shows no pointer and no hint, and neither a plain click nor a ⌘-click calls `window.open`. Claude Code emits OSC 8 links, so the same holds in the Claude pane. The likely place is `internal/tmux/tmux.go`, the `terminal-features` line that sets only `xterm-256color:RGB`. A fix must make an OSC 8 hyperlink printed in any muster tmux pane arrive at xterm with its `ESC]8;;` sequence intact, so that ⌘-click opens it and a plain click does not. The minimum tmux version for the `hyperlinks` feature matters too, against preflight's 3.2 floor. The plan listed edge case 14 as untested ("the fake claude binary emits no OSC 8 sequences"), but a real shell emits them, so an E2E in a shell host can catch this.
   id: internal/tmux/tmux.go:terminal-features:osc8 stripped by tmux | confidence: 95

### Major
(none)

### Minor
1. **[web-impl]** Clicking the ended overlay (`shell ended — click to start a new one`) starts and attaches a fresh shell, but leaves keyboard focus on `<body>`. After the click and 1.5 s, `document.activeElement` = `BODY`, and the typed `echo RB-$(pwd)-X` never reached the shell. Getting back to Terminal by the segment after an exit does put focus in the pane (`inPane: true`). So the two REQ-7 routes behave differently, and the ended-click route needs a second click before you can type. A fix must leave focus in the global pane's xterm once the click's fresh shell attaches, as choosing Terminal does (REQ-1). The committed E4 spec clicks `globalPane` before typing, so it could not have failed for this.
   id: web/src/features/globalterminal.ts:ended overlay click:focus not restored | confidence: 90

### Notes
1. **[note]** After clicking the superseded overlay, keyboard focus is also not in the pane (`inPane: false`). The superseded overlay and its take-back are existing behaviour shared with session surfaces, so this is recorded and not requested.
2. **[note]** A ⌘-click sent straight after a single synthetic `mouse.move` sometimes opened no tab in FS and TC. This happened after the pointer had left the link, while T always opened. A move in steps onto the link (as a real pointer moves) opened a tab in every host, every time. I take it to be xterm resolving the link provider asynchronously on the first mousemove, which only a test gesture hits, so it is not filed as a defect.
3. **[note]** At 390 px the masthead's content overflows its box (`scrollWidth 952 > 390`) and is clipped after `New session`. The page itself does not scroll horizontally. This is the same as before the plan, apart from the 68 px Terminal segment. The plan's `@media (max-width: 1360px)` masthead tightening keeps 1024–1400 clean.
4. **[note]** In the first rig run, one fresh shell after the ended-overlay click showed a row of `%` and transient `┘` glyphs before the prompt. A second run with a screenshot did not reproduce it (one clean prompt row, tmux `186x34` = xterm). Recorded as not reproduced.
5. **[note]** The ended and superseded overlays both compute `cursor: auto` even though they are click targets. The superseded one is pre-existing styling, so no change is requested.
6. **[note]** INV-3 resize: while Terminal was shown, the hidden Focus/Tile Claude surfaces kept their tmux size through a viewport resize. They refit correctly on return (tmux `96x22` = xterm). No geometry was duplicated.

## Maintainability review

# Maintainability review: Global Terminal

**Plan**: global-terminal
**Part verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 18534 words (budget 30000)
**Scope**: 35 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| cmd/musterd/main.go | open.go | yes (deviation: shared `-open-cmd`) | funlen ×2, filelen 543 — pre-existing, branch changes 2 lines | pass |
| cmd/musterd/CLAUDE.md | — (generated) | n/a | — | pass |
| internal/server/globalshell.go | shells.go, shellregistry.go, terminal.go | yes | — | Minor 4 (name) |
| internal/server/openpath.go | browse.go, update.go, respond.go, locate.go, renderfix.go | yes | — | Minor 1 |
| internal/server/server.go | — (composition root) | n/a | funlen `New` 59 — pre-existing, +2 one-line registrations | pass |
| internal/server/shellregistry.go | shells.go | yes (`globalMu`, its one writer) | — | pass |
| internal/server/shells.go | shellregistry.go, terminal.go | yes (`ClearPane` on `shellScroller`) | — | pass |
| internal/server/terminal.go | shells.go | yes (nil manager, `surfaceGlobal` key) | filelen 533 — pre-existing (534 on main) | pass |
| internal/server/update.go | updatewire.go | yes | — | pass |
| internal/server/CLAUDE.md | — (generated) | n/a | — | pass |
| internal/session/actions.go | reconcile.go | none needed (one predicate added) | — | Minor 2 |
| internal/session/reconcile.go | actions.go | none needed | — | Minor 2 |
| internal/session/CLAUDE.md | — (generated) | n/a | — | pass |
| internal/tmux/tmux.go | — (single-file package) | yes (`ClearPane`) | filelen 823 (788 on main), no reason in Decisions | Minor 5 |
| web/src/api/globalshell.ts | api/sessions.ts, api/update.ts, api/http.ts | n/a (thin) | — | pass |
| web/src/api/openpath.ts | api/sessions.ts, api/terminal.ts | n/a (thin) | — | pass |
| web/src/api/update.ts | — | n/a | — | pass |
| web/src/app.ts | — | yes (`terminalShown`) | — | pass |
| web/src/features/globalterminal.ts | usage.ts, notes.ts, surfaces.ts, launchresume.ts, diffviewer.ts | yes | — | pass (see Minor 4) |
| web/src/features/shortcuts.ts | — | n/a | — | pass |
| web/src/features/surfaces.ts | — | yes (`globalSurface`, `PaneTarget`) | — | pass |
| web/src/features/update.ts | — | yes | — | pass |
| web/src/features/views.ts | tiles.ts | yes | — | pass |
| web/src/features/viewstate.ts | restartplan.ts, railmenuitems.ts | yes | — | pass |
| web/src/features/CLAUDE.md | — (generated) | n/a | — | pass |
| web/src/main.ts | — (composition root) | n/a | — | pass (one-line registration) |
| web/src/render/masthead.ts | — | n/a | — | pass |
| web/src/render/update.ts | — | yes | — | pass |
| web/src/style.css | — (contrast gate) | n/a | — | pass |
| web/src/terminal/copy.ts | overlay.ts, drop.ts, notice.ts | yes | — | pass |
| web/src/terminal/links.ts | overlay.ts, drop.ts | yes | — | pass |
| web/src/terminal/overlay.ts | — | n/a | — | pass |
| web/src/terminal/pane.ts | dropwire.ts, shellkeys.ts, notice.ts | yes | 496 lines (376 on main), no warning | Minor 3 |
| web/src/terminal/shellkeys.ts | — | n/a | — | pass |
| web/src/terminal/CLAUDE.md | — (generated) | n/a | — | pass |

## Issues

### Critical

### Major

### Minor
1. **[daemon-impl]** `internal/server/openpath.go:65` `handleOpenPath` runs the domain itself: after decoding, it expands `~`, classifies by symlink/extension/exec-bit, chooses the `-R` argv and action, applies the timeout and runs the command, and branches on five error outcomes inline. Breaks `docs/conventions.md` § Go "Business logic never lives in HTTP handlers; handlers decode, delegate, encode". Its siblings hand that sequence to one domain call and only map its result: `browse.go:78` `browseDirectory(ctx, root, path) (browseResponse, error)` with sentinel errors the handler maps, and `update.go:231` `restartImpactShells`. A fix must leave the handler doing decode → one call (path in, action or a classified error out) → encode, with the expand, classify and run steps behind that call.
   id: internal/server/openpath.go:handleOpenPath:domain logic in handler | confidence: 75
2. **[daemon-impl]** Which tmux sessions count as Muster shells (the ones that get killed and counted) is now two predicates ORed in two places: `internal/session/actions.go:216` `if _, ok := tmux.IsShellSessionName(name); ok || tmux.IsGlobalShellSessionName(name)` and `internal/session/reconcile.go:138-142` (a separate `IsGlobalShellSessionName` branch before the `IsShellSessionName` branch). Before this branch, the one predicate `IsShellSessionName` answered this in both places. `rg -n "IsShellSessionName|IsGlobalShellSessionName" internal cmd --glob '!*_test.go'` shows these two call sites plus `update.go:241-245`, which needs to tell the two apart and is fine. A third shell sweep added later has to know to OR both. Cites `docs/conventions.md` § Design "One owner per concept … Two places that must agree will not". A fix must leave one place (in `internal/tmux`, beside the name constructors) that answers "is this a shell Muster owns", with `ShellNames` and `classifyTmuxNames` both asking it.
   id: internal/session/actions.go:ShellNames:shell predicate ORed twice | confidence: 70
3. **[web-impl]** `web/src/terminal/pane.ts:217-259` builds links and copy-on-select into `TerminalSurface`'s constructor (`installLinks`, `installCopyOnSelect`), and the file grows from 376 to 496 lines. The sibling for a per-surface extra already exists and does the opposite: `terminal/dropwire.ts:1-8` installs from outside "through the small structural `DropSurface` interface", and `web/src/terminal/CLAUDE.md` § Gotchas says such wiring is "never built into `TerminalSurface`'s own constructor". The Decisions reason ("the split would only move private methods that need `root`/`showNotice`") does not hold: `DropSurface` already reaches `root` and `showNotice` from outside. The real constraint is that links and copy need the private xterm instance, and Decisions does not say that. A fix must do one of two things: install links and copy from outside through a small structural interface, as `installTerminalDrop` does, or state in Decisions the reason that does hold (they need the `Terminal` instance, and exposing it is worse).
   id: web/src/terminal/pane.ts:installLinks:diverges from dropwire shape | confidence: 65
4. **[daemon-impl]** The feature is `global-terminal`, and the web controller (`web/src/features/globalterminal.ts`), the E2E spec (`web/e2e/global-terminal.spec.ts`) and its helper (`web/e2e/helpers/global-terminal.ts`) carry that name. The server handler file is `internal/server/globalshell.go` (`globalShellFeature`). kb:adr/process-one-name-per-feature (accepted): "One name per feature is shared by the web controller, the server handler file, the E2E spec prefix and its helper"; new specs follow it. The `design:` line says it "matched `shellFeature` (shells.go)" but gives no reason for the name. A newcomer who greps `globalterminal` on the daemon side finds nothing. Older features diverge (`shells.go`/`surfaces.ts`, `note.go`/`notes.ts`), but the ADR exempts only existing names. A fix must make the handler file and its feature type carry the feature's name, or put the reason for diverging in a `design:` line. Renaming `globalshell_test.go` along with it is `[daemon-tests]`'s.
   id: internal/server/globalshell.go:globalShellFeature:name differs from feature | confidence: 70
5. **[daemon-impl]** `internal/tmux/tmux.go` gets a filelen hit in `$GATES_LOG_DIR/20-size.log` (823 lines, threshold 500). The branch adds 35 lines (788 on main): `GlobalShellSessionName`, `IsGlobalShellSessionName`, `clearRedrawWait`, `ClearPane`. Decisions has no reason for it and says "`make size-warn` printed nothing for touched files", which the gate log contradicts. Per kb:adr/process-size-linters-warn-never-fail, a warning on a touched file needs a reason. A fix must add one to Decisions that holds here (for example, that `ClearPane` belongs beside `ScrollCopyMode`/`CancelCopyMode` on the one `Client`), or restructure for a real reason. A split that only silences the warning does not count.
   id: internal/tmux/tmux.go:ClearPane:size warning without reason | confidence: 75

### Notes
1. **[note]** For review-work: `openpath.go:70,75` answers `400 bad_request`, while 20+ handlers and `respond.go:53` `writeInvalidRequest` use `invalid_request`. The only other `bad_request` is `shells.go:189`. Decisions says the contract names `bad_request`, so this is a wire/contract question, not shape.
2. **[note]** For review-work: `web/src/features/CLAUDE.md` § Invariants still says each `AppState` field is "adopted from a `prefs` (or `groups`) broadcast, never optimistically from a click". `terminalShown` is written from a click under the proposed ADR global-terminal-view-per-window-not-persisted. The same file's invariant on one name per feature bears on Minor 4.
3. **[note]** For review-work (DIAG): `kb:diagram/web-components` counts `terminal/` as "10 modules". The branch adds `links.ts` and `copy.ts`, and `terminal/pane.ts` gains an `api/` import that `dropwire.ts` already had, so there is no new edge.
4. **[note]** `attachAndPump(..., nil, 0, ...)` (`globalshell.go:66`, `terminal.go:393`) uses two sentinels, a nil manager and session id 0, to mean "no session". `terminalKey{surface: surfaceGlobal}` relies on id 0 as well. Decisions states the reason (the signature is kept to spare a test call site). Acceptable, but if a third session-less socket arrives, a `terminalPump` field is the better home.
5. **[note]** `openpath.go:19` `defaultOpenCmd = "open"` repeats the `-open-cmd` flag default (`cmd/musterd/main.go:163`), and `execOpen` sits beside `cmd/musterd/open.go:27`'s own `exec.CommandContext(..., cmdName, url).Run()`. Both are one line, so neither is worth merging. The flag default has two homes only for the empty-`Config` (test) path.
6. **[note]** The global pane reconnects through `globalterminal.ts`'s own `snapshot` listener (ensure, then `reattach()`), not `surfaces.ts`'s `reattachMountedSurfaces`, while `surfaces.ts` still re-themes it. The ownership is split, but the `design:` line explains it: the global pane needs a POST ensure before attach, and `reattachIfDisconnected` cannot do that. `pane.ts` therefore has two reattach entry points, `reattach()` (forced) and `reattachIfDisconnected`.
7. **[note]** `shellkeys.ts:49` `isClearChord` declares an inline structural type `{code, altKey, metaKey, ctrlKey, shiftKey}` beside the file's named `ShellKeyChord` `{key, altKey, metaKey, ctrlKey}`. Keying on `code` matches kb:adr/shortcuts-match-event-code-in-pure-module, so the two shapes differ for a reason. A named interface would match the sibling.
8. **[note]** `shellRegistry.globalMu` is a second registry-wide mutex, after kb:adr/actions-serialized-per-session moved the registry to per-id locks. Its `design:` line names its one writer (`EnsureGlobal`) and why `keyedlock` was rejected (no id). No interleaving on unguarded state found: the kill paths (`KillAllShells`, reconcile) do not take it, and the worst case is an attach that answers `409 no_shell` after a concurrent kill, which is the documented contract.
9. **[note]** Pre-existing size hits on touched files where the branch adds at most two lines: `server.go` `New` funlen 59 (two one-line registrations, as the composition-root rule requires), `cmd/musterd/main.go` `parseFlags`/`run`/filelen (one flag-help string and one `Config` field), and `terminal.go` filelen 533 (534 on main).
10. **[note]** `render/update.ts:94` composes the `"Terminal"` title into the restart-impact sentence inside `render/`. This continues the function's existing shape (it already composed the sentence), so it is not a new divergence from § Composition roots' "DOM-free decision … lives beside that controller".
