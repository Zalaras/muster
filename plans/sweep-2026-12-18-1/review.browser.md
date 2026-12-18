# Browser review: sweep-2026-12-18-1

**Plan**: sweep-2026-12-18-1
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 8329 words (budget 30000)
**Rig**: `make web-build build` at 9f49e03f (dirty only from the orchestrator's `plans/` files); scratch daemon from `web/e2e/helpers/fixtures.ts` (fresh, space-bearing data dir, private `-S` tmux socket inside it, shared E2E stub `claude`, torn down by the fixture); headless Chromium 1280×800; one throwaway spec `web/e2e/zz-review-browser-c2.spec.ts` run under `bin/gatelock run --exclusive`, deleted afterwards; `git status --porcelain` shows nothing of mine.

Gates log (`gates-sweep-2026-12-18-1-c2`): 0 failed lines; `web-build` and `e2e` (25 passed) green, so the app I drove is the one that ships.

Scratch repos: **A** and **B**, each `main` with a base commit plus a commit unique to that repo (so the two local `main` tips differ: A `ea2b9a2`, B `989162e`), then `feature` with one commit. Sessions A (id 1) and B (id 2) launched in them and bound.

## Delta

| Prior issue | Fix commit | Verified how |
|---|---|---|
| browser Major 1 — two open viewers shared `id="dv-info-tip"`, so tile B's ⓘ was described by tile A's tip | 8cce1442 (`buildChrome(deps.id)` → tip id `dv-info-tip-<session id>`) | Tiles with both viewers open: document tip ids `["dv-info-tip-1","dv-info-tip-2"]`, no duplicate; A's ⓘ `aria-describedby="dv-info-tip-1"`, B's `"dv-info-tip-2"`, each resolving to a tip inside its own `.dv`; Chromium's accessibility tree (CDP `Accessibility.getFullAXTree`) gives the two ⓘ buttons descriptions ending `Now: main @ ea2b9a2` and `Now: main @ 989162e` respectively — each its own repo's `git rev-parse --short main` |

## Matrix

Delta scope: `git diff e2eb9955..HEAD` touches only the diff viewer's chrome (`web/src/render/diffchrome.ts` base note, `web/src/features/diffviewer.ts` call site), so the re-measured cells are REQ-3's ⓘ/tip rows in every host and state. All other cycle-1 rows (REQ-1, REQ-2, REQ-4, REQ-5, Edge 1/3/4) sit on untouched surfaces and stand as measured in `review.browser.cycle1.md`.

| Req | Host | State | Claim | Result | Evidence |
|-----|------|-------|-------|--------|----------|
| REQ-3 | focus | data | tip id unique, ⓘ described by its own tip | pass | one tip `dv-info-tip-1`; `aria-describedby` resolves inside the same viewer; text ends `Now: main @ ea2b9a2` (A's main) |
| REQ-3 | focus | data | hidden until hover; real-pointer hover shows it, contained, on top | pass | idle computed `display: none`; `mouse.move` onto the ⓘ → `display: block`, `visibility: visible`, `opacity: 1`; tip box 481,120–801,216 inside viewer 300,95–1280,774; `elementFromPoint` at tip centre is in the tip |
| REQ-3 | focus | data | keyboard focus shows the tip and keeps focus | pass | Branch focused, `Tab` → active element `How Branch picks its base`, tagged; same node after 1.3 s (page clock and wall clock), tip `display: block` |
| REQ-3 | focus | data | switching session gives the new session's tip | pass | focus B, open: tip `dv-info-tip-2`, text `Now: main @ 989162e` |
| REQ-3 | tiles | data | each ⓘ described by its own tip (prior Major 1) | pass | see Delta: ids 1 and 2, no duplicate, AX descriptions name each tile's own base |
| REQ-3 | tiles | data | real-pointer hover shows the tile's own base, contained | pass | A: tip 183,149–503,245 in tile 1,79–640,799, `Now: main @ ea2b9a2`; B: tip 822,149–1142,245 in tile 641,79–1279,799, `Now: main @ 989162e`; both `display: block`/`opacity: 1`/`visibility: visible`, top-most at centre |
| REQ-3 | tiles | data | keyboard focus kept in a tile | pass | tile B Branch focused, `Tab` → ⓘ (`aria-describedby="dv-info-tip-2"`), same node after 1.3 s, tip `block`, `Now: main @ 989162e` |
| REQ-3 | focus (after Tiles) | data | ids stay unique when both viewers remain in the DOM | pass | back in Focus both viewers still in the document: ids `dv-info-tip-2`, `dv-info-tip-1`, no duplicate, each resolving inside its own viewer |
| REQ-3 | focus | daemon-down | tip still readable, own id, no duplicate | pass | daemon SIGTERMed, `musterd unreachable` shown; ids unchanged and unique; hover → `display: block`, text the last read `Now: main @ 989162e` (the cycle-1 failed-read behaviour is untouched by this diff) |
| REQ-3 | tiles/focus | no data | — | N/A — without a diff summary there is no viewer, so no ⓘ | |
| REQ-3 | pop-out | any | — | N/A — the diff viewer has no pop-out host (`/doc.html` is the reader's) | |
| §6/§7 | all | all | honesty/terminal rules | pass | delta touches only an id attribute; no cost, no Done, daemon-down banner shown; no terminal surface touched |

## Issues

### Critical

### Major

### Minor

### Notes
1. **[note]** One viewer exists per session (`viewers` map keyed by id in `web/src/features/diff.ts`), so a session-id suffix cannot collide across hosts; measured above with both viewers present in Tiles and after returning to Focus.
