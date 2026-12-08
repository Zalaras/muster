# Web Implementation: Muster plugin harness

**Plan**: muster-plugin-harness
**Mode**: initial
**Pack**: kb: pack 46045 words (budget 30000)

## Changes

| File | Action | What and Why |
|------|--------|--------------|
| `web/index.html` | modified | Plugin row (`#launch-plugin`: label, switch, hint) at the end of `.fields`; `.form-stack` wraps `.fields` and a new `.resume-pane` holding `#past-sessions` and `#group-resume-slot` (REQ-9, 12, 16, 17) |
| `web/src/features/launchplugin.ts` | created | Row sub-controller: reset, set(checked, kept), place(tab), checked() |
| `web/src/features/launchpluginchoice.ts` | created | Pure: hint texts, `pluginForPick`, `pluginHint` (REQ-13, 14) |
| `web/src/features/launch.ts` | modified | Wires the row, `touched.plugin`, `plugin` in the New body, pick -> switch, restore (REQ-10, 11, 14) |
| `web/src/features/launchresume.ts` | modified | `onPickChange` event, `plugin` on the resume request, stack min-height held at New's fields height while Resume shows (REQ-11, 13, 16, 17) |
| `web/src/features/launchrestore.ts` | modified | `plugin` joins Touched, Restore, `repoRestore` (`lastPlugin ?? false`), `defaultRestore` (REQ-10) |
| `web/src/api/launch.ts` | modified | `lastPlugin` on Repo, `plugin` on PastSession, `plugin` on both requests (REQ-11, 15) |
| `web/src/protocol/session.ts`, `web/src/protocol/wirefixtures.ts` | modified | `plugin: boolean` on Session, required (REQ-4) |
| `web/src/style.css` | modified | Plugin row styles; one launch height (picker no longer shrinks on Resume, list fills and scrolls); Settings panels share one grid cell, hidden one keeps its box (REQ-16, 17, 18) |

## Decisions

- REQ-34 deliberately no code: `actions.ts` fires `void setSessionUnread(...)` and shows nothing on any failure, so a `409 not_idle` is already silent.
- Testable UI Elements: all five rows honoured as written. One node serves both tabs ("the same node moved"); exactly one switch exists.
- Observed (own browser run against a built daemon, 1400x1000 and 1000x700): launch dialog height New / Resume / New = 667.59 / 667.59 / 667.59 and 664 / 664 / 664; Settings General / Notifications = 615 / 615 at both sizes; switch count 1 and visible on Resume.
- The Resume pane is laid over the stack (absolute) and the stack's `min-height` is set to the fields' measured height when Resume opens, because the Group and Plugin rows leave `.fields` on Resume and shrink it. Fractional height is used so equality is exact.
- The picker keeps 300px on Resume (the old `.picker.resume {height:220px}` rule is removed) so the whole dialog, not only the form, keeps one height.
- A `#launch-error` showing on New is cleared by the tab switch (existing behaviour), so the dialog is 22px shorter on Resume in that one case; not addressed.
- Settings stacking uses `visibility:hidden` on the hidden panel in place of `display:none`; both `[hidden]` companions are kept and changed together.
- `lastPlugin`/`plugin` parsing: boolean or null, anything else rejects the row (same all-or-nothing rule as the rest of `api/launch.ts`).

design: `launchplugin.ts` / `launchpluginchoice.ts` take `launchgroup.ts` / `launchgroupchoice.ts`'s shape (controller owning two nodes plus `place(tab)`, pure choice beside it); `rg "place\(tab"` found only the group row to match. Pick-to-switch goes through `onPickChange`, fired only when the effective pick id changes, owned by `launchresume.ts` (`pickedId`); the switch itself is owned by `launchplugin.ts`; `touched.plugin` by `launch.ts` like the other three.
design: `launch.ts` is 883 lines (size warning, file length) and was already past 500; the additions are ~35 lines of wiring, kept inline rather than split because the sibling split points (group, resume, plugin) are already taken.

doc-delta: `docs/features/launch/spec.md` web glob needs `web/src/features/launchplugin*.ts` (check-kb: both new files are owned by no feature). → delta: folded
doc-delta: any spec sentence saying the Resume picker is 220px, or that the past-sessions list has a 260px cap, is now wrong. → delta: folded

## Handoff

