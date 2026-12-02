# Maintainability review: notifications

**Plan**: notifications
**Verdict**: approved
**Cycle**: 2
**Pack**: kb: pack 22081 words (budget 30000)
**Scope**: delta, 17 files from `git diff 6e6b521b..HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (fix commits 99877fd7 daemon, 7f1acc79 web; b76ff226 comment pass)

## Delta

| Prior issue | Fix commit | Verified how |
|-------------|------------|--------------|
| Major 1: `notifyprefs.ts` `field<T>` copies `prefs.ts` `parsePrefsField<T>` | 7f1acc79 | One implementation is left. `rg -n "=== undefined \? fallback\|parsePrefsField\|function field<" web/src` finds only `web/src/protocol/decode.ts:73` (`parseDefaulted`). Both parsers call it: `prefs.ts:119-150` (7 fields) and `notifyprefs.ts:77-81` (5 fields). It sits in `decode.ts`, the shared-primitives home that the `prefs.ts` header names. **Fixed.** |
| Major 2: `render/` builders import `features/` | 7f1acc79 | `rg -n 'from "\.\./features/' web/src/render --glob '!*.test.ts'` returns nothing. Each render contract is now declared in `render/`: `NoticeCardView` (`render/notifycards.ts:1`, stripe precomputed, handlers take an id), `PermissionView` (`render/notifysettings.ts:12`) and `SETTINGS_TABS`/`SettingsTab`/`isSettingsTab` (`render/settings.ts:13-18`). The controller supplies `stripe: stripeToken(card.event)` (`features/notify.ts:129`). `features/notifycopy.ts:2` imports `PermissionView` from render, the same direction as `features/updateview.ts` → `render/update.ts`. **Fixed.** |
| Major 3: `notifybrowser.go` subprocesses have no run seam | 99877fd7 | `browserFinder{run func(ctx, name string, args ...string) ([]byte, error)}`. `newBrowserFinder()` sets `runBrowserCommand` (`notifybrowser.go:19-25`) and `notify.go:101` wires `newBrowserFinder().identify`. The seam's signature and constructor-default shape match `internal/locate/spotlight.go:18-30` (`run` field, `NewSpotlightFinder` sets `runMdfind`). A test now uses it: `notifybrowser_test.go:64` `&browserFinder{run: fakeBrowserRun(...)}`. The issue's third requirement, a `design:` line stating the module's place, is still missing. That gap is filed as Minor 1 under question 7, because the seam itself is in. **Fixed (seam); design: line open, Minor 1.** |

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/server/notify.go | notifydecide.go (`eventOf`), Start scan in same file | no Fix Attempt entry for `settleLocked`/`browserFor` | none | pass (notes 2, 5) |
| internal/server/notifybrowser.go | internal/locate/spotlight.go | no (`browserFinder`) | none | Minor 1 |
| internal/server/notifyhttp.go | prefs.go | n/a (handler now decode/delegate/encode) | none | pass |
| internal/server/notifyprefs.go | notifydecide.go constants | no (`notifyEventPref`) | none | Minor 1 |
| web/src/features/notify.ts | notes.ts (`visible`, `slotBounds`), actions.ts, groupsselect.ts, diff.ts, groups.ts | yes (stack placement, chime, sub-controller) | none (209 lines) | Minor 2, notes 1, 3, 4 |
| web/src/features/notifycopy.ts | updateview.ts | yes | none | pass |
| web/src/features/notifysettings.ts | groupsselect.ts | yes (sub-controller of notify.ts) | none | pass |
| web/src/features/settingstab.ts | diff.ts, storage.ts; `rg "^export \{.*\} from" web/src` | no reason for the re-export | none | Minor 3 |
| web/src/main.ts | (root) | n/a (registration removed) | none | pass |
| web/src/protocol/decode.ts | prefs.ts header | yes (Fix Attempt 2) | none | pass |
| web/src/protocol/notify.ts | notifyprefs.ts | n/a (derived lists) | none | pass |
| web/src/protocol/notifyprefs.ts | prefs.ts, decode.ts | yes | none | pass |
| web/src/protocol/prefs.ts | decode.ts | n/a | none | pass |
| web/src/render/notifycards.ts | render/update.ts | yes | none | pass |
| web/src/render/notifysettings.ts | render/update.ts | yes | none | pass |
| web/src/render/settings.ts | render/update.ts | yes | none | pass |
| web/src/style.css | `.fields select`, `.seg-track` | yes (z-index layering comment) | none | pass |

## Issues

### Critical

None.

### Major

None.

### Minor

1. **[daemon-impl]** The daemon fix wave (99877fd7) added two types and left no record in `plans/notifications/daemon-implementation.md`. That file has no `## Fix Attempt` section; its last entries are the original Decisions and Handoff. The two types are `browserFinder` (`internal/server/notifybrowser.go:19`) and `notifyEventPref`/`notifyEventPrefs` (`internal/server/notifyprefs.go:53-67`). Conventions § Design asks for a `design:` line for each new type, module or seam ("the shape chosen, why, and what it reused or matched"). Maintainability cycle-1 Major 3 also asked for the module's place (`internal/server` or an adapter package beside `locate`) to be stated. A fix must make Decisions carry these `design:` lines:
   - `browserFinder`: the sibling it matches (`locate.SpotlightFinder`) and why it lives in `internal/server`.
   - The event-pref table: why it is the single owner of the event-name-to-field mapping.

   id: internal/server/notifybrowser.go:browserFinder:no design line | confidence: 75

