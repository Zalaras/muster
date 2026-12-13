# Fake-DOM triage, group C (16 files)

Read-only triage. Census flags taken from `sh web/scripts/unit-lint.sh --census` (2026-12-13, main @ 65a700f7).
Test count: each `it`/`test` is one entry; an `it.each` table is one entry with its row count.

Buckets: **a** delete (already asserted by a render/E2E test, or by a pure unit test where noted) ·
**b** move to render · **c** extract logic · **d** fine as is.

## Per-file verdicts

| File | Flagged lines | Verdict |
|---|---|---|
| `src/dom.test.ts` | 10, 42 | **False positive.** `checkRadioValue`/`isShown`/`lowestShownBottom` are pure helpers over 2–3 properties; the stand-in is the helper's whole input. |
| `src/features/diff.test.ts` | 30 | **False positive.** `document` stub carries `hidden` + `visibilitychange` for a polling timer; asserts only `fetchDiffSummary` calls. |
| `src/features/notify.test.ts` | 94, 103, 111 | **Mostly false positive.** `document`/`window` stubs are browser-API seams (visibility, `hasFocus`, `dialog:modal`, `Notification`, `AudioContext`); line 111 is a mocked builder's return value nothing reads. One real sub-case the census does *not* flag: the `--notify-top` describe hand-builds layout anchors (`getClientRects`/`getBoundingClientRect`) through a mocked `requireElement` (lines 9–13, 36–50). |
| `src/features/readerscroll.test.ts` | 19 | **False positive.** Fake body is `scrollTop` + listener registry; the controller is a scroll-restore/debounce state machine. |
| `src/features/theme.test.ts` | 37, 42 | **False positive.** `document.documentElement.dataset` is a write sink; the claim is `themeChanged` emit de-duplication. |
| `src/features/updaterestart.test.ts` | 171 | **False positive.** `location.reload` spy ordering vs a storage write — a navigation side effect, not DOM. |
| `src/render/actionerror.test.ts` | 15 | **Real.** Asserts `textContent`/`hidden` of `#action-error`. |
| `src/render/banner.test.ts` | 20 | **Real.** Asserts `hidden`/`textContent`/`.neutral` of `#banner`. |
| `src/render/context.test.ts` | 15 | **Real.** Asserts `className`/`textContent` of the context row. |
| `src/render/effortstrip.test.ts` | 32, 45 | **Real.** Fake node tree + stubbed `document.createElement`. |
| `src/render/focusview.test.ts` | 10 | **Real.** `hidden`/`textContent` of `#main-empty`, main slot, `#sizenote`. |
| `src/render/issue.test.ts` | 12 | **Real** (trivial). `.disabled` of the Issue button. |
| `src/render/launch.test.ts` | 13, 17 | **Real.** Footer readouts and the launch button face. |
| `src/render/launchpast.test.ts` | 11 | **Real.** Resume-tab list head text. |
| `src/shortcuts.test.ts` | 25 | **False positive, sanctioned.** Plain record cast to `KeyboardEvent` for the pure `matchShortcut`; kb:adr/shortcuts-match-event-code-in-pure-module names this unit test as the deliberate cover for the Playwright gap. |
| `src/ws.test.ts` | 31 | **False positive.** `location` stub `{protocol, host}` feeds the pure URL builder `wsUrl`. |

## Per-test table — real cases

### `src/render/actionerror.test.ts` (4: a3 b1)

| Test | Bucket | Evidence / target |
|---|---|---|
| writes the envelope's message and un-hides the alert (:19) | a | `e2e/effort-header.spec.ts:632-633` — `await expect(page.locator("#action-error")).toBeVisible(); … toHaveText("Could not reach musterd.")` |
| clears the alert when a subsequent action succeeds (:28) | a | `e2e/groups-select.spec.ts:479` visible after a partial failure, then `:489` `await expect(actionError(page)).toBeHidden();` after a complete batch |
| a later failure replaces an earlier one (:38) | b | No render/E2E has two failures in a row. `render/actions.spec.ts`, fixture `three-states` (or `stop-resume-pair`): two `dashboard.allowWrite` answers carrying distinct error messages, assert `#action-error` `toHaveText(<second>)` exactly. (The default 404 body is always "no daemon in a render test", so the answers must be named.) |
| starts hidden with no message (:48) | a | `e2e/groups-select.spec.ts:209` — `await expect(actionError(page)).toBeHidden();` before any action |