**Build status**: `npx tsc --noEmit` fails on test/fixture files only, and `npm run build` with it (it runs tsc first): `web/src/api/launch.test.ts` (PastSession literals need `plugin`), `web/src/features/launchpastlist.test.ts` (same), `web/src/features/launchrestore.test.ts` (Repo needs `lastPlugin`, Touched needs `plugin`; `repoRestore`/`Restore` expectations gain `plugin`), `web/src/sessions/testfixtures.ts` (makeSession needs `plugin: false`; write refused for web-impl). No non-test error. `vite build`, `make build`, Biome all exit 0.
**E2E smoke**: `npx playwright test e2e/plugin-launch.spec.ts` (built with `vite build` since tsc blocks `make web-build`) -> 15 failed, 4 passed. Every failure I read was `500 launch_failed: the Muster plugin is missing from the data directory`, i.e. daemon-impl's start-time write in `cmd/musterd/main.go` was not yet in the tree; E8's height and the hint tests could not seed, so they are unverified by the spec (the height was measured by hand as above). `cli-plugin.spec.ts` not run (daemon-side). Re-run after daemon-impl lands.
Also: `make check-kb` reports the two ownership problems above plus daemon-side ones (`internal/claudecode/plugin.go` unowned; `internal/cli/call.go:173` cites a missing ADR) — not mine.
Spec locator mismatches: none seen.

## Fix Attempt 1 (pre-review fix)

**Failures addressed**: render-tests bug 1 (`.resume-pane` absolute overlay swallowing New-tab clicks: R6, launch.spec.ts:82/:309/:367, past-sessions.spec.ts:60) and bug 2 (dialog height differing across tabs when `#launch-error` shows on New: R3@1440x900, R4, R8).
**Changes made**: `web/src/style.css`: `.form-stack` is a flex column and `.resume-pane` is `flex: 1` in flow (no `position:absolute`), so it takes the held height only while `.fields` is hidden and occupies nothing on New. `web/src/features/launchresume.ts`: the held `minHeight` is fields height plus `#launch-error`'s height when visible, and it is kept when returning to New (cleared only on `reset()`), so clearing the error on the tab switch moves nothing. `web/src/features/launch.ts`: passes `errorEl`.
**Sweep**: pane consumers (`rg resume-pane|form-stack`): only index.html, style.css, launchresume.ts; every Resume state (list, empty, fetch error, group slot) lives in the pane and fills the floor.
**Re-run**: `make render-test` -> 658 passed (was 647 passed, 10 failed), including R3/R4/R6/R8 and the four earlier-broken specs.
**Decisions**: a floor kept after returning to New can leave spare space under New's fields if the error was showing at the first Resume visit; chosen over a height jump (INV-4).

## Fix Attempt 2 (pre-review fix)

**Failures addressed**: e2e-validate bug: Resume with 33 rows made the dialog 684 px against New's 667.59 px (INV-4, REQ-16, REQ-17, E8).
**Cause**: the stack only had a `min-height`, so a long list grew it until the dialog's own 95% cap clamped it.
**Changes made**: `web/src/features/launchresume.ts`: `activate()` pins `.form-stack` `height` and `min-height` to New's fields height plus the visible `#launch-error`; `deactivate()` drops the `height` (New can grow again, the `min-height` floor stays); `reset()` clears both. `web/src/style.css`: `.resume-pane` gets `overflow: hidden`, so `#past-sessions` (`flex:1; min-height:0`, `minmax(0,1fr)` row) bounds `.past-list`, which scrolls inside itself.
**Paths covered**: short list, empty/filtered-to-none, fetch error and group slot all live in the bounded pane; New after Resume is unbounded again, so an error on New never clips. Consumers of `.form-stack`/`.resume-pane` (`rg`): index.html, style.css, launchresume.ts only.
**Re-run**: `npx playwright test e2e/plugin-launch.spec.ts` -> 19 passed (incl. E8); `make render-test` -> 659 passed (down to 520x480); launch + past-sessions specs 113 passed; tsc, build, lint, check-kb clean.
**Decisions**: none new; no deviations.

## Fix Attempt 1 (review cycle 1)

