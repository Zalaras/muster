# Maintainability review: notifications

**Plan**: notifications
**Verdict**: needs-changes
**Cycle**: 1
**Pack**: kb: pack 13232 words (budget 30000)
**Scope**: 42 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'` (3 of them generated CLAUDE.md trailers)

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| internal/server/notify.go | usage.go, claudeversion.go, prefs.go, ws.go | yes (feature shape, guard, hold, memory) | none | pass (notes) |
| internal/server/notifydecide.go | notifyprefs.go, notifytarget.go | yes (pure decisions) | none | Minor 2 |
| internal/server/notifytarget.go | notifydecide.go | yes (pure decisions) | none | pass |
| internal/server/notifyhttp.go | prefs.go `handlePutPrefs`, usage.go `mount` | no | none | Minor 1 |
| internal/server/notifybrowser.go | internal/locate/spotlight.go, internal/tmux/preflight.go, internal/gitutil/gitutil.go | no | none | Major 3 |
| internal/server/notifyprefs.go | prefs.go `prefsFields` | yes (field table) | none | Minor 2 |
| internal/server/prefs.go | notifyprefs.go | yes (field table) | none | pass |
| internal/server/server.go | (root) usage.go, claudeversion.go registrations | yes (late-assigned callbacks, repoRefresh precedent) | funlen `New` 60 > 40, no size line in Decisions | Minor 6 |
| internal/server/ws.go | ws.go `broadcast` | yes (`sendTo`) | none | pass (note) |
| internal/server/usage.go | claudeversion.go | yes (`onSnapshot`) | none | pass |
| internal/server/claudeversion.go | usage.go | yes (`onChanged`) | none | pass |
| internal/server/renderfix_scenarios_notify.go | renderfix_scenarios_notes.go, _usage.go | n/a (scenario) | none | pass |
| internal/server/CLAUDE.md | — | generated trailer | none | pass |
| internal/store/notify.go | store kv/session files | yes (memory row) | none | pass |
| internal/store/migrations/0022_notify.sql | 0021 | yes (memory row) | none | pass |
| internal/store/CLAUDE.md | — | generated trailer | none | pass |
| internal/cli/routes.go | — | n/a (one map entry each) | none | pass |
| web/src/features/notify.ts | usage.ts, launch.ts, connection.ts | yes (focus dep, node map, tick) | none | pass |
| web/src/features/notifycards.ts | notesdrafts.ts, restartplan.ts | yes (node map in controller) | none | pass |
| web/src/features/notifycopy.ts | actionscopy.ts, groupscopy.ts, updateview.ts | yes | none | pass (see Major 2) |
| web/src/features/notifypresence.ts | connectionhealth.ts | partial (presence rule, no design:) | none | pass |
| web/src/features/notifysettings.ts | settings.ts, usage.ts | no | none | Minor 5 |
| web/src/features/settingstab.ts | diff.ts, storage.ts | yes | none | pass (see Major 2) |
| web/src/features/settings.ts | notifysettings.ts | yes | none | pass |
| web/src/features/CLAUDE.md | — | n/a | none | pass |
| web/src/render/notifycards.ts | confirm.ts, update.ts, masthead.ts | yes (one card builder) | none | Major 2, Minor 4 |
| web/src/render/notifysettings.ts | settings.ts, update.ts | no | none | Major 2 |
| web/src/render/settings.ts | update.ts, confirm.ts | yes (tabs) | none | Major 2 |
| web/src/render/CLAUDE.md | — | generated trailer | none | pass |
| web/src/protocol/notify.ts | prefs.ts, session.ts, usage.ts | no | none | Minor 3 |
| web/src/protocol/notifyprefs.ts | prefs.ts, decode.ts | yes (split from prefs.ts) | none | Major 1, Minor 3 |
| web/src/protocol/prefs.ts | notifyprefs.ts | yes | none | pass |
| web/src/protocol/messages.ts | — | n/a (one case) | none | pass |
| web/src/protocol/wirefixtures.ts | — | n/a | none | pass |
| web/src/api/notify.ts | api/prefs.ts, api/http.ts | no (two one-line wrappers) | none | pass |
| web/src/api/prefs.ts | — | yes (`PrefsRequest`) | none | pass |
| web/src/app.ts | — | n/a (one event) | none | pass |
| web/src/ws.ts | — | n/a (`onNotify`, `wsUrl` query) | none | pass |
| web/src/wsapp.ts | — | n/a | none | pass |
| web/src/main.ts | (root) | n/a (two registrations, one url arg) | none | pass |
| web/src/sessions/format.ts | — | n/a (`formatResetsBare` extracted, `formatResets` reuses it) | none | pass |
| web/src/style.css | `.seg-track`, `fieldset.seg` | n/a | none | pass (note) |