### `src/render/banner.test.ts` (5: a3 b2)

| Test | Bucket | Evidence / target |
|---|---|---|
| unhides when visible (:24) | a | `e2e/resilience.spec.ts:47` `await expect(banner).toBeVisible({ timeout: 15_000 });`; also `render/notes-places.spec.ts:456` `await expect(page.locator("#banner")).toBeVisible();` |
| hides when not visible (:31) | a | `e2e/resilience.spec.ts:94` `await expect(banner).toBeHidden({ timeout: 15_000 });` |
| writes the given text verbatim (:43) | a | `e2e/update.spec.ts:425` `await expect(banner).toHaveText(\`Updated to v${NEW_VERSION}.\`);` and `e2e/resilience.spec.ts:48` `toHaveText(/musterd unreachable/i)` |
| adds `.neutral` when neutral (:55) | b | Nothing asserts the class. The confirmation needs the post-reload handoff in sessionStorage, which no recorded fixture holds, so render can't reach it: **no recorded scenario has that state.** Cheapest: add `toHaveClass(/\bneutral\b/)` beside `e2e/update.spec.ts:425`. |
| removes `.neutral` when not neutral (:61) | b | `render/connection.spec.ts`, fixture `empty`, the ws-close route `render/notes-places.spec.ts:448-457` uses: assert `#banner` `not.toHaveClass(/neutral/)`. The neutral→alarm *transition* has no scenario; the steady alarm state is enough. |

### `src/render/context.test.ts` (6: a6)

| Test | Bucket | Evidence |
|---|---|---|
| 'ctx unknown' + `r3 unk` (:23) | a | `render/rail.spec.ts:1017` `await expect(card.locator(".r3.unk")).toContainText("unknown");`; `render/focus.spec.ts:834` `await expect(card.getByText(/ctx\s+unknown/i)).toBeVisible();` |
| same shape for tile `ctxinfo` (:30) | a | `e2e/gauges.spec.ts:500` (loop over rail row and tile `.ctxinfo`) `await expect(el).toContainText(/ctx\s+unknown/i);` |
| compaction counter while unknown (:37) | a | `e2e/sessions.spec.ts:451` `await expect(card.getByText(/ctx\s+unknown\s+⟳1\b/)).toBeVisible();` |
| no suffix at 0 (:44) | a | `e2e/gauges.spec.ts:301-302` `ctx unknown` visible and `await expect(card.getByText(/⟳/)).toHaveCount(0);` |
| stale `unk`/text reset on re-render (:50) | a | `e2e/gauges.spec.ts:500-501` after /clear from a ⟳1 row: `ctx unknown`, `not.toContainText("⟳")`. Gap: no test catches `r3 unk unk` accumulation (the `.r3.unk` locator still matches); not worth a test. |
| mixed null/non-null treated as unknown (:59) | a | Pure tier already: `src/sessions/context.test.ts:38` "is unknown (defensive, protocol INV-2) when usedPct is null but totalInputTokens is populated". The wire never carries it, so no fixture can. |

### `src/render/effortstrip.test.ts` (5 entries, one `.each` ×2: a2 c3)

