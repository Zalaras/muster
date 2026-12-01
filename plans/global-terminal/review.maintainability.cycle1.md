# Maintainability review: Global Terminal

**Plan**: global-terminal
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 18534 words (budget 30000)
**Scope**: 35 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| cmd/musterd/main.go | open.go | yes (deviation: shared `-open-cmd`) | funlen ×2, filelen 543 — pre-existing, branch changes 2 lines | pass |
| cmd/musterd/CLAUDE.md | — (generated) | n/a | — | pass |
| internal/server/globalshell.go | shells.go, shellregistry.go, terminal.go | yes | — | Minor 4 (name) |
| internal/server/openpath.go | browse.go, update.go, respond.go, locate.go, renderfix.go | yes | — | Minor 1 |
| internal/server/server.go | — (composition root) | n/a | funlen `New` 59 — pre-existing, +2 one-line registrations | pass |
| internal/server/shellregistry.go | shells.go | yes (`globalMu`, its one writer) | — | pass |
| internal/server/shells.go | shellregistry.go, terminal.go | yes (`ClearPane` on `shellScroller`) | — | pass |
| internal/server/terminal.go | shells.go | yes (nil manager, `surfaceGlobal` key) | filelen 533 — pre-existing (534 on main) | pass |
| internal/server/update.go | updatewire.go | yes | — | pass |
| internal/server/CLAUDE.md | — (generated) | n/a | — | pass |
| internal/session/actions.go | reconcile.go | none needed (one predicate added) | — | Minor 2 |
| internal/session/reconcile.go | actions.go | none needed | — | Minor 2 |
| internal/session/CLAUDE.md | — (generated) | n/a | — | pass |
| internal/tmux/tmux.go | — (single-file package) | yes (`ClearPane`) | filelen 823 (788 on main), no reason in Decisions | Minor 5 |
| web/src/api/globalshell.ts | api/sessions.ts, api/update.ts, api/http.ts | n/a (thin) | — | pass |
| web/src/api/openpath.ts | api/sessions.ts, api/terminal.ts | n/a (thin) | — | pass |
| web/src/api/update.ts | — | n/a | — | pass |
| web/src/app.ts | — | yes (`terminalShown`) | — | pass |
| web/src/features/globalterminal.ts | usage.ts, notes.ts, surfaces.ts, launchresume.ts, diffviewer.ts | yes | — | pass (see Minor 4) |
| web/src/features/shortcuts.ts | — | n/a | — | pass |
| web/src/features/surfaces.ts | — | yes (`globalSurface`, `PaneTarget`) | — | pass |
| web/src/features/update.ts | — | yes | — | pass |
| web/src/features/views.ts | tiles.ts | yes | — | pass |
| web/src/features/viewstate.ts | restartplan.ts, railmenuitems.ts | yes | — | pass |
| web/src/features/CLAUDE.md | — (generated) | n/a | — | pass |
| web/src/main.ts | — (composition root) | n/a | — | pass (one-line registration) |
| web/src/render/masthead.ts | — | n/a | — | pass |
| web/src/render/update.ts | — | yes | — | pass |
| web/src/style.css | — (contrast gate) | n/a | — | pass |
| web/src/terminal/copy.ts | overlay.ts, drop.ts, notice.ts | yes | — | pass |
| web/src/terminal/links.ts | overlay.ts, drop.ts | yes | — | pass |
| web/src/terminal/overlay.ts | — | n/a | — | pass |
| web/src/terminal/pane.ts | dropwire.ts, shellkeys.ts, notice.ts | yes | 496 lines (376 on main), no warning | Minor 3 |
| web/src/terminal/shellkeys.ts | — | n/a | — | pass |
| web/src/terminal/CLAUDE.md | — (generated) | n/a | — | pass |

## Issues

### Critical

### Major