## Issues

### Critical

None.

### Major

1. **[web-impl]** `web/src/protocol/notifyprefs.ts:73` `field<T>` is a second copy of `parsePrefsField<T>` in `web/src/protocol/prefs.ts:117`. The two are identical, signature and body:
   ```
   web/src/protocol/prefs.ts:117:function parsePrefsField<T>(raw: unknown, fallback: T, guard: (v: unknown) => v is T): T | null {
   web/src/protocol/notifyprefs.ts:73:function field<T>(raw: unknown, fallback: T, guard: (v: unknown) => v is T): T | null {
   ```
   This breaks conventions § Design "Reuse before add": what the grep finds is reused or generalised, never copied. `prefs.ts` imports `notifyprefs.ts`, so the reverse import would make a cycle. `decode.ts` is where "the primitives every one of them shares" live (prefs.ts header). The fix must leave one implementation of the "missing key takes the default, else guard" parse, and both prefs parsers must call it.
   id: web/src/protocol/notifyprefs.ts:field:duplicates parsePrefsField | confidence: 95

2. **[web-impl]** Three new `render/` builders import from `features/`. On `main`, no non-test file in `web/src/render/` does this: `git grep -n '\.\./features/' main -- web/src/render ':!*.test.ts'` returns nothing. The branch adds:
   ```
   web/src/render/notifycards.ts:1:import type { NoticeCard } from "../features/notifycards";
   web/src/render/notifycards.ts:2:import { stripeToken } from "../features/notifycopy";
   web/src/render/notifysettings.ts:2:import type { PermissionView } from "../features/notifycopy";
   web/src/render/settings.ts:12:import { isSettingsTab, SETTINGS_TABS, type SettingsTab } from "../features/settingstab";
   ```
   The sibling sets the direction the other way. `render/update.ts:14` declares `UpdateViewModel` as the render contract, and `features/updateview.ts` imports it to produce it. Conventions § Composition roots says "`render/` holds the DOM half only, taking the already-computed value as a parameter". `render/CLAUDE.md` says the same: "a builder takes the computed value, never the raw data". `buildNoticeCard` breaks this by computing `stripeToken(card.event)` from the raw event itself (`render/notifycards.ts:13`). A newcomer who knows the render layer is the leaf would read this as a different codebase. A fix must make three things true. No non-test `render/` module imports from `features/`. Each builder's input types are declared in `render/` (or `protocol/`) and the controller produces them. Each builder receives the stripe token, permission view and tab list already computed.
   id: web/src/render/notifycards.ts:imports:render imports features | confidence: 88

