# Plan: sweep-2026-12-13-b-2

**Format**: 2
**Status**: completed
**Shape**: fix
**Work Type**: web
**E2E Scope**: new-specs
**Fixture plan**: claude-restart.spec.ts daemon (each test restarts sessions and reads daemon-global restart state, as the file already does); groups.spec.ts daemon (deletes a group and its sessions, as the file already does)
**Render fixtures**: claude-restart, claude-restart-down
**Features**: actions, groups
**Touches**: update, surfaces, connection
**Description**: The restart-sessions confirm closes when the daemon goes away, through one owner for confirm dialogs and their close-on-status rule; the Claude restart panel opens through the shared popover and follows the readout on resize and scroll; a restart and a group delete that removes its sessions mark their cards busy through actions' one batch path.

## Symptom

### e2 — The restart confirm dialog stays open when the daemon goes away

- [ ] **The restart confirm dialog stays open when the daemon goes away** — every other confirm
  dialog closes when the daemon's status changes; the restart-sessions confirm stays open.
  Expected: it closes like the others, with one shared rule for closing confirm dialogs on a status
  change. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

### e3 — The Claude restart panel stays put on scroll and resize

- [ ] **The Claude restart panel stays put on scroll and resize** — other anchored panels close
  or move with the page; the restart panel stays where it opened. Expected: it behaves like every
  other anchored panel, through the same popover owner. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

### e4 — Restarting from the restart panel doesn't mark cards busy

- [ ] **Restarting from the restart panel doesn't mark cards busy** — during a Stop, Resume or
  Remove the affected rail cards' menus show busy; during a restart from the restart panel they do
  not. Expected: a restart marks its cards busy like any other batch action, through one batch
  path. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

## Findings

Full research, `## Answers` included: `plans/sweep-2026-12-13-b/research/e2.md`, `e3.md`, `e4.md`
in that folder. The agents read those files for the per-line detail; what binds is below.

### e2

**Reproduced** (research, a scratch Playwright spec against a live daemon, under the gate lock):
with the restart dialog open, killing the daemon shows the unreachable banner and the dialog stays —

```
Error: expect(locator).toBeHidden() failed
Locator:  getByRole('dialog', { name: 'Restart sessions on Claude Code 2.1.318' })
Expected: hidden
Received: visible
```

**Cause.** `web/src/features/restart.ts:173` closes only the readout panel on a status change;
nothing closes `#restart-dialog`. Underneath, the confirm-dialog wiring (Cancel closes; Confirm
closes, then acts on what the dialog was opened for; open fills the copy and shows the modal if it
is not open; close if open) exists as four hand-written copies — `web/src/render/confirm.ts:54-72`
(Stop, Remove and the close-terminal dialog), `web/src/render/update.ts:108-129`,
`web/src/render/groupdialogs.ts:65-100` (delete group) and inline in
`web/src/features/restart.ts:133-149,166-167` — and "close on a daemon status change" is re-added
by each controller (`actions.ts:286`, `terminalspanel.ts:84-87`, `update.ts:111`,
`groupsdialogs.ts:74-77`). A capability with five users and no owner; the fifth copy dropped the
rule (kb:adr/process-second-user-extracts-owner, kb:adr/process-extraction-moves-every-copy).

**What did not hold.** The research put the Proof at E2E because "the render harness has no way to
drop `/ws`". It has: `web/render/helpers/restart.ts` exports `recordSockets` and `dropDaemon`, and
`web/render/restart.spec.ts` already asserts "with the daemon down … an open panel closes (R6)"
with them. The dialog case is the neighbouring step of that test's journey, at the render level
(kb:adr/process-test-levels-journey-property-logic); the Proof below is written there.

**Developer's answer (2026-12-13)**: go, scope as stated — confirm dialogs only (Stop, Remove,
close-terminal, update restart, delete group, restart sessions); the issue, settings and new-group
dialogs keep their own handling.

### e3