**Failures addressed**: correctness Major 1 / browser Major 1 (resume pick leaks to New), browser Minor 1 (error height), maintainability Minor 2, 3, 5.
**Changes made**:
- `features/launchplugin.ts`: the handle keeps two values, New's own (`set`, written by restores and the folder's `lastPlugin`, and by a user toggle while New shows) and Resume's (`setResume`, written by `onPickChange`, and by a user toggle while Resume shows). `place(tab)` renders the one for the tab showing; `reset` clears both. `features/launch.ts` routes `onPickChange` to `setResume`, restores to `set`, and `touched.plugin` is set only by a toggle on New.
- `features/launchresume.ts`: `activate` holds the fields height only (the error sits outside `.form-stack`, so counting it made the min-height floor include it); the unused `errorEl` element is dropped from `LaunchResumeElements` and `launch.ts`.
- `isNullableBoolean` moved to `protocol/decode.ts`, imported by `api/launch.ts`; `PluginTab` removed, `LaunchTab` used; `.group-slot` is one rule block.
**Paths measured (temporary Playwright probe, removed; folder lastPlugin false, newest past session ran with plugin)**: Resume default pick on (kept hint) -> New: off; toggle New on -> Resume, pick "off" session: off -> New: still on; New toggle off, Resume pick "on", toggle twice on Resume -> New: off. All passed. Daemon-down heights after a failed Launch: new-err 684, resume 667.59, resume-err 667.59, new-err2 667.59, stack 268.59 on both tabs throughout (the error is cleared on a tab switch, so its 22 px is never in the floor).
**Blast radius**: `rg` of `plugin.set(`/`initLaunchPlugin`/`errorEl` consumers: only launch.ts and launchresume.ts; no test files break.
**Decisions**: design: reused the `LaunchTab` and decode.ts guards (no new module); state owner for the switch value is `launchplugin.ts`.

## Fix Attempt 3 (review cycle 1)

**Decisions read**: note-append-separator (Option A, blank-line separator in `musterd session note -append`; daemon/CLI side, no dashboard markup or CSS touched by this wave, and the web renders the stored note as markdown unchanged).

**Failures addressed**: render-tests, 6 failures with one cause (R3@1440x900, R3 browse failed, R4, R8, R10@1440x900, daemon-down after Launch): New 22 px taller than Resume with `#launch-error` visible.
**Cause**: dca176f4 made `activate` hold the fields height only, so a browse error showing on New left Resume 22 px shorter (INV-4 break from Fix Attempt 1 reintroduced).
**Changes made**: `features/launchresume.ts` keeps `heldTotal` (fields height plus the visible `#launch-error` height at activation); `applyHold()` sets the stack `min-height` to `heldTotal` minus the error's current height, and `height` too while Resume shows. A `ResizeObserver` on `#launch-error` (guarded by `typeof`) re-applies it when an error appears or clears; `reset()` clears `heldTotal`. `features/launch.ts` passes `errorEl` again. `launchplugin.ts` (per-tab plugin value) is untouched.
**Sequences enumerated**: error on New -> Resume (error cleared, stack holds fields+error) -> New; Launch error appearing on Resume after a daemon-down failure (stack shrinks by the error) -> New; second error on New after returning (floor drops by the error); no error at any point (hold = fields); `reset()`.
**Re-run**: `npx tsc --noEmit`, `npm run -s lint`, `make web-build build` exit 0; `make render-test` -> 666 passed (3.3m).
**Decisions**: design: one owner for the held height, `launchresume.ts`; the observer reacts to the error element's size so no caller (`launch.ts` showError/clearError) has to remember to resync; no precedent for a ResizeObserver in this file, chosen over a new handle method. No deviations.

## Fix Attempt (review cycle 2)

**Failures addressed**: browser Minor 1 (Resume switch undone by New -> Resume trip); maintainability Minor 1 (`typeof ResizeObserver` guard).
**Changes made**: `features/launch.ts` keeps `appliedPickId`: `onPickChange` returns early when the pick is the session already applied, so re-activation (fetchList clears then re-selects the same default row, firing `onPickChange` again) no longer calls `plugin.setResume`. A null pick (loading) applies nothing and keeps the id; `resetForm` clears it, so a reopen starts fresh. `features/launchresume.ts` constructs the `ResizeObserver` unguarded like `focus.ts`/`notes.ts`.
**Paths**: Resume toggle -> New -> Resume, same pick: skipped, user value kept; Resume toggle -> different pick: id differs, `pluginForPick` replaces it; New toggle: `place`/`newChecked` path untouched; reopen: `appliedPickId = null` plus `plugin.reset()`; folder change: new directory gives different session ids, applies.
**Re-run**: tsc, lint, `make web-build build` exit 0; `make render-test` 667 passed; `npx playwright test e2e/plugin-launch.spec.ts` 21 passed. The exact manual browser repro (Space on the Resume switch, New, Resume) was not driven by hand; coverage is by reasoning and those suites.
**Decisions**: design: the guard sits in `launch.ts`'s handler, the owner of both the pick and the plugin handle; `launchplugin.ts` stays pick-agnostic. No deviations.
