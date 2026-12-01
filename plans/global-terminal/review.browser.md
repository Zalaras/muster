# Browser review: Global terminal and terminal links

**Plan**: global-terminal
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 12797 words (budget 30000)
**Rig**: `bin/musterd` built at 98703638 (`make web-build build`), started by the committed `helpers/fixtures.ts` `daemon` fixture: per-test space-bearing scratch data dir (`muster e2e-…`), private `-tmux-socket` inside it (killed at teardown), E2E stub `claude`, recording `-open-cmd` seam. Driven by one throwaway spec (deleted) in headless Chromium, 1280×720, 9 tests, 34 s. Gates log c2: 0 failed lines, e2e 813 passed.

## Delta

| Prior issue | Fix commit | Verified how |
|-------------|------------|--------------|
| Critical 1 — OSC 8 hyperlinks stripped by tmux | b16b9134 (`terminal-features` gains `hyperlinks`) | Fixed. Every host's tmux client now reports `client_termfeatures` = `bpaste,ccolour,clipboard,hyperlinks,cstyle,focus,RGB,title`. An OSC 8 link (URL behind a label) was written onto each pane's tty in T, FS, FC, TS and TC. In every host, hovering the label gave `title="⌘-click to open <url>"` and cursor `pointer`; the hint can only come from the OSC 8 target. A plain click opened no tab and no dialog. A ⌘-click opened exactly `[<url>]`, and the open record stayed empty. |
| Minor 1 — ended-overlay click left focus on `<body>` (orchestrator's to verify; re-measured because the surface changed) | 4b8377c2 | Fixed. After a real pointer click on the ended overlay and 1.2 s, activeElement = `xterm-helper-textarea` inside the global pane. Typing `echo RB-ENDED-$(pwd)-X` with no pane click reached the fresh shell (tmux capture `RB-ENDED-/Users/damian-X`). tmux `170x26` = xterm 26 rows. |

Touched surfaces re-measured: the superseded take-back (pane.ts and globalterminal.ts now re-ensure the shell), the launcher-reveal list (openpath.go), and the shell-name predicate used by restart-impact and reconcile.

## Matrix

Hosts: **T** = Terminal view pane; **FS** / **FC** = Focus shell / Focus Claude; **TS** / **TC** = tile shell / tile Claude. The pop-out (`/doc.html`) hosts no terminal, so pop-out cells are N/A. Cells whose surface the delta did not touch carry their cycle-1 result and are not re-listed.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-11 (OSC 8) | T | data | hover hint and pointer; plain click opens none; ⌘-click opens the URL | pass | title `⌘-click to open http://127.0.0.1:54198/healthz`, cursor pointer. Plain click: tabs `[]`. ⌘-click: tabs `[url]`, record `[]`. Row 0,84–82,108 inside pane 0,84–1280,720 |
| REQ-11 (OSC 8) | FS | data | same | pass | title with URL, pointer. Plain `[]`, ⌘ `[url]`. Row 300,95 inside host 300,95–1280,694 |
| REQ-11 (OSC 8) | FC | data | same | pass | title with URL, pointer. Plain `[]`, ⌘ `[url]`. Row 300,119 inside host 300,95–1280,694 |
| REQ-11 (OSC 8) | TS | data | same | pass | title with URL, pointer. Plain `[]`, ⌘ `[url]`. Row 2,117 inside tile 2,117–638,372 |
| REQ-11 (OSC 8) | TC | data | same | pass | title with URL, pointer. Plain `[]`, ⌘ `[url]`. Row 2,141 inside tile 2,117–638,372 |
| Edge 14 | T, FS, FC, TS, TC | data | OSC 8 plain click: no open, no confirm | pass | no tab and no dialog in any host (now non-vacuous: the link reaches xterm) |
| REQ-11 (OSC 8) | T | daemon-down | ⌘-click opens nothing; down surfaced | pass | after SIGTERM: disconnected overlay display flex, opacity 1, pointer-events auto, box 0,116–1280,720 covering the pane. `#banner` display block, `musterd unreachable …`. Tabs before/after the ⌘-click: 1/1 |
| REQ-11 (OSC 8) | any | no data | — | N/A — no link exists until something prints one | |
| REQ-7 | T | data | ended-overlay click: fresh shell you can type into, focus kept ≥1.1 s | pass | see Delta, Minor 1 |
| REQ-6 | T (2 windows) | data | live take-back: same shell, one client, size follows, focus | pass | A superseded: overlay flex/opacity 1, clients 1, tmux `132x21` (B's). After A's click: same pane pid, clients 1, tmux `170x26` = A's xterm 26 rows, focus in pane after 1.2 s, typing without a click reached the shell. B shows superseded |
| REQ-6 / REQ-7 | T (2 windows) | data | take-back after the shell exited in the other window | pass | B `exit` → B ended overlay, no global tmux session, A still superseded (not ended, not disconnected). A's click: new pane pid, clients 1, no visible overlay in A, focus in pane; B now shows ended |
| REQ-12 (launchers) | T | data | `.jar`, `.fileloc`, `.inetloc` revealed, never opened; `.txt` opened | pass | notices `Shown in Finder /tmp/mx-…/a.jar` / `b.fileloc` / `c.inetloc` and `Opened /tmp/mx-…/d.txt`, each display block, opacity 1. Record: three `-R` reveals and one plain open |
| REQ-12 (launchers) | FS, FC, TS, TC | data | same | N/A — the classification is daemon-side and host-independent. Host placement of the notice is unchanged since cycle 1 (pass in all five) | |
| REQ-10 | — | data | restart-impact names the global shell and session shells | pass | `GET /api/update/restart-impact` = `{"shells":[{"sessionId":1,"title":"rb-names"}],"globalShell":true}` with `muster-1`, `muster-1-shell`, `muster-global-shell` live |
| REQ-10 / reconcile | — | data | after a daemon restart both shells are swept, the Claude pane kept | pass | tmux before `[muster-1, muster-1-shell, muster-global-shell]`, after `[muster-1]` |
| any | pop-out | any | — | N/A — `/doc.html` hosts no terminal surface | |

## Issues

### Critical
(none)

### Major
(none)

### Minor
(none)

### Notes
1. **[note]** My WebSocket frame recorder never matched the literal `ESC]8;;<url>` in received frames in any host, although the hover hint (URL behind a label) and the ⌘-click target prove the hyperlink reached xterm. tmux re-emits OSC 8 with an id parameter (`ESC]8;id=…;<url>`), so the literal prefix I searched for was wrong. This is not a defect.
2. **[note]** The Settings restart-confirm dialog text (REQ-10) was not re-driven, because it needs a staged update. Its renderer is untouched since cycle 1 (pass). The changed code is the shell-name predicate behind it, and that was measured through `restart-impact` and the post-restart sweep above.
3. **[note]** Cycle-1 Notes 1 (focus after a superseded take-back) is now resolved too: focus lands in the pane after the take-back, in both the live and the after-exit case.