| Test | Bucket | Evidence / target |
|---|---|---|
| hides and writes nothing for no parts (:62) | a | `render/focus.spec.ts:118` `await expect(effortStrip(page)).toHaveCount(0);` (fixture `effort-header`, session `effort-no-post`) |
| shows the sentence, bold runs as `<b>` (:69) | a | `render/focus.spec.ts:123-124` `await expect.poll(() => stripSentence(page)).toBe(clamped("max", "Opus 4.5", "high")); await expect(effortStrip(page).locator("b")).toHaveText(["max", "high"]);` |
| no rewrite while unchanged (:77) | c | `effortStripSignature` equal for equal parts. (`e2e/effort-header.spec.ts:335/351` proves Dismiss keeps its node across a tick, but Dismiss sits outside `.sentence`, so that test doesn't check this.) |
| `.each` ×2 rewrites on another text / bold flag (:87) | c | `effortStripSignature` differs (table stays, rows unchanged). |
| re-show after hide without rewrite (:97) | c | Same signature before and after; the hide path leaves `dataset.signature` alone (one-line, read in review). |

### `src/render/focusview.test.ts` (8: a6 b2)

| Test | Bucket | Evidence / target |
|---|---|---|
| empty state shown with no sessions (:18) | a | `render/shortcuts.spec.ts:252` `await expect(page.locator("#main-empty")).toBeVisible();` (fixture `empty`); `render/rail.spec.ts:809` `toContainText("No sessions yet")` |
| empty state hidden when sessions exist (:24) | b | No render/E2E test asserts it hidden. `render/focus.spec.ts`, fixture `three-states`: `#main-empty` `toBeHidden()`. |
| `setMainSlotHidden` true (:32) | a | Tautology: it tests `el.hidden = x` and makes no display claim. The slot's visibility per surface is what render/diff.spec.ts and render/focus.spec.ts already show. Delete. |
| `setMainSlotHidden` false (:38) | a | As above. |
| sizenote hidden for null geometry (:47) | a | `render/diff.spec.ts:139` and `:150` `await expect(page.locator("#sizenote")).toBeHidden();` |
| exact sizenote text (:54) | a | `e2e/plain-shell.spec.ts:692` `getByText(/one live client/i)).toBeVisible()`; `e2e/diff.spec.ts:151-157` parses `<cols>×<rows>` and matches tmux. Partial: the tail "geometry owned by this pane" isn't asserted verbatim (could extend `:692`). |
| reserving null geometry holds one NBSP (:61) | b | **No recorded scenario has that state.** It lasts only between a terminal mounting and its first `refit()`. What it guards is the size row's height, and `render/diff.spec.ts:144` (row height equal across surfaces) is the nearest check. Recommend delete, or a render check on `#sizerow` height in fixture `shell-idle` if one can catch the frame. |
| re-shows once geometry arrives (:68) | a | `render/diff.spec.ts:239-240` after switching back to a terminal, `await expect(page.locator("#sizerow")).toBeVisible(); await expect(note).toBeVisible();` |

### `src/render/issue.test.ts` (2: a2)

| Test | Bucket | Evidence |
|---|---|---|
| enables when connected (:15) | a | `e2e/issue-capture.spec.ts:485` `await expect(issueButton(page)).toBeEnabled();` |
| disables when not connected (:22) | a | `e2e/issue-capture.spec.ts:481` `await expect(issueButton(page)).toBeDisabled();` |

→ The whole file goes.

### `src/render/launch.test.ts` (11: a8 c3)

Render can't reach the footer states: the harness 404s `/api/browse` (render/launch.spec.ts header, lines 7-15), so no recorded scenario has a listed path. Hence c, not b.

| Test | Bucket | Evidence / target |
|---|---|---|
| footer: em dash, branch hidden for null path (:21) | c | `launchFooterView(null, null)` → `{path: "—", branch: null}` |
| footer: path, no branch clause (:30) | c | `launchFooterView(p, null)` → branch `null` |
| footer: path + ' · <branch>' (:39) | a | `e2e/launch.spec.ts:341-342` `await expect(launchTargetBranch(dialog)).toBeVisible(); expect(await launchTargetBranch(dialog).innerText()).toBe(\` · ${branch}\`);` |
| footer: re-render back to nothing (:48) | c | Pure function, so there's no stale state left to test. Delete once the function is extracted. |
| resume footer: dash + suffix hidden for null/null (:60) | a | `e2e/past-sessions.spec.ts:331` `await expect(launchTarget(dialog)).toHaveText("Resume —");` |
| resume footer: title + ' in <dir>' (:69) | a | `e2e/past-sessions.spec.ts:140-142` `toHaveText(\`Resume Fix e2e flake in shell.spec in ${dir.path}\`)` |
| resume footer: dash when title null, dir present (:83) | a | `e2e/past-sessions.spec.ts:331` (a directory is chosen at `:324`, nothing selected) `toHaveText("Resume —")` |
| resume footer: re-render back to nothing (:92) | a | `e2e/past-sessions.spec.ts:310` (filter deselects a listed list) `toHaveText("Resume —")` |
| button face: calm (:104) | a | `render/launch.spec.ts:375-376` `toHaveText("Launch"); … not.toHaveClass(/key-danger/);` |
| button face: danger (:111) | a | `render/launch.spec.ts:383-384` `toHaveText("Launch without checks"); … toHaveClass(/key-danger/);` |
| button face: danger → calm (:118) | a | `e2e/past-sessions.spec.ts:219-223` `Resume without checks`/`key-danger`, then `toHaveText("Resume"); … not.toHaveClass(/key-danger/);` (also `render/launch.spec.ts:388-389`) |

### `src/render/launchpast.test.ts` (4: a1 c3)

Render can't reach a listed head: the harness 404s `/api/past-sessions` (render/past-sessions.spec.ts:8-12).

| Test | Bucket | Evidence / target |
|---|---|---|
| omits count while unknown (:15) | c | `pastHeadText("muster", null)` |
| includes zero count (:21) | c | `pastHeadText("muster", 0)` |
| includes a positive count (:27) | a | `e2e/past-sessions.spec.ts:88` `new RegExp(\`^Claude sessions in ${basename(dir.path)}\\s*·\\s*3$\`)` (also `:542` for 1) |
| re-render known → unknown (:33) | c | Pure function, so there's no stale state left to test. Delete once the function is extracted. |

### `src/features/notify.test.ts` (22 entries: a2 c3 d17)

| Test(s) | Bucket | Evidence / target |
|---|---|---|
| browser channel: 9 entries (:144–:236, incl. `.each` ×2 silent, `.each` ×2 click) | d | Browser-API seams (`Notification`, `window.focus`); no DOM claim. |
| presence: 3 entries (:240–:267) | d | Visibility/focus seam, asserting `putPresence` calls. |
| modal clock: 4 entries (:283–:347) | d | Clock logic. `dialog:modal` is a boolean probe. |
| `--notify-top` floor with no anchor (:357) | c | `notifyStackTop(0)` → `"52px"` |
| follows lowest bottom + 8 (:363) | a | `render/notifications.spec.ts:417-418` card `y >= mainhead/strip bottom`, `:437` card `y >= #tile-bar` bottom |
| ignores a not-laid-out anchor (:378) | a | Pure tier already: `src/dom.test.ts:61` "returns the lowest bottom among shown elements, ignoring hidden ones" (plus `isShown` `.each` at `:46`). |
| never under the floor (:386) | c | `notifyStackTop(10)` → `"52px"` |
| writes only on change (:393) | d | Controller's own write cache; the only "DOM" is a mocked `style.setProperty` spy. |
| rounds a fractional bottom (:405) | c | `notifyStackTop(77.6)` → `"86px"` |

## Per-file counts

| File | a | b | c | d | total |
|---|---|---|---|---|---|
| render/actionerror.test.ts | 3 | 1 | 0 | 0 | 4 |
| render/banner.test.ts | 3 | 2 | 0 | 0 | 5 |
| render/context.test.ts | 6 | 0 | 0 | 0 | 6 |
| render/effortstrip.test.ts | 2 | 0 | 3 | 0 | 5 |
| render/focusview.test.ts | 6 | 2 | 0 | 0 | 8 |
| render/issue.test.ts | 2 | 0 | 0 | 0 | 2 |
| render/launch.test.ts | 8 | 0 | 3 | 0 | 11 |
| render/launchpast.test.ts | 1 | 0 | 3 | 0 | 4 |
| features/notify.test.ts | 2 | 0 | 3 | 17 | 22 |
| dom.test.ts | – | – | – | 8 | 8 |
| features/diff.test.ts | – | – | – | 5 | 5 |
| features/readerscroll.test.ts | – | – | – | 8 | 8 |
| features/theme.test.ts | – | – | – | 4 | 4 |
| features/updaterestart.test.ts | – | – | – | 27 | 27 |
| shortcuts.test.ts | – | – | – | 22 | 22 |
| ws.test.ts | – | – | – | 38 | 38 |

Once a/b/c are done, `actionerror`, `banner`, `context`, `focusview`, `issue`, `launchpast` and `launch` test files are deleted outright. Their (c) tests move to the new pure modules' tests.

## Extractions (c), by source file

| Source | Pure function | Replaces | Effort |
|---|---|---|---|
| `src/render/effortstrip.ts` | `effortStripSignature(parts: readonly EffortStripPart[]): string`: the existing private `stripSignature`, moved to `src/sessions/effort.ts` beside `EffortStripPart` and exported. `renderEffortStrip` keeps the `dataset` compare. | effortstrip :77, :87 (×2), :97 | S |
| `src/render/launch.ts` | `launchFooterView(path: string \| null, branch: string \| null): { path: string; branch: string \| null }`. It returns `"—"` for no path and `" · <b>"` or `null` for the branch. Put it in a pure `features/launch*.ts` sibling (e.g. inline in `launchcrumbs.ts`) or keep it exported from render/launch.ts. Do the same for `resumeFooterView(title, dir)` for symmetry (its tests are already E2E-covered). | launch :21, :30, :48 | S |
| `src/render/launchpast.ts` | `pastHeadText(dirName: string, count: number \| null): string` | launchpast :15, :21, :33 | S |
| `src/features/notify.ts` | `notifyStackTop(lowestBottom: number): string` = `` `${Math.round(Math.max(STACK_TOP_FLOOR, lowestBottom + STACK_GAP))}px` ``. `placeStack` keeps the change cache. | notify :357, :386, :405 | S |

## Missing fixture scenarios

- None needed for the (b) items that have a home: `three-states` (main-empty hidden; action-error replace with two named `allowWrite` answers) and `empty` + ws close (alarm banner not neutral).
- **No recorded state:** the post-update **neutral** confirmation banner (needs the reload handoff; assert it in `e2e/update.spec.ts:425` instead), and the sizenote **reserving NBSP** (a transient between mount and first fit).
- The harness serves neither `/api/browse` nor `/api/past-sessions`, so render can't show the launch footer with a listed path or the Resume head with a count. That's why those went to (c). A recording of those two GETs (like the reader's) would open them to render.

## Lint-pattern fix for the false positives

The false positives fall into three groups:

1. **`location` is not DOM** (ws.test.ts, updaterestart.test.ts). Drop `location` from `DOM_GLOBALS`.
2. **A cast of a plain record to a type the code only reads 1–6 fields from** (dom.test.ts, readerscroll.test.ts, shortcuts.test.ts). The fix belongs in the source, not the regex. Narrow the parameter types and the casts disappear:
   - `checkRadioValue(radios: Iterable<{ value: string; checked: boolean }>, …)`
   - `isShown`/`lowestShownBottom(el: Pick<HTMLElement, "hidden" | "getClientRects" | "getBoundingClientRect">)`
   - `initReaderScroll(body: Pick<HTMLElement, "scrollTop" | "addEventListener" | "removeEventListener">, …)`
   - `matchShortcut(e: Pick<KeyboardEvent, "code" | "key" | "metaKey" | "altKey" | "shiftKey" | "ctrlKey">)`
   
   With that done, `as unknown as <DOM type>` stays a good signal.
3. **A `document`/`window` stub used as a browser-API seam** (diff.test.ts, notify.test.ts, theme.test.ts). Either:
   - inject the seam (`deps.visibility: { hidden(): boolean; onChange(fn): void }`, `deps.root: { dataset: DOMStringMap }`, `deps.modalOpen(): boolean`), so the global stub goes; or
   - let the lint skip a stub whose object holds no DOM-construction member: flag `stubGlobal("document", …)` only when the stub's literal includes `createElement|createTextNode|querySelectorAll|getElementById|cloneNode`. That keeps effortstrip.test.ts:45 flagged and clears diff and theme. notify's `querySelector` is a `dialog:modal` probe, so inject it.

   Also allow an explicit escape hatch (`// unit-lint: seam <why>` on the line) for the rest.

**False negative to note:** the census misses stand-ins that come back from a `vi.mock` factory, e.g. notify.test.ts:9-13 returns fake layout anchors through a mocked `requireElement`. Adding `requireElement:` inside `vi.mock(` to the pattern would catch it.