### Minor
1. **[daemon-impl]** `internal/server/openpath.go:65` `handleOpenPath` runs the domain itself: after decoding, it expands `~`, classifies by symlink/extension/exec-bit, chooses the `-R` argv and action, applies the timeout and runs the command, and branches on five error outcomes inline. Breaks `docs/conventions.md` § Go "Business logic never lives in HTTP handlers; handlers decode, delegate, encode". Its siblings hand that sequence to one domain call and only map its result: `browse.go:78` `browseDirectory(ctx, root, path) (browseResponse, error)` with sentinel errors the handler maps, and `update.go:231` `restartImpactShells`. A fix must leave the handler doing decode → one call (path in, action or a classified error out) → encode, with the expand, classify and run steps behind that call.
   id: internal/server/openpath.go:handleOpenPath:domain logic in handler | confidence: 75
2. **[daemon-impl]** Which tmux sessions count as Muster shells (the ones that get killed and counted) is now two predicates ORed in two places: `internal/session/actions.go:216` `if _, ok := tmux.IsShellSessionName(name); ok || tmux.IsGlobalShellSessionName(name)` and `internal/session/reconcile.go:138-142` (a separate `IsGlobalShellSessionName` branch before the `IsShellSessionName` branch). Before this branch, the one predicate `IsShellSessionName` answered this in both places. `rg -n "IsShellSessionName|IsGlobalShellSessionName" internal cmd --glob '!*_test.go'` shows these two call sites plus `update.go:241-245`, which needs to tell the two apart and is fine. A third shell sweep added later has to know to OR both. Cites `docs/conventions.md` § Design "One owner per concept … Two places that must agree will not". A fix must leave one place (in `internal/tmux`, beside the name constructors) that answers "is this a shell Muster owns", with `ShellNames` and `classifyTmuxNames` both asking it.
   id: internal/session/actions.go:ShellNames:shell predicate ORed twice | confidence: 70
3. **[web-impl]** `web/src/terminal/pane.ts:217-259` builds links and copy-on-select into `TerminalSurface`'s constructor (`installLinks`, `installCopyOnSelect`), and the file grows from 376 to 496 lines. The sibling for a per-surface extra already exists and does the opposite: `terminal/dropwire.ts:1-8` installs from outside "through the small structural `DropSurface` interface", and `web/src/terminal/CLAUDE.md` § Gotchas says such wiring is "never built into `TerminalSurface`'s own constructor". The Decisions reason ("the split would only move private methods that need `root`/`showNotice`") does not hold: `DropSurface` already reaches `root` and `showNotice` from outside. The real constraint is that links and copy need the private xterm instance, and Decisions does not say that. A fix must do one of two things: install links and copy from outside through a small structural interface, as `installTerminalDrop` does, or state in Decisions the reason that does hold (they need the `Terminal` instance, and exposing it is worse).
   id: web/src/terminal/pane.ts:installLinks:diverges from dropwire shape | confidence: 65
4. **[daemon-impl]** The feature is `global-terminal`, and the web controller (`web/src/features/globalterminal.ts`), the E2E spec (`web/e2e/global-terminal.spec.ts`) and its helper (`web/e2e/helpers/global-terminal.ts`) carry that name. The server handler file is `internal/server/globalshell.go` (`globalShellFeature`). kb:adr/process-one-name-per-feature (accepted): "One name per feature is shared by the web controller, the server handler file, the E2E spec prefix and its helper"; new specs follow it. The `design:` line says it "matched `shellFeature` (shells.go)" but gives no reason for the name. A newcomer who greps `globalterminal` on the daemon side finds nothing. Older features diverge (`shells.go`/`surfaces.ts`, `note.go`/`notes.ts`), but the ADR exempts only existing names. A fix must make the handler file and its feature type carry the feature's name, or put the reason for diverging in a `design:` line. Renaming `globalshell_test.go` along with it is `[daemon-tests]`'s.
   id: internal/server/globalshell.go:globalShellFeature:name differs from feature | confidence: 70