**Reproduced** (research, by reading and `rg`): `createPopover` has two users (`render/menu.ts`,
`features/terminalspanel.ts`); `features/restart.ts` is not one. It un-hides a static
`#restart-panel` (`web/index.html:275`), places it once per content change with the anchored-placement
helper (`restart.ts:116-119`), and registers its own outside-click, Escape and focus-out listeners
(`:84-102`, `:129-130`, `:160`) — none for scroll or resize. `.restart-panel` is `position: fixed`
with a pixel `left` (`web/src/style.css:417`, `render/anchored.ts`), so when the window narrows the
right-aligned readout moves and the panel does not.

**Cause.** `restart.ts:84-132` predates the popover extraction (fc7599f4) and was never moved onto
it; close-or-reposition on `resize` and capture-phase `scroll` lives only in
`web/src/render/popover.ts:84-103`.

**What did not hold.** Nothing; the scope is wider than the title — outside-click, Escape,
focus-out and focus restore are all copies of what the popover owner does.

**Developer's answers (2026-12-13)**: Q1 — reposition on scroll and resize, keeping the panel on a
scroll inside it, like the Terminals panel. Q2 — yes, the owner's close-on-Tab replaces the
focus-out close.

**Consequence of Q2 the research did not state** (found while planning, from
`render/popover.ts:79`): the owner closes on *any* Tab pressed inside the panel. The panel holds
two buttons, Ignore then Restart…, and opens with focus on Restart…; today Shift+Tab reaches Ignore
with the panel open, and after this change Shift+Tab closes the panel, so Ignore is reached by
pointer only. The answer is implemented as given; this is reported in the batch's closing summary
and proposed backlog for the developer, not decided here.

### e4

**Reproduced** (research, from the code): `restart.ts:142-149` calls `restartSessions(ids)`
directly and retypes actions' batch settle inline; its `actions` dep exposes only `showError`
(`:19-21`), so the in-flight set `features/railmenu.ts:72,85` reads as `busy` — filled only by
`track()` in `features/actions.ts:90-95` — never holds a restarting id. No record says this was
intended (`git log -S restartSessions`, the six `restart-*` ADRs, the actions spec).

**Cause.** The batch path — mark the ids in flight, send, then show the request's error, the
partial-result phrase, or clear the line — is private to `initActions` (`actions.ts:169-171,274,278`)
and has three users: actions, restart (`restart.ts:146-148`) and group delete
(`groupsdialogs.ts:66-69`), the last two hand-wired and without the in-flight marking. The
partial-result phrase function lives in groups' copy file (`groupscopy.ts:111-117`) though actions
owns batches.

**Developer's answer (2026-12-13)**: Q1 — fold it in. Group delete with "Stop and remove them" goes
through the same batch path and marks its cards busy too.

## Requirements

### Must Have

- **REQ-1**: An open restart-sessions confirm dialog closes when the daemon connection goes away.
  (e2) → R1
- **REQ-2**: Confirm dialogs have one owner, a capability folder `web/src/confirm/`. It holds the
  one wiring (Cancel closes; Confirm closes, then acts on what the dialog was opened for; open
  fills and shows; close if open) and the one rule that every confirm dialog wired through it
  closes on a daemon status change. The six confirm dialogs — Stop, Remove, close-terminal, update
  restart, delete group, restart sessions — are wired through it, and no controller adds the rule
  for a confirm dialog itself. The issue, settings and new-group dialogs keep their own handling.
  What each dialog shows, and what its Confirm does, is unchanged. (e2) → W2, W3, R2, E1
- **REQ-3**: The restart panel opens through the popover owner (`web/src/render/popover.ts`),
  right-aligned under the notice button. When the window is resized, or anything outside the panel
  scrolls, an open panel is placed again against the readout; a scroll inside the panel leaves it
  alone and open. (e3) → R1, W4, W5
- **REQ-4**: The panel's other behaviour holds: the notice button toggles it; Escape closes it and
  returns focus to the notice button; a pointer press outside closes it; Restart… closes it for the
  dialog; Ignore closes it; it closes when the daemon goes away or no notice is left; a render tick
  leaves focus where it was and re-places the panel when its content changed — through the owner,
  with no placement call of restart's own. A Tab pressed inside the panel closes it (the owner's
  close-on-Tab), and the focus-out close is gone. (e3) → R1, R2, E1, W4
