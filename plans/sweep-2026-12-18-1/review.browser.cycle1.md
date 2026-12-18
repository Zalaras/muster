# Browser review: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 8329 words (budget 30000)
**Rig**: `make web-build build` at a950847f (dirty: orchestration-state.json only); scratch daemons from `web/e2e/helpers/fixtures.ts` (fresh per test, space-bearing data dir, private `-S` tmux socket inside it, shared E2E stub `claude`); headless Chromium 1280×800 (1100×760 for E), two throwaway specs `web/e2e/zz-review-browser*.spec.ts` under the gate lock, deleted afterwards; `git status --porcelain` shows nothing of mine.

Gates log (`gates-sweep-2026-12-18-1-c1`): 0 failed lines; `web-build` and `e2e` (25 passed) green, so the app I drove is the one that ships.

Scratch repos: **ahead** = `main` with a base commit, a bare `origin` cloned from it, `origin/HEAD → origin/main`, two unpushed commits on local `main`, then `feature` from local `main` with one commit (`feat.txt`). **origin-only** = ahead with local `main` deleted. **on-main** = ahead checked out on `main` with an untracked `dirty.txt`.

## Matrix

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-1 | focus | data | Branch compares with the local default branch, `base` = `main @ <local sha>` | pass | local main fa5ce87, origin/main fe73832; toolbar `1 file · +1 −0 · against main @ fa5ce87`; oracle `GET …/diff?scope=branch` → base `main @ fa5ce87`, files `[feat.txt]` (the two unpushed commits' files are not listed) |
| REQ-1 | tiles | data | same, per tile | pass | tile A `Now: main @ 6d8e50e`, tile B `Now: main @ 80be643` (each its own repo's local main); 1 file each |
| REQ-1 | focus/tiles | no data | — | N/A — without a diff summary there is no button and no viewer to open | |
| REQ-2 | focus | data | only the remote resolves → `origin/main @ <sha>` | pass | toolbar `3 files · +3 −0 · against origin/main @ b220bd6`; `git rev-parse --short origin/main` = b220bd6; oracle base identical, files `[feat.txt, u1.txt, u2.txt]` |
| REQ-2 | tiles | data | same | N/A — the base string is the daemon's, identical in every host; REQ-1 tiles row shows the tile renders it verbatim | |
| REQ-3 | focus | data | ⓘ named `How Branch picks its base` right after `Branch` | pass | next button after Branch in DOM order = `How Branch picks its base`; Branch box 411–474, ⓘ box 481–501 on the same row (y 102–123 / 105–120) |
| REQ-3 | focus | data | hidden until hover/focus | pass | idle tip computed `display: none` |
| REQ-3 | focus | data | real-pointer hover shows rule text + `Now: <base>` | pass | tip `display: block`, `visibility: visible`, `opacity: 1`, box 481,120–801,216 inside viewer 300,95–1280,774; `elementFromPoint` at tip centre is the tip; text has "default branch", "the local one first, origin's only when there is no local one", "does not compare with the branch this one was made from", `Now: main @ fa5ce87` |
| REQ-3 | focus | data | keyboard focus shows the tip and keeps focus | pass | Branch focused, `Tab` → `activeElement` = ⓘ, tip `display: block`; same node (tagged) and tip still `block` after 1.3 s |
| REQ-3 | focus | data | does not widen the toolbar | pass | toolbar 980×36 with the ⓘ, 980×36 with `.dv-info` forced `display:none`; `scrollWidth == clientWidth` (980) |
| REQ-3 | focus | data | reads in all themes | pass | tip bg/fg/rule: instrument rgb(23,26,36)/rgb(232,230,225)/rgb(178,182,195); dark rgb(31,34,40)/rgb(232,233,235)/rgb(193,197,204); light rgb(251,250,247)/rgb(28,30,38)/rgb(65,69,79) — tokens, legible in each |
| REQ-3 | tiles | data | ⓘ after Branch, hover shows the tile's own base, contained | pass (visual) | 2 tiles 1–640 / 641–1279: tip boxes 183,149–503,245 and 822,149–1142,245, each inside its tile; painted on top; toolbar height 67 with and without the ⓘ (6-session grid caps at 2×2, so no tile is narrower than half the window) |
| REQ-3 | tiles | data | the ⓘ's accessible description is its own tip | **FAIL** | two open viewers both carry `id="dv-info-tip"` (count 2); tile B's ⓘ `aria-describedby` resolves to tile A's tip — description ends `Now: main @ 6d8e50e` while tile B's base is `main @ 80be643` (Major 1) |
| REQ-3 | tiles | data | keyboard focus kept | pass | tile B Branch focused, `Tab` → ⓘ, same node after 1.3 s, tip `block` |
| REQ-3 | focus | daemon-down | tip still readable, no false fresh value | pass | masthead `musterd unreachable — …`; before any re-read the tip shows the last read `Now: main @ fa5ce87` beside the viewer's own read; after a failed read on Branch the `Now:` line is empty (`display: none`) — no stale base claimed |
| REQ-3 | pop-out | any | — | N/A — the diff viewer has no pop-out host (`/doc.html` is the reader's) | |
| Edge 4 | focus | data | Uncommitted shown → `Now:` line empty | pass | after clicking Uncommitted, `.dv-info-now` text `""`, computed `display: none`; tip shows the rule only |
| Edge 1 | focus | data | already on the default branch | pass | on-main, Branch: `1 file · +1 −0 · against HEAD (a2ce739) — already on main`; tip `Now: HEAD (a2ce739) — already on main`; HEAD = a2ce739 |
| REQ-4 | focus | data | auto-pick is not recorded | pass | after opening (auto-picked Branch) `localStorage['muster.diffScope.<id>']` = null |
| REQ-4 | focus | data | click records; reopen after switching to Claude keeps it | pass | real click Uncommitted → key `"uncommitted"`; claude segment → viewer gone → reopen: Uncommitted `aria-pressed=true` |
| REQ-4 | focus | data | survives reload | pass | reload → reopen: Uncommitted pressed, key `"uncommitted"`; click Branch → key `"branch"`; close, reload, reopen: Branch pressed, `against main @ fa5ce87` |
| REQ-4 | tiles | data | per-session memory in a tile's viewer | pass | tile A: click Uncommitted, chip close, chip reopen → Uncommitted pressed; key A `"uncommitted"`, key B null, tile B still on Branch |
| REQ-4 | focus | daemon-down | click still records | pass | daemon SIGTERMed; click Uncommitted → pressed, key `"uncommitted"`, viewer reads `Couldn't read the diff: musterd unreachable` |
| Edge 3 | focus | data | removing a session forgets its scope | pass | key `"branch"` before; End + `DELETE /api/sessions/{id}` → 204; key null after the `sessionRemoved` push |
| REQ-5 | focus | data | recorded scope with no files still opens, `No changes` | pass | ahead repo has no uncommitted change; after recording Uncommitted, reopen (and reopen after reload) → Uncommitted pressed, `No changes` count 1 |
| REQ-5 | tiles | data | same | pass | tile A reopened on recorded Uncommitted with `No changes` (screenshot: `0 files · +0 −0 · against HEAD (…)`, `No changes`) |
| §6/§7 | all | all | honesty/terminal rules | pass | no cost, no Done, daemon-down banner shown; no terminal surface touched by this diff |

## Issues

### Critical

### Major
1. **[web-impl]** In Tiles with two viewers open, both tips carry the fixed `id="dv-info-tip"`, so the second tile's ⓘ `aria-describedby` points at the first tile's tip: its accessible description names the other session's base (measured `Now: main @ 6d8e50e` on a tile whose base is `main @ 80be643`). The same duplicate id exists whenever more than one viewer is in the DOM. — `web/src/render/diffchrome.ts` `buildBaseNote` — each viewer's tip needs an id unique in the document (e.g. suffixed with the session id) so each ⓘ is described by its own tip.
   id: web/src/render/diffchrome.ts:buildBaseNote:dv-info-tip-unique-id | confidence: 95

### Minor

### Notes
1. **[note]** Daemon-down, pre-existing and outside this diff: after the Uncommitted read fails, the side panel still lists the Branch read's `feat.txt` under Files while Uncommitted is pressed and the body says `Couldn't read the diff: musterd unreachable`. No change requested here.
2. **[note]** Theme legibility was measured by setting `data-theme` on `<html>` directly, not through the Settings dialog; the colours read are the computed token values for each theme.
3. **[note]** The no-data state for every row is N/A: the viewer (and so the ⓘ and the scope memory) exists only once a diff summary has arrived.