5. **[daemon-impl]** `internal/tmux/tmux.go` gets a filelen hit in `$GATES_LOG_DIR/20-size.log` (823 lines, threshold 500). The branch adds 35 lines (788 on main): `GlobalShellSessionName`, `IsGlobalShellSessionName`, `clearRedrawWait`, `ClearPane`. Decisions has no reason for it and says "`make size-warn` printed nothing for touched files", which the gate log contradicts. Per kb:adr/process-size-linters-warn-never-fail, a warning on a touched file needs a reason. A fix must add one to Decisions that holds here (for example, that `ClearPane` belongs beside `ScrollCopyMode`/`CancelCopyMode` on the one `Client`), or restructure for a real reason. A split that only silences the warning does not count.
   id: internal/tmux/tmux.go:ClearPane:size warning without reason | confidence: 75

### Notes
1. **[note]** For review-work: `openpath.go:70,75` answers `400 bad_request`, while 20+ handlers and `respond.go:53` `writeInvalidRequest` use `invalid_request`. The only other `bad_request` is `shells.go:189`. Decisions says the contract names `bad_request`, so this is a wire/contract question, not shape.
2. **[note]** For review-work: `web/src/features/CLAUDE.md` § Invariants still says each `AppState` field is "adopted from a `prefs` (or `groups`) broadcast, never optimistically from a click". `terminalShown` is written from a click under the proposed ADR global-terminal-view-per-window-not-persisted. The same file's invariant on one name per feature bears on Minor 4.
3. **[note]** For review-work (DIAG): `kb:diagram/web-components` counts `terminal/` as "10 modules". The branch adds `links.ts` and `copy.ts`, and `terminal/pane.ts` gains an `api/` import that `dropwire.ts` already had, so there is no new edge.
4. **[note]** `attachAndPump(..., nil, 0, ...)` (`globalshell.go:66`, `terminal.go:393`) uses two sentinels, a nil manager and session id 0, to mean "no session". `terminalKey{surface: surfaceGlobal}` relies on id 0 as well. Decisions states the reason (the signature is kept to spare a test call site). Acceptable, but if a third session-less socket arrives, a `terminalPump` field is the better home.
5. **[note]** `openpath.go:19` `defaultOpenCmd = "open"` repeats the `-open-cmd` flag default (`cmd/musterd/main.go:163`), and `execOpen` sits beside `cmd/musterd/open.go:27`'s own `exec.CommandContext(..., cmdName, url).Run()`. Both are one line, so neither is worth merging. The flag default has two homes only for the empty-`Config` (test) path.
6. **[note]** The global pane reconnects through `globalterminal.ts`'s own `snapshot` listener (ensure, then `reattach()`), not `surfaces.ts`'s `reattachMountedSurfaces`, while `surfaces.ts` still re-themes it. The ownership is split, but the `design:` line explains it: the global pane needs a POST ensure before attach, and `reattachIfDisconnected` cannot do that. `pane.ts` therefore has two reattach entry points, `reattach()` (forced) and `reattachIfDisconnected`.
7. **[note]** `shellkeys.ts:49` `isClearChord` declares an inline structural type `{code, altKey, metaKey, ctrlKey, shiftKey}` beside the file's named `ShellKeyChord` `{key, altKey, metaKey, ctrlKey}`. Keying on `code` matches kb:adr/shortcuts-match-event-code-in-pure-module, so the two shapes differ for a reason. A named interface would match the sibling.
8. **[note]** `shellRegistry.globalMu` is a second registry-wide mutex, after kb:adr/actions-serialized-per-session moved the registry to per-id locks. Its `design:` line names its one writer (`EnsureGlobal`) and why `keyedlock` was rejected (no id). No interleaving on unguarded state found: the kill paths (`KillAllShells`, reconcile) do not take it, and the worst case is an attach that answers `409 no_shell` after a concurrent kill, which is the documented contract.
9. **[note]** Pre-existing size hits on touched files where the branch adds at most two lines: `server.go` `New` funlen 59 (two one-line registrations, as the composition-root rule requires), `cmd/musterd/main.go` `parseFlags`/`run`/filelen (one flag-help string and one `Config` field), and `terminal.go` filelen 533 (534 on main).
10. **[note]** `render/update.ts:94` composes the `"Terminal"` title into the restart-impact sentence inside `render/`. This continues the function's existing shape (it already composed the sentence), so it is not a new divergence from § Composition roots' "DOM-free decision … lives beside that controller".
