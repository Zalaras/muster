# Plan: Muster plugin harness

**Created**: 2026-12-08
**Format**: 2
**Status**: completed
**Work Type**: full-stack
**E2E Scope**: new-specs
**Fixture plan**: plugin-launch.spec.ts daemon (asserts the repos list's remembered choice and a restart's argv, both daemon-global); cli-plugin.spec.ts daemon (runs the `musterd` client against the test's own daemon and data dir)
**Render fixtures**: empty, dead-session, new: launch-plugin-remembered (one repo row whose last launch had the plugin on, one whose last launch had it off), new: settings-tabs (the default prefs, Notifications enabled with every event on)
**Features**: launch, cli, past-sessions, settings, rail, canary
**Touches**: actions, connection, lifecycle, surfaces, ingest
**Description**: Muster ships its Claude Code plugin, loads it into the sessions launched with it on, keeps it across resume and restart, closes the six CLI gaps the plugin's evals found, and keeps the launch and Settings dialogs one size across their tabs.

## Overview

The plugin (`internal/claudecode/plugin/`: `plugin.json`, the `cli` skill, `settings.json`) was
built and measured on 2026-12-07 but nothing loads it. This plan wires it in, as
kb:adr/launch-claude-uses-muster-through-per-launch-plugin and
kb:adr/launch-plugin-allows-named-commands-destructive-ones-prompt decided: the binary embeds the
plugin and writes it to the data dir on every start; the launch dialog's New and Resume tabs get an
**Include Muster Claude Plugin** switch; a session launched with it on gets `--plugin-dir` and
`--settings` on its `claude` command line, and gets them again on every resume and restart, since
`--resume` keeps neither (kb:fact/resume-needs-plugin-and-settings-flags-again). The switch
defaults to off and then remembers the folder's last choice; on Resume, a past session that ran in
Muster before takes the setting it had.

It also closes TODO.md's "Six command-line gaps the Muster plugin's evals found": `session unread`
on a non-idle session refuses instead of silently doing nothing; `this` names the session a command
runs in; `musterd help diff comment` and `diff tick` show their shapes; `musterd version` exists;
`session note -append` adds to a note; and every Claude pane and shell terminal carries the daemon's
data dir, so `musterd` run inside one reaches the daemon that launched it. The skill and its allow
list are updated to match.

Last, #130: switching tabs in the launch dialog (New / Resume) or the Settings dialog (General /
Notifications) changes the dialog's size. Both keep one size across their tabs. Mockups:
`plans/muster-plugin-harness/mockups/` (control A chosen 2026-12-08).

## Requirements

### Must Have

