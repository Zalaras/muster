# Browser review: sweep-2026-12-13-b-5

**Plan**: sweep-2026-12-13-b-5
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 14943 words (budget 30000)
**Rig**: `make web-build build` at 99b2ba62 (tree dirty only in `orchestration-state.json`); each test got a fresh `bin/musterd` from `web/e2e/helpers/fixtures.ts` (`daemon` fixture: a scratch data dir with a space in its path, a private `-S` tmux socket inside it, the shared E2E stub `claude`; `stubClaudeVersion: 2.1.318` for the restart cells). Headless Chromium at 1400×900, through a throwaway `web/e2e/zz-browser-review.spec.ts` under the gate lock, run in the foreground and deleted afterwards. The gates log (`gates-sweep-2026-12-13-b-5-c1`) has no red line: web-build, render-test (681 passed), e2e (257 passed) and R1 (84 passed) are all green.

Daemon-down means `daemon.kill()` (SIGTERM) with the pages left open. "Oracle" means `/api/state` or the diff summary endpoint, read in the same test.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-5 / EC-6 | focus | no data | glyph built at start inside the hidden header | pass | `#mainhead` hidden, computed `display:none`; exactly 1 `.ng`, the first child of `.idrow`, `getClientRects().length` 0 (not drawn); 0 `.ng` left in any `<template>` |
| REQ-5 | tiles | no data | no tile, no glyph | pass | 0 `article.tile`, 0 `.ng` |
| REQ-4/5 | focus | data | placed: first in `.idrow`, before the title | pass | index 0, next sibling `H2.name`; box 314,64–327,77 inside `.idrow` 314,55–1152,85 and inside `#mainhead` (300,46, 1100×49); 1 glyph in `#mainhead` after 3 focus changes |
| REQ-4 | focus | data | markup: `type=button`, `aria-label=Note`, `aria-haspopup=dialog`, `aria-expanded=false`, svg `aria-hidden`/`focusable=false`, `use href=#note-glyph`, SVG namespace | pass | every attribute read as specified; svg and use `namespaceURI` = `http://www.w3.org/2000/svg`; svg box 13×13 (drawn); screenshot shows the glyph left of the title |
| REQ-4/5 | focus | data | class follows the note (correct value) | pass | A (oracle note "note of A") is `ng has`, opacity 1, colour rgb(232,230,225); B and C (oracle null) are `ng`, opacity 0.55, colour rgb(166,171,188) |
| REQ-5 | focus | data | mutated, never rebuilt | pass | marked the node, then PUT a note on the focused B: class went to `ng has`, the marker was still on the node 1.2 s later, count 1 |
| REQ-5 | focus | data | keeps focus | pass | Shift+Tab from the rename button lands on `.ng`/"Note"; 1.2 s later `activeElement` is the same marked node |
| REQ-5 | focus | data | operable by keys | pass | Enter on the focused glyph: the Note dialog opens for rv-b at opacity 1 and `aria-expanded` goes to `true`; Escape sets it back to `false` |
| REQ-4/5 | tiles | data | placed between `.sdot` and `.nm` | pass | each of 3 tiles: index 1 in `.tl1`, previous sibling `.sdot`, next `SPAN.nm`; e.g. tile 1's box 29,88–42,101 sits inside `.tl1` 13,86–688,104 |
| REQ-4/5 | tiles | data | markup and SVG namespace | pass | the same attribute set as the focus glyph; svg box 13×13 |
| REQ-4/5 | tiles | data | class follows the note | pass | tile 1 `ng has`, opacity 1; tiles 2 and 3 `ng`, opacity 0.55 (the `.thead .ng` rule), matching the oracle |
| REQ-5 | tiles | data | mutated, never rebuilt | pass | marked all 3 glyphs, PUT a note on B, waited 1.2 s: all 3 still carry the marker, and B reads `ng has`, opacity 1 |
| REQ-5 | tiles | data | operable by pointer | pass | a real click on B's tile glyph opens the Note dialog for rv-b with `aria-expanded=true` |
| REQ-5 | tiles | data | keeps focus | pass | B's glyph focused, then 1.2 s later it is still `document.activeElement` |
| REQ-4/5 | pop-out (doc.html, note.html) | any | glyph | N/A — neither window hosts the glyph (plan §REQ-5 names two hosts) | |
| EC-3 | focus, tiles | data | a whitespace-only note shows as a note | N/A — not reachable end to end: the daemon stores a whitespace-only PUT as null (`internal/session/note.go:34`; oracle read `null` after PUT `"   "`), so the browser never receives one. Held by the W2 unit row | |
| REQ-2/3, EC-4 | masthead | no hello | connecting word | pass | WebSocket held by `routeWebSocket`: `#connection-status` reads "connecting…", title "Connecting to musterd…", `data-health=pending`, display block |
| REQ-2/3, EC-4 | note window | no hello | connecting word | pass | its `role=status` reads "connecting…" |
| REQ-2/3, EC-4 | reader pop-out | no hello | connecting word | pass | `.reader-notice` reads "connecting…", display block |
| REQ-2/3 | masthead | daemon-down | reconnecting word and down title | pass | text "reconnecting…", title "musterd unreachable — reconnecting…", `data-health=down` |
| REQ-2/3 | banner | daemon-down | text, prominent | pass | "musterd unreachable — hook output in open panes is Muster's absence, not session failure." Not hidden; display block, opacity 1; box 0,46, 1400×32 across the full width |
| REQ-2/3 | reader in focus | daemon-down | phrase plus its own ending | pass | "musterd unreachable — showing last render", display block |
| REQ-2/3 | reader pop-out | daemon-down | phrase plus its own ending | pass | "musterd unreachable — showing last render", display block |
| REQ-2/3 | reader in tiles | daemon-down | phrase plus its own ending | not measured | see Note 1 |
| REQ-2/3 | note window | daemon-down | bare phrase | pass | "musterd unreachable" |
| REQ-2/3, EC-5 | note window | daemon-down | edit, then the unsaved text | pass | "unsaved, musterd unreachable" |
| REQ-2/3, EC-5 | note panel in focus | daemon-down | edit, then the unsaved text | pass | "unsaved, musterd unreachable" |
| REQ-2/3 | note window | data | healthy status empty | pass | status "" |
| REQ-2/3 | diff viewer (focus) | network failure | load error | pass | body fetch aborted: "Couldn't read the diff: musterd unreachable", display block; gone again after unroute and Refresh |
| REQ-2/3 | diff viewer (focus) | network failure | comment not saved | pass | comments request aborted: "Not saved, musterd unreachable" |
| REQ-7, EC-1 | focus | data | diff button file count | pass | "5 files +4 −5 · View diff ›" and "1 file +8 −0 · View diff ›"; oracle `uncommitted.files` is 5 and 1 |
| REQ-7 | tiles | data | diff button file count | pass | the same two strings in the tile heads |
| REQ-7 | diff viewer (focus) | data | toolbar summary | pass | "1 file · +8 −0 · against HEAD (6241ab1)" and "5 files · +4 −5 · against HEAD (bcea33b)" |
| REQ-7 | rail | data | sessions phrase in the group popover | pass | Solo "1 session", Pair "2 sessions" |
| REQ-7 | rail | data | sessions phrase in the delete-group dialog | pass | "…its 1 session." / "…its 2 sessions." |
| REQ-7, EC-2 | masthead restart panel | data | live session(s) run(s) / pick(s) | pass | 1 behind: "1 live session runs an older version and picks it up only when restarted."; 2 behind: "2 live sessions run an older version and pick it up only when restarted." |
| REQ-7 | restart dialog | data | background task count | pass | row "rv-r2 idle · 1 background task" |
| REQ-7 | update restart confirm | data | shells line | not measured | see Note 2 |
| REQ-7 | diff `whatChanged` bar | data | "N new files / N files changed" | not measured | see Note 3 |

## Issues

### Critical

None.

### Major

None.

### Minor

None.

### Notes

1. **[note]** The reader-in-tiles × daemon-down cell was not measured. With the daemon down, a real click on the masthead's Tiles button did not switch the view (`aria-pressed` stayed `false`, button enabled), so no tile reader was on screen. The view switch has nothing to do with this diff. Outside the delta: that behaviour is the views feature's own. The reader's text comes from one `deriveNotice` for every host, and it was measured in focus and in the pop-out.
2. **[note]** The update dialog's "N plain-terminal shell(s) will close" line was not driven, because it needs the fake-releases rig. `update.spec.ts` was in this cycle's scoped E2E (green, `33-e2e.log`), and it pins "1 plain-terminal shell will close: …" plus the zero-shell sentence. W3 pins the string.
3. **[note]** The diff's changed-bar wording (`whatChanged`) was not driven. It uses the same `countOf` as the counts measured above, and `diff.spec.ts` (green in the gate) plus the W1 rows hold it.
4. **[note]** After Escape closes the note panel opened from the Focus header glyph, focus goes to "Terminal input", not back to the glyph. This diff does not touch it (the notes controller's close path is unchanged). It is recorded only because the glyph is the surface under review.
