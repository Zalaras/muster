# Plan: directory-squash-1

**Status**: completed
**Shape**: fix
**Work Type**: web
**E2E Scope**: none
**Fixture plan**: none
**Render fixtures**: groups-focus-header, focus-header-tiny
**Features**: focus
**Touches**: card-location
**Description**: The Focus header's folder and branch lines show in full whenever the header has room: the measured width cap on the location readout carries 0.75 px of headroom, so a sub-pixel shortfall can no longer ellipsize a short name. *Amended 2026-12-03 (review cycle 1, code Minor 1):* the plan first said "rounded up with a pixel to spare"; a fixed 0.75 px shipped (kb:adr/focus-location-cap-carries-sub-pixel-headroom).

## Symptom

### e1 — The focus header squashes a short directory and branch name

- [ ] **The focus header squashes a short directory and branch name** — in the focus view header,
  a short directory name (`muster`, `ple…`) and branch name (`main`, `set…`) are cut off with an
  ellipsis even though the header has plenty of empty space to the right. Expected: the directory
  and branch names show in full whenever the header has room for them, and are cut only when space
  truly runs out.

No issue link.

## Findings

From `plans/directory-squash/research/e1.md`.

**Reproduced — partly.** The mechanism reproduces pixel for pixel; the developer's own Chrome
cutting the text without help does not reproduce in any headless or headed setup tried. The
developer's live state (session "Directory squash fix" `muster`/`main`, session "Setup"
`ple`/`setup`; neither with a `↳` block or added directories), replayed as the snapshot at
1512 px in the Chrome channel:

```
w=1512 id=107 {"rf":"muster /","rfC":54,"rfS":54,"rb":"main","rbC":54,"rbS":54,"repoW":54.1875,"locW":72.8125,"marginR":"18.6259px","cap":"72.8134px","model":"Opus 5.5 (medium)","sameRow":true,"freeGap":515}
w=1512 id=106 {"rf":"ple /","rfC":34,"rfS":34,"rb":"setup","rbC":34,"rbS":34,"repoW":33.875,"locW":52.5,"marginR":"18.6259px","cap":"52.5009px","model":"Fable 5.2 (high)","sameRow":true,"freeGap":591}
```

The cap is 0.0009 px wider than what it holds; across the system SF NS Mono and device scale 1.34
to 3 the room was 0.001 to 0.015 px. The same state with the cap made 0.05 px smaller — what a
rounding shortfall does — draws exactly the developer's screenshots:

```
shave=0.05px id=106 → "ple… / set… · Fable 5.2 (high)"
shave=0.2px  id=107 → "muster… / main · Opus 5.5 (medium)"
shave=0.016  id=106 "rf":"ple /","rfState":"CLIPPED(text 33.8750 > box 33.8594?)","rbState":"CLIPPED(text 33.8750 > box 33.8594?)"
```

**Cause.** `web/src/render/mainhead.ts:87-91` (`fitMainheadMeta`): when the `↳` block is hidden
(the usual case) it sets `--loc-cap` to `repoBox.right + parseFloat(getComputedStyle(repo).marginRight) - loc.left`
px — the repo block's exact measured width plus its `·` room — and `web/src/style.css:991`
applies it as `.loc { max-width: var(--loc-cap) }`. That number joins a sub-pixel
`getBoundingClientRect` value with a computed margin rounded to six significant digits, and Blink
snaps it to its 1/64 px layout units, with no headroom. When it comes out a few hundredths of a
pixel under the text's own width, `.repo` shrinks to fit (`style.css:1011`,
`flex: 1 1 var(--block-floor); min-width: 0`) and `.rf`/`.rb` overflow, so
`text-overflow: ellipsis` (`style.css:1031`) drops one or two whole characters whatever the free
space in the row. The 1 s render tick re-measures, so the shortfall returns every second in an
environment that rounds the wrong way. `stackMeta` (`mainhead.ts:101-103`) reuses the same value
inside `min(var(--loc-floor), …)`.

**What did not hold.** It is not a flex-basis, spacer or `max-width` slack problem: the flex and
grid layout gives the readout its full natural width every time. Things tried that gave no cut:
every fixture at 1100/1600 px; the live state at 1280 to 2560 px; widths 700 to 2600 px in steps
of 7; Menlo and SF NS Mono; device scale 1 to 3; headed Chrome; Firefox; root font size 12 to
18 px. CSS `zoom` on `<html>` also cuts the text, but the app never sets it.

**The developer's answers** (verbatim: "Go ahead"), read as accepting the recommendations put at
the stop:

1. Fix shape **(a)**: round the `--loc-cap` up (for example `Math.ceil(x) + 1` px); about 2 px of
   extra blank after the `·` is accepted.
2. Proof: the slack assertion (the `.loc` cap leaves at least 0.5 px over the repo text width plus
   its separator room) is accepted as the red-today test, beside the green "text Range width ≤
   element box" check for `.rf` and `.rb`.
