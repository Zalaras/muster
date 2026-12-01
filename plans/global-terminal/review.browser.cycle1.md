# Browser review: Global terminal and terminal links

**Plan**: global-terminal
**Verdict**: needs-changes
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