- [ ] REQ-1: On every start the daemon writes the embedded plugin (its `.claude-plugin/plugin.json`, `skills/cli/SKILL.md` and `settings.json`) into `<data-dir>/plugin/`, replacing whatever an earlier binary left there. → D1, D2
- [ ] REQ-2: A launch with `plugin: true` starts `claude` with `--plugin-dir <data-dir>/plugin --settings <data-dir>/plugin/settings.json`. → D3, E1
- [ ] REQ-3: A launch with `plugin` false or absent passes neither flag. → D4
- [ ] REQ-4: The session row keeps the launch's plugin choice, carried as `plugin` on the Session object. → D5
- [ ] REQ-5: Resuming an ended session passes both flags iff its row's `plugin` is true. → D6
- [ ] REQ-6: Restarting a session passes both flags iff its row's `plugin` is true. → D7, E2
- [ ] REQ-7: A resume from the list with `plugin: true` passes both flags and records `plugin` on the new row. → D8
- [ ] REQ-8: Every launch (either request form) records its `plugin` value as the repo row's `lastPlugin`. → D9
- [ ] REQ-9: The New tab shows an **Include Muster Claude Plugin** switch under Start in, with the hint line, off for a folder with no remembered choice. → R1
- [ ] REQ-10: The New tab's switch shows the folder's `lastPlugin` when the folder has one. → E3
- [ ] REQ-11: Launching with the switch on sends `plugin: true`; off sends `plugin: false`. → E1, W1
- [ ] REQ-12: The Resume tab shows the same switch under Group. → R2
- [ ] REQ-13: Picking a past session whose `plugin` is known sets the switch to it and the hint says it was kept from that session's earlier Muster launch. → E4
- [ ] REQ-14: Picking a past session whose `plugin` is null sets the switch to the folder's `lastPlugin` (off when none) with the folder-choice hint. → E5
- [ ] REQ-15: `GET /api/past-sessions` carries each entry's `plugin`: the value on the most recent Muster row bound to that Claude session id, or null when no row is. → D10
- [ ] REQ-16: The launch dialog keeps one height across New and Resume. → R3
- [ ] REQ-17: On Resume the past-sessions list takes the spare height and scrolls inside itself. → R4
- [ ] REQ-18: The Settings dialog keeps one height across General and Notifications. → R5
- [ ] REQ-19: Every Claude pane carries the daemon's data dir in `MUSTER_DATA_DIR`. → D11
- [ ] REQ-20: Every shell terminal Muster starts (a session's terminals and the global terminal) carries `MUSTER_DATA_DIR` too. → D12
- [ ] REQ-21: A `musterd` client command with no `-data-dir` uses `MUSTER_DATA_DIR` when it is set, else the default; `-data-dir` always wins. → D13, E6
- [ ] REQ-22: Starting the daemon ignores `MUSTER_DATA_DIR`. → D14
- [ ] REQ-23: `PUT /api/sessions/{id}/unread` with `unread: true` on a session that is not idle answers `409 not_idle`. → D15
- [ ] REQ-24: `musterd session unread <id> on` on a non-idle session prints the daemon's message and exits 1. → D16
- [ ] REQ-25: Any `<id>` argument of a client command accepts `this`, read from `MUSTER_SESSION`. → D17
- [ ] REQ-26: `this` with `MUSTER_SESSION` unset or empty is a usage error (exit 2) naming the cause. → D18
- [ ] REQ-27: `musterd help diff comment` shows the comment's JSON shape with an example. → D19
- [ ] REQ-28: `musterd help diff tick` says what a tick key is, with an example. → D20
- [ ] REQ-29: `musterd version` prints this binary's version and needs no running daemon. → D21
- [ ] REQ-30: `musterd session note <id> -append <text>` adds the text to the end of the note on a new line, or sets it when there is no note. → D22, E7 *Amended 2026-12-08 (review cycle 1, browser Decision 1; developer chose option A): separated from the existing note by a blank line, so it renders as its own paragraph — plans/muster-plugin-harness/decisions/note-append-separator/decision.md.*
- [ ] REQ-31: `musterd session launch -plugin` sends `plugin: true`, in both the new and `-resume` forms. → D23
- [ ] REQ-32: The skill names `this`, `version` and `-append`, and `settings.json` allows `musterd version`. → D24
- [ ] REQ-33: Canary runs Q to S take their `claude` argv from `BuildArgv` with the plugin on. → D25

### Should Have

- [ ] REQ-34: A `409 not_idle` answer to the card menu's Mark as unread shows no error; the card already shows the session's state. → W2

### Nice to Have

Nothing.

## Protocol Contract

Delta against `docs/protocol.md` (merged there on approval; `docs/features/<f>/contract.md` regenerates).

### HTTP: POST /api/sessions — `plugin` added (`kb:anchor/sessions.create`)
**Auth**: UI cookie, unchanged.
**Request** — either form (launch, and resume from the list) may also carry:
```json
{ "plugin": "boolean, optional — absent means false. True loads the Muster plugin: claude gets --plugin-dir <data-dir>/plugin --settings <data-dir>/plugin/settings.json"}
```
It is allowed with `resumeSessionId` (it is not one of the fields that form refuses). Checked with
the other `invalid_request` rules, after `effort`.
**Response 201:** the Session object, now with `plugin` (below).
**Errors** (added):
- 400 `invalid_request` when `plugin` is present and not a boolean:
  `{"error": {"code": "invalid_request", "message": "plugin must be a boolean"}}`
Side effects (added): the session row stores `plugin`; the repo row's `lastPlugin` becomes the
request's `plugin` value (false when absent), in both forms.

### WS: daemon→UI `sessionUpsert` / snapshot — Session gains `plugin` (`kb:anchor/ws.session`)
```json
{ "plugin": "boolean — true iff the session was launched with the Muster plugin; never changes after the row is created. Rows from before this change are false." }
```

### HTTP: POST /api/sessions/{id}/resume and the restart path — behaviour only (`kb:anchor/sessions.resume`)
No shape change. The spawned `claude` gets `--plugin-dir` and `--settings` iff the row's `plugin` is
true (kb:fact/resume-needs-plugin-and-settings-flags-again). A restart is Stop then this Resume, so it
follows the same rule.

### HTTP: GET /api/repos — `lastPlugin` added (`kb:anchor/repos.list`)
```json
{ "lastPlugin": "boolean | null — the plugin value of the last launch here; null before any launch since this change" }
```

### HTTP: GET /api/past-sessions — `plugin` added per entry (`kb:anchor/pastsessions.list`)
```json
{ "plugin": "boolean | null — the plugin value of the most recently created Muster row bound to this claudeSessionId (alive or ended); null when no Muster row is" }
```

### HTTP: PUT /api/sessions/{id}/unread — `true` on a non-idle session refused (`kb:anchor/sessions.unread`)
**Auth**: UI cookie, unchanged. **Request** unchanged.
**Response 204:** unchanged for every case that is not the one below, including `true` on a session already unread.
**Errors** (added, checked after `404 unknown_session`):
- 409 `not_idle` when `unread` is `true` and the session's state is not `idle`; nothing is written or broadcast:
  `{"error": {"code": "not_idle", "message": "only an idle session can be marked unread"}}`

### Pane environment (`kb:anchor/ingest.envelope`)
Every Claude pane and every shell terminal Muster starts carries `MUSTER_DATA_DIR`, the daemon's
data dir as an absolute path. Shell terminals still carry no `MUSTER_SESSION`.

## Schema Changes

Migration `0023_plugin.sql`, forward-only:
```sql
ALTER TABLE session ADD COLUMN plugin INTEGER NOT NULL DEFAULT 0; -- 1 iff launched with the Muster plugin
ALTER TABLE repo ADD COLUMN last_plugin INTEGER;                   -- the plugin value of the last launch here; NULL before any
```

## UI Specifications

Design authority: `docs/design/design-system.md` §5 (Switch) and the launch-dialog sections of
`docs/design/ux-flows.md` §1; mockups `plans/muster-plugin-harness/mockups/plugin-control.html`
(option A) and `resume-and-size.html`.

### Views
- **Launch dialog, New tab** — a `Plugin` row under Start in: the existing switch component
  (`input type=checkbox role=switch class=switch`) labelled `Include Muster Claude Plugin`, with a
  hint line under it: `Claude can read and change this session in Muster (notes, title, groups…) with
  the musterd command line. Ending or removing sessions still asks.`
- **Launch dialog, Resume tab** — the same row in the slot under Group (the Group row's own slot).
  Its hint reads `Kept from this session's earlier Muster launch.` when the picked entry's `plugin`
  is known, otherwise `This folder's last choice.`; with no entry picked, the folder-choice hint.
- **Launch dialog, both tabs** — one height: the New tab's. On Resume the past-sessions list fills
  the height left over and scrolls inside itself.
- **Settings dialog, both tabs** — one height: the taller tab's. The shorter tab leaves space below.

### User Flows
1. Open the dialog on a folder never launched with a plugin choice → switch off, folder-choice hint
   not shown on New (New always shows the fixed hint).
2. Turn the switch on, Launch → `POST /api/sessions` carries `plugin: true`; the next open on that
   folder shows it on.
3. Resume tab → pick a past session that ran in Muster with the plugin → switch on, "Kept from…"
   hint. Pick one that never ran in Muster → switch takes the folder's last choice, folder hint.
   Either can be changed before Launch.
4. Switch tabs New ↔ Resume, or General ↔ Notifications in Settings → the dialog's size does not
   change.

### Testable UI Elements

| Element | Role | Name / Text Pattern | Notes |
|---------|------|---------------------|-------|
| New tab plugin switch | `switch` | `Include Muster Claude Plugin` | native checkbox with `role="switch"`, named by its `<label>` |
| New tab plugin hint | — | `Claude can read and change this session in Muster (notes, title, groups…) with the musterd command line. Ending or removing sessions still asks.` | text under the switch |
| Resume tab plugin switch | `switch` | `Include Muster Claude Plugin` | the same node moved into the Resume slot, as the Group row is, or a second one: the implementer's choice; exactly one is visible per tab |
| Resume kept hint | — | `Kept from this session's earlier Muster launch.` | shown iff the picked entry's `plugin` is not null |
| Resume folder hint | — | `This folder's last choice.` | shown otherwise |

### Invariants
- **INV-1**: a session's `claude` argv carries `--plugin-dir` and `--settings` iff its row's `plugin` is true — from launch, resume of an ended session, restart, and resume from the list. → D3, D4, D6, D7, D8
- **INV-2**: a row's `plugin` never changes after the row is created — no hook, resume, restart, `/clear` rebind or reconcile writes it. → D26
- **INV-3**: every pane Muster starts (Claude pane, session terminal, global terminal) carries `MUSTER_DATA_DIR` equal to the running daemon's data dir, with other sessions present. → D11, D12
- **INV-4**: the launch dialog's height is the same on both tabs, from every state the Resume tab can show (no folder, empty list, a list longer than fits, the fetch error). → R3, E8

## Standing Cases

| Surface | Case | What happens | Checked by |
|---|---|---|---|
| Launch dialog, New tab | no-data | the switch is off until the repos answer, then follows `lastPlugin` unless the user changed it first, as Model does (kb:adr/launch-restore-from-last-known-repos-at-open) | E3 |
| Launch dialog, New tab | daemon-down | the plugin row shows and toggles like the other fields; Launch fails as it does today | R6 |
| Launch dialog, New tab | empty, all-ended, emptied | n/a — the row is one switch and a fixed hint, never a list, and shows no sessions | n/a |
| Launch dialog, New tab | overlay | n/a — the dialog is the modal; nothing opens over the plugin row | n/a |
| Launch dialog, New tab | smallest-host | the hint wraps inside the dialog and the one-height rule holds | R7 |
| Launch dialog, New tab | other-hosts | n/a — one dialog, opened the same way from Focus and Tiles | n/a |
| Launch dialog, Resume tab | no-data | before the list answers the switch shows the folder's last choice with the folder hint; the list area keeps the fixed height | R2 |
| Launch dialog, Resume tab | daemon-down | the fetch-error line sits inside the same height; the switch still toggles | R8 |
| Launch dialog, Resume tab | empty | the empty-list line sits inside the same height; folder hint | R4 |
| Launch dialog, Resume tab | all-ended | n/a — the list shows Claude Code transcripts, not Muster sessions' states | n/a |
| Launch dialog, Resume tab | emptied | the filter hiding every row keeps the height; a pick that was filtered away drops back to the folder hint | E8 |
| Launch dialog, Resume tab | overlay | n/a — nothing opens over the Resume slot | n/a |
| Launch dialog, Resume tab | smallest-host | the list shrinks first and scrolls; the slot stays visible | R7 |
| Launch dialog, Resume tab | other-hosts | n/a — one dialog | n/a |
| Launch dialog, both tabs | no-data, daemon-down, empty, emptied | the height is the New tab's in every Resume state | R3, R4, R8, E8 |
| Launch dialog, both tabs | all-ended, overlay, other-hosts | n/a — as above | n/a |
| Launch dialog, both tabs | smallest-host | below the dialog's height the body scrolls as today, the same on both tabs | R7 |
| Settings dialog, both tabs | no-data, daemon-down | Settings shows the prefs it holds; size unchanged across tabs | R5 |
| Settings dialog, both tabs | empty, all-ended, emptied | n/a — fixed controls, no list of sessions | n/a |
| Settings dialog, both tabs | overlay | n/a — the dialog is the modal | n/a |
| Settings dialog, both tabs | smallest-host | below its height the body scrolls, the same on both tabs | R5 |
| Settings dialog, both tabs | other-hosts | n/a — one dialog | n/a |
| daemon | hook-loss, clear, pane-death | nothing reads hooks or the pane for `plugin`; a `/clear` rebind or pane death leaves it (INV-2) | D26 |
| daemon | restart | the plugin is rewritten; rows keep `plugin`; a resume after the restart still passes the flags | D2, D6 |
| daemon | null-yet | `lastPlugin` null before any launch since this change, and a listed entry's `plugin` null with no Muster row: the switch takes off / the folder's choice | D9, D10 |

## Affected Files

Entry points, not a fence (§4).

### Daemon (daemon-impl)
- `internal/claudecode/launch.go` — REQ-2, REQ-3: the plugin flags join the argv when asked for.
- new under `internal/claudecode/plugin*.go` — REQ-1: embedding the plugin folder and writing it to a data dir.
- `internal/claudecode/plugin/skills/cli/SKILL.md` — REQ-32: `this`, `version`, `-append`.
- `internal/claudecode/plugin/settings.json` — REQ-32: allow `musterd version`.
- `cmd/musterd/main.go` — REQ-1, REQ-22: write the plugin at start; the daemon's own `-data-dir` default ignores the environment.
- `internal/server/launcher.go` — REQ-2, REQ-5, REQ-6, REQ-8, REQ-19: the request field, the row and repo writes, the flags on launch and resume, the pane env.
- `internal/server/launcherpast.go` — REQ-7: the flags on resume from the list.
- `internal/server/launcherpastlist.go` — REQ-15: each entry's `plugin`.
- `internal/server/repos.go` — REQ-8: `lastPlugin` on the wire.
- `internal/server/sessionwire.go` — REQ-4: `plugin` on the Session object.
- `internal/server/shellregistry.go` — REQ-20: `MUSTER_DATA_DIR` in session and global terminals.
- `internal/server/rail.go` — REQ-23: `409 not_idle`.
- `internal/store/migrations/0023_plugin.sql` (new) and the store's session/repo code — REQ-4, REQ-8.
- `internal/session/` session model — REQ-4, INV-2.
- `internal/cli/call.go` — REQ-21, REQ-25, REQ-26: data dir from the environment; `this`.
- `internal/cli/cmd_session.go` — REQ-24, REQ-30, REQ-31: unread's refusal, `-append`, `-plugin`.
- `internal/cli/cmd_misc.go` — REQ-29: `version`.
- `internal/cli/cmd_diff.go`, `internal/cli/help.go` — REQ-27, REQ-28: the help text.
- `internal/tmux/tmux.go` — REQ-19, REQ-20: scrub `MUSTER_DATA_DIR` from the tmux client's inherited env as `MUSTER_SESSION` is.
- `test/canary/harness_plugin_test.go` — REQ-33: runs Q to S take their argv from `BuildArgv`.
- `internal/server/renderfix_scenarios_launch.go`, `internal/server/renderfix_scenarios_misc.go` — the two new render scenarios.

### Web (web-impl)
- `web/index.html` — REQ-9, REQ-12: the plugin row.
- `web/src/features/launch.ts` — REQ-9, REQ-11: the switch on New and the request field.
- `web/src/features/launchresume.ts` — REQ-12, REQ-13, REQ-14: the row on Resume and its value from the picked entry.
- `web/src/features/launchrestore.ts` — REQ-10, REQ-14: `lastPlugin` restored like the other fields.
- `web/src/api/launch.ts` — REQ-11, REQ-15: request and listing parsers.
- `web/src/protocol/` Session type — REQ-4.
- `web/src/features/actions.ts` — REQ-34: `409 not_idle` on Mark as unread is quiet.
- `web/src/features/settings.ts`, `web/src/features/settingstab.ts` — REQ-18.
- `web/src/style.css` — REQ-16, REQ-17, REQ-18: the fixed heights and the list's fill.

## Edge Cases

1. A launch with `plugin: true` while `<data-dir>/plugin/` is missing (write failed at start, or deleted since) → `500 launch_failed` naming the plugin, nothing written. → D27
2. A past session bound by several Muster rows over time (resumed from the list more than once) takes the most recently created row's value. → D10
3. A pre-migration row resumes or restarts without the flags (its `plugin` is false). → D6
4. `MUSTER_DATA_DIR` set but pointing at a directory with no `tokens.json` → exit 3 naming that directory, as `-data-dir` does today. → D13
5. A daemon started from inside another daemon's session inherits that daemon's `MUSTER_DATA_DIR`; its own data dir and its panes' value are its own. → D14
6. `this` inside a shell terminal (no `MUSTER_SESSION`) → the usage error. → D18
7. `-append` on a note that ends without a newline adds one before the text; on an empty or whitespace-only note it sets the text alone. → D22 *Amended 2026-12-08 (blank-line separator — plans/muster-plugin-harness/decisions/note-append-separator/decision.md).*
8. `session unread <id> off` on a non-idle session still clears and exits 0. → D16
9. The card menu's Mark as unread raced by a state change answers `409 not_idle`, shown nowhere. → W2
10. The Resume filter hiding every row keeps the dialog's height. → E8
11. The plugin's data-dir path contains a space (the default `Application Support`). → D3
12. Existing tests that pin `204` for `unread: true` on a non-idle session (in `internal/server/rail_test.go`'s neighbourhood) now expect `409 not_idle`. → D15

## Acceptance Criteria

`D*` daemon logic, `W*` web logic, `R*` render (no daemon), `E*` e2e; ids unique across the section.

### Daemon
- **D1**: after start, `<data-dir>/plugin/` holds the embedded `plugin.json`, `skills/cli/SKILL.md` and `settings.json`, byte for byte.
- **D2**: a start over a data dir holding an older or extra plugin file leaves only the embedded files.
- **D3**: a launch with `plugin: true` builds an argv carrying `--plugin-dir <data-dir>/plugin` and `--settings <data-dir>/plugin/settings.json`, with a data dir containing a space.
- **D4**: a launch with `plugin` false or absent builds an argv with neither flag.
- **D5**: the Session object of a launch with `plugin: true` carries `plugin: true`, and of one without carries `plugin: false`.
- **D6**: resuming an ended row passes both flags iff its `plugin` is true, after a daemon restart included.
- **D7**: restarting a session passes both flags iff its `plugin` is true.
- **D8**: a resume from the list with `plugin: true` passes both flags and its row carries `plugin: true`.
- **D9**: after a launch in either form, `GET /api/repos` shows that folder's `lastPlugin` equal to the request's `plugin` (false when absent).
- **D10**: `GET /api/past-sessions` gives each entry the `plugin` of the most recently created row bound to its Claude session id, or null with no such row.
- **D11**: a Claude pane's environment carries `MUSTER_DATA_DIR` equal to the daemon's data dir, with other sessions present.
- **D12**: a session terminal and the global terminal carry `MUSTER_DATA_DIR`, and still no `MUSTER_SESSION`.
- **D13**: a client command with no `-data-dir` reads `MUSTER_DATA_DIR` when set; `-data-dir` overrides it; neither set uses the default.
- **D14**: the daemon's own data dir is the flag or the default, never `MUSTER_DATA_DIR`.
- **D15**: `PUT /api/sessions/{id}/unread` `{unread: true}` on a non-idle session answers `409 not_idle` and writes and broadcasts nothing.
- **D16**: `musterd session unread <id> on` on a non-idle session exits 1 with the daemon's message; `off` exits 0.
- **D17**: `this` in place of an id resolves to `MUSTER_SESSION`'s value, in single-id and id-list commands.
- **D18**: `this` with `MUSTER_SESSION` unset or empty exits 2 with a message saying the command is not inside a Muster session.
- **D19**: `musterd help diff comment` output contains the comment JSON's fields and one complete example.
- **D20**: `musterd help diff tick` output says what a tick key is and gives an example.
- **D21**: `musterd version` prints the binary's version and exits 0 with no daemon running.
- **D22**: `musterd session note <id> -append <text>` leaves the note as the old text, a newline, then the text; on no note, the text alone. *Amended 2026-12-08 (blank-line separator — plans/muster-plugin-harness/decisions/note-append-separator/decision.md).*
- **D23**: `musterd session launch -plugin` sends `plugin: true`, in the new and the `-resume` forms.
- **D24**: every `musterd` command is allowed, denied or listed under "Needs approval" by the plugin (the existing `TestEveryCommandHasOnePermissionDecision` holds with `version` added).
- **D25**: canary runs Q to S build their argv with `BuildArgv` and add no plugin flag of their own.
- **D26**: no hook, status post, resume, restart, `/clear` rebind or reconcile changes a row's `plugin`.
- **D27**: a launch or resume with `plugin` true while `<data-dir>/plugin/` is missing answers `500 launch_failed` with a message naming the plugin and creates no row.

### Web
- **W1**: the launch request carries `plugin` as the switch's checked state on both tabs.
- **W2**: a `409 not_idle` answer to Mark as unread shows no error line or toast.

### Render
- **R1**: on `empty`, the New tab shows the `Include Muster Claude Plugin` switch unchecked under Start in, with the New hint.
- **R2**: on `empty`, the Resume tab shows the switch under Group with the folder hint.
- **R3**: on `empty`, the launch dialog's height on Resume equals its height on New.
- **R4**: on `empty`, the Resume tab's empty-list line sits inside the same dialog height.
- **R5**: on `settings-tabs`, the Settings dialog's height on Notifications equals its height on General.
- **R6**: on `dead-session` with the daemon marked down, the plugin row shows and can be toggled.
- **R7**: at the smallest supported window, the New tab's hint wraps inside the dialog and the dialog height rule holds.
- **R8**: on `empty`, the Resume tab's fetch-error line sits inside the same dialog height.
- **R9**: on `launch-plugin-remembered`, choosing the recent folder whose last launch had the plugin checks the switch.

### E2E
- **E1**: launching with the switch on starts a session whose spawned `claude` argv carries both flags (the stub records it).
- **E2**: restarting that session spawns `claude` with both flags again.
- **E3**: after a launch with the switch on, reopening the dialog on the same folder shows it on.
- **E4**: on Resume, picking a past session that ran in Muster with the plugin checks the switch and shows the kept hint.
- **E5**: on Resume, picking a past session that never ran in Muster takes the folder's last choice and shows the folder hint.
- **E6**: `musterd session list` run with `MUSTER_DATA_DIR` set to the test daemon's data dir lists that daemon's sessions.
- **E7**: `musterd session note <id> -append` text appears in the dashboard's note panel after the existing note.
- **E8**: with a past-sessions list longer than fits, switching New ↔ Resume and filtering to no rows leaves the dialog's height unchanged.

### Automated Checks

```checks
D100 make test
D101 go build ./...
D102 make lint
D103 make check-render-fixtures
W100 make web-build
W101 make web-test
R100 make render-test
E100 make e2e
```

### Reviewer-Verified

- **V1**: the New and Resume plugin row and the fixed-size dialogs match `mockups/resume-and-size.html` (control A).
- **V2**: no Claude Code flag name or settings path layout appears outside `internal/claudecode` (the hard rule); tests outside it take the names from that package.
- **V3**: the skill text stays a short index that points at `musterd help <command>` (kb:adr/launch-claude-uses-muster-through-per-launch-plugin).

## Doc Delta

**launch** — becomes true:
- The New tab has an `Include Muster Claude Plugin` switch under Start in, off for a folder with no remembered choice and otherwise the folder's last choice, sent as `plugin` (kb:adr/launch-claude-uses-muster-through-per-launch-plugin).
- A session launched with `plugin` true starts `claude` with `--plugin-dir` and `--settings` pointing into the data dir's `plugin/` folder, which the daemon rewrites from the binary on every start; resume and restart pass both again (kb:fact/resume-needs-plugin-and-settings-flags-again).
- The pane environment carries `MUSTER_DATA_DIR` beside `MUSTER_SESSION`.
- The dialog keeps one height across New and Resume; Resume's list fills it and scrolls.

**launch** — stops being true:
- nothing (no sentence says the dialog resizes; the 1000-word cap is checked at reconcile).

**past-sessions** — becomes true:
- The Resume tab has the same switch under Group: a picked session that ran in Muster takes its earlier setting, with a hint saying so; otherwise the folder's last choice.
- Each listed entry carries `plugin`, from the most recent Muster row bound to it, or null.

**past-sessions** — stops being true:
- nothing.

**cli** — becomes true:
- With no `-data-dir`, the client uses `MUSTER_DATA_DIR` when set; the daemon itself never reads it.
- An `<id>` argument accepts `this`, the session the command runs in (`MUSTER_SESSION`); outside a Muster session it is a usage error.
- `musterd version` prints the binary's version without a daemon.
- `session note -append` adds a line to the note, read and written by the client. *Amended 2026-12-08 (blank-line separator — plans/muster-plugin-harness/decisions/note-append-separator/decision.md).*

**cli** — stops being true:
- nothing.

**settings** — becomes true:
- The dialog keeps the taller tab's height on both tabs.

**settings** — stops being true:
- nothing.

**rail** — (Touches; via protocol) `unread: true` on a non-idle session is refused with `409 not_idle`; the card menu treats it as no change.

## Out of scope

- Turning the plugin on or off for an existing session from Muster. The user can still change the plugin's settings from inside Claude Code; Muster does not stop that.
- Any mark on a card, tile or header for a session that has the plugin.
- Re-running `make plugin-eval` — developer-run only (kb:adr/process-plugin-evals-may-use-sonnet-and-opus); the developer runs it after landing.

Nothing is added to `TODO.md` by this plan.

## Implementation Notes

**Hints (non-binding):**
- `go:embed` skips files and folders starting with `.` unless the pattern uses the `all:` prefix — `.claude-plugin/` needs it.
- `buildLaunchEnv` (`internal/server/launcher.go`) is the one place a launch and a resume build the pane env; the shell spawns in `shellregistry.go` pass `nil` env today.
- `tmux.Client` already scrubs `MUSTER_SESSION` from the env it inherits; `MUSTER_DATA_DIR` wants the same, so a daemon started from inside a Muster pane does not leak its parent's value into a server it starts.
- Restart is `EndLocked` then `ResumeLocked` (`internal/server/restart.go`), so REQ-6 rides REQ-5.
- `internal/atomicfile` exists for the plugin write.
- The render harness answers `GET /api/browse` and `GET /api/past-sessions` with 404 (`web/render/past-sessions.spec.ts` header); R2–R4 and R8 use that.
- Canary run Q to S's existing flag-appending is in `test/canary/harness_plugin_test.go`; kb:adr/canary-plugin-runs-pass-the-flags-before-production-does names this plan's change as the end of that departure.

**Facts relied on:** kb:fact/plugin-dir-and-settings-flags-load-per-session,
kb:fact/resume-needs-plugin-and-settings-flags-again, kb:fact/settings-flag-deny-holds-in-bypass-and-auto,
kb:fact/allow-rule-does-not-cover-a-command-with-a-variable — re-checked: all measured on the same
flags in the same per-launch configuration this plan ships; only the plugin folder's location
changes (the data dir), which the canary already uses (space-bearing data dir).

**Decisions** (each a `proposed` ADR at approval, `refs: [plan:muster-plugin-harness]`):
1. The plugin switch defaults off and remembers the folder's last choice; on Resume a known past session's setting wins.
2. The daemon rewrites the plugin into the data dir on every start; a launch needing it when it is missing fails rather than starting without it.
3. `MUSTER_DATA_DIR` in every Muster pane; the client reads it, the daemon never does.
4. `this` as an id keyword, resolved by the client from `MUSTER_SESSION`.
5. `session note -append` is a client-side read then write; no new endpoint (the note is last-write-wins already).
6. `unread: true` on a non-idle session is `409 not_idle`, and the dashboard treats it as no change.
7. The launch and Settings dialogs keep one height across tabs (#130).

**Doc upkeep (orchestrator):** move `TODO.md`'s "Claude uses Muster through a skill plugin" (#125),
"Six command-line gaps the Muster plugin's evals found" and "Switching tabs in the launch and
settings dialogs changes their size" (#130) entries to `docs/history/todo-done.md`; the landing
commit closes #125 and #130. Update the `internal/claudecode/CLAUDE.md` gotcha that says the plugin
is "not yet embedded or loaded".
