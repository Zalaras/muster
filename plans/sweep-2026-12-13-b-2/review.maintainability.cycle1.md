# Maintainability review: sweep-2026-12-13-b-2

**Plan**: sweep-2026-12-13-b-2
**Verdict**: approved
**Cycle**: 1
**Pack**: kb: pack 17586 words (budget 30000)
**Scope**: 14 files from `git diff main...HEAD -- cmd internal web/src ':!*_test.go' ':!*.test.ts'`

## Files

| File | Siblings opened | design: line | Size warnings | Result |
|------|-----------------|--------------|---------------|--------|
| web/src/confirm/dialog.ts | reader/ and sessions/ (capability folders, their CLAUDE.md), render/confirm.ts, render/groupdialogs.ts, render/update.ts, features/issue.ts | yes (capability folder + registry, reason stated) | none | pass |
| web/src/features/actions.ts | groups.ts, groupsdialogs.ts, restart.ts, actionscopy.ts, groupscopy.ts | yes (`runBatch`) | none | Minor 1 |
| web/src/features/actionscopy.ts | groupscopy.ts | n/a (moved function) | none | pass, note 3 |
| web/src/features/groups.ts | groupsdialogs.ts, groupsselect.ts, actions.ts | yes | filelen 532 (pre-existing, not grown) | pass, note 4 |
| web/src/features/groupscopy.ts | actionscopy.ts | n/a | none | pass (see Minor 1) |
| web/src/features/groupsdialogs.ts | groups.ts, render/groupdialogs.ts, issue.ts | yes | none | pass, note 5 |
| web/src/features/restart.ts | terminalspanel.ts, update.ts, render/restartdialog.ts, render/restartpanel.ts, render/popover.ts | yes | none | Minor 2 |
| web/src/features/terminalspanel.ts | restart.ts, render/popover.ts | n/a (removal only) | none | pass |
| web/src/features/update.ts | updaterestart.ts, settings.ts | n/a (removal only) | none | pass |
| web/src/main.ts | doc.ts, note.ts | yes (registered once) | none | pass |
| web/src/render/confirm.ts | render/groupdialogs.ts, render/update.ts, render/restartdialog.ts | yes | none | pass |
| web/src/render/groupdialogs.ts | render/confirm.ts, render/update.ts | yes | none | pass |
| web/src/render/popover.ts | render/anchored.ts, render/hovertip.ts, render/cardtip.ts | yes (`reposition()`) | none | pass |
| web/src/render/update.ts | render/confirm.ts, render/settings.ts | yes | none | pass |

Reuse checks pasted (question 1 and question 8, reverse direction) for the new owner `wireConfirmDialog`:

```
$ rg -n "function wire|closeAll|closeIfOpen|showModal" web/src --glob '!*.test.ts' | rg -v "^confirm/"
render/confirm.ts:50:function wireDialog<T>(          # now a thin wrapper over wireConfirmDialog
render/confirm.ts:63:function wireIdsDialog(
render/settings.ts:127:      if (!elements.dialog.open) elements.dialog.showModal();   # Settings, not a confirm
render/diagramdialog.ts:90:    if (!refs.diagramDialog.open) refs.diagramDialog.showModal();   # diagram viewer
features/issue.ts:49:  closeAll: () => void;            # issue form dialog
features/issue.ts:223:    elements.dialog.showModal();
features/issue.ts:277:  app.on("status", () => dialog.closeAll());
render/groupdialogs.ts:156:      if (!elements.dialog.open) elements.dialog.showModal();   # New group form dialog
features/launch.ts:687:    elements.dialog.showModal();     # launch form dialog
```

No confirm-shaped dialog (a Cancel, a Confirm and a held target) is left hand-rolled; what is left
is form and viewer dialogs. For `Popover.reposition()`: `rg -n "placeAnchored\(" web/src` finds
only `render/popover.ts`, `render/hovertip.ts`, `render/cardtip.ts` and `features/notes.ts`; the
restart panel's own copy is gone. For `runBatch`: `rg -n "runBatch|ApiResult<BatchResult>"` finds
one implementation (`features/actions.ts:170`) and three consumer-side structural types
(`groups.ts:64`, `groupsdialogs.ts:36`, `restart.ts:22`), which is the siblings' existing pattern
for `showError`.

## Issues

### Critical

### Major

