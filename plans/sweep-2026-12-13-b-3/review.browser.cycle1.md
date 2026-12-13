# Browser review: sweep-2026-12-13-b-3

**Plan**: sweep-2026-12-13-b-3
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 10506 words (budget 30000)
**Rig**: `make web-build build` at 8985115d (`bin/musterd`, dashboard from `internal/webui/assets`); per-test scratch daemons from `web/e2e/helpers/fixtures.ts` (data dir `$TMPDIR/muster e2e-1ae44237-*` with a space in the path, tmux socket `-S <data dir>/tmux.sock`, the shared E2E stub `claude`); headless Chromium through two throwaway `web/e2e/zz-rb-*.spec.ts` files under the gate lock, both deleted. The fixture's teardown removed every data dir and socket, and `git status --porcelain` shows nothing of mine.

## Method

This is a refactor that should change nothing on screen, so the oracle is **main's own dashboard against the same daemon**. I built `git archive main web` with `vite build` into a scratch directory. The "main" run serves that bundle by Playwright `context.route` overlay (`/`, `*.html`, `/assets/*`; the API and `/ws` are the real daemon) and the "branch" run serves this branch's bundle. Each run takes the same journey. The overlay needs `--disable-features=LocalNetworkAccessChecks…`, so both runs launch with it. `scriptSrc` confirms the two bundles differ (`index-fWtS6fl-.js` for main, `index-CuOd3im_.js` for the branch).

At each cell a capture walks the surface's DOM and records each element's tag, sorted attributes, `getBoundingClientRect` rounded to pixels, computed `display`/`visibility`/`opacity`/`color`/`fill`, its text, and for diagrams the SVG node count and first shape fill. I diffed the branch capture against main's.

**Result.** After removing scratch-path names, every element line matches main in every cell, boxes included. Only two kinds of difference remain:

- The template's whitespace-only text nodes are gone (`#ws`), with zero effect on any box.
- notes' `data-note-instance` attribute is gone.

The viewport was 1400×900 for the dashboard and 1100×800 for the pop-out. The gates log at `$GATES_LOG_DIR` has 0 failed lines (`03-web-build`, `33-e2e` 83 passed, `36-R2` 149 passed), so the app I drove is the one that ships.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-5 | focus | no data (empty dir) | reader tree node-for-node as main's template; placed | pass | 61 element lines equal incl. boxes; host `.main` box equal |
| REQ-5 | focus | data | reader tree + docbar/nav/find/dialog as main | pass | 121 lines equal incl. boxes (pop-out link at 1003,101,71,19 in both) |
| REQ-5 | tiles | no data | reader tree as main | pass | 58 lines equal |
| REQ-5 | tiles | data | reader tree as main | pass | 117 lines equal (pop-out link 784,130,71,19 in both) |
| REQ-5 | pop-out | data | reader tree as main | pass | 121 lines equal; body text equal |
| REQ-5 | pop-out | daemon-down | tree + notice as main | pass | 112 lines equal; notice "musterd unreachable — showing last render", d=block v=visible o=1, box 0,29,1100,22 |
| REQ-5 | find (focus) | data | find icon visible, operable by pointer | pass | icon d=flex v=visible o=1 box 1115,133,29,25; click, type → "1 of 2" (`node`), "1 of 3" (`heading`), same as main |
| REQ-5 | pop-out | data | filter keeps keyboard focus across a tick | pass | reached by Tab; same `activeElement` after 1.3 s and after typing "rev"; tree filtered as main |
| REQ-1/3 | focus | data | frontmatter table, heading ids, outline, sanitizing, diagram, failure line | pass | ids `alpha-heading,beta-heading,gamma-heading`; outline equal; `<script>`/`onerror` never ran (`__pwned` null); "diagram not rendered: Parse error on line 4:" with the source kept; all equal to main |
| REQ-1/3 | focus | data → theme change | diagram re-rendered in the new theme | pass | first shape fill light `rgb(51, 51, 51)`, dark `rgb(211, 211, 211)`, both equal to main |
| REQ-3 | tiles / pop-out | data | diagram rendered | pass | inside the equal captures above (SVG node counts match) |
| REQ-1/3 | note panel (focus) | data | rendered note as main | pass | 24 lines equal apart from `data-note-instance` |
| REQ-1/3 | note panel | theme change | diagram re-rendered | pass | fill dark→light `rgb(51, 51, 51)` as main |
| REQ-1/3 | note hover tip (rail) | data | tip render as main | pass | 29 lines equal apart from `data-note-instance` |
| REQ-1/3 | note window (`/note.html`) | data | render as main | pass | 24 lines equal; body text equal |
| REQ-1/3 | note window | daemon-down | status shown | pass | `role=status` "musterd unreachable", same as main |
| REQ-4 | reader (focus) | data | link left as rendered | pass | `target`=null, `rel`=null (main same) |
| REQ-4 | note panel / tip / window | data | link opens in new tab | pass | each `_blank`, `noopener noreferrer` (main same) |
| REQ-6 | focus → pop-out | data | doc link string unchanged | pass | `href` = `/doc.html?session=2&path=<encoded abs path>` identical to main after the scratch-dir rename |
| REQ-6 | note panel → window | data | note link string unchanged | pass | `/note.html?session=2`, same as main |
| REQ-6 | pop-out / note window | data | booted: theme, tick, connection, one socket | pass | `data-theme` set; status cleared from connecting; each page opened one `/ws`; the filter's focus survived the 1 s tick |
| REQ-6 / Edge 1 | `/doc.html?session=abc`, `/doc.html` | malformed | unknown-session notice, no socket | pass | "unknown session", 0 sockets, as main |
| REQ-6 | `/note.html?session=abc`, `/note.html` | malformed | as main | pass | "This session has been removed.", 1 socket, identical on main (not in the plan's Edge Cases) |
| REQ-6 | dashboard | daemon-down | banner prominent | pass | `role=alert` "musterd unreachable — …", d=block v=visible o=1, box 0,46,1400,32, equal to main |
| REQ-7 | — | — | comment only | N/A — no visible consequence | |
| REQ-2 | — | — | file moves | N/A — no visible consequence; covered by the REQ-1/3 rows | |
| Edge 2 | focus | file switched mid-pass | old pass never touches the new body | pass | after opening the mermaid file and switching to `TODO.md`, held 4 s: 0 figures, 0 svgs, `fname` TODO.md |
| Edge 3 | note panel | theme change right after a note render | settled diagram in the new theme | pass | after 3 s, one figure with fill `rgb(51, 51, 51)` (light), no duplicate figure |
| Edge 4 | note panel | note cleared after render | empty line, nothing redrawn | pass | after 4 s: "No note yet. Click to write one (markdown).", 0 figures |
| Edge 5 | — | — | path round trip | N/A — W1 logic; the pop-out opened a path holding `/` correctly (row above) | |
| §6/§7 | all hosts | all | honesty / terminal rules | pass | daemon-down surfaced in all three pages; no reader or notes surface touches a terminal |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** Not measured:
   - the note panel opened from a **tile's** note glyph;
   - the tiles strip's note marker tip.

   The panel and tip share one render path (`render/notes.ts`), which I measured in the Focus panel, the rail tip and the note window.
2. **[note]** Edges 2–4 are races with no deterministic window. My runs show the settled result after a racing input, not proof that the race was hit. The plan already marks edges 3 and 4 untested.
3. **[note]** Two attributes changed in the live DOM, and neither is visible:
   - `data-note-instance` is no longer stamped on the note body;
   - the reader tree carries no whitespace text nodes.

   Every element box matched main exactly, so neither changes layout.