2. **[web-impl]** `web/src/features/notify.ts:66-68` `isShown(el)` is a second copy of `web/src/features/notes.ts:39-41` `visible(el)`:
   ```
   web/src/features/notes.ts:39:function visible(el: HTMLElement): boolean {
   web/src/features/notes.ts:40:  return !el.hidden && el.getClientRects().length > 0;
   web/src/features/notify.ts:66:function isShown(el: HTMLElement): boolean {
   web/src/features/notify.ts:67:  return el.getClientRects().length > 0;
   ```
   `placeStack` (`notify.ts:106-115`) repeats the loop of the precedent its own `design:` line names, `notes.ts:slotBounds` (`notes.ts:80-89`). Both loops take "the lowest visible bottom edge among the view-header elements" from their own hand-kept anchor list: notes uses `mainheadEl, effortStripEl`; notify uses `STACK_ANCHORS`, which adds `#banner`, `#action-error` and `#density-toolbar`. This touches § Design "Reuse before add" and "One owner per concept". If a new strip is added under the Focus header, both lists must change. This is a Minor and not a Major because the copied helper is a one-line idiom (`getClientRects().length` also appears inline at `notes.ts:81` and `render/cardtip.ts:49`) and the two anchor lists serve different areas. A fix must leave one "is this element laid out" helper that both controllers use. The fix should also either share the "bottom of the view header" measurement or state in `design:` why the two lists are kept apart.
   id: web/src/features/notify.ts:isShown:copies notes.ts visible | confidence: 60

3. **[web-impl]** `web/src/features/settingstab.ts:4` `export { isSettingsTab, SETTINGS_TABS, type SettingsTab } from "../render/settings"` is the only re-export in `web/src`. `rg -n "^export \{.*\} from|^export \* from" web/src --glob '!*.test.ts'` returns this one line. No module imports these three names through it. `features/settings.ts:10` takes only `readSettingsTab`/`writeSettingsTab`, and the only consumer is `features/settingstab.test.ts:3` (`isSettingsTab`). The result is two import paths for one symbol, and Fix Attempt 2 gives no reason for it. This diverges from every other `features/` module, which imports what it uses and exports only what it defines (§ Design "Match the siblings"). A fix must leave one import path for the tab list and its guard. If the re-export is dropped, `settingstab.test.ts` needs a one-line import change, which belongs to `[web-tests]`.
   id: web/src/features/settingstab.ts:re-export:only barrel re-export in web/src | confidence: 60

### Notes

1. **[note]** `features/notify.ts:34-36` `isModalOpen()` queries `dialog:modal`. The three existing "is a dialog open" checks use `dialog[open]`: `groupsselect.ts:108`, `diff.ts:137` and `actions.ts:294` (`isBlockingDialogOpen`, which excludes `#launch-dialog`). The difference has a reason: `kb:adr/notifications-card-clock-held-while-a-modal-is-open` says "modal", and the launch dialog must count. No shared owner exists, so nothing is filed. This is the fourth inline copy of the check, so the next one should be a helper.
2. **[note]** `notifyFeature.browserFor` (`notify.go:388-395`) reads the cache and writes it under two separate lock acquisitions, with the lookup between them. Interleaving: two presence PUTs for the same uncached tab both miss, both run `lsof`/`ps`, and both store their result. The two results are the same process lookup, so the last write wins with an equal value. The race is benign. Prior Minor 1's shape (one method owns the cache decision) is now in place.
3. **[note]** `STACK_ANCHORS` (`notify.ts:56-62`) uses `requireElement` on five element ids owned by other controllers: connection, actions, focus, focus and views. If one of those ids is renamed, `initNotify` throws at startup. That failure is loud, not silent, so it is acceptable. The `design:` line explains why the anchors are measured and not set per view in CSS.
4. **[note]** `placeStack` runs on every `refresh()`, which is every render frame. Each run calls `getBoundingClientRect` on up to five anchors, which forces layout reads per frame. The write is skipped when nothing changed. This is not a shape finding, only a cost to keep in mind if the render tick gets hotter.
5. **[note]** `notify.go` `Start` (`:131-149`) and the new `settleLocked` (`:178-187`) each state "record the current event when memory lacks it". Start's `!remembered` branch is `settleLocked`'s missing-row case. They differ when memory holds a different event, so this is overlap and not a copy. If the restart rule changes, a reader should check both places.
6. **[note]** Outside the delta: the gates' size log still has `internal/server/server.go:139:6: Function 'New' has too many statements (60 > 40) (funlen)`, and Decisions has no size line naming it. This was prior Minor 6, which the orchestrator checks.
