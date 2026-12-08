# E2E Test Specs: Muster plugin harness

**Plan**: muster-plugin-harness
**Mode**: fix (attempt 1, review cycle 1)
**Pack**: kb: pack 42490 words (budget 30000) — over budget, kb WARN printed
**Verdict**: pass
**Tests created**: 28
**Live run**: 28/28 passing (fix attempt 1; attempt 2: 26/26; attempt 1 had E8 red, fixed by web-impl 4aaa483d). Authoring note: — every test asserts new behaviour; all 26 were run once against the pre-implementation build to check locators and every one failed on the assertion about the new behaviour (no regression pins exist)

## Tests

All rows are `collection-only`: the implementation does not exist. Beside that, `make web-build build` then `npm run e2e -- e2e/plugin-launch.spec.ts e2e/cli-plugin.spec.ts` against the old tree failed all 26 on the new-behaviour assertion (switch absent, `plugin` field absent, `-append`/`this`/`-plugin` unknown, `MUSTER_DATA_DIR` unset, `<data-dir>/plugin` missing, dialog 605 px on New vs 638 px on Resume). None passed, so none is a regression pin.

| File | Test Name (shortened) | Criterion, Requirement | What It Verifies | Live run |
|------|-----------|------------------------|------------------|----------|
| web/e2e/plugin-launch.spec.ts | launching with the switch on sends plugin true, starts claude with both plugin flags… leaving a plain session alone | E1, REQ-2, REQ-4, REQ-8, REQ-11 | Dialog switch on → request `plugin: true`, pane argv carries both flags into this daemon's `<data-dir>/plugin`, row `plugin` true, repo `lastPlugin` true, plugin files on disk, a plain neighbour's argv unchanged | collection-only |
| web/e2e/plugin-launch.spec.ts | launching with the switch left off sends plugin false, passes neither flag and records false | E1, REQ-3, REQ-4, REQ-8, REQ-11 | Off → `plugin: false`, no flag, row false, `lastPlugin` false | collection-only |
| web/e2e/plugin-launch.spec.ts | a folder's last plugin choice comes back on the next open and follows the latest launch | E3, REQ-8, REQ-10 | Launch on → reopen shows on; launch off → reopen shows off; each argv matches its own switch | collection-only |
| web/e2e/plugin-launch.spec.ts | choosing a Recent sets the switch to that folder's own last plugin choice | E3, REQ-8, REQ-10 | Two folders launched with true/false via the API; Recent clicks set the switch each way | collection-only |
| web/e2e/plugin-launch.spec.ts | until the repos answer the switch is off, and then it follows the folder's last choice | E3, REQ-10, standing case no-data | `GET /api/repos` held; off, then on after release | collection-only |
| web/e2e/plugin-launch.spec.ts | a switch the user turned on before the repos answered stays on when they arrive | E3, REQ-10, standing case no-data | Touched switch not overwritten by a folder whose choice is off | collection-only |
| web/e2e/plugin-launch.spec.ts | the switch keeps focus and its node through a real Space press and a render tick on both the New and the Resume tab | REQ-9, REQ-12 (beyond E*: focus round-trip rule) | Focus + Space, tagged node and `document.activeElement` survive a hook-driven render tick (> 1 s) on both tabs, twice | collection-only |
| web/e2e/plugin-launch.spec.ts | restart › restarting sessions starts the plugin session's claude with both flags again and the plain one's with neither | E2, REQ-6, INV-1, INV-2 | Restart dialog with two behind sessions (one plugin, one plain): new panes carry flags iff the row's `plugin`; `plugin` unchanged | collection-only |
| web/e2e/plugin-launch.spec.ts | an ended plugin session resumes with both flags again, also after a daemon restart, and an ended plain one with neither | REQ-5, INV-1, INV-2, standing case restart (beyond E*) | End both, `daemon.restart()`, plugin folder present, Resume from the ended cap passes flags iff `plugin` | collection-only |
| web/e2e/plugin-launch.spec.ts | the daemon writes the embedded plugin into its data dir on start and replaces a stale copy on the next start | REQ-1, D1, D2 (beyond E*) | Three files byte-equal to `internal/claudecode/plugin/`; daemon down, stale edit + extra file; restart rewrites and removes | collection-only |
| web/e2e/plugin-launch.spec.ts | a launch with the plugin on while the data dir's plugin folder is missing is refused with launch_failed… | edge case 1, D27 | 500 `launch_failed` naming the plugin, no row; plain launch still 201 | collection-only |
| web/e2e/plugin-launch.spec.ts | a launch whose plugin is not a boolean is refused 400 invalid_request and creates no row | REQ-11, protocol 400 | Exact error body `plugin must be a boolean`, no row | collection-only |
| web/e2e/plugin-launch.spec.ts | every Claude pane, session terminal and the global terminal carries MUSTER_DATA_DIR… with other sessions present | REQ-19, REQ-20, INV-3 | tmux session env of two Claude panes, a session terminal and the global terminal equals the data dir; shells carry no `MUSTER_SESSION` | collection-only |
| web/e2e/plugin-launch.spec.ts | daemon started inside another Muster's pane › the daemon ignores the inherited MUSTER_DATA_DIR… | REQ-22, edge case 5, D14 | Daemon started with a bogus `MUSTER_DATA_DIR` serves from its own dir; pane value is its own; tmux server's global env has none | collection-only |
| web/e2e/plugin-launch.spec.ts | picking a past session that ran in Muster sets the switch to what it ran with and shows the kept hint, even a known off against a folder on | E4, REQ-13, REQ-15 | Real transcript + Muster rows; known true and known false both show the kept hint | collection-only |
| web/e2e/plugin-launch.spec.ts | picking a past session that never ran in Muster takes the folder's last choice and shows the folder hint | E5, REQ-14 | Folder true; known-off pick then unknown pick → on + folder hint | collection-only |
| web/e2e/plugin-launch.spec.ts | a setting kept from a past session can be changed before Resume, and the changed value is sent, spawned and recorded for the folder | E4, REQ-7, REQ-8, REQ-11, D8 | Resume request `plugin: true`, `--resume` + both flags, new row true, `lastPlugin` true | collection-only |
| web/e2e/plugin-launch.spec.ts | a past session resumed from the list more than once takes the most recent row's plugin value | REQ-15, edge case 2 | Second row bound to the same Claude id with the other value wins in the dialog | collection-only |
| web/e2e/plugin-launch.spec.ts | with a past-sessions list longer than fits, switching New and Resume and filtering to no rows leave the launch dialog's height unchanged… | E8, INV-4, REQ-16, REQ-17 | 33-row list: height equal on New, Resume, filtered to none, cleared, New again; list scrolls inside itself; a filtered-away pick drops to the folder hint | collection-only |
| web/e2e/cli-plugin.spec.ts | musterd session list with MUSTER_DATA_DIR set to the daemon's data dir lists that daemon's sessions | E6, REQ-21, D13 | Client child process, HOME elsewhere, lists the two sessions' ids and titles | collection-only |
| web/e2e/cli-plugin.spec.ts | a MUSTER_DATA_DIR with no tokens.json exits 3 naming that directory, -data-dir overrides the variable… | REQ-21, edge case 4, D13 | Exit 3 names the directory; `-data-dir` wins; neither set reaches the default only | collection-only |
| web/e2e/cli-plugin.spec.ts | musterd typed into the global terminal reaches the daemon that started it through the pane's MUSTER_DATA_DIR | REQ-20, REQ-21, E6 | Real shell in a pane, scratch HOME, `musterd session list` prints the daemon's session | collection-only |
| web/e2e/cli-plugin.spec.ts | session note -append adds the text on a new line after the existing note… | E7, REQ-30, D22 | Open note panel shows existing then appended text; wire note exact; empty note set to the text alone; another session's note untouched | collection-only |
| web/e2e/cli-plugin.spec.ts | this names the session the command runs in… exits 2 naming the cause | REQ-25, REQ-26, D17, D18, edge case 6 | `this` with `MUSTER_SESSION` prints/sets that session only; unset or empty → exit 2 | collection-only |
| web/e2e/cli-plugin.spec.ts | session unread on a session that is not idle exits 1 with the daemon's message, off exits 0… | REQ-23, REQ-24, D15, D16, edge case 8 | Working session: `on` exit 1 with the message, flag stays false; `off` exit 0; idle accepts `on` | collection-only |
| web/e2e/cli-plugin.spec.ts | session launch -plugin starts claude with both plugin flags in the new and the -resume forms… | REQ-31, REQ-2, D23 | CLI launch new + `-resume` carry flags and row `plugin`; without `-plugin` neither | collection-only |