3. **[daemon-impl]** `internal/server/notifybrowser.go` runs `lsof` and `ps` through a free function, `runWithDelay`. Nothing can inject a run func, and no `design:` line covers the module. This breaks conventions § Testing: "Every subprocess call gets an injectable run func on the type that owns it … The constructor sets the production run func, unexported" (kb:adr/process-adapter-run-seam-constructor-default). It also differs from every other subprocess adapter in the tree. Each sits in its own adapter package and has a run seam: `internal/locate/spotlight.go:18` `run func(ctx context.Context, name string, args ...string) ([]byte, error)` set by `NewSpotlightFinder`, `internal/tmux/preflight.go` (the package's named exemplar: "`lookPath`/`run` seams … canned-result tests"), `internal/gitutil`, `internal/ghissue`. `internal/server`'s own `exec.CommandContext` user is `renderfix.go`, a build-tagged generator. The only seam here is `notifyFeature.browserOf`, which replaces the whole lookup. As a result, `identifyBrowser`/`appNameOf` cannot be exercised without real processes: the lsof `-Fp` parse, the self-pid skip, the six-step ancestor walk and the `.app/` cut. `rg -n "identifyBrowser|appNameOf|runWithDelay" internal` finds no test caller. A fix must make three things true. The process lookup has a run func its tests can replace with canned `lsof`/`ps` output. The production run func is set by a constructor, not by the composition root. The module's place (`internal/server` or an adapter package beside `locate`) is stated in a `design:` line.
   id: internal/server/notifybrowser.go:identifyBrowser:no run seam | confidence: 86

### Minor

1. **[daemon-impl]** `internal/server/notifyhttp.go:66-69` `handlePresence` holds the "look the browser up once per tab, then cache it" rule: `browserName(id)`, a nil check, `browserOf(...)`, then `setBrowserName(id, …)`. Those are two separate lock acquisitions on `notifyFeature.mu` with the lookup between them. This breaks conventions § Go: "Business logic never lives in HTTP handlers; handlers decode, delegate, encode". The sibling `prefs.go` moved its policy into `applyAndPersist` for exactly this reason. A fix must make one `notifyFeature` method own the cache decision, so the handler decodes, makes one call and encodes.
   id: internal/server/notifyhttp.go:handlePresence:cache policy in handler | confidence: 75

2. **[daemon-impl]** The eight event names are spelled in four places in `internal/server` that must agree:
   - the constants at `notifydecide.go:10-18`
   - the `NotificationEvents` json tags at `notifyprefs.go:11-20`
   - the `enabled()` switch at `notifyprefs.go:53-72`
   - the `"events.<name>"` paths in `notifyPrefFields` at `notifyprefs.go:115-133`

   Adding a ninth event means four edits, and nothing fails if one is missed: `enabled()` returns `false` by default. This breaks conventions § Design "One owner per concept … Two places that must agree will not". A fix must make the mapping from event name to pref field stated once, with the gate check (`enabled`) and the decode table both derived from it.
   id: internal/server/notifyprefs.go:NotificationEvents.enabled:event map in four places | confidence: 70

3. **[web-impl]** `web/src/protocol/notify.ts` restates lists that `web/src/protocol/notifyprefs.ts` already owns:
   - `NOTIFY_EVENTS` (`notify.ts:3`) is `NOTIFY_PREF_EVENTS` (`notifyprefs.ts:9`) plus `"test"`, written out again in full.
   - `isNotifyChannel` (`notify.ts:60`) hand-lists `"browser" | "inpage"` beside `NOTIFY_CHANNELS` (`notifyprefs.ts:3`).

   This breaks § Design "One owner per concept". A fix must derive each list from one declaration.
   id: web/src/protocol/notify.ts:NOTIFY_EVENTS:restates pref event list | confidence: 72

4. **[web-impl]** `web/src/render/notifycards.ts:38` `playChime` builds a Web Audio graph. It is a side effect, not a DOM builder, and nothing else in `render/` touches audio (`rg -n AudioContext web/src` finds only this one). Conventions § Composition roots: "`web/src/render/` holds pure DOM builders; `web/src/features/` holds controllers". A fix must move the chime out of `render/` to where the controller's other browser side effects live (`new Notification`, `document.title`).
   id: web/src/render/notifycards.ts:playChime:side effect in render | confidence: 70

5. **[web-impl]** `web/src/features/notifysettings.ts` is a second controller that `main.ts` registers for one feature (`initNotify` and `initNotifySettingsPanel`). No `design:` line says why. `features/CLAUDE.md` still opens with "one controller per feature, except **update**". The names are also out of step: the controller is `initNotifySettingsPanel` and its builder is `render/notifysettings.ts`'s `initNotifySettings`. Every other controller is `init<FileName>`. A fix must give the module a `design:` line that states why the panel is its own registered controller, and must make the controller's name follow the `init<FileName>` pattern its siblings use.
   id: web/src/features/notifysettings.ts:initNotifySettingsPanel:undeclared second controller | confidence: 68

6. **[daemon-impl]** The gates' size log has `WARN internal/server/server.go:139:6: Function 'New' has too many statements (60 > 40) (funlen)`. `daemon-implementation.md`'s size line only says "`make size-warn` shows nothing for the new files", and does not name this touched file. `New`'s recorded reason (one register line per feature plus four Config overrides) does not cover what this branch adds. The branch adds two late-assigned callbacks (`claudeVersion.onChanged`, `usageFeat.onSnapshot`) and turns the one-line `OnUpsert`/`OnRemoved` closures into two-statement fan-outs. This is review-scale § 6: a warning with no reason in Decisions is a Minor. A fix must give Decisions a size line that names `server.go:New` with a reason that covers the added statements. A split made only to silence the warning is not a fix (kb:adr/process-size-linters-warn-never-fail).
   id: internal/server/server.go:New:funlen reason missing | confidence: 70

### Notes

1. **[note]** `internal/server/ws.go:208-211`: the core `/ws` route now parses and validates the notify tab id (`notifyTabPattern`) itself. The invariant permits `/ws` on `*Server`. Still, the tab rule has its owner in `notifytarget.go`, and a single `notify` method taking the request and returning the detach would keep the core route at one line.
2. **[note]** `internal/server/server.go` `OnUpsert`/`OnRemoved`: the ordering rule "notify after the broadcast" now lives in the composition root as a two-call closure. It is wiring, not logic, so I have not filed it. If a third observer joins, a fan-out owned outside the root would be the place for the ordering.
3. **[note]** `notifyFeature.mu` is held across SQLite I/O on every event: `loadPrefs` (a kv read) in `sessionEventLocked`/`onUsage`/`onClaudeCode`, and `SetNotifySession` in `recordLocked`. Decisions says so. No interleaving I could construct races or inverts a lock: `Manager.broadcast` runs outside `m.mu` (`writeorder.go:67,149`), and nothing holding `hub.mu` calls into notify. Every session's post-persist broadcast tail is serialised through this one lock, though.
4. **[note]** The declaration `notifyFeature.mu` (`notify.go:82`) does not itself name its writers; the Decisions guard line does. Comments belong to the comment pass.
5. **[note]** `web/src/render/settings.ts` adds a second hand-written ARIA tab-key pattern beside `features/launchresume.ts:214-225`. The shapes differ (two fixed tabs versus a list), so this is not a duplicate yet. A third would be the moment for a shared helper.
6. **[note]** `style.css`: `.notify-seg legend` repeats the token set of `fieldset.seg legend` (mono, `--fs-2xs`, `0.06em`, uppercase, `--fg-dim`) instead of sharing the selector. The panel correctly reuses `.seg-track`.
7. **[note]** `handleTest` decodes its body with an inline anonymous struct and a single message, while `decodePresence` in the same file reports typed field errors. This is a within-file difference in decode style.
8. **[note]** For review-work (DIAG): if `kb:diagram/web-components` draws the render→features direction, Major 2's new edge is not shown on it.
9. **[note]** `internal/server/notifydecide_test.go:89` `TestJudgeWindow_Sequences` trips funlen (63 > 60). It is a test file and a funlen hit, not a dupl hit, so nothing is asked of it.
10. **[note]** For review-work: the gates' `e2e` line is red (11 of 786).