- **REQ-5**: A restart confirmed from the dialog marks every session it posts as in flight until
  the daemon answers: those cards' menu items are disabled, as during a batch Stop or Remove, and
  enabled again once the request settles. (e4) → E1
- **REQ-6**: Deleting a group with "Stop and remove them" marks every member session as in flight
  the same way until the daemon answers. The other two choices (ungroup, move) mark nothing. What
  the action-error line shows after any group delete is unchanged. (e4) → E1
- **REQ-7**: The batch path has one owner, actions: one entry on its handle marks ids in flight,
  awaits the request and settles it (the request's error message, the partial-result phrase, or a
  cleared line). Batch Stop, batch Remove, restart and group delete-with-remove all go through it;
  neither restart nor the groups dialogs settle a batch themselves. The partial-result phrase
  function lives in actions' copy module (`web/src/features/actionscopy.ts`), and restart no
  longer imports groups' copy file. (e4) → W1, W6
  *Amended (review cycle 1, maintainability Minor 1,
  `web/src/features/actions.ts:groupscopy-import:batch-copy-beside-one-caller`): the batch Stop and
  Remove dialog copy, whose one caller is the actions controller, moves beside it too, so the
  actions controller imports nothing from groups' copy file.*

## Affected Files

### Web (web-impl)

