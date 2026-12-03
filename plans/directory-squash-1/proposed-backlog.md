# Proposed backlog — directory-squash-1

Proposals only; the developer decides each at `/land --sweep`.

### Confirm the focus header's folder and branch show in full in the developer's own Chrome

The plan's § Out of scope item, verbatim: Confirming the fix in the developer's own Chrome (the
research's console one-liner) — the developer's, after the release.

- **Summary**: The cut never reproduced headless; check `ple / setup` and `muster / main` by eye after the release.
- **Source**: `plan.md` § Out of scope; `review.md` correctness Notes 1 and 2.
- **Change requested**: no.
- **Suggested section**: none — a check, not an entry; if the cut is still there, the existing Bugs entry reopens.
- **Pre-existing**: no — this branch gave the cap its 0.75 px headroom in `web/src/render/mainhead.ts`.

### The focus header's cap is stale for up to a second after a font-size change

The plan's § Out of scope item, verbatim: A header content change that leaves the pane size alone
(a font-size change, for one) runs on a stale cap for up to 1 s, until the next render tick
refits — noted by the research as a minor side issue, not this entry.

- **Summary**: After a change that keeps the pane size (font size), the location cap is refitted only at the next 1 s tick.
- **Source**: `plan.md` § Out of scope; `plans/directory-squash/research/e1.md` § Cause.
- **Change requested**: no.
- **Suggested section**: Tweaks (focus header).
- **Pre-existing**: yes — this branch does not touch when the fit runs.

### An 8-character folder at the readout's floor is 1/64 px wider than its box

- **Summary**: In a stacked header beside an ellipsized title, `muster /` at the 8ch floor measures 54.1875 px of text in a 54.1719 px box; drawn whole today.
- **Source**: `review.md` browser Note 1 `[note]`.
- **Change requested**: no — "nothing visible is wrong today … It is outside this plan's scope. It is the place the same sub-pixel class could surface next."
- **Suggested section**: Bugs (focus header), only if a cut is ever seen there.
- **Pre-existing**: yes — `--floor: 8ch` in `web/src/style.css`, which this branch leaves alone.

## Decisions (the developer, 2026-12-03)

1. Confirm the focus header's folder and branch show in full in the developer's own Chrome — already done: the developer checked it in their own Chrome after the release, 2026-12-03 ("all ok"). Not filed.
2. The focus header's cap is stale for up to a second after a font-size change — not doing ("it's fine to have the delay").
3. An 8-character folder at the readout's floor is 1/64 px wider than its box — not doing ("it's fine drop this one too").