## Deleted Tests

None. No existing spec was rewritten or edited.

## Existing specs reviewed against `impact.md`

Read the candidates; none needs an edit.

- `launch.spec.ts`, `effort-launch.spec.ts`, `launch-defaults.spec.ts`, `permission-mode.spec.ts`, `added-dirs.spec.ts`, `past-sessions.spec.ts`: they read request-body fields individually (`grep -rn postDataJSON web/e2e/*.ts | grep -c "toEqual\|toStrictEqual"` → 0), so `plugin` joining the body breaks none; the switch is additive.
- `rail-menu.spec.ts` (`PUT …/unread` tests): every `unread: true` it sends is on a session driven to `idle` first, so `409 not_idle` does not reach it.
- Helpers (`resume.ts`, `session.ts`, `effort.ts`, `daemon.ts`): untouched; the new field is read through `helpers/plugin-launch.ts` types.

## Fixture Changes

New helper `web/e2e/helpers/plugin-launch.ts` (additive; no existing helper edited): switch and hint locators (pinned wording from the plan's Testable UI Elements), `launchViaApi` / `postLaunch` (a launch with `plugin`), `bindClaudeId`, `completeTurn`, `endAndWait`, argv oracles (`expectBothPluginFlags`, `expectNoPluginFlags`), `repoLastPlugin`, `dialogHeight`, `sameDir`, `tmuxGlobalEnv`, and `musterd()` / `musterdAt()` that run `bin/musterd` as a child with every `MUSTER_*` variable of the runner removed and HOME pointed away from the developer's. Payloads reuse the existing measured builders (`envelopedSessionStart`, `rawUserPromptSubmit`, `rawStop`, `postRunningVersion`); no wire shape is invented.

## Coverage

| Requirement | E2E Tests |
|-------------|-----------|
| REQ-1 | writes the embedded plugin…; launching with the switch on (files exist) |
| REQ-2, REQ-3 | launching with the switch on / left off; session launch -plugin |
| REQ-4 | launching with the switch on / left off; restart; ended resume |
| REQ-5 | an ended plugin session resumes… |
| REQ-6 | restarting sessions starts the plugin session's claude… |
| REQ-7 | a setting kept from a past session can be changed before Resume… |
| REQ-8 | launching on/off; folder's last choice; Recent; changed before Resume |
| REQ-9, REQ-12 | the switch keeps focus… (display itself is R1/R2) |
| REQ-10 | folder's last choice; Recent; the two no-data tests |
| REQ-11 | launching on/off; changed before Resume; non-boolean refused |
| REQ-13 | picking a past session that ran in Muster… |
| REQ-14 | picking a past session that never ran in Muster… |
| REQ-15 | picking a past session that ran in Muster…; resumed more than once |
| REQ-16, REQ-17 | with a past-sessions list longer than fits… (R3/R4 cover `empty`) |
| REQ-18 | none in E2E: render R5 |
| REQ-19, REQ-20 | every Claude pane, session terminal and the global terminal…; musterd typed into the global terminal |
| REQ-21 | session list with MUSTER_DATA_DIR; no tokens.json / -data-dir overrides; typed into the global terminal |
| REQ-22 | daemon started inside another Muster's pane |
| REQ-23, REQ-24 | session unread on a session that is not idle |
| REQ-25, REQ-26 | this names the session… |
| REQ-30 | session note -append |
| REQ-31 | session launch -plugin |
| REQ-27 to REQ-29, REQ-32, REQ-33, REQ-34 | none in E2E: Go (D19–D21, D24, D25) and Vitest (W2); no daemon-plus-UI journey falsifies them |
| E1 | launching with the switch on / left off |
| E2 | restarting sessions starts the plugin session's claude… |
| E3 | folder's last choice; Recent; both no-data tests |
| E4 | picking a past session that ran in Muster…; changed before Resume |
| E5 | picking a past session that never ran in Muster… |
| E6 | session list with MUSTER_DATA_DIR; musterd typed into the global terminal |
| E7 | session note -append |
| E8 | with a past-sessions list longer than fits… |

## Handoff

- **No harness-file change needed.** `playwright.config.ts`, `fixtures.ts`, `gatelock.ts` and `e2e-lint.sh` are untouched; `e2e-lint` is clean (rule 6 included) and Biome is clean.
- **Wording the plan does not pin, matched loosely; validate may repair if the build words it differently**: D18's message (`/not inside a Muster session/i`, from the criterion's own words), the kept and folder hints (apostrophe-tolerant regexes of the plan's text), the `launch_failed` message (`/plugin/i` only), `session list` columns (`id`, state, title, directory, tab-separated per `musterd help session list`).
- **Plan text as the oracle for flag and path names**: tests outside `internal/claudecode` name `--plugin-dir`, `--settings` and the `.claude-plugin/plugin.json` layout, taken from REQ-1/REQ-2 (V2 asks reviewers to check this; the argv oracle already names `--permission-mode` and `--effort` the same way).
- **Unmeasured, no probe needed**: nothing here posts a new wire shape; all hook and status payloads are the existing measured builders.
- **A defect the old build already shows (E8)**: the launch dialog is 605 px tall on New and 638 px on Resume (#130) — the red is the diagnosis, not a locator defect.
- **tmux oracle assumption**: REQ-19/20 are read with `tmux show-environment -t <target>` (session environment, set with `-e`), the oracle `tmuxShowEnv` already provides; the inherited-env case also reads the server's global environment with `show-environment -g`.
- **Possible overlap with render**: the Resume-tab hints and the one-height rule on `empty` are R2–R4; E4/E5/E8 here assert them only where a real transcript or a long list is needed.

## Notes

- The Resume seeding binds an ended Muster row to a Claude id with a measured enveloped `SessionStart`, then ends it; the listed `plugin` therefore comes from a real Muster row, never from a fixture shortcut.
- The restart journey uses `stubClaudeVersion: INSTALLED` and a status post reporting an older running version, as `claude-restart.spec.ts` does.
- `waitForNextClockSecond()` separates the two rows whose creation order decides the listed `plugin` (edge case 2) and the two folders whose recency orders the dialog's open.


## Validate attempt 1

Rebuilt with `make web-build build`, then `npm run e2e -- e2e/plugin-launch.spec.ts e2e/cli-plugin.spec.ts`. First run 21/26 (5 red); after the repairs below 25/26, the one red being the implementation bug below. This was the first run of the plugin argv, `MUSTER_DATA_DIR` in panes, restart/ended-resume and `409 not_idle` against a real tmux: all of those tests pass.

Live run, every Tests-table row above: `ran-green` except the E8 row, which is `ran-red` (see bug). Soaks (`make e2e-soak`, N=10): `cli-plugin.spec.ts` 70 passed (44.7s); `plugin-launch.spec.ts` with E8 excluded by `GREP='^(?!.*past-sessions list longer than fits)'` 180 passed (2.4m). `npx playwright test --list` after the last edit: Total 901 tests in 74 files, no error.

## Repairs

| # | Test | Symptom | Root cause in my spec | Fix | Assertion still covers |
|---|------|---------|-----------------------|-----|------------------------|
| 1 | launching with the switch on sends plugin true… (E1) | `no repo row for <browseRoot>` | The dialog opens on the folder of the last launch (the plain neighbour's scratch dir), not `daemon.browseRoot`, so the plugin launch's repo is the neighbour's | `repoLastPlugin` is asked about the launched session's own `directory` read from the wire state | REQ-8: the folder the plugin session ran in has `lastPlugin` true; unchanged strength |
| 2 | a MUSTER_DATA_DIR with no tokens.json exits 3… (REQ-21, D13) | `neither.stderr` contained `daemon.dataDir` | My client HOME was `<daemon.dataDir>/client-home`, so the default-dir path in the error contains the daemon's dir as a prefix | The neither-set case runs with a HOME in its own scratch dir; asserts stderr contains that HOME and not `daemon.dataDir` | REQ-21: with neither set the client reaches the default dir only, strictly stronger (also asserts the default path is named) |
| 3 | this names the session the command runs in… (D18) | stderr was `"this" needs a Muster session, but this command is not running inside one (MUSTER_SESSION is not set)`; my regex guessed `not inside a Muster session` | The plan pins D18 only as "a message saying the command is not inside a Muster session"; I guessed the exact words | `SESSION_ENV_ERROR` is now `/"this" needs a Muster session.*not running inside one \(MUSTER_SESSION is not set\)/` | REQ-26: exit 2 still asserted for unset and empty, and the cause (this needs a session, MUSTER_SESSION unset) is named. The empty case prints the same text. |
| 4 | picking a past session that ran in Muster… (E4) | folder hint not found right after opening Resume | The Resume list lands on its newest non-open entry as a default pick (pre-existing: `git show main:web/src/features/launchresume.ts` sets `selectedId = defaultSelection(...)`), so the kept hint shows at once; I assumed nothing picked | First assertions now state the default pick (switch checked, kept hint shown, folder hint hidden); then pick off row (unchecked, kept), then the on row again (checked, kept) | REQ-13 kept hint for a known on and a known off. Removed: the folder-hint-before-any-pick check, which the build cannot reach on this list (the no-pick state is reached by a filter dropping the pick, still asserted in the E8 test, and the folder hint for an unknown-plugin entry in the E5 test). |

No repaired assertion is an absence check. No assertion was deleted, skipped, or weakened, with the one declared exception in row 4: its folder-hint-before-any-pick check was dropped because the state it described does not exist in the built dashboard (a default pick exists), and the other tests named in that row hold the folder-hint behaviour. Row 4 also keeps the test's seed (folder choice off); the "known off against a folder on" case of its title is exercised in the E8 test (folder on) and the Resume-more-than-once test, not here. The reviewer may veto row 4.

## E2E Implementation Bugs

| Bug | Route | Plan reference | Expected (per plan) | Actual | Failing test |
|-----|-------|----------------|---------------------|--------|--------------|
| With a list longer than fits, the Resume tab makes the launch dialog taller than the New tab: 684 px against 667.59 px on New at 1280x720 (684 = 95% of the viewport, so the dialog's own cap clamps it). The list grows the stack instead of taking spare room and scrolling inside itself. `.form-stack` only gets a `min-height` (features/launchresume.ts) and `.past-list` is `overflow:auto` with no bounded parent, so nothing bounds the pane | `[web-impl]` | INV-4 (same height from "a list longer than fits"), REQ-16, REQ-17, E8 | Resume with 33 rows keeps New's 667.59 px height; the list scrolls inside itself | 684 px, stable for 15 s of polling; New is 667.59 px settled (checked after a 2 s settle) | with a past-sessions list longer than fits… (INV-4, REQ-16, REQ-17, E8) |

web-impl's own measurement used a short list (see its log), so the long-list state was never measured. The assertions after the first height check (list scrolls inside itself, filter to none, cleared, back on New) are unreached and unverified.

## Handoff

- Harness files: no change needed. All four repairs are in my specs.
- The first-measured items from the attempt prompt all pass live: plugin argv (both flags into this daemon's `<data-dir>/plugin`), `MUSTER_DATA_DIR` in Claude panes, session terminals and the global terminal, restart and ended-resume argv, the daemon ignoring an inherited `MUSTER_DATA_DIR`, and `409 not_idle`.
- Plan defect: D18's wording was unpinned beyond "not inside a Muster session"; the build says "not running inside one (MUSTER_SESSION is not set)". Not a defect in the build; the Go test pins only "not running inside".
- A repeat call for validate attempt 2 after web-impl fixes the height: re-run `plugin-launch.spec.ts -g "past-sessions list longer than fits"`, then soak the file whole.

## Test Run Output (attempt 1)

```
first run:  21 passed, 5 failed (E1 repo row, D13 stderr, D18 regex, E4 hint, E8 height)
after repair: 25 passed, 1 failed
  [chromium] › e2e/plugin-launch.spec.ts › with a past-sessions list longer than fits ... (E8)
    Resume with a long list: the dialog keeps its New height
    Expected: 667.59375   Received: 684
cli-plugin.spec.ts soak N=10: 70 passed (44.7s)
plugin-launch.spec.ts soak N=10 (E8 excluded): 180 passed (2.4m)
```


## Validate attempt 2

Rebuilt (`make web-build build`). E8 filtered run: 1 passed (5.7s), so every assertion after the first height check is now reached and green (list scrolls inside itself, filtered to none, cleared, back on New, Resume again). Both files whole: `26 passed (17.0s)`. `make e2e-soak SPEC=e2e/plugin-launch.spec.ts N=10`, E8 included: `190 passed (2.1m)`. `cli-plugin.spec.ts` was soaked in attempt 1 (70 passed) and is unchanged since. `npx playwright test --list`: Total 901 tests in 74 files, no error. All 26 Tests-table rows are now `ran-green`; the E8 row is `ran-green` (was `ran-red`).

**Fix Attempt sections read**: web-implementation.md Fix Attempt 1 (error-display height held across tabs; layout, covered by render R3/R4/R8) and Fix Attempt 2 (Resume pane bounded to New's height; layout). daemon-implementation.md Fix Attempt 1 (a citation fix). None adds user-facing journey behaviour that lacks a test: no new control, message or state, only layout and an ADR cite. No spec edit this attempt.

**Folder-hint-before-any-pick (attempt 1 Repairs row 4)**: that state does not exist in the build (the Resume list defaults to its newest non-open entry, pre-existing), so the check cannot be restored. The state it described, a folder hint with no pick holding a known value, is covered by: E8 test (`web/e2e/plugin-launch.spec.ts` lines 907-908: after the filter hides the picked row, `folderHint` visible and `keptHint` hidden) and the E5 test (lines 788-790: an unknown-plugin pick shows `folderHint`, not `keptHint`).

No repair this attempt; no assertion was deleted, skipped, or weakened.

## Handoff (attempt 2)

None. The attempt 1 implementation bug is closed; harness files untouched.

## Test Run Output (attempt 2)

```
E8 filtered:   1 passed (5.7s)
both files:    26 passed (17.0s)
plugin-launch soak N=10: 190 passed (2.1m)
--list: Total 901 tests in 74 files
```


## Fix Attempt 1 (review cycle 1)

**Decisions read**: note-append-separator (Option A, blank-line separator).
**Fix Attempt sections read**: web-implementation.md Fix Attempt 1 (per-tab plugin value: a Resume pick no longer writes New's switch; a toggle on New is New's own) and Fix Attempt 3 (held height; layout, render-tier); daemon-implementation.md Fix Attempt 1 (`-append` help text "after a blank line"; blank-line separator).

**Issues fixed**: correctness Minor 1 `[e2e-specs]`: the E4 test was retitled to "...shows the kept hint, for a known on and a known off (REQ-13, REQ-15, E4)"; body unchanged (it seeds the folder off and asserts a known on and a known off). The known-off-against-folder-on case stays in the E5 test and the E8 test.

**Tests added (coverage task)**

| File | Test Name (shortened) | Criterion, Requirement | What It Verifies | Live run |
|------|-----------|------------------------|------------------|----------|
| web/e2e/plugin-launch.spec.ts | a Resume visit leaves the New tab's switch alone: ... New then Resume then New launches with plugin false and neither flag | E3, E4, REQ-10, REQ-13 (review browser Major 1) | Folder choice off, Resume default pick ran with the plugin: New off + New hint, Resume on + kept hint, back on New off + New hint; Launch posts `plugin: false` (no `resumeSessionId`), pane argv has neither flag, row `plugin` false | ran-green: `28 passed (19.3s)` with the file; soak below |
| web/e2e/plugin-launch.spec.ts | a switch turned on on the New tab survives a Resume visit and a pick of a past session that ran without the plugin, and is what New launches with | E3, E4, REQ-10, REQ-13 | New toggled on by click, Resume, pick the off session (switch off, kept hint), back on New: still on + New hint; Launch posts `plugin: true`, argv has both flags into this daemon's `<data-dir>/plugin`, row `plugin` true | ran-green |

**E7 strengthened** (`web/e2e/cli-plugin.spec.ts`, title now "...adds the text after the existing note separated by a blank line..."): the wire note is asserted `"E7 existing note\n\nE7 appended line"` (was `\n`), and the open note panel must render the two as separate `<p>` paragraphs, each `toHaveText` exactly its own text, so a single-newline join (one `<p>`) fails both the wire and the panel check. The panel's `\s+` text check stays.

**Red proof** (throwaway edit of `web/src/features/launch.ts`, `onPickChange` routed to `plugin.set(choice.checked)` as the leak did, rebuilt, restored byte-for-byte after; `git diff --stat -- web/src` empty): both new tests failed (`toBeChecked` Expected checked / Received unchecked on the first; `toBeVisible` on the second), so each is falsified by the New/Resume value mix-up. They fail earlier than the final launch assertions under that particular break; the launch-body assertions (`plugin` false/true, argv) are what a leak into New's value would reach. No separate red run was made for the E7 blank-line assertion: its wire value is an exact string and `\n` != `\n\n`.

**Runs**: `make web-build build`; `npx playwright test --list` Total 903 tests in 74 files; `npm run e2e -- e2e/plugin-launch.spec.ts e2e/cli-plugin.spec.ts`: 28 passed (19.3s). Soaks: `make e2e-soak SPEC=e2e/plugin-launch.spec.ts N=10`: 210 passed (2.2m); `make e2e-soak SPEC=e2e/cli-plugin.spec.ts N=10`: 70 passed (41.9s).

No assertion was deleted, skipped, or weakened. Handoff: None.