- `web/src/confirm/` — REQ-2: new capability folder, the confirm-dialog owner (its module name is
  the implementer's). Owned by no feature until it exists; the orchestrator registers its glob
  under **actions** then.
- `web/src/render/confirm.ts` — REQ-2: the shared wiring moves out to the owner; the two per-dialog
  close methods on its controllers go (the shared rule replaces them). The Stop/Remove and
  close-terminal copy stays.
- `web/src/render/update.ts` — REQ-2: the update restart confirm's wiring (:108-129) moves onto the
  owner.
- `web/src/render/groupdialogs.ts` — REQ-2: the delete-group dialog's cancel, confirm, open and
  close (:69-99) move onto the owner; its radio and target fill stays as what it shows. The
  new-group dialog is untouched.
- `web/src/render/restartdialog.ts` — REQ-2: what the restart dialog shows stays here; its button
  wiring is the owner's.
- `web/src/features/restart.ts` — REQ-1, REQ-2: the inline dialog open, confirm and cancel
  (:133-149, :166-167) move onto the owner. REQ-3, REQ-4: the panel's own outside-click, Escape and
  focus-out listeners, its open flag and its direct placement call go; it opens through the popover
  owner. REQ-5, REQ-7: confirm goes through actions' batch entry; the `actions` dep is typed with
  the exact method it calls; the import of groups' copy file goes.
- `web/src/render/popover.ts` — REQ-3, REQ-4: the owner; gains what restart needs to place an open
  panel again when its content changes on a render tick, if it lacks it.
- `web/index.html` — REQ-3: the static `#restart-panel` (:275) carries `hidden`; the popover owner
  appends the panel to the body on open and removes it on close. Keep the node or build it in
  `web/src/render/restartpanel.ts` — the implementer's choice.
- `web/src/features/actions.ts` — REQ-2: its status-change handler (:284-286) goes. REQ-7: the
  batch entry on `ActionsHandle`; its own batch Stop and Remove use it.
- `web/src/features/actionscopy.ts` — REQ-7: the partial-result phrase function's new home.
- `web/src/features/groupscopy.ts` — REQ-7: the partial-result phrase function (:111-117) moves
  out; the header comment loses its mention.
- `web/src/features/groupsdialogs.ts` — REQ-2: its status-change handler (:74-77) keeps only the
  new-group dialog. REQ-6, REQ-7: delete-with-remove goes through actions' batch entry.
- `web/src/features/groups.ts` — REQ-6: hands the groups dialogs the batch entry from its
  `actions` dep (:197-200).
- `web/src/features/update.ts` — REQ-2: its status-change handler (:109-111) goes.
- `web/src/features/terminalspanel.ts` — REQ-2: its status-change handler (:84-87) keeps only the
  popover close.
- `web/src/main.ts` — REQ-2: one registration line, only if the owner's rule is registered there;
  REQ-5: only if `initRestart`'s deps shape changes (:125).

Sanctioned test-file breakage (web-impl's Handoff names each; web-tests repairs them):
`web/src/features/groupscopy.test.ts` (imports the moved function),
`web/src/features/actionsunread.test.ts` (:13 mocks `render/confirm`'s controller shape).

### Tests (not web-impl)

- `web/render/restart.spec.ts` — render-tests: the two red-first Proofs below.
- `web/e2e/claude-restart.spec.ts`, `web/e2e/groups.spec.ts` — e2e-specs: the two red-first Proofs
  below. Helpers `web/e2e/helpers/claude-restart.ts` and `web/e2e/helpers/groups.ts` if a locator
  is missing.
- `web/src/features/actionscopy.test.ts`, `web/src/features/groupscopy.test.ts` — web-tests, after
  green: the partial-result phrase cases (`groupscopy.test.ts:176-193`) move with the function,
  unchanged in what they assert. `web/src/features/actionsunread.test.ts` — its mock follows the
  controller shape.

## Proof

- **e2, red today and green after** — **render-tests**, `web/render/restart.spec.ts`, beside the
  R6 test "with the daemon down the readout button is disabled and an open panel closes": with
  `recordSockets` before `dashboard.open("claude-restart-down")`, open the dialog with
  `openRestartDialog`, `dropDaemon`, then the failing assertion
  `await expect(restartDialog(page)).toBeHidden()` — today `Received: visible`. A step of that
  journey or a neighbouring test, whichever reads as one behaviour. (R1)
- **e3, red today and green after** — **render-tests**, same file, beside the R2 test "the panel
  closes on Escape and on an outside click…": open `claude-restart`, click the notice, note that the
  panel's right edge sits on the readout's right edge (`#claude-version`); `page.setViewportSize`
  to a narrower width; the failing assertion is that the panel's right edge is again within 1px of
  the readout's — today the panel keeps its old pixel `left`. Then, green today and pinned by the
  same test: a `scroll` dispatched on `#sessions` (as `web/render/popover.spec.ts` does) and a
  scroll inside the panel both leave it open and aligned. (R1)
- **e4 restart, red today and green after** — **e2e-specs**, `web/e2e/claude-restart.spec.ts`: one
  idle behind session; `page.route("**/api/sessions/restart", …)` holds the request; readout →
  Restart… → confirm; open that card's rail menu; failing assertion
  `await expect(cardMenuItem(page, "Stop…")).toBeDisabled()` (the pattern at
  `web/e2e/rail-menu.spec.ts:317`) — today it is enabled. Release the route, wait for the restart
  to land, reopen the menu: Stop… is enabled. A `test.step` of the E1 journey ("two idle behind
  sessions restart in place…") if its setup fits, else a neighbouring test. (E1)
- **e4 group delete, red today and green after** — **e2e-specs**, `web/e2e/groups.spec.ts`, a step
  in the E7 test "Delete group… with Stop and remove them removes every member…" (:418): hold the
  group's `DELETE /api/groups/<id>` with `page.route`, confirm with "Stop and remove them", open a
  member card's menu; failing assertion: Stop… is disabled — today enabled. Release; the test's
  existing assertions follow unchanged. (E1)
- **Pins, green today and after** — the guards the extraction must not move: R2
  (`web/render/restart.spec.ts` whole, with `popover.spec.ts`, `terminals.spec.ts`,
  `actions.spec.ts`, `groups.spec.ts`, `update.spec.ts` — the panel's Escape/outside-click/Ignore
  focus tests, the menus and the Terminals panel on the same popover, every confirm dialog's
  display); E1 also runs `claude-restart.spec.ts`'s keyboard journey and `groups.spec.ts`'s "the
  Delete group dialog closes when the daemon goes down (E24)"; the scoped e2e gate runs
  `update.spec.ts` (its confirm closes with the connection, :846) and `terminals.spec.ts`.
- **Moved unit cases** — **web-tests**, ordinary pass after green: the partial-result phrase cases
  re-homed to `actionscopy.test.ts`, green before and after (W1); not a red proof.
- **Ownership** — checks lines W2–W6, red today on the files Affected Files names; no agent writes
  them, the orchestrator runs them before and after.

## Edge Cases

1. The daemon goes away while the restart dialog is open and comes back: the dialog stays closed
   and nothing was posted → R1
2. The window narrows until the panel cannot keep its right edge on the readout's: it is clamped
   inside the viewport, as the popover owner places every panel → R1
3. A render tick changes the panel's content (a session becomes queued) while it is open: focus
   stays where it was and the panel is placed again → E1 (shared with edge case 5)
4. The held restart request fails (daemon unreachable): the cards leave in-flight and the
   action-error line shows the request's message → untested: the settle path is actions' existing
   one, covered for batch Stop and Remove; this batch adds callers, not branches
5. A restart whose result is partial (some queued, some restarted): the action-error line shows
   what it showed before → E1 (shared with edge case 3)

## Acceptance Criteria

### Automated Checks

```checks
R1 make web-build && cd web && npm run -s render:lint && npx playwright test -c playwright.render.config.ts render/restart.spec.ts
R2 make web-build && cd web && npx playwright test -c playwright.render.config.ts render/popover.spec.ts render/terminals.spec.ts render/actions.spec.ts render/groups.spec.ts render/update.spec.ts
E1 make e2e SPECS='e2e/claude-restart.spec.ts e2e/groups.spec.ts'
W1 cd web && npx vitest run src/features/actionscopy.test.ts src/features/groupscopy.test.ts src/features/actionsunread.test.ts
W2 ! rg -n 'on\("status"' web/src/features/actions.ts web/src/features/update.ts
W3 ! rg -n 'cancelBtn\.addEventListener' web/src/render/confirm.ts web/src/render/update.ts web/src/features/restart.ts
W4 ! rg -nH 'addEventListener\("(pointerdown|keydown|focusout)"|placeAnchored' web/src/features/restart.ts
W5 rg -q 'createPopover' web/src/features/restart.ts
W6 ! rg -n 'batchReport' web/src/features/groupscopy.ts web/src/features/restart.ts web/src/features/groupsdialogs.ts
W7 make web-lint
```

### Reviewer-Verified

- No confirm dialog's cancel, confirm, open or close wiring remains outside `web/src/confirm/`:
  `render/confirm.ts`, `render/update.ts`, the delete-group half of `render/groupdialogs.ts` and
  `features/restart.ts` call the owner; `features/groupsdialogs.ts` and `features/terminalspanel.ts`
  keep a status-change handler only for the new-group dialog and the popover.
- No displayed string changed in any of the six confirm dialogs, and each Confirm does what it did.
- `features/restart.ts` and `features/groupsdialogs.ts` type their `actions` dep structurally with
  the exact methods they call, and import no sibling controller (`web/src/features/CLAUDE.md`).
- The popover is opened for the restart panel with reposition on viewport change, keep on inner
  scroll and close on Tab — the developer's answers in `research/e3.md`.

## Doc Delta

**actions** — becomes true:
- An open confirm dialog closes when the daemon connection's status changes.
- A confirmed restart disables its sessions' card menu items until the daemon answers, like a batch Stop or Remove.

**groups** — becomes true:
- Deleting a group with Stop and remove them disables its members' card menu items until the daemon answers.

**diagram** (`docs/diagrams/web-components.md`, kb:diagram/web-components) — becomes true: a
`confirm/` folder holds the confirm-dialog owner (the wiring and the close-on-status rule), used by
the actions, restart, update, groups-dialogs and Terminals-panel controllers; the restart panel
opens through `render/popover.ts`. Stops being true: restart's import of groups' copy module.

## Out of scope

- The issue, settings and new-group dialogs: not confirm dialogs; each keeps its own status-change
  handling (the developer's scope answer).
- `web/src/render/popover.ts` stays where it is: giving the popover a capability folder of its own
  is not part of e3.
- Hover tips (`render/cardtip.ts`, `render/hovertip.ts`) and the note panel's anchoring: separate
  entries of this sweep or not popovers.