3. The console confirmation in the developer's own Chrome is skipped; not required before the fix.

## Requirements

### Must Have

- **REQ-1**: While the Focus header's `↳` block is hidden and the row has room, the cap written on
  the location readout (`--loc-cap`, resolved as `.loc`'s `max-width`) exceeds the repo block's
  own text width plus its separator room by at least 0.5 px, so a sub-pixel rounding shortfall
  cannot ellipsize the folder or branch line. (e1)
- **REQ-2**: The cap stays tight: it exceeds that same width by no more than 2 px, so no visible
  blank track opens between the readout and the model. (e1)
- **REQ-3**: With room in the row, the folder line and the branch line each show their whole text —
  the text's own width is no greater than the line's box — for a short folder (`api`) and for
  `muster`/`main`. (e1)
- **REQ-4**: Nothing else about the header's fit changes: the give-way order and the fit invariants
  the existing sweeps hold (INV-1 to INV-4, INV-8) are unchanged, including where the readout sits
  at its floor in a stacked header. (e1)

## Affected Files

### Web (web-impl)

- `web/src/render/mainhead.ts` — REQ-1, REQ-2, REQ-4: the cap `fitMainheadMeta` writes carries
  0.75 px of headroom over the width it measured; `stackMeta` keeps reusing that value.
  *Amended 2026-12-03 (review cycle 1, code Minor 1):* was "rounded up to a whole pixel with one
  pixel to spare", which breaks the header's 1 px blank-track limit
  (kb:adr/focus-location-cap-carries-sub-pixel-headroom).

### Render tests (render-tests)

- `web/render/focus.spec.ts` — the Proof test.
- `web/render/helpers/card-location.ts` — only if the Proof's reading belongs beside
  `mainheadFitProblems`; the helper is the `card-location` feature's.

### Existing tests this breaks

- none

## Proof

- **e1, red today and green after** — in `web/render/focus.spec.ts`, written by **render-tests**:
  "a short folder and branch show in full with sub-pixel room to spare" (the name is the
  author's). Scenarios `focus-header-tiny` (the plain `api`/`main` session — a folder under the
  8ch floor) and `groups-focus-header` (the `muster`/`main` session), each focused at a width with
  room on the row (1512 px and one narrower), at device scale 1, 1.5, 2 and 2.2
  (kb:lesson/layout-invariant-needs-its-width-range). Assertions:
  1. *Red today*: `.loc`'s resolved `max-width` minus (the repo block's text width + its
     `margin-right`) is ≥ 0.5 px. Measured today: 0.0009 px (`cap 72.8134px` against
     `locW 72.8125`).
  2. *Green today and after (a pin)*: that same difference is ≤ 2 px (REQ-2), and for
     `#mainhead .meta .rf` and `.rb` the text Range's width is ≤ the element's float box width
     (REQ-3).
- **REQ-4, pin, green today and after** — the existing header sweeps in `web/render/focus.spec.ts`
  ("sweeping the window from 2000px to 600px and back in 16px steps, the Focus header holds INV-1
  to INV-4 and INV-8 …") and "at 640px a 300-character title keeps the readout beside it at its
  floor …". No agent writes them; `R1` runs them.

The visible symptom itself has no red test: headless Chromium never cuts the text without help
(§ Findings), and the developer accepted the slack assertion as the proof (answer 2).

## Edge Cases

1. A folder under the 8ch floor (`api`), where the block is drawn at its own width, not the
   floor → R1
2. A stacked header whose title is ellipsized, where the cap is `min(var(--loc-floor), <cap>)` →
   R1 (the existing 640 px test and the sweeps)
3. A fractional device scale (1.5, 2.2), where Blink's layout-unit snapping differs → R1
4. The developer's own Chrome with the system SF Mono → untested: no headless setup reproduces the
   rounding (§ Findings); the developer confirms by eye after the release

## Acceptance Criteria

### Automated Checks

```checks
R1 make render-test
W1 make web-build
W2 make web-test
W3 make web-lint
```

### Reviewer-Verified

- The rounded cap is the only change to the fit: `fitMainheadMeta` still removes the cap first,
  still returns early while the `↳` block is shown on one row, and `stackMeta` still wraps the
  same value in `min(var(--loc-floor), …)` (REQ-4).

## Doc Delta

No doc change.

`docs/features/focus/spec.md:25` already says each line is "as wide as its text", and
kb:adr/focus-header-readout-sized-by-text that it "ellipsizes only for want of room"; the fix
makes the code carry that out. No spec sentence, ADR or protocol line changes.

## Out of scope

- A header content change that leaves the pane size alone (a font-size change, for one) runs on a
  stale cap for up to 1 s, until the next render tick refits — noted by the research as a minor
  side issue, not this entry.
- Confirming the fix in the developer's own Chrome (the research's console one-liner) — the
  developer's, after the release.