### Minor
1. **[web-impl]** `web/src/features/actions.ts:33-40` imports the batch Stop/Remove dialog copy
   (`stopManyTitle`, `stopManyBody`, `stopManyConfirm`, `removeManyTitle`, `removeManyBody`,
   `removeManyConfirm`) from the groups feature's `features/groupscopy.ts`, and `actions.ts` is
   their only caller:
   ```
   $ for s in stopManyBody stopManyConfirm stopManyTitle removeManyBody removeManyConfirm removeManyTitle; do rg -l "\b$s\b" web/src --glob '!*.test.ts'; done
   features/groupscopy.ts
   features/actions.ts        (same two files for all six)
   ```
   This change moved `batchReport` from `groupscopy.ts` to `actionscopy.ts` for exactly this reason
   (one controller calls it) and edited this import block, but left the other six behind. That
   leaves one feature importing another's module for text only it uses. Rules broken:
   `docs/conventions.md` § Composition roots ("A DOM-free decision … that only one controller ever
   calls lives beside that controller") and § Design "An extraction moves every copy". To fix:
   the batch confirm copy lives beside its one caller, so `actions.ts` no longer imports
   `./groupscopy`, and `groupscopy.ts`'s header stops naming `features/actions.ts` as a caller. Or,
   if the copy belongs to groups for a reason, the Decisions log gives that reason. The copy's unit
   cases follow it (`[web-tests]`).
   id: web/src/features/actions.ts:groupscopy-import:batch-copy-beside-one-caller | confidence: 80
2. **[web-impl]** `web/src/features/restart.ts:74,119,125-127` keeps its own `confirmIds` and its
   own `ids.length === 0` guard beside `wireConfirmDialog`, which already holds a target for the
   confirm handler. Restart calls it as `wireConfirmDialog<void>` and reads the copy instead. Every
   other ids-confirm hands the ids to the owner and gets them back:
   `render/confirm.ts:63-70` `wireIdsDialog` uses `wireDialog<readonly number[]>(parts, (ids) => { if (ids.length > 0) onConfirm(ids); })`.
   Rule broken: `docs/conventions.md` § Design "One owner per concept" (the confirm target now has
   two homes that have to agree). To fix: the ids a restart confirm acts on are the ones held when
   the dialog opened, held in one place (the dialog owner's target), with no second module-level
   copy in `restart.ts`.
   id: web/src/features/restart.ts:confirmIds:parallel-held-target | confidence: 75

### Notes
1. **[note]** `confirm/dialog.ts`'s module-level `wired` set is a registry fed from three `render/`
   builders. Its `design:` line gives the reason (`render/` modules take no `App`). The set is
   written only at init and read on the `status` event, on one thread, and holds static page
   dialogs, so there is no interleaving to guard. It sits outside `render/`, so `render/CLAUDE.md`'s
   render-state rule is not broken. The registry earns its name.
2. **[note]** `features/restart.ts` is the only confirm user that wires `wireConfirmDialog` in its
   controller rather than in its `render/` builder (`render/restartdialog.ts` only renders; compare
   `render/update.ts` `initRestartConfirm` and `render/groupdialogs.ts` `initDeleteGroupDialog`).
   It wired its own Cancel/Confirm before this change too. `doc-delta.md`'s diagram entry says the
   controllers use the owner "through their `render/` builders", so doc-reconcile should word that
   sentence to match.
3. **[note]** `features/actionscopy.ts:1-5`'s header still says the module is the Stop/Remove
   dialogs' body text. It now also holds `batchReport`, the action-error phrase for every batch
   (restart and group delete included). That is comment truth, review-work's part.
   `features/issue.ts:48-49` still says `closeAll` "Mirrors render/confirm.ts's `closeAll`", which
   no longer exists: same owner.
4. **[note]** `features/groups.ts` filelen warning (532 lines, threshold 500): the reason in
   Decisions holds (it was over the threshold on `main` and this change does not grow it;
   `git show main:web/src/features/groups.ts | wc -l` gives 532). Decisions states 534 and "added
   two", but the net change is zero. TypeScript `dupl` (jscpd) did not run in this gate run
   (`01-size.log`: "node or web/node_modules/.bin/jscpd missing — TypeScript dupl skipped").
5. **[note]** `features/groupsdialogs.ts` now closes its two dialogs on a status change by two
   mechanisms: the delete confirm through `confirm/dialog.ts`'s registry, and the New group form
   through its own `app.on("status")` at line 77, as `issue.ts:277` and `settings.ts:49` do. The
   backlog entry this sweep closes scopes the shared rule to confirm dialogs. Form dialogs fall
   under the open TODO "Review how menus behave while the daemon is down", so this is not filed.
6. **[note]** Outside the delta: `features/groups.ts:321` `ungroupGroup` sends
   `deleteGroup(…, { sessions: "ungroup" }).then(settle)`, which drops the batch result. The
   delete dialog's Ungroup choice (`groupsdialogs.ts:67`) now goes through `actions.runBatch`, which
   reports it. These are two outcome paths for one daemon call. `groups.ts:178` `settle` is also a
   local copy of actions' outcome rule (its comment says "the same rule `features/actions.ts`
   follows"). For the run to propose.
7. **[note]** `features/notes.ts:195,245` still runs its own outside-`pointerdown` close and
   `placeAnchored` for the anchored note panel instead of `render/popover.ts`. That is outside the
   delta, for the run to propose (§ Design "An extraction moves every copy").
8. **[note]** Diagram: `confirm/` is a new node, with edges from `render/`, `features/` and
   `main.ts`. `kb:diagram/web-components` does not show it yet. `doc-delta.md` already stages this
   for doc-reconcile, together with the `render/CLAUDE.md` exemplar line. `confirm/` has no
   directory guide; `reader/`, `sessions/` and `terminal/` each have one. That is for doc-reconcile
   too.
