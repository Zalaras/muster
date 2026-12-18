# Muster — daemon↔UI protocol

This file is the **contract between `musterd` and the web dashboard**, plus the ingest
surface Claude Code posts into. It is the document the build pipeline treats as shared
state: **no agent changes it unilaterally** — a plan's Protocol Contract section carries
the delta, and the change lands here when the plan is approved.

Authority order: `SPEC.md` decides *what* Muster does; `docs/design/ux-flows.md` decides
*how the interface behaves*; this file decides *what crosses the wire between the two
processes and how state is derived*. Claude Code's own wire formats are **not** specified
here — they live in `docs/history/spikes/canary-fields.md` (measured) and are consumed only inside
`internal/claudecode/` (hard rule). This file references them by field name only where a
derivation rule needs one.

Everything is protocol **version 2**; the version bumps only on a breaking change to an
existing message (additive fields don't bump it). This file carries no provenance — how each
piece arrived is in `docs/history/protocol-changelog.md` and `git log -- docs/protocol.md`.
Sections are addressed by stable `kb:anchor` ids, not numbers: an HTML comment naming the id
sits on the line before each `##`/`###` heading, and code and docs cite a section as
`kb:anchor/<id>` (resolved by `go tool kb`; the id table is `docs/protocol-anchors.tsv`).

---

<!-- kb:anchor conventions -->
## Conventions

- **JSON everywhere**, UTF-8. Field names are **camelCase** (Claude Code's snake_case
  stops at the adapter boundary).
- **Timestamps are RFC3339 UTC strings** (`"2026-08-20T09:15:00Z"`). The adapter converts
  Claude Code's epoch integers (`resets_at`) before they reach this protocol.
- **`null` means unknown, and renders as the word "unknown"** — never as 0, never as an
  empty gauge (`kb:adr/usage-unknown-renders-word-not-track`). Absent optional fields mean "not applicable", not unknown.
- **Additive evolution**: clients ignore unknown message types and unknown fields; the
  daemon ignores unknown fields in requests. This is what lets later plans extend the protocol
  without version bumps.
- IDs: `session.id` and `repo.id` are daemon-assigned integers (SQLite rowids), opaque to
  the UI. Claude's `session_id` is a separate string attribute (`claudeSessionId`) and is
  **never** an identity key (`kb:fact/clear-mints-new-session-id` — `/clear` mints a new one in the same pane).

<!-- kb:anchor transport -->
## Transport & auth

- Daemon binds `127.0.0.1` only, one port (default from config; E2E allocates per run).
- Serves: static dashboard (`/`), UI API (`/api/…`), UI WebSocket (`/ws`), terminal
  WebSockets (`/ws/terminal/{id}`, `/ws/shell/{id}/{n}`), ingest (`/ingest/…`), health (`/healthz`).
- **Two tokens, distinct lifecycles** (both random, generated at first run, stored in kv):
  - **UI token** — carried once in the launcher's URL, exchanged at `GET /auth` for a
    cookie. Cookie: `muster_auth_<port>` (the port of the request's `Host`, so daemons on one
    host never replace each other's cookie; a `Host` with no port gets bare `muster_auth`; on a
    `Host` with a port, a valid bare `muster_auth` from an older daemon is accepted and re-set
    under the port name — `kb:adr/connection-auth-cookie-named-by-port`), `HttpOnly`,
    `SameSite=Strict`, no `Secure` (localhost HTTP). Every `/api/*`, `/ws*` and static
    request without a valid cookie → `401` (API/WS) or redirect-to-nowhere page telling the
    user to relaunch (static).
  - **Ingest token** — embedded in the ingest URL path that Muster writes into each
    directory's project-scoped Claude Code settings. Keeps a random webpage (or a stray
    local process) from POSTing forged events; it grants nothing else. Same-user malware
    reading it is the accepted residual risk (`kb:spec/connection`).
- **WS hardening**: the daemon rejects WebSocket upgrades whose `Origin` header is
  present and not the daemon's own origin. Belt to the SameSite braces.
- Errors (HTTP, non-2xx): `{"error": {"code": "<machine_token>", "message": "<human>"}}`.
  `message` is display text for the user — never a wrapped tool or OS error string; those go
  to the daemon log.
  Codes are stable strings (`unauthorized`, `invalid_request`, `not_found`,
  `launch_failed`, `capture_expired`, `issue_auth_failed`, `issue_post_failed`, …); the UI
  may switch on them.

<!-- kb:anchor http -->
## HTTP endpoints — UI

| Method & path | Purpose |
|---|---|
| `GET /healthz` | Liveness; **unauthenticated**. `200 {"status":"ok","version":"<daemon>"}` |
| `GET /auth?token=…` | Exchange UI token for cookie; `303` → `/` |
| `GET /` + assets | Dashboard (cookie required) |
| `GET /api/state` | Full snapshot as JSON — same object as the WS `snapshot` payload (`kb:anchor/ws.snapshot`). E2E oracle and debugging; the UI itself uses the WS |
| `POST /api/sessions` | Launch a session |
| `GET /api/repos` | Directory picker list |
| `GET /api/browse` | Folder-browser directory listing (`kb:anchor/browse.get`) |
| `GET /api/past-sessions` | A directory's Claude Code sessions, from its transcripts (`kb:anchor/pastsessions.list`) |
| `PUT /api/prefs` | Persist UI preferences (view, tile limit, rail, theme, hide ended, notifications…) |
| `POST /api/usage/refresh` | Force an immediate usage fetch |
| `PUT /api/sessions/{id}/pin` | Pin or unpin a session, renumbering `railPos` (`kb:anchor/sessions.pin`) |
| `PUT /api/sessions/{id}/unread` | Mark a session read or unread (`kb:anchor/sessions.unread`) |
| `PUT /api/sessions/order` | Reorder the rail and set the pinned block in one atomic call (`kb:anchor/sessions.order`) |
| `PUT /api/sessions/group` | Move sessions into a group, or out to Ungrouped (`kb:anchor/sessions.group`) |
| `POST /api/sessions/end` | Stop several sessions in one batch (`kb:anchor/sessions.end-many`) |
| `POST /api/sessions/remove` | Remove several sessions in one batch (`kb:anchor/sessions.remove-many`) |
| `POST /api/groups` | Create a rail group, optionally moving sessions into it (`kb:anchor/groups.create`) |
| `PUT /api/groups/{id}` | Rename or collapse a group; `0` is the Ungrouped section (`kb:anchor/groups.update`) |
| `PUT /api/groups/order` | Set the section order, Ungrouped included (`kb:anchor/groups.order`) |
| `PUT /api/groups/collapsed` | Collapse or expand every section at once (`kb:anchor/groups.collapsed`) |
| `DELETE /api/groups/{id}` | Delete a group, choosing what happens to its sessions (`kb:anchor/groups.delete`) |
| `GET /api/sessions/{id}/pane` | Last captured pane screen (`kb:anchor/sessions.pane`) — display source only |
| `POST /api/sessions/{id}/resume` | `claude --resume` a dead session in a fresh pane (`kb:anchor/sessions.resume`) |
| `POST /api/sessions/{id}/end` | Kill a live session's tmux session (`kb:anchor/sessions.end`) |
| `DELETE /api/sessions/{id}` | Remove a session (ends it first if live); broadcasts `sessionRemoved` (`kb:anchor/sessions.remove`) |
| `POST /api/issue/captures` | Take an allowlisted state snapshot and hold it (`kb:anchor/issue.captures`) |
| `POST /api/issues` | File a held capture as a GitHub issue (`kb:anchor/issue.create`) |
| `POST /api/sessions/{id}/locate` | Resolve a dropped file's bytes to its original on-disk path (`kb:anchor/sessions.locate`) |
| `PUT /api/sessions/{id}/title` | Set or clear a session's title override (`kb:anchor/sessions.title`) |
| `DELETE /api/sessions/{id}/effort-warning` | Dismiss a session's launch-mismatch effort warning (`kb:anchor/sessions.effort-warning-dismiss`) |
| `PUT /api/sessions/{id}/note` | Set or clear a session's note (`kb:anchor/sessions.note`) |
| `POST /api/sessions/{id}/shell` | Ensure a session has at least one terminal, spawning terminal 1 if none runs (`kb:anchor/sessions.shell`) |
| `POST /api/sessions/{id}/shells` | Spawn a new terminal at the lowest free number (`kb:anchor/sessions.shell`) |
| `PUT /api/sessions/{id}/shells/{n}/name` | Set or clear a terminal's name (`kb:anchor/sessions.shell`) |
| `DELETE /api/sessions/{id}/shells/{n}` | End one terminal (`kb:anchor/sessions.shell`) |
| `GET /api/sessions/{id}/reader` | List a session's readable markdown and its plan slot; runs the plan scan (`kb:anchor/sessions.reader`) |
| `GET /api/sessions/{id}/reader/file` | Serve one confined markdown file as `text/markdown` (`kb:anchor/sessions.reader-file`) |
| `GET /api/sessions/{id}/diff/summary` | Counts and fingerprints of the launch checkout's two diff scopes, plus open comments (`kb:anchor/diff.summary`) |
| `GET /api/sessions/{id}/diff` | One scope's full diff (`kb:anchor/diff.read`) |
| `GET /api/sessions/{id}/diff/review` | The session's diff comments and review ticks (`kb:anchor/diff.review`) |
| `PUT /api/sessions/{id}/diff/comments/{commentId}` | Create or replace one diff comment (`kb:anchor/diff.comment`) |
| `DELETE /api/sessions/{id}/diff/comments/{commentId}` | Delete one diff comment (`kb:anchor/diff.comment-delete`) |
| `POST /api/sessions/{id}/diff/ticks` | Add and remove review tick keys (`kb:anchor/diff.ticks`) |
| `PUT /api/notify/presence` | A tab reports visibility, focus and browser permission for notification delivery (`kb:anchor/notify.presence`) |
| `POST /api/notify/test` | Send a test notification to the asking tab (`kb:anchor/notify.test`) |

Design rule: **commands travel over HTTP; the WS pushes state one way (server→client)**.
Rationale: idempotency and errors are natural in request/response, the E2E harness can
drive every action without a socket, and the WS stays a pure ordered event stream. The
only client→server WS traffic in v1 is terminal input/resize on the terminal sockets (`kb:anchor/terminal.ws`,
`kb:anchor/terminal.shell-ws`).

<!-- kb:anchor sessions.create -->
### `POST /api/sessions`

```jsonc
// request
{
  "directory": "/Users/bob/code/Projects/muster",  // required, absolute
  "title": "flaky-e2e-hunt",                          // optional → `claude --name`
  "model": "opus",                                     // required; passed to `--model` verbatim — any non-empty string the installed Claude Code's model catalog does not refuse (pre-check below; UI offers sonnet/opus/haiku/fable presets + free-text override)
  "permissionMode": "acceptEdits"                      // required: "default" | "plan" | "acceptEdits" | "auto" | "bypassPermissions" — seeds the latch (kb:anchor/state.transitions).
                                                       // "default" is Claude Code's manual mode (UI label "manual"). Every value is sent as an
                                                       // explicit `--permission-mode` flag: with no flag Claude Code starts in its configured
                                                       // default, which can be auto (kb:fact/permission-mode-no-flag-follows-configured-default).
                                                       // "bypassPermissions" (UI label "bypass") behind the dialog's guardrails
                                                       // (kb:adr/launch-bypass-offered-with-danger-guardrails); dontAsk is not offered.
  "effort": "high"                                     // optional: "low" | "medium" | "high" | "xhigh" | "max" | null; absent or null = Claude Code decides
                                                       // (no --effort, kb:adr/launch-effort-default-sends-no-flag). A level is passed as `--effort <level>`
                                                       // (kb:fact/effort-flag-values) and recorded as the repo row's lastEffort (null for absent/null); the
                                                       // session's effort starts null and its first status-line report is checked against it (effortWarning,
                                                       // kb:anchor/ws.session).
  "plugin": true                                       // optional boolean, absent = false; allowed in both request forms. True loads the Muster plugin:
                                                       // claude gets `--plugin-dir <data-dir>/plugin --settings <data-dir>/plugin/settings.json`
                                                       // (kb:adr/launch-claude-uses-muster-through-per-launch-plugin). Stored on the row as the Session's
                                                       // `plugin` and as the repo row's lastPlugin (false when absent), in both forms. Not a boolean →
                                                       // 400 invalid_request "plugin must be a boolean", checked after effort. With plugin true and
                                                       // <data-dir>/plugin missing → 500 launch_failed naming the plugin, nothing written.
}
// response: 201 + the Session object (kb:anchor/ws.session), state "started"
```

**Resume from the list** — the second request form, from the launch dialog's Resume tab:

```jsonc
{ "directory": "/Users/bob/code/Projects/muster",       // required, absolute; the directory the list was read for
  "resumeSessionId": "3f2a…" }                          // required; a claudeSessionId from kb:anchor/pastsessions.list for this directory
// title, model and permissionMode must be absent, effort absent or null; no model pre-check runs
// response: 201 + the Session object, state "started", broadcast before any hook, as for a launch
```

It spawns `claude --resume <id> --permission-mode <mode> [--effort <level>]` with no `--model` and no `--name`:
`<mode>` is the transcript's last recorded permission mode, or `default` when it records none
(kb:fact/resume-restores-model-and-mode-except-plan, kb:adr/launch-resume-in-original-mode-else-default);
`<level>` is the top-level `effort` of the transcript's last `assistant` line, verbatim, and `--effort` is
omitted when none is recorded (kb:fact/resume-does-not-restore-effort, kb:adr/launch-resume-passes-past-effort).
The row is seeded from the listing: `title` is the past session's title (null without one),
`model` is `{"id": <the transcript's last assistant model>, "displayName": <the same id>}` or null,
`permissionMode` is `{"value": <mode passed>, "source": "seed"}`, `effort` is `{"level": <level passed>}` or null
when none was passed, and `effortWarning` is null with no check pending. `claudeSessionId` stays null
until the enveloped `SessionStart{source:"resume"}` binds it. The repo row's MRU position and
launch count advance; its `lastModel`/`lastPermissionMode`/`lastEffort` are left as they were (a new repo row
gets all three null), and its `lastPlugin` becomes the request's `plugin`. Checked in the order directory → combination → existence → already open:

- `400 invalid_request` — `resumeSessionId` with `title`, `model`, `permissionMode` or a non-null `effort`:
  `{"error": {"code": "invalid_request", "message": "resumeSessionId cannot be combined with title, model, permissionMode or effort"}}`;
  an empty one: `{"error": {"code": "invalid_request", "message": "resumeSessionId must not be empty"}}`
- `404 unknown_claude_session` — no transcript for that id among the directory's past sessions:
  `{"error": {"code": "unknown_claude_session", "message": "no Claude Code session with that id in this directory"}}`
- `409 already_open` — an alive Muster session is bound to it, or was spawned to resume it and has not bound yet; `id` names it:
  `{"error": {"code": "already_open", "message": "that Claude Code session is already open in Muster", "id": 7}}`
- `500 launch_failed` — as for a launch.

Pre-check (kb:adr/launch-model-check-cached-per-binary-identity): after the `invalid_request`
rules and before any side effect, the daemon takes the model's verdict from the catalog cache
`kb:anchor/models.check` describes; on a miss it runs the zero-token check once and caches a
definite verdict. `unrecognized` refuses the launch with `400 model_unrecognized` and nothing is
written; `unchecked` (the check could not run, timed out, or the binary could not be identified)
lets the launch proceed.

Side effects (ux-flows §1.3): upsert `repo` row; create the tmux window on the `muster`
socket with `MUSTER_SESSION` set in the pane environment (`kb:anchor/ingest.envelope`); ensure the directory's
`.claude/settings.local.json` (gitignored by Claude Code — measured, `kb:anchor/ingest.envelope`) registers
Muster's hooks/status-line/ingest URLs;
insert the session row and broadcast `sessionUpsert` **immediately** — before any hook
arrives, because the first hook may be a long way off (trust prompt, ux-flows §1.4).
Errors: `400 invalid_request` (missing/relative directory; empty/unknown
`permissionMode` — message `permissionMode must be one of default, plan, acceptEdits, auto, bypassPermissions`;
`effort` neither null nor one of the five levels, checked after `permissionMode` — e.g.
`{"error": {"code": "invalid_request", "message": "effort must be one of low, medium, high, xhigh, max"}}`;
empty `model`; directory that does not exist or is not a directory),
`400 model_unrecognized` (the pre-check above — checked after every `invalid_request` rule, so
a request invalid both ways reports `invalid_request`; message `Claude Code doesn't recognise the
model "<model>" — update Claude Code, or pick another model`, e.g.
`{"error": {"code": "model_unrecognized", "message": "Claude Code doesn't recognise the model \"zephyr\" — update Claude Code, or pick another model"}}`),
`500 launch_failed` (tmux/spawn failure, message carries stderr; also a
`settings.local.json` that exists but is not valid JSON — Muster refuses to guess at
merging into a corrupt file, and the error message names the file).

Session ids are allocated monotonically and floored above every `muster-<n>` and
`muster-<n>-shell` on the socket (kb:adr/lifecycle-session-ids-monotonic-never-reused), so an id
is never reissued and a launch cannot collide with a leftover tmux session. Should one appear
anyway — a race, or a second daemon on the socket — the spawn is retried at a higher id, up to
three attempts; `launch_failed` is returned only once those are spent, and its message names the
tmux session. Ids are therefore sparse after a failed launch or a Remove; they were always opaque
to the UI.

**Group** (kb:spec/groups, `kb:anchor/ws.groups`): either request form may carry one of

```jsonc
{ "groupId": 3,              // optional, integer | null — the group the new session joins; absent or null = No group
  "newGroup": "Hotfix" }     // optional, 1–40 after trimming — create this group and put the session in it; exclusive with groupId
```

Checked after every `invalid_request` rule above and the model pre-check, before any side effect:
both keys present → `400 invalid_request`
(`{"error": {"code": "invalid_request", "message": "groupId and newGroup cannot be combined"}}`);
`newGroup` outside its bounds → `400 invalid_request` with `kb:anchor/groups.create`'s `name`
message; `groupId` neither an integer nor null → `400 invalid_request`
(`groupId must be an integer or null`); unknown `groupId` → `404 unknown_group`. With `newGroup` the group row is inserted
immediately before the session row and deleted again by the launch rollback when the spawn or
record step fails — the response is both or neither
(kb:adr/launch-new-group-created-with-the-row-or-not-at-all), and the `groups` broadcast precedes
the session's upsert. The new session's `groupId` is on the `201` Session object, and its
`railPos` puts it at the end of its section.

<!-- kb:anchor models.check -->
### `GET /api/models`

**Auth**: UI cookie (401 `unauthorized` without it).
**Request:** query parameter `model`, given 1 to 8 times; each value non-empty and passed
verbatim as `--model`, the same rule as `kb:anchor/sessions.create`'s `model`. Duplicates are
collapsed. `GET /api/models?model=sonnet&model=opus&model=haiku&model=fable`
**Response 200:**

```jsonc
{ "models": [                                   // one entry per distinct requested model, in first-seen request order
  { "model": "sonnet", "verdict": "recognized" },
  { "model": "fable",  "verdict": "unrecognized",
    "message": "Claude Code doesn't recognise the model \"fable\" — update Claude Code, or pick another model" },
  { "model": "opus",   "verdict": "unchecked" }
] }
// verdict: "recognized" | "unrecognized" | "unchecked"
//   recognized   — the installed binary printed neither unknown-model sentence (kb:fact/unknown-model-warning-names-assumed-window, kb:fact/model-catalog-precheck-zero-token)
//   unrecognized — stderr carried either unknown-model sentence; kb:anchor/sessions.create would refuse it with model_unrecognized
//   unchecked    — the check errored, timed out, or the binary could not be identified; fail-open, a launch would proceed
// message: string, present iff verdict is "unrecognized" — exactly the model_unrecognized message kb:anchor/sessions.create returns for that model
```

The response waits for every requested verdict. A cached one answers at once; an uncached one
runs `claude --bare --no-session-persistence --model <model> -p ""` (≤ 5 s each, zero tokens,
no hooks), all misses in parallel, in a daemon-chosen directory — the catalog is built into the
binary. Definite verdicts are cached in memory against the **binary identity**: the
`-claude-bin` value resolved on `$PATH` with symlinks followed, plus that file's size and
modification time. A Claude Code update, or any replacement of that file, misses on the next
lookup; `unchecked` is never cached. `kb:anchor/sessions.create`'s pre-check reads the same
cache, and concurrent lookups of one model share one run
(kb:adr/launch-model-check-cached-per-binary-identity).

**Errors:**
- 400 `invalid_request`: no `model` parameter, more than 8 distinct values, or an empty value.
  `{"error": {"code": "invalid_request", "message": "model must be given 1 to 8 times, each non-empty"}}`

<!-- kb:anchor repos.list -->
### `GET /api/repos`

`200` → array ordered `pinned DESC, lastLaunchedAt DESC` (ux-flows §1.1):

```jsonc
[{ "id": 3, "path": "/Users/bob/code/Projects/muster", "name": "muster",
   "isGit": true, "branch": "main",            // branch read at request time; null when !isGit
   "pinned": false, "lastLaunchedAt": "2026-08-20T08:01:00Z", "launchCount": 12,
   "lastModel": "opus",                        // model value of the last launch here; null before any
   "lastPermissionMode": "acceptEdits",        // starting mode of the last launch here ("default" | "plan" | "acceptEdits" | "auto"); null likewise
   "lastEffort": "high",                       // effort of the last launch here; null before any and after a launch with Claude Code's default
   "lastPlugin": true }]                       // the plugin value of the last launch here (either form); null before any since the plugin shipped
```

`lastModel`/`lastPermissionMode`/`lastEffort` are the per-directory launch defaults (ux-flows §1.2
"Model and Start in default to whatever was used last, per directory").

Browse… navigates via `GET /api/browse` (`kb:anchor/browse.get`). The earlier "native chooser" note here
was wrong: browsers deliberately never reveal a picked folder's absolute path, so the
dashboard browses via the daemon instead.

<!-- kb:anchor prefs.put -->
### `PUT /api/prefs`

**Auth**: UI cookie (401 `unauthorized` without it).
**Request** (at least one field; unknown fields ignored):

```jsonc
{ "view": "tiles",       // optional: "focus" | "tiles"
  "density": "3x2",      // optional: "2x2" | "3x2" — the Tiles tile limit per tab: 2x2 = 4 tiles, 3x2 = 6; set from Settings
  "usageModel": "Fable",  // optional: 1–32 chars after trim — which per-model weekly window the masthead shows
  "railSort": "manual",   // optional: "manual" | "attention" — the rail's sort mode
  "theme": "dark",        // optional: ^[a-z][a-z0-9-]{0,31}$ — the dashboard theme; "follow" = no override
  "updateCheck": true,    // optional: boolean — whether the daemon checks GitHub Releases for a newer musterd
  "railDensity": "comfortable",   // optional: "compact" | "comfortable" | "expanded" — card density in the rail
  "railActivity": "turn",         // optional: "turn" | "prompt" | "reply" | "both" — which text a card's activity line shows
  "hideEnded": false,             // optional: boolean — hide ended sessions from the rail and from Tiles
  "notifications": {               // optional: merged field by field (events key by key) into the stored object; unknown keys ignored
    "enabled": true,               //   boolean — Notify me
    "channel": "auto",             //   "auto" | "browser" | "inpage"
    "sound": true,                 //   boolean — Play a sound
    "fiveHourAt": 80,              //   50 | 75 | 80 | 90 | 95 | 100 — the 5-hour threshold, percent
    "sevenDayAt": 90,              //   50 | 75 | 80 | 90 | 95 | 100 — the weekly threshold, percent
    "events": { "permission": true, "turnFinished": false, "turnFailed": true, "sessionEnded": true,
                "fiveHour": true, "sevenDay": true, "limitReset": false, "claudeUpdated": true } } }  // each boolean
```

→ `204`, no body. Persisted in kv under one JSON key (survives daemon restarts —
ux-flows §3.8) and re-broadcast to all UI sockets as a `prefs` message carrying the
**full** prefs object, which is how a second window stays in sync. Defaults before any
PUT: `{"view":"focus","density":"2x2","usageModel":"Fable","railSort":"manual","theme":"follow","updateCheck":true,"railDensity":"comfortable","railActivity":"turn","hideEnded":false,"notifications":{"enabled":true,"channel":"auto","sound":true,"fiveHourAt":80,"sevenDayAt":90,"events":{"permission":true,"turnFinished":false,"turnFailed":true,"sessionEnded":true,"fiveHour":true,"sevenDay":true,"limitReset":false,"claudeUpdated":true}}}`.
**Errors:** 400 `invalid_request` — body not JSON, no known field present, a field
value outside its enum (the message names the field, e.g. `railDensity must be one of compact,
comfortable, expanded`), `usageModel` empty / longer than 32 chars, `theme` not
matching its pattern, `updateCheck` or `hideEnded` not a JSON boolean (`{"error": {"code": "invalid_request", "message": "hideEnded must be a boolean"}}`), or a `notifications` value outside its enum
or of the wrong type (the message names the dotted field, e.g. `{"error": {"code": "invalid_request",
"message": "notifications.fiveHourAt must be one of 50, 75, 80, 90, 95, 100"}}`).

`updateCheck`: governs the daemon's **automatic checking only** — a user-initiated check
(`kb:anchor/update.check`) runs whatever this is set to, and the binary never changes
without an explicit `POST /api/update/apply` (`kb:anchor/update.apply`) or `musterd -update`. A change has side
effects beyond the echo: `false` clears `update.available`/`update.checkedAt` and broadcasts
`update` (`kb:anchor/ws.update`); `true` triggers an immediate check. A persisted non-boolean loads as `true`.

`theme`: **opaque to the daemon** beyond the pattern — the
client owns the theme registry (`web/src/theme.ts`), so a new theme never needs a daemon
release. `"follow"` means the dashboard resolves the theme from `claudeTheme.family`
(`kb:anchor/ws.snapshot`): `light` → Light, `dark`/`unknown` → Instrument. A stored name the client no longer
knows resolves the same way as `"follow"`. A persisted value failing the pattern loads as
`"follow"` (same silent fallback as the other fields).

`railSort`: `manual` shows the rail in the user-owned order
(`pinned` block first, then `railPos` — `kb:anchor/ws.session`); `attention` keeps the pinned block first
and sorts the unpinned group by the `kb:anchor/ws.snapshot` attention order. Client-side sort in both cases.

`railDensity`: the card density in the rail — `comfortable` is the reference
render and clamps the activity line to three lines, `compact` clamps the title to one line and
drops the activity line, `expanded` lets the activity line run to however many lines it needs,
and the gauge track renders in all three (kb:adr/rail-card-title-leads-and-density-ramp-corrected).
Chosen from the rail head; the client applies it only from the echo. A persisted value outside
the enum loads as `comfortable`.

`hideEnded`: whether ended sessions are hidden from the rail's cards and section summaries and
from the Tiles tab dots, counts and off-screen row (kb:spec/rail, kb:spec/tiles). Chosen from the
rail's ⋯ menu, the Tiles ⋯ menu or a `N ended hidden · Show` line; the client applies it only from
the echo. A persisted blob with no `hideEnded` key, or a non-boolean one, loads `false` without
disturbing any other pref.

`density`: the Tiles tile limit, per tab — `2x2` holds four tiles, `3x2` six (kb:spec/tiles).
Chosen in Settings › General; the client applies it only from the echo. A persisted value
outside the enum loads as `2x2`.

`railActivity`: which text a card's activity line shows — `turn` (the user's prompt while a turn
is open, Claude's reply once it closes), `prompt`, `reply` or `both`
(kb:adr/rail-activity-line-turn-aware-default-with-pref). Chosen in the Settings dialog; the
client applies it only from the echo. A persisted value outside the enum loads as `turn`.

`notifications`: the notification preferences (kb:spec/notifications). The echo always carries
the full object with every key; an empty `notifications` object is a valid no-op field. A
persisted blob with no `notifications` key, or a key inside it missing or invalid, loads that
key's default without disturbing any other pref.

<!-- kb:anchor sessions.pane -->
### `GET /api/sessions/{id}/pane`

Serves the last screen the daemon captured for the session. The daemon runs
`tmux capture-pane -p` on every liveness tick (~5 s) for each alive session and on End
immediately before the kill; the text is persisted only when it changes. **Display source
only** — never read by the state machine (CLAUDE.md hard rule); never logged (it holds
prompt text).

**Response 200:**
```jsonc
{ "text": "…",                          // last capture-pane -p output, LF-separated, trailing blank lines trimmed
  "capturedAt": "2026-08-26T09:15:00Z" } // when that capture was taken
```
Errors: `404 unknown_session`; `404 no_snapshot` (no capture has succeeded yet). Served for
live sessions too; the UI asks only for `alive:false` ones.

<!-- kb:anchor sessions.resume -->
### `POST /api/sessions/{id}/resume`

No body. Rewrites the directory's `.claude/settings.local.json` (`kb:anchor/ingest.envelope`), then spawns
`claude --model <model.id> --resume <claudeSessionId> [--name <titleOverride>] [--permission-mode <latched>] [--effort <effort.level>]` in a
new tmux session named `muster-<id>` (`--name` only when the override is set, not yet sent and differs
from Claude Code's last-known name; `--effort` only when `effort` and its `level` are non-null,
kb:adr/launch-resume-passes-past-effort), plus `--plugin-dir` and `--settings` iff the row's `plugin` is
true (kb:fact/resume-needs-plugin-and-settings-flags-again; a restart is this path, so it follows the same rule), with the same
pane environment as a launch. The row keeps its Muster `id`; `tmuxTarget`/`tmuxPane` are
the new pane's, `alive:true`, `endedAt:null`, the snapshot is cleared, and a
`sessionUpsert` is broadcast. `effort` and `effortWarning` are unchanged and no effort check becomes
pending. `state` is **unchanged** until the enveloped
`SessionStart(source:"resume", same session_id)` arrives and lands it in `idle` (`kb:anchor/state.transitions`).

A resume cannot renumber — the name is the row's. If `muster-<id>` is **already live** on the
socket, that pane *is* this row's (a failed kill, or a crash between an earlier resume's spawn and
its persist), so the row is repaired from tmux and returned `200` rather than refused: the session
comes back instead of becoming unreachable. Resumes are serialised per session id
(kb:adr/actions-serialized-per-session), so two concurrent resumes spawn exactly once and the
loser sees `409 not_resumable`.

`200` + Session object. Errors: `404 unknown_session`; `409 not_resumable` — still alive,
`claudeSessionId` null, or another alive session is bound to, or pending a resume of, the same `claudeSessionId`
(kb:adr/launch-resume-one-alive-row-per-claude-session); the message names **which**; `409 directory_missing` (the directory no longer exists); `500 launch_failed`
(settings write or tmux spawn failed — row unchanged; never raw tmux stderr for a name collision).

<!-- kb:anchor browse.get -->
### `GET /api/browse`

**Auth**: UI cookie (401 `unauthorized` without it).
**Request:** query param `path` — absolute directory path; omitted → the daemon's
**browse root** (`-browse-root` flag; empty/default = the daemon user's home
directory — E2E passes its per-run scratch dir so browse tests never touch the real
home).
**Response 200:**

```jsonc
{
  "path": "/Users/bob/code",          // the directory listed (absolute, cleaned)
  "parent": "/Users/bob",             // null at the browse root and at filesystem
                                         //   root (the root is the Up ceiling; explicit
                                         //   absolute paths elsewhere stay browsable)
  "dirs": [                              // subdirectories only, dotfiles excluded,
    { "name": "Projects",                //   sorted by name; files never appear
      "path": "/Users/bob/code/Projects",
      "isGit": false }                   // true iff it looks like a git checkout
  ]
}
```

**Errors:**
- 400 `invalid_request`: `path` present but not absolute.
- 404 `not_found`: path doesn't exist or isn't a directory (or is unreadable).

<!-- kb:anchor pastsessions.list -->
### `GET /api/past-sessions`

**Auth**: UI cookie (401 `unauthorized` without it).
**Request:** query parameter `directory`, an absolute directory path.
**Response 200:**

```jsonc
{ "sessions": [                                  // newest first by lastActiveAt, at most 200
  { "claudeSessionId": "3f2a…",                  // the transcript's session id
    "title": "Fix e2e flake in shell.spec",      // string | null — last custom title, else last generated title; null when neither
    "lastPrompt": "the shell spec still fails…", // string | null — latest prompt, first line, truncated to 200 chars
    "lastActiveAt": "2026-09-27T09:12:00Z",      // the transcript file's modification time
    "permissionMode": "plan",                    // string | null — last recorded mode, verbatim (open string); null when none
    "openSessionId": null,                       // number | null — id of an alive Muster session bound to, or pending a resume of, this claudeSessionId
    "plugin": null } ],                          // boolean | null — the plugin value of the most recently created Muster row (alive or ended) bound to this claudeSessionId; null when none is
  "truncated": false }                           // true iff more than 200 matched and only the newest 200 are listed
```

Only sessions whose recorded working directory equals `directory` (symlinks resolved) are listed
(kb:fact/transcript-dir-encoding, kb:fact/transcript-session-lines). A directory Claude Code never
ran in yields `{"sessions": [], "truncated": false}`, as does an unreadable Claude Code projects
directory (logged). Read-only: the daemon never writes there. `openSessionId` is Muster's own
rows only — sessions running outside Muster cannot be detected (kb:fact/no-running-session-signal).
Titles and prompts are never logged.

**Errors:**
- 400 `invalid_request`: `directory` missing or not absolute.
  `{"error": {"code": "invalid_request", "message": "directory must be an absolute path"}}`
- 404 `not_found`: the directory does not exist or is not a directory.
  `{"error": {"code": "not_found", "message": "directory does not exist or is not a directory"}}`

<!-- kb:anchor sessions.end -->
### `POST /api/sessions/{id}/end`

No body. Captures a final pane snapshot, then `tmux kill-session -t muster-<id>`, then
nudges the liveness check. Open terminal sockets for the id close `4001 pane_ended` — but only
once End has cleared its unknown/not-alive gates, so a refused End never tears down a live
session's socket. A `sessionUpsert` with `alive:false` is broadcast before the response. No other
session is touched. Recoverable: the daemon still holds `claudeSessionId`, so `kb:anchor/sessions.resume` can resume it.

The kill is **idempotent** (kb:adr/actions-kill-is-idempotent): a tmux session that is already
gone is a successful kill, so ending a session whose pane died inside the ~5 s liveness window
returns `200` like any other End rather than failing. Calls are serialised per session id
(kb:adr/actions-serialized-per-session), so concurrent Ends converge — the loser gets
`409 not_alive`, never a kill error.

`200` + Session object (`alive:false`, `endedAt` set). Errors: `404 unknown_session`;
`409 not_alive`; `500 end_failed` — a **genuine** kill failure only (tmux unreachable, socket
unreadable, deadline), never an already-gone session.

<!-- kb:anchor sessions.remove -->
### `DELETE /api/sessions/{id}`

No body. If the session is alive, the `kb:anchor/sessions.end` End path runs first (its upsert is broadcast);
then the row is deleted and `sessionRemoved` (`kb:anchor/ws.session-removed`) is broadcast. `event` rows keep their
`session_id` (audit trail). A removed session can no longer be resumed from Muster.

This also kills every terminal tmux
session of the session, `muster-<id>-shell` and `muster-<id>-shell-<n>`, that is running (`kb:anchor/sessions.shell`). `kb:anchor/sessions.end` End deliberately does **not** —
a shell outlives its parent session ending and dies only on Remove (or reconcile).

A not-alive row still gets an idempotent `kill-session` for `muster-<id>` before the delete, so
Remove can never leave an orphaned pane behind. The shell is killed **after** the removal
succeeds: a `500` leaves the shell running and both terminal sockets open, so Remove is
retryable without collateral loss.

`204`. Errors: `404 unknown_session`; `500 end_failed` (alive and the kill genuinely failed — the
row is **not** deleted).

<!-- kb:anchor usage.refresh -->
### `POST /api/usage/refresh`

**Auth**: UI cookie (401 `unauthorized`). No body. Wakes the usage poller for an
immediate fetch, whose result feeds `modelScoped` and the `fiveHour`/`sevenDay` buckets (`kb:anchor/ws.usage`); concurrent requests coalesce into at most one
in-flight fetch. → `202`, no body; the result arrives as a `usage` message. Errors:
`404 not_found` — polling disabled (`musterd -usage-poll 0`).

<!-- kb:anchor sessions.pin -->
### `PUT /api/sessions/{id}/pin`

**Auth**: UI cookie (401 `unauthorized`). **Request:** `{ "pinned": true }` (`pinned`
required, boolean). → `204`, no body. `pinned:true` moves the session to the **bottom of
its section's pinned block** (pinned in order of pinning); `pinned:false` moves it to the **top of
its section's unpinned block** (immediately after the section's last pinned session). The daemon renumbers
whatever `railPos` values are needed to keep `kb:anchor/ws.session`'s invariant (every pinned session's
`railPos` below every unpinned one's within the same section; `railPos` unique). Already in the requested state →
`204` and no broadcast. Otherwise every session whose `pinned` or `railPos` changed is
broadcast as a `sessionUpsert` — and only those. Errors: `400 invalid_request` (body not
JSON / `pinned` missing or not boolean), `404 unknown_session`.

<!-- kb:anchor sessions.unread -->
### `PUT /api/sessions/{id}/unread`

**Auth**: UI cookie (401 `unauthorized`). **Request:** `{ "unread": true }` (`unread`
required, boolean). → `204`, no body. `unread:true` sets the session's `unread` flag iff its
`state` is `idle` (`kb:anchor/ws.session`'s invariant `unread ⇒ state == "idle"`); `unread:false` clears it in any
state. A request that changes nothing — the flag already has the requested value — is `204` with
no write and no broadcast. `true` on a session that is not `idle` (and not already unread) is
refused, with nothing written or broadcast:
`{"error": {"code": "not_idle", "message": "only an idle session can be marked unread"}}` (`409`). A change is persisted like the
daemon-set flag and broadcast as exactly one `sessionUpsert`. The flag set here lasts until the
next attach on either terminal surface (`kb:anchor/terminal.ws`, `kb:anchor/terminal.shell-ws`) or
the session leaves `idle`, as for the daemon-set flag; being focused does not clear it.
Errors: `400 invalid_request` (body not JSON / `unread` missing or not boolean),
`404 unknown_session`, `409 not_idle` (above, checked after `404`).

<!-- kb:anchor sessions.order -->
### `PUT /api/sessions/order`

**Auth**: UI cookie (401 `unauthorized`). **Request:**

```jsonc
{ "ids": [4, 9, 2, 7],   // session ids, no duplicates, each must exist; may be empty
  "pinnedCount": 1,       // integer in [0, len(ids)]: the first pinnedCount ids become pinned
  "groupId": 3 }          // optional, integer | null: when present every listed id also joins that section
                          //   (null = Ungrouped) before the order is applied; absent = membership untouched
```

→ `204`, no body. The first `pinnedCount` ids become `pinned:true`, the rest
`pinned:false`; within a section the listed ids take, in listed order, the `railPos` values
that section already holds, so nothing is renumbered 0..n-1 and a gap survives
(kb:adr/rail-pin-invariant-scoped-per-section; this is how a drag across the pin boundary
pins/unpins in one atomic call). With `groupId` the listed ids are expected to be one
section's cards plus the dragged ones (a selection drag lists several); the daemon does not check that — it applies membership,
then the pinned prefix, then the per-section rebuild. Sessions that exist but are not listed keep their
`pinned` flag and follow the listed ones in their existing relative `railPos` order — an
unlisted *pinned* session is still kept inside its section's pinned block (end of it), re-slotting
the unpinned listed ones, so the `kb:anchor/ws.session` invariant always holds. Every session whose `groupId`, `pinned`
or `railPos` changed is broadcast as a `sessionUpsert`; none if nothing changed. Errors:
`400 invalid_request` — body not JSON, `ids` missing / not an integer array / duplicate or
unknown id, `pinnedCount` missing or outside `[0, len(ids)]`, `groupId` neither an integer nor null
(`groupId must be an integer or null`); `404 unknown_group` — `groupId` names no group. Nothing changes on an error.
Route note: Go's mux prefers the literal `order` segment over `{id}`, so this coexists with
`/api/sessions/{id}/…`.

<!-- kb:anchor sessions.group -->
### `PUT /api/sessions/group`

**Auth**: UI cookie (401 `unauthorized`). **Request:**

```jsonc
{ "ids": [4, 9],       // session ids, no duplicates, each must exist, may be empty
  "groupId": 3 }       // integer | null, required key — null moves them to Ungrouped
```

→ `204`, no body. Each listed session whose `groupId` differs takes the new value and
`railPos = max(railPos)+1` in listed order (the end of the target section, pin flag kept); the
per-section invariant (`kb:anchor/ws.session`) is then re-enforced; every session whose `groupId`,
`pinned` or `railPos` changed is broadcast as a `sessionUpsert` — none when nothing changed.
Sessions outside `ids` never change `groupId` or `pinned`; the target section's other members may
be renumbered within it and are broadcast when they are, and sessions in other sections are untouched.
Route note: the literal `group` segment beats `{id}`. Errors: `400 invalid_request` — body not JSON,
`ids` missing or not an integer array, a duplicate or unknown id:
`{"error": {"code": "invalid_request", "message": "ids must be known session ids without duplicates"}}`;
`groupId` key missing or neither an integer nor null:
`{"error": {"code": "invalid_request", "message": "groupId is required and must be an integer or null"}}`;
`404 unknown_group` — `{"error": {"code": "unknown_group", "message": "unknown group"}}`. Nothing
changes on an error.

<!-- kb:anchor sessions.end-many -->
### `POST /api/sessions/end`

**Auth**: UI cookie (401 `unauthorized`). The batch form of `kb:anchor/sessions.end`.
**Request:** `{ "ids": [4, 9] }` — a non-empty integer array, no duplicates.
**Response 200:**

```jsonc
{ "done": [4], "skipped": [9], "failed": [] }   // session ids by outcome; always 200 whatever the mix
```

Each id is processed in listed order under its own per-session lock
(kb:adr/actions-serialized-per-session) exactly as the single endpoint does: final pane snapshot,
kill, `alive:false` upsert. `skipped`: unknown at its turn, or not alive. `failed`: a genuine kill
failure (the single endpoint's `500 end_failed`). Sessions outside `ids` are never touched; the
dashboard reports a non-empty `skipped`/`failed` in its action-error line. Route note: literal `end`
beats `{id}`. Errors: `400 invalid_request` — body not JSON, `ids` missing, empty, not an integer
array, or a duplicate:
`{"error": {"code": "invalid_request", "message": "ids must be a non-empty list of session ids without duplicates"}}`.

<!-- kb:anchor sessions.remove-many -->
### `POST /api/sessions/remove`

**Auth**: UI cookie (401 `unauthorized`). The batch form of `kb:anchor/sessions.remove`.
**Request:** `{ "ids": [4, 9] }` — a non-empty integer array, no duplicates.
**Response 200:** the same `{ "done", "skipped", "failed" }` shape as `kb:anchor/sessions.end-many`.

Each id is removed in listed order under its own lock exactly as `DELETE /api/sessions/{id}` does:
End first when alive, the idempotent kill otherwise, the row deleted, the shell killed, one
`sessionRemoved` (`kb:anchor/ws.session-removed`) broadcast. `skipped`: unknown at its turn.
`failed`: a genuine kill failure — the row is kept. Sessions outside `ids` are never touched.
Route note: literal `remove` beats `{id}`. Errors: `400 invalid_request`, as `kb:anchor/sessions.end-many`.

<!-- kb:anchor sessions.restart-many -->
### `POST /api/sessions/restart`

**Auth**: UI cookie (401 `unauthorized`). Restarts live sessions onto the installed Claude Code: a
restart is the `kb:anchor/sessions.end` Stop path followed by the `kb:anchor/sessions.resume` Resume
path on the same row, under the session's lock.
**Request:** `{ "ids": [4, 9, 12] }` — a non-empty integer array, no duplicates: the sessions the
dashboard's restart dialog listed.
**Response 200:**

```jsonc
{ "done": [4], "queued": [9], "skipped": [12], "failed": [] }   // session ids by outcome; always 200 whatever the mix
```

A session is **free** when `state == "idle"` with `backgroundTasks == 0`, or `state == "failed"`.
Each id is processed in listed order under its own per-session lock
(kb:adr/actions-serialized-per-session):

- `skipped` — at its turn: unknown, not alive, `claudeVersion` null, not `claudeVersion.behind`, or
  `claudeSessionId` null.
- `queued` — behind and not free: `restartPending` becomes true (one `sessionUpsert`), or was already
  true (no upsert).
- `done` — behind and free: restarted. The Stop path runs exactly as `kb:anchor/sessions.end` (final
  pane snapshot, kill, terminal sockets close `4001 pane_ended`, `alive:false` upsert), then the
  Resume path exactly as `kb:anchor/sessions.resume` (argv with the latched permission mode and
  effort, same row and `muster-<id>`, `alive:true` upsert with `claudeVersion: null`).
- `failed` — the Stop half failed (the session stays alive, untouched), or the Resume half failed
  (the session is left ended and resumable by hand). Neither leaves `restartPending` set.

A queued session is restarted by the daemon, through the same Stop-then-Resume path, at the first
moment it is free — any state-machine transition or `backgroundTasks` change that makes it so —
and, after a daemon restart, on the daemon's first installed-version result if it is free and still behind then; until that result the reloaded mark is held off the wire and does not fire (kb:adr/restart-pending-marks-held-until-installed-known). A restart the queue runs
is reported only by its upserts and the daemon log (a failure at warn). Sessions outside `ids` are
never touched. Route note: literal `restart` beats `{id}`. Errors: `400 invalid_request`, as
`kb:anchor/sessions.end-many`:
`{"error": {"code": "invalid_request", "message": "ids must be a non-empty list of session ids without duplicates"}}`.

<!-- kb:anchor groups.create -->
### `POST /api/groups`

**Auth**: UI cookie (401 `unauthorized`). Groups are rail sections the developer makes
(kb:spec/groups); the Group object and the `groups` broadcast are `kb:anchor/ws.groups`.
**Request:**

```jsonc
{ "name": "PR reviews",      // required; 1–40 characters after trimming; a label, not an identity — duplicates allowed
  "sessionIds": [4, 9] }     // optional; session ids to move into the new group, no duplicates, each must exist
```

**Response 201:** the Group object. The new group's `pos` is Ungrouped's current `pos` and
Ungrouped moves one place down, so a new group always appears immediately above Ungrouped;
every section is renumbered 0..n. Each listed session takes `groupId` = the new id and
`railPos = max+1` in listed order (the end of the new section, pin flag kept), then the
per-section invariant is re-enforced. Broadcast: one `groups`, **then** one `sessionUpsert` per
changed session. Errors: `400 invalid_request` — body not JSON, `name` missing or outside 1–40
after trimming (`{"error": {"code": "invalid_request", "message": "name must be 1-40 characters after trimming"}}`),
`sessionIds` not an integer array or with a duplicate; `404 unknown_session` — a listed id does not
exist, nothing is created: `{"error": {"code": "unknown_session", "message": "unknown session id"}}`.

<!-- kb:anchor groups.update -->
### `PUT /api/groups/{id}`

**Auth**: UI cookie (401 `unauthorized`). `{id}` is a group id, or `0` for the Ungrouped section
(kb:adr/rail-ungrouped-is-section-zero-on-the-wire). **Request** (at least one field):

```jsonc
{ "name": "PR reviews",   // optional; 1–40 after trimming; refused for id 0
  "collapsed": true }      // optional boolean
```

→ `204`, no body. Already in the requested state → `204` and no broadcast; otherwise one `groups`
(`kb:anchor/ws.groups`). Errors: `400 invalid_request` — body not JSON, no known field, `name`
outside its bounds, `collapsed` not a boolean, or `name` given for id 0
(`{"error": {"code": "invalid_request", "message": "the Ungrouped section cannot be renamed"}}`);
`404 unknown_group` — `{"error": {"code": "unknown_group", "message": "unknown group"}}`.

<!-- kb:anchor groups.order -->
### `PUT /api/groups/order`

**Auth**: UI cookie (401 `unauthorized`). **Request:**

```jsonc
{ "order": [3, 0, 1] }   // every group id exactly once plus 0 (Ungrouped) exactly once
```

→ `204`, no body. `pos` = index in `order`. Unchanged → no broadcast; else one `groups`. Route
note: the literal `order` segment wins over `{id}`. Errors: `400 invalid_request` — not an integer
array, a missing, duplicate or unknown id, or 0 absent:
`{"error": {"code": "invalid_request", "message": "order must list every group id and 0 exactly once"}}`.
Nothing changes on a 400.

<!-- kb:anchor groups.collapsed -->
### `PUT /api/groups/collapsed`

**Auth**: UI cookie (401 `unauthorized`). **Request:** `{ "collapsed": true }` (required boolean).
→ `204`, no body. Sets every group's and Ungrouped's `collapsed` in one write (Collapse all /
Expand all); one `groups` broadcast, none when nothing changed. Errors: `400 invalid_request` —
`{"error": {"code": "invalid_request", "message": "collapsed is required and must be a boolean"}}`.

<!-- kb:anchor groups.delete -->
### `DELETE /api/groups/{id}`

**Auth**: UI cookie (401 `unauthorized`). `{id}` ≥ 1 — the Ungrouped section cannot be deleted.
**Request** (body optional; absent = `ungroup`):

```jsonc
{ "sessions": "ungroup",   // "ungroup" | "move" | "remove" — what happens to the members
  "to": 5 }                // required iff sessions is "move": the target group id, ≠ {id}
```

**Response 200:**

```jsonc
{ "deleted": true,                                              // false only when a "remove" left a failed member behind
  "sessions": { "done": [4, 9], "skipped": [], "failed": [] } }  // member ids by outcome, as kb:anchor/sessions.remove-many
```

`ungroup`: every member's `groupId` becomes null with `railPos` untouched (relative order kept;
the per-section invariant is re-enforced for pinned members), then the group row is deleted.
`move`: members take `groupId: to` at the end of that section (as `kb:anchor/sessions.group`), then
the row is deleted. `remove`: each member is removed as `kb:anchor/sessions.remove-many` does; a
member gone before its turn is `skipped`; a genuine kill failure is `failed` and that session stays
in the group; the row is deleted iff no member remains (`deleted`). Broadcast order: member
upserts / `sessionRemoved`s first, **then** `groups` (only when `deleted`). Errors:
`400 invalid_request` — `{id}` is 0
(`{"error": {"code": "invalid_request", "message": "the Ungrouped section cannot be deleted"}}`),
`sessions` outside its enum, `to` missing with `move`, or `to` = `{id}`; `404 unknown_group` — `{id}`
or `to` names no group, the message says which:
`{"error": {"code": "unknown_group", "message": "unknown target group"}}`.

<!-- kb:anchor issue.captures -->
### `POST /api/issue/captures`

**Auth**: UI cookie (401 `unauthorized`). Takes a snapshot of muster's own state for the
dashboard's file-an-issue button and holds it server-side. **Request** (body optional):

```jsonc
{ "sessionId": 7 }   // the muster session to snapshot; null or absent = dashboard scope
```

**Response 201:**

```jsonc
{ "captureId": "9f3c…",                       // 32 hex chars, opaque; the handle kb:anchor/issue.create files
  "capturedAt": "2026-08-31T09:15:00Z",
  "snapshot": { /* the allowlisted object — see below */ },
  "snapshotMarkdown": "## Snapshot\n\n| field | value |\n…" }  // rendered; no trailing newline
```

The snapshot is a **strict allowlist**, assembled by explicit field copy, never by
subtracting keys from a whole-object shape:

- always — `capturedAt`, `scope`, `musterd.version`, `claudeCode.{installed,floor,verified,status}`
  (the `kb:anchor/ws.hello` `hello` semantics — `installed` null iff `status` is `unknown`; the rendered
  `snapshotMarkdown` cell is `<installed> installed · verified <floor>–<verified> · <status>`, or
  `installed unknown · verified <floor>–<verified>` when unknown; a single-version range renders as
  the one version),
  `host.{os,arch}`, `dashboard.{sessionsTotal,sessionsAlive,view,density,railSort}`;
- session scope only — `session.{state,stateSince,alive,endedAt}`,
  `session.attention.{reason,since}`, `session.failure.error` (**the raw token only**),
  `session.model.id`, `session.permissionMode.{value,source}`,
  `session.context.{usedPct,totalInputTokens,windowSize}`, `session.compactions`,
  `session.tmuxTarget`, `session.createdAt`, `session.claudeSessionIdBound` (a boolean —
  never the id), `session.events.{firstSeq,lastSeq,count,lastReceivedAt,recentTypes}`.

**Never** on the wire here: prompt text, hook payload bodies, raw status-line JSON, pane
captures, `lastActivity`, `failure.message` (it *is* the last assistant message),
`title` (it refreshes from the status line's auto-generated session name — `kb:anchor/ws.session`),
`directory`, `branch`, `isWorktree`, the repo name, `claudeLocation`, the `claudeSessionId` value, `note`, and every
account-usage field of `kb:anchor/ws.usage`. `Zalaras/muster` may be open-sourced; this list is the
boundary. Unknown values render the word `unknown` in `snapshotMarkdown`, never `0` (`kb:anchor/conventions`).

No side effects on muster state; nothing is broadcast. At most 8 captures are held, each
expiring 15 minutes after `capturedAt`; taking a 9th evicts the oldest. Captures live in
memory only — a daemon restart drops them.

Errors: `400 invalid_request` (body present but not JSON; `sessionId` not an integer);
`404 unknown_session`; `404 not_found` (issue capture disabled — `musterd -issue-api-url ""`).

<!-- kb:anchor issue.create -->
### `POST /api/issues`

**Auth**: UI cookie (401 `unauthorized`). Files a held `kb:anchor/issue.captures` capture as a GitHub issue on
the daemon's configured repo (`-issue-repo`, default `Zalaras/muster`). The daemon obtains
a token by running `gh auth token` **at time of use** — never stored, never logged, never
in a response body — and POSTs to `{-issue-api-url}/repos/{owner}/{name}/issues`.

**Request:**

```jsonc
{ "captureId": "9f3c…",              // required; from kb:anchor/issue.captures
  "title": "Rail drag drops on the wrong index",  // required; 1–200 chars after trimming
  "note": "dragged card 3 above card 1…" }        // optional; ≤ 8000 chars, CRLF → LF
```

**Response 201:**

```jsonc
{ "number": 14, "url": "https://github.com/Zalaras/muster/issues/14",
  "repo": "Zalaras/muster" }
```

The posted body is the note section (`"## What happened\n\n" + trimmedNote + "\n\n"`,
omitted entirely when the trimmed note is empty) followed by the capture's
`snapshotMarkdown`, with no trailing newline — so the dashboard's preview is byte-identical
to what GitHub receives. A successful file **consumes** the capture; a failure does not, so
a retry needs no re-capture.

**No fallback by design**: on any failure nothing is queued, retried or written to disk.

Errors: `400 invalid_request` (body not JSON; `captureId` missing; `title` missing, blank
after trimming or over 200 chars; `note` over 8000 chars); `404 not_found` (disabled);
`409 capture_expired` (unknown, expired, or already-consumed `captureId`);
`502 issue_auth_failed` (`gh` not on `PATH`, `gh auth token` non-zero, or an empty token —
`message` carries `gh`'s stderr, never its stdout); `502 issue_post_failed` (GitHub non-2xx,
a transport failure, or a 2xx whose body would not parse — in that last case the message
says the issue may nonetheless have been created). `502` rather than `500` because this is
the one endpoint whose failure is genuinely upstream, and the UI says so.

<!-- kb:anchor sessions.locate -->
### `POST /api/sessions/{id}/locate`

**Auth**: UI cookie (401 `unauthorized`). Backs drag-and-drop onto a terminal pane (#8).
A browser hands a page a dropped file's **name and bytes, never its path**, and macOS keeps
the drag pasteboard private to the dragging app (measured 2026-09-02), so the daemon
**locates the original** instead: the upload is a fingerprint, compared in memory against
every file on disk with the same basename and size; the daemon **never writes the bytes to
disk** — it is the original file or nothing (settled with the developer).

**Request:** `multipart/form-data` with exactly one file part named `file`; the part's
`filename` is the dropped file's basename (UTF-8, as the browser supplies it). No other
parts are read. Bodies over 50 MiB + 64 KiB (multipart overhead) are refused.

**Response 200:**

```json
{ "path": "/Users/bob/Desktop/Screenshot 2026-08-30 at 14.35.00.png" }
```

`path` is the absolute, symlink-resolved path of the **single** file whose basename, size
and bytes equal the upload. Not shell-escaped — escaping is the UI's job (Terminal.app
style: backslash before spaces and shell metacharacters, trailing space).

Candidate discovery is Spotlight first (`mdfind` with an exact `kMDItemFSName` +
`kMDItemFSSize` query, 2 s timeout), then — only if Spotlight yields no verified
candidate — a walk of the session's `directory` filtered by basename and size (skipping
`.git`, capped at 200 000 entries). Every candidate is byte-compared before it counts;
duplicate paths (after `EvalSymlinks`) count once. A Spotlight timeout or a missing
`mdfind` binary degrades to the walk, never errors — the Spotlight finder is the only
OS-specific step (Linux `plocate` / Windows Search finders are a future addition).

**Errors:**

- `400 invalid_request` — body is not multipart, has no `file` part, or the part's
  filename is empty / contains a path separator.
- `404 unknown_session` — no session with that id.
- `404 not_located` — no file on disk matched name, size and bytes.
  `{ "error": { "code": "not_located", "message": "no file named <name> with identical contents was found" } }`
- `409 ambiguous` — two or more distinct files matched.
  `{ "error": { "code": "ambiguous", "message": "<N> identical files named <name>", "paths": ["…", "…"] } }`
  `paths` lists every verified match (absolute, sorted) so a future UI can offer a choice;
  the current UI only counts them.
- `413 too_large` — body exceeded the cap; the message names the 50 MiB limit.
- `500 internal_error` — the walk failed for a reason other than "nothing found" (e.g. the
  session directory is unreadable).

Requests are independent; the UI sends them sequentially in drop order so pasted paths land
in the order the files were dropped. The session's `alive` flag is not consulted — locating
is a filesystem question; the UI itself refuses to paste into a surface whose terminal
socket is not open.

<!-- kb:anchor sessions.title -->
### `PUT /api/sessions/{id}/title`

**Auth**: UI cookie (401 `unauthorized`). Backs inline rename from the Focus mainhead and a
tile header (#10). **Request:** `{ "title": "hunting flake" }` sets the session's **title
override** (1–100 characters after trimming, counted in runes); `{ "title": null }` clears it.
The `title` key is **required** — an absent key is not a clear. Leading/trailing whitespace is
trimmed before validation and storage. → `204`, no body. Every UI socket receives one
`sessionUpsert` iff the wire `title` or `titleOverride` changed; a request that leaves both as
they were is a `204` with no broadcast. The session's `alive` flag is not consulted (a dead
session can be renamed — display-only field).

Precedence (`kb:anchor/ws.session`): the wire `title` is `titleOverride` when non-null, else Claude's last-known
`session_name`, else `null`. Status posts keep refreshing Claude's name into the daemon's own
column. Until the override has reached Claude Code, a post that changes only Claude's name
persists and broadcasts nothing (the wire object is unchanged); once it has, a different name
from Claude Code clears the override and persists and broadcasts one `sessionUpsert`
(kb:adr/rename-claude-change-after-delivery-clears-override). The override reaches Claude Code
once (kb:adr/rename-pushed-to-claude-once): in the next routed `UserPromptSubmit`'s reply
(`kb:anchor/ingest`), or as `--name` on `kb:anchor/sessions.resume`. The launch form's
title still reaches Claude Code as `--name` and is *not* an override.

**Errors** (envelope per `kb:anchor/transport`):

- `400 invalid_request` — body not JSON, `title` key missing, `title` neither string nor null,
  or the trimmed string empty / longer than 100 runes.
  `{ "error": { "code": "invalid_request", "message": "title must be null or 1-100 characters after trimming" } }`
- `404 unknown_session` — no session with that id.
  `{ "error": { "code": "unknown_session", "message": "unknown session id" } }`

<!-- kb:anchor sessions.shell -->
### `POST /api/sessions/{id}/shell` and the terminal routes

A session may carry any number of plain shells — its **terminals**. A terminal is identified by
`(sessionId, n)`, `n` a positive integer, and runs in its own tmux session: `muster-<id>-shell` for
`n = 1`, `muster-<id>-shell-<n>` for `n ≥ 2`. A new terminal takes the lowest positive integer not
held by a running terminal of that session; its default name is `shell <n>`. There is no cap.
Every rule below that speaks of "a shell" applies to each terminal.

**Auth** (every route here): UI cookie (401 `unauthorized`).

#### `POST /api/sessions/{id}/shell`

No body. Ensures session `{id}` has **at least one** terminal — the lazy-spawn step behind the
dashboard's `shell` segment (#21). When one runs it returns the lowest-numbered (`created: false`);
when none runs it spawns terminal 1. Idempotent, so two windows clicking `shell` on a session with
none running produce one terminal.

Every terminal runs the user's `$SHELL` interactively (fallback `/bin/zsh`) with the session's
`directory` as cwd, and is spawned with **no `MUSTER_SESSION`** in its environment — so a
`claude` run inside it produces an envelope with no `musterSession`, falls through
`kb:anchor/ingest.envelope`'s binding rules to an unbound `session_id`, and persists unrouted with a NULL
`event.session_id`. That isolation is structural, not incidental: it is what stops a nested
`claude` driving the parent session's state machine. Muster writes no
`.claude/settings.local.json` on a terminal's behalf.

`alive` is **not** consulted, in either direction: a terminal may be started on a dead session
and survives its parent session ending. A terminal has no representation in SQLite and is not a
session — the `kb:anchor/ws.session` Session object is unchanged and no `sessionUpsert` is broadcast;
the state stream carries the terminal list in `kb:anchor/ws.shell-activity`.

**Response 200:**

```json
{ "target": "muster-7-shell", "n": 1, "created": true, "rev": 42 }
```

- `target` — string, the terminal's tmux session name.
- `n` — integer ≥ 1, the terminal returned.
- `created` — boolean, `true` iff this call spawned it.
- `rev` — integer ≥ 0, the session's list revision after the call (see § Revisions below).

**Errors** (envelope per `kb:anchor/transport`):

- `404 unknown_session` — no session with that id.
  `{ "error": { "code": "unknown_session", "message": "unknown session id" } }`
- `409 directory_missing` — the session's recorded directory no longer exists or is not a
  directory; checked before the spawn so this is a clean 409, never a tmux error.
  `{ "error": { "code": "directory_missing", "message": "/Users/d/gone no longer exists" } }`
- `500 shell_spawn_failed` — tmux refused the spawn; `message` is a fixed phrase, the tmux error
  goes to the daemon log only.
  `{ "error": { "code": "shell_spawn_failed", "message": "couldn't open a shell — tmux reported an error; see the daemon log" } }`

#### `POST /api/sessions/{id}/shells`

No body. Always spawns a new terminal at the lowest free number, exactly as above, and broadcasts
`terminals` (`kb:anchor/ws.shell-activity`).

**Response 201:**

```json
{ "target": "muster-7-shell-2", "n": 2, "name": "shell 2", "rev": 43 }
```

**Errors:** as `POST /api/sessions/{id}/shell` — 404 `unknown_session`, 409 `directory_missing`,
500 `shell_spawn_failed`.

#### `PUT /api/sessions/{id}/shells/{n}/name`

**Request:**

```json
{ "name": "build" }
```

`name` is trimmed of surrounding whitespace; empty after trimming clears the developer's name, so
the effective name returns to `shell <n>`. Held in daemon memory only: dropped when the terminal
ends or the daemon stops. Broadcasts `terminals` when the effective name changed.

**Response 200:**

```json
{ "n": 2, "name": "build", "rev": 44 }
```

`name` — the effective name after the change. `rev` — as in § Revisions below.

**Errors:**

- `400 bad_request` — unparseable body or `name` not a string.
  `{ "error": { "code": "bad_request", "message": "invalid body" } }`
- `400 name_too_long` — more than 40 Unicode code points after trimming.
  `{ "error": { "code": "name_too_long", "message": "a terminal name is at most 40 characters" } }`
- `404 unknown_session` — `{ "error": { "code": "unknown_session", "message": "unknown session id" } }`
- `404 no_shell` — terminal `n` is not running.
  `{ "error": { "code": "no_shell", "message": "no such terminal" } }`

#### `DELETE /api/sessions/{id}/shells/{n}`

No body. Ends terminal `n`: kills its tmux session (a live socket on it then closes `4001
pane_ended`), forgets its name and broadcasts `terminals`. Never touches another terminal, the
Claude pane or the session's liveness. No confirmation server-side — asking first is the
dashboard's.

**Response 200:**

```json
{ "rev": 45 }
```

`rev` — as in § Revisions below.

**Errors:**

- `404 unknown_session` — `{ "error": { "code": "unknown_session", "message": "unknown session id" } }`
- `404 no_shell` — `{ "error": { "code": "no_shell", "message": "no such terminal" } }`

#### Revisions

Every route above answers with `rev`: the `rev` of session `{id}`'s **latest broadcast**
`terminals` message (`kb:anchor/ws.shell-activity`) once the call's own change has been
broadcast, or `0` if the session has had none since the daemon started. Its list already
reflects the call. It is per session, not the daemon-wide counter, so a list for the session
sent before the reply and not superseded still applies (`kb:adr/surfaces-terminal-ended-read-from-lists`).

If the call's follow-up listing fails, so its change is not broadcast, `rev` is instead a fresh
value of the daemon-wide counter, taken without a broadcast — above every list sent so far — and the
next successful poll broadcasts that session's list even if it is unchanged.

A spawn reply (`POST …/shell`, `POST …/shells`) means its terminal has **already ended** iff its
`rev` is at or below the `rev` of the last list the client has **applied** for the session (a
`terminals` message, or `snapshot.terminalsRev`) and that list lacks the reply's `n`. Another
reply's `rev` never counts toward this: replies raise only the floor below which a list is ignored.

Terminals are deliberately **not** persistent: they outlive musterd only because tmux sessions
do, and reconcile (`kb:anchor/state.liveness`) kills every `muster-<n>-shell` and
`muster-<n>-shell-<m>` on the socket at startup rather than adopting it.

<!-- kb:anchor sessions.reader -->
### `GET /api/sessions/{id}/reader`

**Auth**: UI cookie (401 `unauthorized`). No body, no query. Lists the session's readable
markdown for the dashboard's `docs` surface and, as a side effect, runs the transcript scan
that derives the plan (`kb:anchor/ws.session`'s `plan`) when the session has a known transcript
path — a changed plan is persisted and broadcast as a `sessionUpsert` **before** this response
is written. `alive` is not consulted: the reader works on a dead session.

**Response 200:**

```jsonc
{
  "directory": "/Users/bob/code/Projects/muster",   // the session's directory, absolute, cleaned
  "plan": { "path": "/Users/bob/.claude/plans/say-hi-golden-finch.md",
            "exists": true,
            "writtenAt": "2026-09-13T09:15:00Z",       // session.plan plus writtenAt: RFC3339 | null —
                                                       //   the last routed write seen this daemon lifetime,
            "modifiedAt": "2026-09-13T09:15:00Z" },    //   and modifiedAt: the file's mtime, RFC3339 | null
                                                       //   (null when the file does not exist).
                                                       // null when session.plan is null
  "files": [                                           // every *.md (case-insensitive) under directory,
    { "path": "TODO.md",       "writtenAt": null },     //   relative, forward slashes, sorted by path;
    { "path": "docs/adr/x.md", "writtenAt": "2026-09-13T09:14:58Z" } ], // the plan appears only if it
                                                       //   physically sits under directory
  "listing": "git",                                    // "git" (ls-files -co --exclude-standard, filtered to .md)
                                                       //   | "walk" (not a checkout, or git failed — logged)
  "truncated": false,                                  // true only for "walk" when the 20,000-file cap was hit
  "scratch": {                                         // null when session.scratchpadDir is null
    "dir": "/private/tmp/claude-501/-Users-bob-code-muster/1f52b3c3-…/scratchpad", // = session.scratchpadDir
    "files": [                                         // every *.md (case-insensitive) under dir, nested
      { "path": "findings.md",                         //   included, dot-directories skipped; relative,
        "modifiedAt": "2026-11-12T09:40:02Z",          //   forward slashes; sorted by modifiedAt descending,
        "writtenAt": "2026-11-12T09:40:02Z" },         //   then path. modifiedAt: the file's mtime, RFC3339.
      { "path": "notes/options.md",                    //   writtenAt: as files[i].writtenAt.
        "modifiedAt": "2026-11-12T09:12:44Z",          // [] when dir is missing or holds no markdown. Same
        "writtenAt": null } ] }                        //   20,000-file cap as the walk; `truncated` stays about `files`.
}
```

`writtenAt` values come from an in-memory write log fed by routed Write/Edit/MultiEdit hooks
(`kb:anchor/ws.doc-changed`), forgotten on daemon restart.

**Errors** (envelope per `kb:anchor/transport`):

- `404 unknown_session` — `{ "error": { "code": "unknown_session", "message": "unknown session id" } }`
- `409 directory_missing` — the session's directory no longer exists or is not a directory.
  `{ "error": { "code": "directory_missing", "message": "/Users/d/gone no longer exists" } }`

<!-- kb:anchor sessions.reader-file -->
### `GET /api/sessions/{id}/reader/file`

**Auth**: UI cookie (401 `unauthorized`).
**Request:** query `path` — the absolute path of the file to read: the listing's `plan.path`, or
`directory` joined with a `files[i].path`.

**Response 200:** `Content-Type: text/markdown; charset=utf-8`, `Cache-Control: no-store`, body =
the file's bytes verbatim. The daemon never parses or transforms what it serves; sanitization is
the dashboard's job, in the DOM.

**Confinement.** A path is served only if, after symlink resolution of both it and the session's
directory, it sits under the directory and ends in `.md` (case-insensitive), **or** equals the
resolved plan path, **or** sits under the session's resolved `scratchpadDir` and ends in `.md`
(case-insensitive) (kb:adr/reader-served-paths-include-scratchpad). Anything else is `404 not_found`, deliberately indistinguishable from a
missing file — `GET /api/browse`'s any-directory looseness is not copied for file contents.
There is no `POST`/`PUT`/`DELETE` under `/reader`: the reader is read-only by construction.

**Errors** (envelope per `kb:anchor/transport`; JSON even though success is `text/markdown`):

- `400 invalid_request` — `path` missing or not absolute.
  `{ "error": { "code": "invalid_request", "message": "path must be an absolute file path" } }`
- `404 unknown_session` — as above.
- `404 not_found` — outside confinement, missing, or a directory.
  `{ "error": { "code": "not_found", "message": "no such document" } }`
- `413 too_large` — the file exceeds 10 MiB (10,485,760 bytes).
  `{ "error": { "code": "too_large", "message": "/Users/d/big.md is 12.4 MB; the reader serves files up to 10 MB" } }`

<!-- kb:anchor update.check -->
### `POST /api/update/check`

**Auth**: UI cookie (401 `unauthorized`). No request body; any body sent is ignored.

Performs one release check synchronously — the same path the periodic tick takes, against
the `/releases/latest` redirect of `-update-base-url`, bounded by the same 10 s check
timeout. Before the request it re-derives the install classification as `kb:anchor/ws.update`'s
`install` describes, broadcasting a change even if the check then fails. On success it updates
`available` and `checkedAt`, broadcasts `update`
(`kb:anchor/ws.update`) and returns the new object. It runs regardless of
`prefs.updateCheck`, which governs only the daemon's own schedule, and its result is never
discarded on account of that pref. → `200`:

```jsonc
{ "running": "0.13.0", "install": "installer", "remedy": null,
  "canCheck": true,                      // boolean — as kb:anchor/ws.update
  "available": "0.14.0",                 // string|null — as kb:anchor/ws.update
  "checkedAt": "2026-09-22T10:04:00Z",   // RFC3339 — non-null on every 200
  "installed": null,
  "apply": { "phase": "idle", "version": null, "error": null } }
```

**Errors:**
- 404 `not_found` — updates disabled (`musterd -update-base-url ""`) or the install is
  `dev`; exactly the cases where `canCheck` is false.
  `{ "error": { "code": "not_found", "message": "update checking is not available for this install" } }`
- 409 `shutting_down` — the daemon is already shutting down.
  `{ "error": { "code": "shutting_down", "message": "musterd is shutting down" } }`
- 502 `check_failed` — the release host could not be reached, answered without a redirect, or
  its latest tag is not a release version. The message is one sentence naming the innermost
  cause, never a URL, a transport chain or the response body.
  `{ "error": { "code": "check_failed", "message": "update check failed: couldn't reach the release host (connection refused)" } }`

<!-- kb:anchor update.apply -->
### `POST /api/update/apply`

**Auth**: UI cookie (401 `unauthorized`).
**Request** (`restart` optional, default `false`):

```jsonc
{ "restart": false }
```

→ `202`, no body — progress arrives as `update` messages (`kb:anchor/ws.update`). Semantics: if
`update.installed` already equals `update.available` (or `available` is null and `installed`
is set — the restart-only case after a plain Update) the download is skipped; otherwise the
daemon downloads the `runtime.GOARCH` archive plus `checksums.txt` and `checksums.txt.minisig`
for `available`, verifies the minisign signature against its compiled-in public key, verifies
the archive's SHA-256 against the signed file, extracts `musterd` beside the running binary and
renames it over the resolved path — broadcasting phases `downloading` → `verifying` →
`installing` → `done`. Then, iff `restart` is true, phase `restarting` is broadcast and the
daemon re-execs itself in place (same PID, same arguments; sessions are never killed and
`-on-exit` is never consulted). A POST while `apply.phase` is `downloading`/`verifying`/
`installing`/`restarting` also returns 202 without starting a second apply; its `restart` value
is ignored — the first request's wins. Any failure leaves the old binary untouched.
**Errors:**
- 400 `invalid_request` — body not JSON.
- 404 `not_found` — updates disabled (`musterd -update-base-url ""`) or the install is `dev`.
- 409 `update_unsupported` — install is `homebrew`/`unmanaged` as last classified; `message` is
  the current `update.remedy`.
- 409 `nothing_to_apply` — `available` and `installed` both null.
- 409 `shutting_down` — the daemon is already shutting down.

<!-- kb:anchor update.restart-impact -->
### `GET /api/update/restart-impact`

**Auth**: UI cookie (401 `unauthorized`). No body. → `200`:

```jsonc
{ "shells": [ { "sessionId": 3, "title": "fix auth" } ],   // [] when none; title null when the owning session is unknown
  "globalShell": true }                                     // boolean: true iff the global shell is running
```

One entry per terminal tmux session (`muster-<n>-shell` or `muster-<n>-shell-<m>`) alive on the daemon's socket — the set reconcile
kills on restart (`kb:anchor/sessions.shell` / `kb:anchor/state.liveness`), which is why the dashboard's Update-and-restart confirm names
them. `shells` lists session terminals only; the global shell (`kb:anchor/global-shell.ensure`), which
reconcile kills too, is reported in `globalShell` alone. Computed on request from tmux, never cached (shells have no wire representation
elsewhere). No errors beyond auth.

<!-- kb:anchor sessions.effort-warning-dismiss -->
### `DELETE /api/sessions/{id}/effort-warning`

**Auth**: UI cookie (401 `unauthorized` without it). No body.
**Response 204:** no body. Clears the session's `effortWarning` (`kb:anchor/ws.session`), persists it, and
broadcasts one `sessionUpsert`; a session whose warning is already null gets `204` and no broadcast. No
other session is touched (kb:adr/focus-effort-mismatch-warning-persisted-per-session).
**Errors:**
- 404 `unknown_session`: `{"error": {"code": "unknown_session", "message": "unknown session id"}}`

<!-- kb:anchor sessions.note -->
### `PUT /api/sessions/{id}/note`

**Auth**: UI cookie (401 `unauthorized` without it). Backs the Focus header's note panel
(kb:spec/notes). **Request:** `{ "note": "## Where I am\nPlan written…" }`. The `note` key is
**required**, a string or `null`; an absent key is not a clear
(kb:adr/connection-absent-vs-null-json-fields-decode-as-raw-message). A string that is empty or all
whitespace is stored as `null`, the same as an explicit `null`; any other string is stored verbatim,
untrimmed. The note has no length limit; the request body is bounded at 20 MiB, the note route's own
bound, as a transport guard. → `204`, no body. Every UI socket receives one `sessionUpsert` iff
the stored note changed; a request that leaves it as it was is a `204` with no broadcast. The
session's `alive` flag is not consulted (a dead session's note can be set). Concurrent writes: the
last request the daemon applies wins.

**Errors** (envelope per `kb:anchor/transport`):

- `400 invalid_request` — body not JSON, `note` key missing, `note` neither string nor null:
  `{"error": {"code": "invalid_request", "message": "note must be a string or null"}}`
- `404 unknown_session`: `{"error": {"code": "unknown_session", "message": "unknown session id"}}`
- `413 request_too_large` — body over 20 MiB:
  `{"error": {"code": "request_too_large", "message": "note is too large to save"}}`

<!-- kb:anchor global-shell.ensure -->
### `POST /api/global-shell`

**Auth**: UI cookie (401 `unauthorized`). No body.

Ensures the **global shell** is running — one plain shell that belongs to no session
(`kb:spec/global-terminal`), the lazy-spawn step behind the dashboard's Terminal view. It runs the
user's interactive `$SHELL` (fallback `/bin/zsh`) with the daemon user's home directory as cwd,
with **no `MUSTER_SESSION`** in its environment and no settings written on its behalf, in its own
tmux session on Muster's socket (not a `muster-<id>` session). Idempotent: two windows calling it
at once produce one shell; a running shell is returned untouched. Broadcasts nothing — the global
shell has no representation on `/ws` and none in SQLite. It dies on `exit`, at reconcile
(`kb:anchor/state.liveness`), on a kill shutdown and on Update-and-restart, and is counted wherever
shells are counted (`kb:anchor/update.restart-impact`).

**Response 200:**

```json
{ "created": true }
```

- `created` — boolean, `true` iff this call spawned the shell.

**Errors** (envelope per `kb:anchor/transport`):

- `409 directory_missing` — the home directory cannot be resolved or is not a directory.
  `{ "error": { "code": "directory_missing", "message": "/Users/d/gone no longer exists" } }`
- `500 shell_spawn_failed` — tmux refused the spawn; `message` is a fixed phrase, the tmux error
  goes to the daemon log only.
  `{ "error": { "code": "shell_spawn_failed", "message": "couldn't open a shell — tmux reported an error; see the daemon log" } }`

<!-- kb:anchor terminal.open-path -->
### `POST /api/open-path`

**Auth**: UI cookie (401 `unauthorized`). The ⌘-click target of a path in any terminal
(`kb:spec/terminal-links`).

**Request:**

```json
{ "path": "~/Documents/notes.md" }
```

`path` — string, absolute (`/…`) or home-relative (`~` or `~/…`); `~` expands to the daemon user's
home directory. The client has already dropped any trailing `:line[:col]`.

The daemon stats the path (following symlinks) and then either **reveals** it in Finder (`open -R`)
when the target is an app bundle (a directory whose name ends `.app`), a regular file with any
execute bit set, or a file whose extension is, case-insensitively, one of `.app .command .tool
.terminal .pkg .mpkg .workflow .action .prefpane .jar .fileloc .inetloc`; or **opens** it (`open`) otherwise — a folder in
Finder, a file in its default app. It never runs the target.

**Response 200:**

```json
{ "action": "opened" }
```

- `action` — `"opened"` | `"revealed"`.

**Errors** (envelope per `kb:anchor/transport`):

- `400 bad_request` — unparseable body, `path` missing or empty, or neither absolute nor
  `~`-prefixed (`~user/…` included).
  `{ "error": { "code": "bad_request", "message": "invalid body" } }`
- `404 not_found` — nothing exists at the path.
  `{ "error": { "code": "not_found", "message": "no such file or directory" } }`
- `500 open_failed` — the open command failed; fixed phrase, the error goes to the daemon log only.
  `{ "error": { "code": "open_failed", "message": "couldn't open the path; see the daemon log" } }`

<!-- kb:anchor diff.summary -->
### `GET /api/sessions/{id}/diff/summary`
Diff endpoints (kb:spec/diff) are all UI-cookie guarded (401 `unauthorized` without it); none
consults `alive`, so an ended session's diff and review work the same.

Common to the two read endpoints: the **checkout** is the git top level of the session's
`directory` (the launch directory, never `claudeLocation`). A scope's diff is
- `uncommitted` — the working tree against `HEAD`, plus every untracked, not-ignored file as an
  added file. With no commits yet, every file is added.
- `branch` — the working tree against the merge base of `HEAD` and the default branch, plus
  untracked files. The default branch is the first that resolves of the local branch `origin/HEAD`'s target names, `main`,
  `master`, then `origin/HEAD`'s target itself. When none resolves, when the current branch *is* the default branch, or when there is
  no merge base, `branch` compares against `HEAD` exactly as `uncommitted` does, and `base` says so.

A rename appears only as git reports it (a staged `git mv`); an unstaged move reads as a deleted
file plus an added one. Reading never writes to the repository.

**Auth**: UI cookie. No body, no query. The cheap read the dashboard polls for the focused session.
**Response 200:**
```jsonc
{
  "repo": true,                 // boolean — false when the session's directory is not inside a git checkout
  "uncommitted": {              // the counts GET …/diff?scope=uncommitted would list:
    "files": 3,                 //   integer ≥ 0 — changed files, untracked and binary included
    "additions": 40,            //   integer ≥ 0 — added lines over all files (a binary file adds 0)
    "deletions": 12,            //   integer ≥ 0
    "fingerprint": "9f2c41d0"   //   string — opaque; equal iff that scope's diff body (files, lines, base) is
  },                            //   identical; "" when repo is false
  "branch": { "files": 5, "additions": 80, "deletions": 20, "fingerprint": "41ab77e2" },
  "openComments": 2             // integer ≥ 0 — the session's comments with resolved false
}
```
`repo: false` → both scopes `{ "files": 0, "additions": 0, "deletions": 0, "fingerprint": "" }`,
still 200. A fingerprint depends only on the diff's content and base — not on the absolute
directory, the time or the daemon run — so the same checkout content gives the same fingerprint
across calls and restarts, and it equals the `fingerprint` the diff endpoint returns for that scope
at that content.

**Errors** (envelope per `kb:anchor/transport`):
- `404 unknown_session`: `{"error": {"code": "unknown_session", "message": "unknown session id"}}`
- `409 directory_missing` — the directory no longer exists or is not a directory:
  `{"error": {"code": "directory_missing", "message": "/Users/d/gone no longer exists"}}`
- `500 diff_failed` — git failed or timed out; the raw error is in the daemon log only:
  `{"error": {"code": "diff_failed", "message": "could not read the diff"}}`

<!-- kb:anchor diff.read -->
### `GET /api/sessions/{id}/diff?scope=uncommitted|branch`
**Auth**: UI cookie. Query `scope`, `uncommitted` when absent.
**Response 200:**
```jsonc
{
  "scope": "uncommitted",        // echoes the scope read
  "base": "HEAD (1a2b3c4)",      // string — display text naming what the scope compares against:
                                 //   uncommitted: "HEAD (<short sha>)", or "empty repository" with no commits;
                                 //   branch: "main @ <short sha of the merge base>" (or "origin/main @ <short sha>" when only origin has it), or "HEAD (<short sha>) — already on main",
                                 //   or "HEAD (<short sha>) — no default branch found"
  "fingerprint": "9f2c41d0",     // string — as the summary's for this scope
  "files": [                     // ordered by path; every changed file, never cut off
    {
      "path": "internal/server/diff.go",   // repo-relative, forward slashes — the new path (the old one for a deleted file)
      "oldPath": null,                     // string | null — set only when status is "renamed"
      "status": "modified",                // "added" | "modified" | "deleted" | "renamed"
      "binary": false,                     // true → hunks is []; git-reported binary, or an untracked file over 256 KiB or holding a NUL byte
      "additions": 12,                     // integer ≥ 0 — the file's counts
      "deletions": 3,
      "hunks": [
        {
          "header": "@@ -10,7 +10,9 @@ func foo() {",  // git's hunk header line verbatim
          "oldStart": 10, "oldLines": 7, "newStart": 10, "newLines": 9,
          "lines": [
            { "kind": "context", "old": 10,   "new": 10,   "text": "\tx := 1" },
            { "kind": "del",     "old": 11,   "new": null, "text": "\ty := 2" },
            { "kind": "add",     "old": null, "new": 11,   "text": "\ty := 3" }
          ]
        }
      ]
    }
  ]
}
```
`kind` is `"context" | "del" | "add"`; `old` is null exactly for `add`, `new` exactly for `del`.
`text` carries no leading `+`/`-`/space and no line ending; git's `\ No newline at end of file`
marker is dropped; bytes that are not UTF-8 become U+FFFD. There is no size cap on files, lines or the response; an
image is a binary file like any other.

**Errors** (envelope per `kb:anchor/transport`):
- `400 invalid_request` — `scope` is neither value:
  `{"error": {"code": "invalid_request", "message": "scope must be uncommitted or branch"}}`
- `404 unknown_session`: `{"error": {"code": "unknown_session", "message": "unknown session id"}}`
- `409 directory_missing`: `{"error": {"code": "directory_missing", "message": "/Users/d/gone no longer exists"}}`
- `409 not_a_repo` — the directory is not inside a git checkout:
  `{"error": {"code": "not_a_repo", "message": "not a git repository"}}`
- `500 diff_failed`: `{"error": {"code": "diff_failed", "message": "could not read the diff"}}`

<!-- kb:anchor diff.review -->
### `GET /api/sessions/{id}/diff/review`
**Auth**: UI cookie. The session's comments and ticks. A session never written has none.
**Response 200:**
```jsonc
{
  "comments": [                         // in the order each was first saved
    {
      "id": "c-7Hq2xP",                 // string — 1–64 of [A-Za-z0-9_-], minted by the dashboard, unique in the session
      "path": "web/src/game/engine.ts", // string, non-empty — the file's path as the diff listed it when written
      "start": { "side": "new", "line": 93 },  // side: "new" for an added or context line, "old" for a removed line;
      "end":   { "side": "new", "line": 96 },  //   line: integer ≥ 1 on that side. end == start for a single line
      "quote": ["  let lastPraise…", "", "  function pickPraise…", "    return PRAISE…", "    let word = PRAISE…"],
                                        // string[] — 1–500 entries: every displayed row of the range when written,
                                        //   top to bottom, as the row's text
      "body": "Should this fall back to the previous word?",  // string, not blank, kept exactly as typed
      "resolved": false,                // boolean
      "createdAt": "2026-11-19T19:02:00Z"   // RFC3339 UTC — set by the daemon at the comment's first save, kept by later saves
    }
  ],
  "ticks": ["k1:9e1f…", "k1:03ab…"]     // string[] — the ticked changes' keys (1–256 chars each, minted by the dashboard,
                                        //   opaque to the daemon), in the order first ticked, no duplicates
}
```
**Errors:** `404 unknown_session`: `{"error": {"code": "unknown_session", "message": "unknown session id"}}`

<!-- kb:anchor diff.comment -->
### `PUT /api/sessions/{id}/diff/comments/{commentId}`
**Auth**: UI cookie. Creates the comment `commentId` or replaces it whole.
**Request:**
```jsonc
{ "path": "web/src/game/engine.ts",
  "start": { "side": "new", "line": 93 },
  "end": { "side": "new", "line": 96 },
  "quote": ["  let lastPraise…", "…"],
  "body": "Should this fall back to the previous word?",
  "resolved": false }
```
Every key is required; an `id` or `createdAt` key in the body is ignored. **Response 204**, no
body. A replace keeps the comment's place in the list and its `createdAt`. Concurrent writes to one
comment: the last request the daemon applies wins; writes to different comments never affect each
other. No broadcast. The request body is bounded at 1 MiB. A JSON `null` for a required key reads as
missing.

**Errors** (envelope per `kb:anchor/transport`):
- `400 invalid_request` — body not JSON (message `request body is not valid`), a key missing or of the wrong type, `side` not `old`/`new`,
  `line` < 1, `quote` empty or over 500 entries, `body` blank, or `commentId` not 1–64 of
  `[A-Za-z0-9_-]`: `{"error": {"code": "invalid_request", "message": "body must not be blank"}}`
- `404 unknown_session`: `{"error": {"code": "unknown_session", "message": "unknown session id"}}`
- `413 request_too_large`: `{"error": {"code": "request_too_large", "message": "comment is too large to save"}}`

<!-- kb:anchor diff.comment-delete -->
### `DELETE /api/sessions/{id}/diff/comments/{commentId}`
**Auth**: UI cookie. No body. **Response 204** whether or not the comment existed. No broadcast.
**Errors:** `404 unknown_session`: `{"error": {"code": "unknown_session", "message": "unknown session id"}}`

<!-- kb:anchor diff.ticks -->
### `POST /api/sessions/{id}/diff/ticks`
**Auth**: UI cookie. Adds and removes tick keys.
**Request:**
```jsonc
{ "add": ["k1:9e1f…"], "remove": ["k1:03ab…"] }   // both keys required, arrays of 1–256-char strings, either may be empty
```
**Response 204**, no body. Adding a present key and removing an absent one change nothing. No
broadcast. Body bounded at 1 MiB.

**Errors** (envelope per `kb:anchor/transport`):
- `400 invalid_request` — body not JSON (message `request body is not valid`), a key missing or `null`, an entry not a 1–256-char string, or one key
  in both lists: `{"error": {"code": "invalid_request", "message": "a key cannot be both added and removed"}}`
- `404 unknown_session`: `{"error": {"code": "unknown_session", "message": "unknown session id"}}`
- `413 request_too_large`: `{"error": {"code": "request_too_large", "message": "ticks are too large to save"}}`

Comments and ticks are touched only by these three writes and by Remove. No hook, status post,
`/clear` rebind, resume, reconcile, liveness change or daemon restart changes them; they are never
on the Session object and never in an issue snapshot (`kb:anchor/issue.captures`).

<!-- kb:anchor notify.presence -->
### `PUT /api/notify/presence`

**Auth**: UI cookie (401 `unauthorized` without it).
**Request** (all four fields required):

```jsonc
{ "tab": "k3x9-…",          // the id this page passed as /ws?tab= (kb:anchor/ws)
  "visible": true,          // document.visibilityState is "visible"
  "focused": false,         // the document has focus
  "permission": "granted" } // "granted" | "denied" | "default" | "unsupported" — Notification.permission; unsupported when the API is absent
```

Sent after every `hello` on that socket and again whenever one of the three values changes.
The presence lives with the tab's socket and is forgotten when that socket closes.
**Response 200:** `{ "browser": "Waterfox" }` — the macOS application name of the process on
the other end of this request's connection (`"Google Chrome"`, …); `null` when it cannot be told.
**Errors:**
- 400 `invalid_request` — body not JSON, a field missing or of the wrong type, a value outside
  its enum; the message names the field: `{"error": {"code": "invalid_request", "message": "permission must be one of granted, denied, default, unsupported"}}`.
- 404 `unknown_tab` — no open `/ws` socket carries this tab id: `{"error": {"code": "unknown_tab", "message": "no open /ws socket carries this tab id"}}`. The client re-sends after its next `hello`.

<!-- kb:anchor notify.test -->
### `POST /api/notify/test`

**Auth**: UI cookie (401 `unauthorized` without it).
**Request:** `{ "tab": "k3x9-…" }` — the asking tab's id.
**Response 200:**

```jsonc
{ "channel": "browser",  // "browser" | "inpage" | null — where the test notification went
  "reason": null }       // null | "off" | "browser-not-allowed" — why nothing was sent; non-null iff channel is null
```

The test honours Notify me and the delivery choice, ignores the per-event switches and the
while-looking quiet rule, and always goes to the asking tab. With `channel` non-null the daemon
has sent that tab a `notify` (`kb:anchor/ws.notify`) with `event: "test"` before responding.
`browser-not-allowed`: the choice is Browser and the asking tab's `permission` is not `granted`.
**Errors:**
- 400 `invalid_request`: `{"error": {"code": "invalid_request", "message": "tab is required"}}`
- 404 `unknown_tab`: `{"error": {"code": "unknown_tab", "message": "no open /ws socket carries this tab id"}}` — also when the tab has not yet reported presence.

<!-- kb:anchor ingest -->
## HTTP endpoints — ingest (Claude Code → daemon)

| Method & path | Body |
|---|---|
| `POST /ingest/{token}/hook` | One hook payload — **enveloped** (`kb:anchor/ingest.envelope`) from the command wrapper; raw still accepted (canary / legacy) |
| `POST /ingest/{token}/status` | Enveloped status-line stdin JSON |

- One hook URL for **all** events (`hook_event_name` is in every payload), reached only
  from the generated wrapper script — Muster writes **no** `allowedHttpHookUrls` and no
  `type:"http"` entries.
- **Return `200` immediately; process asynchronously.** The body is empty, except a routed
  `UserPromptSubmit` carrying a not-yet-sent rename, whose body is
  `{"hookSpecificOutput":{"hookEventName":"UserPromptSubmit","sessionTitle":"…"}}`; the hook
  wrapper (`hook.sh`, not `status-line.sh`) prints a 2xx body to stdout. A slow receiver
  taxes every turn by its timeout, additively per hook (`kb:spec/ingest`). Hook timeouts Muster
  configures are 1–2 s, never 5. Malformed JSON, or a body over 20 MiB, is still `200` (logged, dropped) — there
  is no value in making Claude Code retry, and 4xx/5xx behaviour is not ours to lean on.
- Bad token → `404` (no oracle for token guessing; it's logged).
- At ingest the daemon assigns a **monotonic per-session `seq`**, persists the event
  (append-only `event` table), then feeds the state machine (`kb:anchor/state`) in `seq` order. Hook
  payloads carry no timestamp or ordering of their own.
- **Never log payload bodies** anywhere world-readable — they contain prompt text.

<!-- kb:anchor ingest.transport -->
### Transport facts this design is built on (measured, 2.1.233)

`SessionStart` is silently never delivered over `type:"http"`, which is one reason every
hook — and the status line — is a `type:"command"` wrapper script that POSTs its stdin
(the others are below). Delivery is best-effort, at-most-once, unordered; design for loss
(`kb:adr/ingest-seq-assigned-at-ingest`).

**All hooks are `type:"command"` wrappers.** Command hooks
see the pane environment on every event (probe 2026-08-27 against 2.1.246: 15/15 events
enveloped across 3 sessions), so every event carries the `kb:anchor/ingest.envelope` envelope, and the wrapper
exits 0 silently when `$MUSTER_SESSION` is unset or the daemon is unreachable — an
unmanaged session posts nothing and a stopped daemon produces no inline hook errors. The
entries reference the wrapper's *path*, so a port/token rotation rewrites only the scripts
(done at every daemon start), never the settings file. Cost ~50 ms/event vs ~25 ms for
http (measured).

<!-- kb:anchor ingest.envelope -->
### The envelope — how events bind to a Muster session

Raw hook payloads identify themselves only by `session_id` + `cwd`, which cannot
distinguish two sessions launched into the same directory. The command-wrapped posts fix
this, because a command hook runs inside the session's environment:

- The daemon spawns every pane with `MUSTER_SESSION=<muster session id>` in the pane
  environment (`tmux new-window -e`); tmux itself provides `TMUX_PANE`.
- Every Claude pane and every shell terminal (a session's and the global one) also carries
  `MUSTER_DATA_DIR`, the daemon's data dir as an absolute path; a `musterd` client command with no
  `-data-dir` uses it (kb:spec/cli). Shell terminals carry no `MUSTER_SESSION`.
- The `SessionStart` wrapper and the status-line script POST an **envelope**:

```jsonc
{ "musterSession": 7,            // from $MUSTER_SESSION; absent if unset
  "tmuxPane": "%12",             // from $TMUX_PANE; absent outside tmux (headless probes) — absent never routes to a managed session
  "payload": { /* verbatim stdin JSON — untouched */ } }
```

- `/ingest/{token}/hook` accepts both shapes: enveloped (has a `payload` key) and raw.
- **Binding rule** (envelope-authoritative): every
  event Muster's wrapper posts is enveloped, and the envelope's `musterSession` routes it
  (a stale/unknown value is never trusted — persisted unrouted; and the envelope's
  `tmuxPane` must equal the session's recorded pane — an absent or different pane is
  persisted unrouted too, except while the session's pane is not yet recorded, the
  spawn-to-record window, when `musterSession` alone routes —
  `kb:adr/ingest-envelope-pane-must-corroborate`). The enveloped
  `SessionStart` remains the *normal* binder of `claudeSessionId → session` (and
  confirms/records the tmux target), but any enveloped non-status event whose
  `session_id` differs from the bound one is the "new `session_id` on a known pane" case
  below and is applied as a `/clear` rebind first; an enveloped event on a never-bound
  session binds it without a transition. Rebinding is **monotonic**: an enveloped event whose `session_id` is one this session has *already left* — `byClaude[session_id]` already points at this session and it is not the current `claudeSessionId` — is a reordered straggler from the previous conversation (typically the `/clear` pair's own `SessionEnd(reason:"clear")`, since delivery is unordered). It is routed and applied but **never rebinds backwards**; the current binding, context gauge and compaction counter are untouched. Residuals (measured, accepted): if the pane genuinely returns to an earlier conversation via `--resume` and that `SessionStart(source:"resume")` is lost, `claudeSessionId` stays on the newer id until the next bind event — events still route and apply. And INV-1 (`kb:anchor/state.transitions`) holds for the *bound* session only: an enveloped event whose `musterSession` is A but whose `session_id` is bound to B rebinds A and moves `byClaude`, leaving B's `claudeSessionId` unattributed — pre-existing on the `KindResumeBind` path, reachable only by posting one conversation under two `MUSTER_SESSION` values.
  Raw (non-enveloped) posts route by `session_id`
  through the existing mapping, never bind, and persist unrouted when unknown — never
  guessed at by `cwd`. Status-line posts never bind or rebind (`kb:anchor/state.transitions`, INV-1).
- `/clear` is directly observable (probe 2026-08-20, 2.1.237): the old `session_id` gets
  `SessionEnd` with `reason:"clear"`, then `SessionStart` fires with `source:"clear"` and
  a **new** `session_id` in the same pane. On it: rebind `claudeSessionId`, reset the
  context gauge and compaction counter, state → `started`. Session identity (`id`,
  `tmuxTarget`, title history) is unchanged. A new `session_id` on a known pane without
  `source:"clear"` is treated the same way (loss tolerance).

All of `kb:anchor/ingest.envelope` is measured, not assumed (probe 2026-08-20, against 2.1.237): command hooks
and the status-line script see both `$TMUX_PANE` and `tmux new-window -e`-injected
variables, headless and interactive. The per-directory config Muster writes is
**`.claude/settings.local.json`** — verified to honor `hooks`, `statusLine` and
`allowedHttpHookUrls` on its own, and gitignored by Claude Code, so the ingest token
never lands in a committable file.

**Command fields are shell command lines.**
`hooks.<Event>[].hooks[].command` and `statusLine.command` are handed to `/bin/sh -c` by
Claude Code (probe 2026-08-25 against 2.1.245, `spikes/FINDINGS.md` addendum: a bare
space-bearing path fails with `/bin/sh: /tmp/muster: No such file or directory` for
`SessionStart` and *silently* for the status line). Muster therefore writes each
wrapper-script path as a **single-quoted shell word** (`'` inside the path escaped as
`'\''`), and recognises its own prior entries in either the quoted or the legacy bare
form when replacing them wholesale. Quoting a space-free path is harmless (measured). The
default macOS data dir (`~/Library/Application Support/Muster`) contains a space, so this
is the production path, not an edge case.

<!-- kb:anchor ws -->
## WebSocket `/ws` — the state stream

- Auth: cookie on the upgrade request. Ordered, server→client only. Client never sends
  application messages on this socket (pings are the library's business).
- On (re)connect the server sends `hello`, then `snapshot`, then live deltas. There is
  **no replay** — the snapshot is the resync mechanism, mirroring how hook loss is
  handled everywhere else.
- The client reconnects with backoff (one WS client module owns this — conventions). A
  dead socket **is** the "daemon down" signal: the UI switches to the full-width banner
  (ux-flows §3.5) until `hello` arrives again.
- At daemon shutdown the server closes every open `/ws` socket with close code 1001 (going
  away, reason `musterd shutting down`).
- The upgrade URL accepts an optional query `tab` — a client-generated id, 8–64 characters of
  `[A-Za-z0-9-]`, fresh per page load, never stored — naming the socket for notification
  delivery (`kb:anchor/ws.notify`). A socket without `tab`, or with an invalid one (ignored,
  never refused), still receives every broadcast but is never a notification target. A later
  socket with the same `tab` replaces the earlier as that tab's socket.

Every message: `{"type": "<name>", …}`. Unknown types are ignored.

<!-- kb:anchor ws.hello -->
### `hello`

```jsonc
{ "type": "hello", "protocolVersion": 2,
  "daemon": { "version": "0.7.0" },
  "claudeCode": { "installed": "2.1.267", "floor": "2.1.246", "verified": "2.1.267", "status": "verified" } }
```

`claudeCode` is the daemon's latest classification of the installed Claude Code against the
canary-verified range (`docs/claude-code-versions.md`). The check runs in the background once the
daemon serves and again whenever the `claude` binary file changes; a later result reaches an open
dashboard as `claudeCode` (`kb:anchor/ws.claude-code`):

- `installed` — `string|null`: the leading `major.minor.patch` of `claude --version` from the
  latest check. `null` **iff** `status` is `"unknown"` (not checked yet, or the check failed, hung
  past its timeout or was unparseable).
- `floor` — `string`, always present: the lowest version `make canary` has gone green on.
- `verified` — `string`, always present: the highest such version (the ceiling). `floor ≤ verified`
  always; equal when only one version has been observed.
- `status` — `"unknown" | "below" | "verified" | "above"`: `below` is `installed < floor`,
  `verified` is `floor ≤ installed ≤ verified` (versions strictly inside the range are inferred, not
  individually run), `above` is `installed > verified`.

The masthead renders the four states (`unknown` as the words "claude unknown", `kb:anchor/conventions`;
`below`/`above` with a warning glyph and hover text). Protocol 1 carried `{pinned, installed,
drift}` — removed. A `protocolVersion` the client doesn't know → client shows "reload the
dashboard"; the dashboard is embedded in the binary, so the only skewed client is a tab left open
across a `musterd` upgrade.

<!-- kb:anchor ws.snapshot -->
### `snapshot`

```jsonc
{ "type": "snapshot",
  "sessions": [ /* Session objects, kb:anchor/ws.session — order unspecified; the client sorts */ ],
  "usage": { /* Usage object, kb:anchor/ws.usage */ },
  "prefs": { "view": "focus", "density": "2x2", "usageModel": "Fable", "railSort": "manual", "theme": "follow", "updateCheck": true, "railDensity": "comfortable", "railActivity": "turn", "hideEnded": false },
  "claudeTheme": { "family": "dark" },   // "light" | "dark" | "unknown" — always present
  "terminals": { "7": [ { "n": 1, "name": "shell 1", "busy": false } ] },  // each session's running terminals (kb:anchor/ws.shell-activity), keyed by session id; only sessions with one or more; {} when none, always present
  "terminalsRev": 41,                     // integer ≥ 0 — the daemon-wide terminals revision these lists reflect (kb:anchor/ws.shell-activity); 0 before any broadcast; always present
  "groups": [ /* Group objects, kb:anchor/ws.groups — [] when none; always present; the client sorts by pos */ ],
  "ungrouped": { "pos": 0, "collapsed": false },   // the Ungrouped section's place and collapsed state (kb:anchor/ws.groups); always present
  "update": { /* kb:anchor/ws.update — always present*/ } }
```

`claudeTheme.family` is the daemon's latest read of Claude Code's own theme setting,
folded to a family: `light`, `dark`, or `unknown` (polling disabled via
`-claude-theme-poll 0`, or the setting unreadable). Claude Code's default is dark, so an
absent setting reports `dark`, not `unknown`. The dashboard uses it for the terminal
pane's ground/foreground pair **in every theme** (design-system §7.5: Muster cannot restyle
the TUI Claude draws, so it matches the ground to the theme Claude is drawing for) and, when
`prefs.theme` is `"follow"`, to resolve the dashboard theme. Where the setting lives and how
it is read is `internal/claudecode`'s business — not specified here.

**Sorting is client-side**, a pure function over Session fields
(needs-input longest-blocked first → failed most recent → unread idle longest-idle first →
started → planning → working → read idle longest-idle first —
`kb:adr/rail-attention-order-your-turn-before-active`), unit-tested in Vitest. The daemon never
orders for display.

<!-- kb:anchor ws.session -->
### The Session object

Broadcast whole (`sessionUpsert`) on any change — at 3–6 sessions, field-level patching
is complexity with no payoff, and whole-object replacement is naturally loss-tolerant.

```jsonc
{
  "id": 7,
  "title": "flaky-e2e-hunt",        // DISPLAY title: titleOverride when non-null, else the
                                    //   last-known status-line session_name (launch --name until then), else null
  "titleOverride": null,            // string | null — the user's rename via PUT /api/sessions/{id}/title (kb:anchor/sessions.title); null = none.
                                    //   Never touched by rebinds, resume or reconcile; a status post clears it once it has reached
                                    //   Claude Code and Claude Code reports a different name. INV: title == titleOverride
                                    //   whenever titleOverride is non-null.
  "plugin": false,                  // boolean, required key — true iff launched with the Muster plugin (kb:anchor/sessions.create); set when the row
                                    //   is created and never changed after: no hook, resume, restart, /clear rebind or reconcile writes it. Resume and restart
                                    //   pass the plugin flags iff it is true. Rows created before the plugin shipped are false.
  "note": null,                     // string | null, required key — the developer's note, as last saved via kb:anchor/sessions.note;
                                    //   null = no note (never an empty or whitespace-only string). Muster-owned, display-only: never read
                                    //   or written by the state machine, the status path, ingest, rebinds (/clear), resume, reconcile or
                                    //   liveness; deleted with the row by Remove only. Never in an issue snapshot (kb:anchor/issue.captures).
  "state": "working",                // "started"|"planning"|"working"|"needs_input"|"failed"|"idle"
  "stateSince": "2026-08-20T09:15:00Z",
  "alive": true,                     // liveness is ORTHOGONAL to state (kb:anchor/state.liveness); false = pane gone, card greys out, offers resume
  "endedAt": null,
  "attention": { "reason": "permission", "since": "2026-08-20T09:15:00Z" }, // non-null iff state == "needs_input"; reason "permission"|"idle" — "idle" is no longer raised; only a row persisted by an earlier daemon carries it, until that session's next transition
  "failure": { "error": "server_error", "message": "API error ended the turn" }, // non-null iff state == "failed"; error is the RAW token — display it, never switch on it (H2: taxonomy isn't 1:1)
  "directory": "/Users/bob/code/Projects/muster",   // the LAUNCH directory, fixed for the row's lifetime; the shell, docs reader,
                                                     //   file drop, resume and past sessions all use it — never Claude's location
  "repo": { "name": "muster", "branch": "feat-e2e", "isWorktree": false },  // name = basename(directory); branch/isWorktree re-read from directory
                                                     //   on every repo poll (-repo-poll, default 5 s) while alive; null when directory isn't a git
                                                     //   checkout or HEAD is detached; a missing directory and a dead session keep the last-known value
  "claudeLocation": null,           // required key. object | null — where Claude is working, only while that is a different checkout:
                                    //   { "directory": "/Users/bob/code/Projects/muster/.claude/worktrees/probewt",  // absolute, cleaned,
                                    //       symlinks resolved — the directory Claude last reported (main-agent hook cwd or the status line's
                                    //       workspace.current_dir)
                                    //     "repo": { "name": "probewt", "branch": "worktree-probewt", "isWorktree": true } }  // name = basename of
                                    //       that checkout's top level; null when not a git checkout or HEAD is detached
                                    //   null iff !alive, or nothing reported since the last launch/resume, or the reported directory is in the
                                    //   same checkout as directory. Display-only — never read by the state machine.
  "addedDirs": [                    // required key, array, never null — the directories the session works in beyond its launch
                                    //   directory, from the status line's workspace.added_dirs (every source: /add-dir, --add-dir,
                                    //   settings), in reported order, launch directory removed, no duplicates.
                                    //   [] = none added, OR no status post has reported since the last launch/resume, OR !alive.
    { "directory": "/Users/bob/code/infra",   // absolute, cleaned, symlink-resolved (as claudeLocation.directory); a relative
                                    //   entry is resolved against `directory`
      "repo": { "name": "infra", "branch": "main", "isWorktree": false } }  // object | null — name = basename of that directory's
                                    //   checkout top level; null when not a git checkout, HEAD is detached, or the repo poll has not
                                    //   read it yet. The git reading never gates the entry: a newly reported directory is listed
                                    //   with repo null until the next reading.
  ],                                //   INV: !alive ⇒ addedDirs == []. Set by every routed status post carrying the key (a post
                                    //   without it changes nothing); emptied by launch, resume and every death; kept by /clear and
                                    //   a daemon restart while alive. Each repo refreshed by the repo poll (alive sessions only,
                                    //   nudged when the list changes); a missing directory keeps its last-known repo. Changes arrive
                                    //   as an ordinary sessionUpsert. Display-only — never read by the state machine.
  "model": { "id": "claude-opus-5", "displayName": "Opus 5" },  // launch value until a bind or the status line reports one; null if unknown;
                                    //   a bind naming a different id sets displayName to the id until the status line confirms it; never ""
  "effort": { "level": "high" },    // required key. object | null (kb:adr/session-effort-tri-state-from-status-line).
                                    //   null = no status post has reported since this session was LAUNCHED (a Resume-tab resume with no
                                    //     recorded effort also starts null); the UI shows "(…)" while alive, nothing once dead;
                                    //   { "level": string } = the status line's effort.level, verbatim (observed "low" | "medium" | "high" |
                                    //     "xhigh" | "max" — an open string);
                                    //   { "level": null } = the latest routed post carried no effort key: the model has no effort setting
                                    //     (kb:fact/status-line-effort-key), never "unknown".
                                    //   Set by every routed status post; kept by Stop, liveness death, /clear, a Resume-button resume and a
                                    //   daemon restart; seeded by a Resume-tab resume (kb:anchor/sessions.create). Display-only.
  "effortWarning": { "requested": "max", "actual": "high", "model": "Opus 4.5" },
                                    //   required key. object | null — the launch-mismatch warning
                                    //   (kb:adr/focus-effort-mismatch-warning-persisted-per-session). requested: string, the level the launch
                                    //   passed as --effort; actual: string | null, the level the first report showed (null = no effort
                                    //   setting); model: string | null, model.displayName after that post was applied.
                                    //   INV: non-null ⇒ requested ≠ actual. Set only by the first effort report after a launch that carried
                                    //   effort; cleared only by kb:anchor/sessions.effort-warning-dismiss (or Remove). Untouched by later posts,
                                    //   /clear, Stop, both resumes, reconcile and a daemon restart.
  "permissionMode": { "value": "plan", "source": "hook" },       // source "seed" (launch flag) | "hook" (a payload carried it); ALWAYS last-known, never authoritative (kb:adr/launch-form-seeds-model-and-permission-mode). value is an open string; observed "default" | "plan" | "acceptEdits" | "auto" (2.1.259), "bypassPermissions" (2.1.283, kb:fact/bypass-permission-mode-on-wire)
  "context": { "usedPct": 42, "totalInputTokens": 84211,
               "windowSize": 200000, "compactions": 2 },          // usedPct/totalInputTokens/windowSize null before first API response → "ctx — unknown"
  "cache": { "expiresAt": "2026-08-20T10:15:00Z",            // ISO8601 UTC — the cache's predicted expiry (kb:adr/usage-cache-warmth-follows-keepalive-horizon)
             "ttlSeconds": 3600 },                              // integer > 0 — the predicted lifetime: an hour plus the reported ttl for a ttl under an hour with a request count, else the ttl ("1h" → 3600)
                                    //   required key; object | null. null = unknown: before the session's first usable prompt cache,
                                    //   and after a /clear rebind until the next one. Display-only; the client compares it with its clock.
  "lastActivity": "Fixed the flaky retry; running the suite…",   // truncated last_assistant_message from the closing Stop; null until first Stop
  "lastPrompt": "fix the flaky retry and rerun the suite",       // string | null — the user's most recent prompt, truncated to 200 chars; null until a
                                    //   first prompt and again after /clear. A task-notification prompt (a background task
                                    //   finishing) never replaces it. Display-only.
  "unread": false,                  // boolean — true iff the session entered idle while no terminal client was attached to
                                    //   either of its surfaces and nobody has attached since. INV: unread ⇒ state == "idle".
                                    //   Also set or cleared by the developer through kb:anchor/sessions.unread.
                                    //   Cleared by any transition out of idle and by a successful attach on kb:anchor/terminal.ws or
                                    //   kb:anchor/terminal.shell-ws. Independent of alive; survives restarts (reconcile never writes it).
  "backgroundTasks": 0,             // integer ≥ 0, required — background tasks (subagents and backgrounded shells) the latest
                                    //   Stop reported still running. 0 at launch; reset to 0 by a /clear rebind and a resume;
                                    //   set by a Stop that carries a background-task list; unchanged by every other event (StopFailure carries none).
                                    //   Independent of state and alive (the UI hides it for a dead session). Display-only.
  "claudeSessionId": "3f2a…",       // null until SessionStart binds
  "tmuxTarget": "muster:@4",        // the identity key; exposed for debugging/tests.
                                    //   "muster-<id>:@<n>" — one tmux session per Muster
                                    //   session (concurrent live tiles each need their own
                                    //   attach client). Opaque to the UI.
  "firstLaunchHere": true,          // boolean, on every Session object — true iff the launch created this directory's repo row
  "createdAt": "2026-08-20T09:11:02Z",
  "pinned": false,                  // user pinned it into the rail's top block
  "railPos": 12,                    // integer ≥ 0, manual rail position, unique across
                                    //   all sessions (gaps allowed). INV: every pinned session's
                                    //   railPos < every unpinned one's WITHIN THE SAME SECTION
                                    //   (same groupId); the daemon re-enforces it on every pin,
                                    //   order, group and launch write. New sessions get
                                    //   max(railPos)+1, pinned:false — the end of their section;
                                    //   existing rows backfilled railPos = id (opened order).
                                    //   Display-only — never read or written by the state machine
                                    //   or the status path. The client sorts by it per section
                                    //   (prefs.railSort); the daemon never orders for display
                                    //   (kb:anchor/ws.snapshot unchanged). Changes arrive as
                                    //   ordinary sessionUpserts, one per changed session.
  "groupId": null,                  // integer | null, required key — the rail group this session belongs to
                                    //   (kb:anchor/ws.groups); null = the Ungrouped section. Display-only: never read by
                                    //   the state machine or the status path; untouched by /clear, resume, reconcile,
                                    //   rename and pin. Changed only by kb:anchor/sessions.group, kb:anchor/sessions.order
                                    //   with groupId, kb:anchor/groups.create and kb:anchor/groups.delete, and a launch
                                    //   naming a group (kb:anchor/sessions.create).
  "claudeVersion": { "running": "2.1.317",   // string — the leading major.minor.patch of the status line's version, as last posted
                     "behind": true },        // boolean — true iff alive AND claudeCode.installed is non-null AND running < installed (semver)
                                    //   object | null, required key. null = no status post carrying a parseable version since the
                                    //   row's last launch or resume. INV: !alive ⇒ claudeVersion == null.
                                    //   Set by a routed status post carrying a parseable version (a post without one changes nothing);
                                    //   cleared by launch, resume and every death; kept by /clear and by a daemon restart while alive.
                                    //   `behind` is recomputed when running or claudeCode.installed changes; a claudeCode change
                                    //   (kb:anchor/ws.claude-code) broadcasts one sessionUpsert per session whose `behind` flipped,
                                    //   none for the rest. Display-only — never read by the state machine.
  "restartPending": false,          // boolean, required — a restart was confirmed for this session while it was busy and has not
                                    //   run yet (kb:anchor/sessions.restart-many). INV: restartPending ⇒ alive && claudeVersion != null
                                    //   && claudeVersion.behind. Cleared by the restart it waits for (success or failure), by every
                                    //   death, by Remove, and in the same upsert that turns `behind` false. Kept by /clear; across a
                                    //   daemon restart it is held daemon-side and reads false until the first installed-version result
                                    //   re-derives it — still behind → true again, otherwise cleared. Never read by the state machine.
  "plan": { "path": "/Users/bob/.claude/plans/say-hi-golden-finch.md",  // absolute, as the transcript resolved it
            "exists": true },       // false = the path is known but no file is there (plan mode entered,
                                    //   nothing written yet; or the file was since deleted).
                                    //   null until a transcript of this session has named a plan (never
                                    //   entered plan mode). Once non-null it is never null again for the
                                    //   row's lifetime: a scan that finds no plan (a /clear's fresh
                                    //   transcript, a deleted transcript) keeps the path and re-checks
                                    //   exists; a scan that names a plan replaces it.
                                    //   Refreshed by the transcript scan (SessionStart, leaving plan mode,
                                    //   a write under the plans directory, GET /api/sessions/{id}/reader)
                                    //   and flipped to exists:true by a routed write naming the path.
                                    //   Required key. Renders "no plan yet" when null or exists is false.
                                    //   Display-only — never read by the state machine.
  "scratchpadDir": "/private/tmp/claude-501/-Users-bob-code-muster/1f52b3c3-c00c-42f3-b99e-1219989ec9e9/scratchpad"
                                    // string | null, required key. The scratchpad folder the latest routed hook of the
                                    //   session's current Claude session id named, verbatim (kb:fact/scratchpad-dir-per-session-id,
                                    //   kb:fact/scratchpad-dir-under-s-folder).
                                    //   null until a well-formed one has been seen (a -p session never sends one). Only a
                                    //   well-formed value moves it: absolute, clean, last element "scratchpad", and either parent named
                                    //   for the hook's session_id (through Claude Code 2.1.334) or at s/<exactly 12 ASCII digits>/scratchpad
                                    //   (from 2.1.335); both accepted on every daemon, by path shape. Never null again once set; kept across death and daemon restart;
                                    //   moved by /clear's and a resume's SessionStart like any later hook; a straggler from a
                                    //   session id the session has left never moves it. A change broadcasts a sessionUpsert.
                                    //   Display-only (kb:adr/reader-scratchpad-dir-from-hooks-persisted).
}
```

First-launch honesty (ux-flows §1.4) is derived client-side: `state == "started"` +
`claudeSessionId == null` + (`firstLaunchHere` → "likely waiting on trust prompt", else
after ~10 s → "no signal yet"). `firstLaunchHere` is on every Session object so the
client needn't track repo history.

Value semantics (within the nullability rules above):

- `title`: the launch form's title, else `null`, until **Claude's name** arrives from the
  status line's session name — it refreshes whenever a post carries one (early posts carry
  none; the last-known value stands until then). The wire `title` reflects it only while
  `titleOverride` is null (`kb:anchor/sessions.title`).
- `model`: `{id, displayName}` carry the launch value verbatim until the SessionStart
  payload's optional model field (a plain model-ID string, sometimes absent — measured
  2026-08-20) names one: the same id changes nothing, a different id (or a null `model`)
  becomes `{id, displayName: id}`. Both then refresh from the status line's model object
  whenever it is present. `displayName` is never empty.
- `cache`: the cache's predicted lifetime, from a routed status post whose prompt cache carries an
  integer expiry and a ttl of the form `<digits><s|m|h>` with a value > 0. With a ttl under an hour
  and an integer `requests` count, a changed count (a new request, at `expires_at − ttl`) sets
  `expiresAt` to that request plus an hour plus the ttl and `ttlSeconds` to an hour plus the ttl; an
  unchanged count (a keep-alive) changes nothing; `warm: false` sets `expiresAt` to that post's
  `expires_at` until the next request. A one-hour ttl, or no count, is carried as reported. A post
  without a prompt cache, or with either field missing or unparseable, changes nothing (absent means
  unknown for that post, never cold — kb:fact/prompt-cache-status-shape). When the session ends,
  `expiresAt` drops to the last reported expiry if earlier. A resume, or adopting the pane of an ended
  row, forgets the held count, so the new process's first post always re-anchors. Kept by Stop, Resume,
  compaction and a daemon restart (it lives on the session row): a resume inside the TTL reads the
  earlier cache (kb:fact/resume-reads-prior-prompt-cache). Cleared to null by a `/clear` rebind.
  Display-only — never read by the state machine; the daemon never compares it with the clock, the
  client does. A change alone is one `sessionUpsert`; an unchanged value is none.
- `repo`: re-read from `directory` by the repo poll (start, every `-repo-poll`, and on a
  nudge when Claude's reported directory changes) while `alive`; a change is one
  `sessionUpsert`, an unchanged tick none.
- `claudeLocation`: Claude's working directory is recorded from every main-agent hook's
  `cwd` and from a status post's working directory; subagent-marked events,
  `SubagentStart`/`SubagentStop` and absent or empty values change nothing. Launch and resume
  clear it. *Elsewhere*: inside a git checkout, its top level differs from `directory`'s;
  otherwise it is neither `directory` nor inside it (both sides symlink-resolved). Hooks are
  unordered, so a straggler can briefly revert it until the next event — accepted. After a
  daemon restart it is null until the poll's first tick.
- `context`: `usedPct`/`totalInputTokens`/`windowSize` are non-null from the session's first
  status post carrying real context data (the daemon adopts the block only when the payload's
  used-percentage is non-null — pre-first-response posts carry null percentages with a zero
  token count, which must stay *unknown*), all-null before it and again after `/clear`. The
  three are always all-null or all-non-null. `compactions` is live from PreCompact.
- `lastActivity`: the closing Stop's last-assistant-message text, truncated to 200 chars by
  the daemon; `null` until a first Stop.
- `lastPrompt`: the `UserPromptSubmit` prompt text, truncated to 200 chars by the daemon, set by
  the turn-activity row for a prompt that is not a straggler; `null` until a first prompt and
  after `/clear`; a prompt beginning `<task-notification>` (kb:fact/background-completion-new-prompt-id) or
  `<agent-message` is not the user's and never replaces it. Never logged.
- `unread`: set when a turn ends into `idle` — the `Stop` row, the `idle_prompt` turn end, the
  compaction end and the interrupt row — iff no terminal client is attached to the session at that
  moment (the daemon's terminal registry is the authority); cleared by every transition to a
  non-idle state and by a successful attach on either surface; also set or cleared by
  `kb:anchor/sessions.unread`. Status posts never touch `unread` or `lastPrompt`.
- `backgroundTasks`: the count of `status:"running"` entries in the latest `Stop`'s background
  task list. Status posts never touch it.
- `alive`/`endedAt`: live from the liveness poll (`kb:anchor/state.liveness`) alone.
- Status posts change **only** title/model/context, `effort`/`effortWarning` and Claude's recorded directory (surfaced as
  `claudeLocation`), and only when a value actually changed
  (no no-op upserts) — never `state`/`stateSince`/`attention`/`failure`/`alive`/
  `permissionMode`/`compactions` (INV-1; `kb:anchor/state.transitions`'s "never a state source").

<!-- kb:anchor ws.usage -->
### The Usage object & `usage` message

```jsonc
{ "type": "usage", "usage": {
    "fiveHour": { "usedPct": 61.2, "resetsAt": "2026-08-20T11:00:00Z" },  // null until the first adopted value since daemon start, from either source; independent of sevenDay → masthead "unknown"
    "sevenDay": { "usedPct": 23.0, "resetsAt": "2026-08-22T06:00:00Z" },  // wire name seven_day; null as fiveHour, independently
    "sampledAt": "2026-08-20T09:15:31Z",   // when the last change was adopted; null iff both buckets null
    "source": "subscription",              // the kb:adr/usage-no-source-interface seam: "api"/"otel" later
    "modelScoped": [                        // per-model weekly windows from GET /api/oauth/usage; null until the first successful fetch, then the full list sorted by displayName ([] is a valid, distinct result)
      { "displayName": "Fable", "usedPct": 61.0, "resetsAt": "2026-09-01T14:00:00Z" } ],
    "modelScopedAt": "2026-08-30T10:00:00Z", // null iff modelScoped null — last successful fetch
    "modelScopedError": null,               // null after a successful fetch; "no-credentials" | "unauthorized" | "unreachable" after a failed one — modelScoped keeps the last-good list
    "modelScopedSource": "subscription-api" } } // constant in v1
```

Percentages arrive as floats; the client rounds for display. The daemon records a sample
only when bucket values or model **changed**, whichever source offered them — `sampledAt` advancing alone is not a
change — so the measured ~435 ms pair posts (identical values) produce one `usage`
broadcast and one `usage_sample` row, not two. **No hydration**: after a daemon restart
the buckets are null until the first adopted value, normally the start-up fetch's — per-session
context, by contrast, lives on the session row and survives restarts like title/state. A
status post feeds the buckets only when **routed** (valid envelope) and carrying both
buckets and the model in the same payload; anything less persists as an event and feeds
nothing. A `usage_sample` row is written only while both buckets are known; a fetch-sourced
row carries `source` `subscription-api` and the last status-line model, or an empty one. The model is kept for the `usage_sample` history only and is not on the wire
(kb:adr/usage-masthead-shows-no-model), so a change in the model alone records a row and sends a
`usage` message identical to the previous one apart from `sampledAt`, which the daemon re-stamps for
every recorded sample; clients replace the object whole.

**Two sources, one object**: routed status posts (`rate_limits`) and musterd's own fetch of
Claude Code's `/api/oauth/usage` endpoint (its `five_hour`/`seven_day`) both offer
`fiveHour`/`sevenDay` values. Each bucket takes the most recently arrived value, except that a
value whose `resetsAt` is at or before its arrival is never adopted; a failed fetch never clears
or changes a bucket. The `modelScoped*` half comes from the fetch alone, because the status line
filters the per-model window out (`spikes/FINDINGS.md` 2026-08-30 addendum). The fetch runs at
daemon start, every `-usage-poll` interval (default 5 min), on `kb:anchor/usage.refresh`, and at
the instant any known bucket's or `modelScoped` window's `resetsAt` passes. A bucket or window
still on the wire with a `resetsAt` before the client's clock is stale; clients render it
unknown until a fresh value arrives. Each half has its own change detection; a `usage` message is sent
whenever **either** changes (or `modelScopedError` changes) and always carries the merged
full object built at send time. Neither half hydrates across a daemon restart. The
`usageModel` pref (`kb:anchor/prefs.put`) selects which `modelScoped` entry the masthead renders.

<!-- kb:anchor ws.session-upsert -->
### `sessionUpsert`

```jsonc
{ "type": "sessionUpsert", "session": { /* kb:anchor/ws.session */ } }
```

<!-- kb:anchor ws.prefs -->
### `prefs`

```jsonc
{ "type": "prefs", "prefs": { "view": "tiles", "density": "3x2", "usageModel": "Fable", "railSort": "manual", "theme": "dark", "updateCheck": true, "railDensity": "comfortable", "railActivity": "turn", "hideEnded": false, "notifications": { /* kb:anchor/prefs.put */ } } }  // full-object echo of PUT /api/prefs
```

<!-- kb:anchor ws.session-removed -->
### `sessionRemoved`

```jsonc
{ "type": "sessionRemoved", "id": 7 }   // sent once per DELETE /api/sessions/{id} (kb:anchor/sessions.remove)
```

A client that has never seen `id` ignores it. Dead sessions stay visible
(sorted last, offering Resume/Remove) until removed.

<!-- kb:anchor ws.doc-changed -->
### `docChanged`

```jsonc
{ "type": "docChanged",
  "id": 7,                                              // Muster session id
  "path": "/Users/bob/code/Projects/muster/TODO.md",  // absolute, cleaned; the plan path, a .md under directory or under scratchpadDir
  "at": "2026-09-13T09:15:00Z" }                         // when the daemon processed the hook (hooks carry no timestamp)
```

Sent once per routed `PostToolUse` whose tool is Write, Edit or MultiEdit and whose file path,
after cleaning, sits lexically under the session's `directory` and ends in `.md`
(case-insensitive), **or** equals `session.plan.path`, **or** sits lexically under `session.scratchpadDir` and
ends in `.md` (case-insensitive). Subagent-marked hooks count. Not sent for
unrouted events, other tools or other paths. When the write names the plan path and
`plan.exists` was false, the `sessionUpsert` carrying `exists: true` precedes the `docChanged`.
Best-effort like the hooks it mirrors (`kb:fact/hook-delivery-best-effort`): the dashboard
re-fetches the open file on it and lights a changed dot on others, and must never depend on
receiving it — a missed one leaves the file stale and labelled by its freshness cue. A client
that does not know `id` ignores it. Nothing is replayed on reconnect.

<!-- kb:anchor ws.claude-code -->
### `claudeCode`

```jsonc
{ "type": "claudeCode", "claudeCode": { "installed": "2.1.300", "floor": "2.1.246", "verified": "2.1.300", "status": "verified" } }
```

`claudeCode` is the same object, with the same field rules, as `hello.claudeCode`
(`kb:anchor/ws.hello`). Sent **only when the daemon's latest result changed** since the last one it
held — never per look at the binary, never with a timestamp. The first value a client sees is
`hello.claudeCode`, so a reconnect needs no replay. On receipt the dashboard re-renders the
masthead's Claude version readout.

<!-- kb:anchor ws.claude-theme -->
### `claudeTheme`

```jsonc
{ "type": "claudeTheme", "family": "light" }   // "light" | "dark" | "unknown"
```

Sent **only when the polled family changed** since the last broadcast — never per tick,
never with a timestamp (it is a current-state fact, not an event). The first value a client
sees is `snapshot.claudeTheme` (`kb:anchor/ws.snapshot`), so a reconnect needs no replay. On receipt the
client always re-derives the terminal pair (`<html data-claude-family>`) and, only while
`prefs.theme` is `"follow"`, re-derives the dashboard theme (`<html data-theme>`). A
`prefs` message never changes the family; a `claudeTheme` message never changes the
dashboard theme while an override is set.

<!-- kb:anchor ws.shell-activity -->
### `terminals`

```jsonc
{ "type": "terminals", "sessionId": 7, "rev": 43,
  "terminals": [
    { "n": 1, "name": "shell 1", "busy": false },
    { "n": 2, "name": "build",   "busy": true }
  ] }
```

Session 7's running terminals (`kb:anchor/sessions.shell`), sorted by `n` ascending; `[]` once its
last terminal ends, never null. `name` is the effective name — the developer's if set, else
`shell <n>` — never empty. Broadcast with the session's **whole** list whenever any of it changes:
a terminal spawned, closed, or observed gone (exit or external kill, found by the ~1 s poll or by
its attach PTY ending), a rename, or a busy flip; never when nothing changed, except that a session whose follow-up
listing failed is re-broadcast, unchanged, on the next successful poll. Never replayed: the
current lists are in `snapshot.terminals`, so a reconnecting client re-syncs without waiting for a
change, and the whole-list shape means a later message corrects a lost one.

`rev` is an integer ≥ 1 from one daemon-wide counter that rises by one per `terminals` broadcast,
for any session, and per failed follow-up listing (`kb:anchor/sessions.shell` § Revisions), so
messages on `/ws` arrive in increasing `rev`, possibly with gaps. It restarts with the daemon;
`snapshot.terminalsRev` is its value when the snapshot was built. A client keeps, **per session**,
the highest revision it has seen — from these messages, from the terminal routes' replies
(`kb:anchor/sessions.shell` § Revisions) and from `snapshot.terminalsRev`, which sets every session
— and ignores a `terminals` message whose `rev` is below it. Equal is applied. That is what stops a
list built before a spawn, close or rename, arriving after its reply, from undoing it
(`kb:adr/surfaces-terminal-ended-read-from-lists`).

`busy` is true when the terminal pane's foreground command differs from the shell's own basename,
the pane is **not** on the alternate screen, and the pane's tty is in **canonical** mode. The
last gate is what separates work from waiting: an interactive line editor or TUI — zsh's zle,
readline, `vim`, Claude Code's trust prompt — holds the tty in raw mode, while a batch command
leaves it canonical. This is process and terminal-discipline state read through tmux and a
`TIOCGETA` ioctl; pane **content** is never read (`kb:adr/surfaces-shell-busy-from-tmux-process-state`).

A terminal is still not a session (`kb:adr/surfaces-shell-is-attach-target-not-session`): this adds
no `Session` field and no session state. It travels on `/ws` rather than
`kb:anchor/terminal.shell-ws` because that socket exists only while a terminal is on screen, and
the list and indicator must survive the user being elsewhere. A client that does not know
`sessionId` ignores it.

<!-- kb:anchor ws.update -->
### `update`

```jsonc
{ "type": "update", "update": {
    "running": "0.10.0",                  // string — the daemon's version as built; release builds are bare MAJOR.MINOR.PATCH (GoReleaser's {{.Version}}); dev builds are the raw string ("dev", "v0.10.0-4-ge5102b8")
    "install": "installer",               // "installer" | "dev" | "homebrew" | "unmanaged" — classified at startup from the resolved executable path; "dev" and "homebrew" are fixed for the daemon's life, while "installer" and "unmanaged" are re-derived at the start of every release check (automatic or kb:anchor/update.check) and may swap, a change being broadcast like any other field
    "remedy": null,                        // string iff install is "homebrew" | "unmanaged" (the one-line remedy to show; for "unmanaged" it names the running binary's resolved path and why it can't be updated — an unwritable directory with the probe's error, or the enclosing git checkout); null otherwise
    "canCheck": true,                      // boolean — true iff a release check is possible at all: -update-base-url is non-empty AND install is not "dev". Fixed for the daemon's life, and independent of prefs.updateCheck, which governs only the automatic schedule. False means kb:anchor/update.check returns 404
    "available": "0.11.0",                // string|null — a strictly newer release from the last successful check, automatic or user-initiated; null when none, when install is "dev", when checking is disabled by flag, or after prefs.updateCheck was turned off, which clears it
    "checkedAt": "2026-09-10T20:00:00Z",  // RFC3339|null — the last successful check; null before one and after the pref is turned off
    "installed": null,                     // string|null — a version swapped onto disk (by this daemon, or detected from a `musterd -update` run) that the running process has not yet restarted into
    "apply": { "phase": "idle",           // "idle" | "downloading" | "verifying" | "installing" | "restarting" | "failed" | "done"
               "version": null,           // string|null — the release being / last applied; null iff phase is "idle"
               "error": null } } }         // string|null — one sentence naming what failed and why, never a URL or a transport chain; non-null iff phase is "failed"
```

Sent on every change to any field (check result, pref toggle, each apply phase, detection of an
external swap); `snapshot.update` carries the current object, so a reconnecting window needs no
replay. `running` duplicates `hello.daemon.version` deliberately — the dialog renders from one
object. `available` and `installed` may both be non-null (swap done, restart pending); the
Settings-button badge rule is `available != null && installed == null`. After a restart the new
daemon starts with `installed: null`, `apply.phase: "idle"`. The check itself runs in the
daemon (once after listen, then every `-update-check-interval`, default 24 h) against the
`/releases/latest` redirect of `-update-base-url` — never `api.github.com`, never the browser;
with `updateCheck` false the daemon starts no check of its own, and `kb:anchor/update.check`
still performs one on request. Where the release
lives and how it is verified is `internal/selfupdate`'s business — not specified here.

<!-- kb:anchor ws.groups -->
### `groups`

The rail's groups (kb:spec/groups, kb:adr/rail-groups-daemon-rows-whole-list-broadcast). **The Group
object:**

```jsonc
{ "id": 3,                 // integer ≥ 1, daemon-assigned (SQLite rowid), opaque; may be reused after a delete
  "name": "PR reviews",    // string, 1–40 characters after trimming; a label, not an identity — duplicates allowed
  "pos": 0,                // integer ≥ 0 — the section's place among every section, Ungrouped included; unique; the client sorts by it
  "collapsed": false }     // boolean — shared across windows, persisted
```

**The message:**

```jsonc
{ "type": "groups",
  "groups": [ /* Group objects — order unspecified; the client sorts by pos */ ],
  "ungrouped": { "pos": 2, "collapsed": false } }   // the Ungrouped section's place and collapsed state; always present
```

Broadcast whole on every change to any group or to the Ungrouped layout (create, rename,
collapse, reorder, collapse-all, delete) — the `kb:anchor/ws.prefs` full-object pattern,
loss-tolerant by construction; `snapshot.groups` / `snapshot.ungrouped` (`kb:anchor/ws.snapshot`)
carry the same two values. Membership never travels here: a session's `groupId`
(`kb:anchor/ws.session`) arrives on its own `sessionUpsert`. Within one request the daemon sends
`groups` **before** the upserts that join a new group and **after** the upserts that leave a
deleted one, so a client applying messages in order never sees a `groupId` naming an unknown
group; a client must still render such a session in Ungrouped until the next `groups` message,
never as an error. Group-level endpoints address the Ungrouped section as id `0`
(kb:adr/rail-ungrouped-is-section-zero-on-the-wire); a session with no group has `groupId: null`.

<!-- kb:anchor ws.notify -->
### `notify`

```jsonc
{ "type": "notify",
  "id": "n-17",              // unique per notification for this daemon run
  "event": "permission",     // "permission" | "turnFinished" | "turnFailed" | "sessionEnded" | "fiveHour" | "sevenDay" | "limitReset" | "claudeUpdated" | "test"
  "channel": "browser",      // "browser" | "inpage" — the daemon's resolved choice; the client never re-decides it
  "sound": true,             // prefs.notifications.sound at send time
  "sessionId": 3,            // number | null — non-null iff a session event (permission, turnFinished, turnFailed, sessionEnded)
  "error": null,             // string | null — the failure's raw error token; non-null iff turnFailed
  "usage": null,             // { "window": "fiveHour" | "sevenDay", "threshold": number | null, "resetsAt": ISO8601 } | null —
                             //   non-null iff fiveHour, sevenDay or limitReset; threshold null iff limitReset; resetsAt the new window's for limitReset
  "claudeCode": null }       // { "from": string, "to": string, "status": "verified" | "below" | "above" } | null — non-null iff claudeUpdated;
                             //   status is kb:anchor/ws.hello's classification of `to`
```

Sent to **exactly one** socket per notification, never broadcast. A session event is sent after
the `sessionUpsert` carrying its transition, on the same socket, so the client names the session
from its own state; the client composes all text. It never carries prompt text, Claude's reply
or hook payload content.

**Target choice**, at send time: candidates are tabs with an open socket (`/ws?tab=`) and a
presence (`kb:anchor/notify.presence`). When the resolved channel may use the browser (Browser,
Auto), candidates whose `permission` is `granted` are preferred; among candidates, the one whose
presence most recently reported `focused: true` wins, else the most recently connected. Auto
resolves to `browser` when the chosen tab's permission is `granted`, else `inpage`. Browser with
no `granted` candidate drops the event; In page targets the most recently focused candidate. An
event with no candidate waits up to 10 s for one, then is dropped. Session events are not sent
while any presence is visible and focused.

<!-- kb:anchor terminal.ws -->
## WebSocket `/ws/terminal/{id}` — the PTY bridge

One socket per **live** surface, bridged to a daemon-owned PTY running `tmux attach`
against that session's own tmux session (`muster-<id>` — see `kb:anchor/ws.session`'s tmuxTarget note).

**Auth**: UI cookie on the upgrade + the `kb:anchor/transport` Origin check. Pre-upgrade errors (plain HTTP):
401 `unauthorized` (no/invalid cookie), 404 `not_found` (unknown session id),
409 `not_attachable` (session exists but `alive` is false).

Frames:

- **Binary server→client**: raw PTY output bytes (tmux attach stream), verbatim — the
  daemon transforms nothing and chunks only on byte boundaries (multi-byte UTF-8 may
  split across frames; byte order is the only guarantee). xterm.js writes them verbatim;
  the dashboard restyles nothing inside a pane; `scrollback: 0`.
- **Binary client→server**: raw input bytes (keystrokes/paste).
- **Text frames**: JSON control, client→server only (no server→client text frames):
  `{"type":"resize","cols":210,"rows":52}` — client sends one on open once the surface has a layout
  (a shell kept behind Docs, never mounted, sends none until it is mounted; the attach PTY starts at 80×24 until it arrives), then debounced ~100 ms; the daemon
  applies `pty.Setsize` **then** `tmux resize-window`, in that order, never the
  pane-level primitive (FINDINGS §7(d)). `cols` clamped to [20, 500], `rows` to
  [5, 300]; an unparseable or unknown text frame is ignored and logged, never fatal.

**Close codes** (server-initiated):

- `4000` `superseded` — a newer socket claimed this session (one-live-client law). The
  UI shows a click-to-reclaim overlay; nothing auto-reconnects on 4000 (no flap loop).
- `4001` `pane_ended` — PTY EOF: the tmux session/pane is gone. The daemon also nudges
  the liveness poll, so a `sessionUpsert` with `alive:false` follows shortly.
- Going away (1001) on daemon shutdown.

**One-live-client law, enforced server-side** (`kb:adr/surfaces-one-live-client-per-attach-target`): at most one terminal socket
per session; a new connection for the same session **takes over** — the daemon closes the
previous socket with close code `4000` (reason `superseded`) and tears down its PTY
before the new attach starts. Geometry ownership moves with the socket, which is exactly
the resize mechanics view-switching needs (ux-flows §3.8): the newly-owning surface sends
its `resize` on connect, and sessions whose live surface didn't change are never touched.

**Seen on attach** (kb:adr/rail-unread-inferred-from-live-terminal-client): a successful attach
— the point at which the takeover installs the connection — marks the session seen. If
`kb:anchor/ws.session`'s `unread` was true it becomes false, is persisted, and one `sessionUpsert` is
broadcast **before** the first PTY byte is forwarded; when already false nothing is written or
broadcast. The registry is also what the `Stop` row consults to decide whether a session is
watched: a connection on either surface counts.

<!-- kb:anchor terminal.shell-ws -->
### WebSocket `/ws/shell/{id}/{n}` — the terminal PTY bridge

One socket per live **terminal** surface, bridged to a daemon-owned PTY running `tmux attach`
against terminal `n`'s tmux session (`muster-<id>-shell` for `n = 1`, `muster-<id>-shell-<n>`
otherwise; `kb:anchor/sessions.shell`). **Attach only** — this route never spawns; the `POST` routes of
`kb:anchor/sessions.shell` are the only things that create a terminal.

**Auth**: UI cookie on the upgrade + the `kb:anchor/transport` Origin check. Pre-upgrade errors (plain HTTP):
401 `unauthorized`, 404 `not_found` (unknown session id, or `n` not a positive integer), 409
`no_shell` (the session exists but terminal `n` is not running). `alive` is not consulted (`kb:anchor/sessions.shell`). Note that a browser cannot read a
pre-upgrade status — the WebSocket API hides it — which is why the spawn is a separate POST
whose error body the dashboard can actually render.

**Frames**: as `kb:anchor/terminal.ws` — raw PTY output binary server→client, raw input binary
client→server, and `{"type":"resize","cols":N,"rows":N}` with the same [20, 500] × [5, 300]
clamps and the same `pty.Setsize` **then** `tmux resize-window` order (FINDINGS §7(d)). An
unparseable or unknown text frame is ignored and logged, never fatal.

This route accepts one **additional** client→server text frame that `kb:anchor/terminal.ws` does
not:

```jsonc
{ "type": "scroll", "lines": 5 }   // signed: >0 scrolls back into history, <0 toward the live bottom
```

Sent on a wheel gesture over a shell surface, coalesced to at most one frame per animation
frame; magnitude clamped to [1, 200]. The daemon translates it into tmux copy-mode against
that terminal's tmux session: when the pane is not already in a mode and its history is non-empty it
issues `copy-mode -e`, then `send-keys -X -N <magnitude> scroll-up` or `scroll-down`. The `-e`
is what makes tmux leave copy-mode by itself once the pane is scrolled back to the bottom, so
there is no exit frame. Scrolling past either end clamps and is not an error. The resulting
redraw arrives as ordinary binary PTY output, so no server→client text frame is introduced.
Before writing input bytes to a pane that is in a mode, the daemon issues `send-keys -X cancel`,
so typing always reaches the shell and returns it to the live bottom.

tmux mouse mode stays **off** for shell panes as for every other pane
(`kb:adr/surfaces-shell-scroll-via-daemon-copy-mode`): if tmux requested mouse tracking, xterm.js
would route every mousedown to the application and drag-to-select would stop working. Driving
copy-mode from the daemon is what buys scrolling without spending selection.

A `scroll` frame on `kb:anchor/terminal.ws` is an unknown text frame there — ignored and logged,
never fatal — and the dashboard never sends one from a Claude surface.

This route also accepts a `clear` text frame:

```jsonc
{ "type": "clear" }   // ⌘K on a shell surface
```

The daemon clears that terminal's tmux pane: leaves any mode, has the shell redraw an empty screen
with its prompt (the bytes `Ctrl-L` sends), and clears the pane's tmux history, so a later `scroll`
back finds no output from before the clear. The redraw arrives as ordinary binary PTY output. A
`clear` on `kb:anchor/terminal.ws` is an unknown text frame there — ignored and logged, never
fatal — and the dashboard never sends one from a Claude surface.

**Close codes**: `4000` `superseded`, `4001` `pane_ended` (the shell exited — `exit`, or an
external kill), going away (1001) on daemon shutdown. Unlike `kb:anchor/terminal.ws`'s `4001`, this one does
**not** nudge the liveness poll: a shell's death is not its session's death, and a live session
must never take a liveness flap because a shell under it exited.

**One-live-client law**: enforced per **attach target**, not per session. `muster-<id>` and each
terminal's tmux session are distinct targets, so a session's Claude socket and each of its terminal
sockets are independent — opening one never supersedes another. Two clients on the *same* target still
supersede each other exactly as `kb:anchor/terminal.ws` describes. A successful shell attach marks the
session seen exactly as `kb:anchor/terminal.ws`'s attach does.

<!-- kb:anchor global-shell.ws -->
### WebSocket `/ws/global-shell` — the global shell PTY bridge

One socket per live global-terminal surface, bridged to a daemon-owned PTY running `tmux attach`
against the global shell's tmux session (`kb:anchor/global-shell.ensure`). **Attach only** — this
route never spawns.

**Auth**: UI cookie on the upgrade + the `kb:anchor/transport` Origin check. Pre-upgrade errors
(plain HTTP): 401 `unauthorized`, 409 `no_shell` (the global shell is not running).

**Frames**: exactly as `kb:anchor/terminal.shell-ws` — raw binary both ways, `resize` with the same
clamps and `pty.Setsize` **then** `tmux resize-window` order, the `scroll` and `clear` frames, copy-mode
cancelled before input reaches a pane in a mode, an unknown text frame ignored and logged.

**Close codes**: `4000` `superseded`, `4001` `pane_ended` (the shell exited or was killed), going
away (1001) on daemon shutdown. No close touches any session's liveness.

**One-live-client law**: the global shell is its own attach target. Two sockets on it supersede
each other as `kb:anchor/terminal.ws` describes; it never supersedes, nor is superseded by, any
session's Claude or terminal socket. An attach marks no session seen.

<!-- kb:anchor state -->
## The state machine

Runs inside the daemon per session, fed exclusively by ingested events (in `seq` order),
Muster's own actions (launch/resume), pane-liveness checks, and — for interrupts only, which
emit no hook — the transcript's interrupt line, read on the liveness-poll tick
(kb:adr/lifecycle-interrupt-read-from-transcript). **Never terminal output.**

<!-- kb:anchor state.displayed -->
### Displayed states

`started · planning · working · needs_input · failed · idle` — exactly `kb:spec/lifecycle`. There
is no "done" (a turn ending is not a task completing) and no "dead" state — liveness is
the orthogonal `alive` flag (`kb:anchor/state.liveness`).

<!-- kb:anchor state.tracked -->
### Per-session tracked variables

- `state`, `stateSince` — the displayed pair.
- `modeLatch` — last known `permission_mode`, seeded by the launch flag
  (`source:"seed"`), overwritten by any **main-agent** payload carrying the field (`source:"hook"`).
  Subagent-marked events never move it: a subagent may run under a mode its definition declares
  (kb:fact/subagent-declared-mode-on-hooks).
  Events without the field (`SessionStart`, `SessionEnd`, `Notification`, `StopFailure`,
  `PreCompact` — measured) **never reset it**: a session failing in plan mode stays plan.
  A seeded `auto` on a model that cannot run it (haiku — measured 2.1.259, the TUI prints
  `auto mode unavailable for this model` and drops to manual) is corrected to `"default"` by
  the first `UserPromptSubmit`, via this same seed-then-correct path; nothing special-cased.
- `currentPromptId` — from the latest turn-scoped event; `closedPromptIds` — prompts
  closed by a Stop-family event (keeping the last few suffices).
- Turn-scoped events may carry a **subagent marker** (measured 2.1.259, canary-fields
  "Subagent and background-task fields"): a
  background subagent's `PreToolUse`, `PostToolUse` and `PermissionRequest` carry the
  *parent turn's* `prompt_id` plus the marker; the `Notification` a subagent triggers does
  not. The state machine sees the marker only as a neutral flag derived in
  `internal/claudecode`.
- `compactions`, `context`, `attention`, `failure`, `lastActivity`, `lastPrompt`, `backgroundTasks` — as surfaced in `kb:anchor/ws.session`.
- `attentionAgent` — who raised `attention`: empty for the main agent, else the subagent's
  opaque id (from the marker). Non-empty only while `attention` is non-null; persisted; never on
  the wire.
- `unread` — set when a turn ends into `idle` (the `Stop` row, the `idle_prompt` turn end, the
  compaction end, the interrupt row) iff the daemon's terminal registry holds no connection for
  the session; cleared whenever the state becomes anything but `idle`, and by a successful
  attach on either surface (`kb:anchor/terminal.ws`). Persisted; reconcile never writes it.

<!-- kb:anchor state.transitions -->
### Transitions

"Turn-activity" events: `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PostToolBatch`
(all carry `prompt_id` and `permission_mode`; `PostToolBatch` is the only event a plan rejected
with feedback emits — kb:fact/plan-feedback-emits-only-post-tool-batch). `ACTIVE` below means: `planning` if
`modeLatch == "plan"`, else `working` — planning is working-shaped attention-wise
distinct, and the latch is what separates them.

| Event (guards) | Transition / effect |
|---|---|
| Muster launch | Row created → `started`; latch seeded from the form |
| `SessionStart` (`source:"startup"` or no source, enveloped) | Bind `claudeSessionId`, record model → stay/enter `started` |
| `SessionStart` (`source:"compact"`), its `prompt_id` the prompt a compaction opened (below), still current and open | Envelope binding as any non-bind event (a new `session_id` escalates to the clear-rebind; one this session already left is a straggler, no rebind — kb:adr/lifecycle-compaction-end-monotonic); on the bound id, record model as `SessionStart` does; close the prompt → `idle`; `unread` as `Stop`; `lastActivity`, `lastPrompt`, `context`, `compactions`, `backgroundTasks` unchanged (kb:fact/compact-hook-sequence) |
| `SessionStart` (`source:"compact"`), any other (mid-turn compaction, lost `PreCompact`, stale) | Envelope binding and model recording as the row above; **no transition, no state-machine field change** |
| `SessionStart` (`source:"clear"`), or any enveloped non-status event whose `session_id` differs from the bound one | `/clear`: rebind, reset context + compactions + `lastActivity` + `lastPrompt` + `backgroundTasks` + `attentionAgent` → `started`; a non-`SessionStart` trigger then applies its own row |
| Any enveloped non-status event whose `session_id` is a *previous* id of this session (already in `byClaude` → this session, not the current one) | Reordered straggler: route and apply the event's own row; **no** rebind, no reset (monotonic binding) |
| Any enveloped non-status event on a never-bound session | Bind `claudeSessionId` (no transition), then apply the event's own row |
| `SessionStart` (`source:"resume"`, same `session_id`) | Re-bind to new pane, `alive := true`, `backgroundTasks := 0` → `idle` (history exists; it is waiting for input, not new) |
| Turn-activity event, state `needs_input` with `attention.reason:"permission"`, event's agent ≠ `attentionAgent` | Another agent's activity (kb:fact/subagent-hooks-during-permission-wait): **no transition, `attention` kept**; a main-agent event's latch still updates and an open, unseen `prompt_id` is still adopted as current. A wait with reason `"idle"` (legacy rows only) is owned by nobody: any turn activity ends it like the next row |
| Turn-activity event (prompt not closed) | Adopt `prompt_id` as current (a new id is a new turn even if `UserPromptSubmit` was lost) → `ACTIVE`; update latch (main-agent events only); **clear `attention` and `failure`** (`kb:anchor/ws.session`'s iff rules); a `UserPromptSubmit` whose `prompt` begins neither `<task-notification>` nor `<agent-message` sets `lastPrompt` (truncated to 200) |
| Turn-activity event (prompt already closed, **no subagent marker**), a main-agent `PreToolUse` | A re-invoked turn reusing the closed prompt id (kb:fact/teammate-reinvocation-reuses-closed-prompt-id): **reopen** the prompt as current → `ACTIVE`; clear `attention` and `failure`; latch updates (kb:adr/lifecycle-awaited-main-event-reopens-closed-prompt) |
| Turn-activity event (prompt already closed, **no subagent marker**), any other (`PostToolUse`, `PostToolBatch`, a `UserPromptSubmit`) | Straggler from an unordered stream: persist, **no transition, no field change** (a main-agent event's latch still updates) |
| Turn-activity event (prompt already closed, **subagent marker present**) | A background subagent still working past the parent's `Stop` (#14, measured 2.1.259): → `ACTIVE`, clear `attention` and `failure`; the closed prompt is neither reopened nor adopted as current — the next Stop-family event still lands `idle`/`failed` |
| `Notification` `permission_prompt` (prompt not closed) | → `needs_input`, `attention.reason:"permission"`; **clears `failure`** (`kb:anchor/ws.session`'s iff rule); `attentionAgent` kept when already `needs_input`, else main |
| `Notification` `idle_prompt` with **no `prompt_id`** | Persist only, no transition, no field change — it follows `/clear` on the fresh id (kb:fact/clear-idle-prompt-carries-no-prompt-id) |
| `Notification` `idle_prompt` (prompt not closed), state `working` / `planning`, or `needs_input` with reason `"idle"` (legacy) | Claude is back at its input box: close the named prompt and the current one → `idle`; clear `attention` and `failure`; `unread` as `Stop`; `lastActivity`, `backgroundTasks` unchanged. **Never `needs_input`** — the prompts it still names (local commands, compactions, background-subagent stretches) have no turn waiting on the developer (kb:fact/local-command-orphan-idle-prompt, kb:fact/permission-wait-gets-no-idle-prompt) |
| `Notification` `idle_prompt` (prompt not closed), state `started` / `idle` / `failed`, or `needs_input` with reason `"permission"` | Close the named prompt; **no transition, no other field change** |
| `Notification` — any other `notification_type` | Persist only, no transition (unobserved types stay inert) |
| `PermissionRequest` (prompt not closed, **closed with the subagent marker present**, or **closed with no marker**, which reopens the prompt as current) | Corroborates → `needs_input`, reason `"permission"`; **clears `failure`** (`kb:anchor/ws.session`) (v1 never answers it; the terminal prompt races and wins); `attentionAgent` := the event's agent. A subagent's permission wait past the parent's `Stop` is identified by this event alone — its `Notification` carries no marker |
| `Notification` `permission_prompt` (prompt already closed), or `idle_prompt` (prompt already closed) | Straggler (never reopens): persist, no transition (if the subagent's `PermissionRequest` was lost, the terminal itself still shows the prompt — the honest gap) |
| `Stop` | Close `prompt_id` → `idle`; capture `lastActivity`; `unread := true` iff no terminal client is attached to the session (`kb:anchor/terminal.ws` Seen on attach), else `false`; `backgroundTasks` := the running count of `background_tasks`, which is never a state input — a `Stop` with background work still running lands `idle`, and the first subagent-marked hook returns it to `ACTIVE`. **Exception:** state `needs_input` with a subagent `attentionAgent` keeps the state and `attention` (the prompt still closes) |
| `StopFailure`, **subagent marker present** | A background subagent's API failure, on the parent's closed prompt (kb:fact/subagent-stopfailure-carries-agent-id): persist only, **no transition, no field change**; the main agent's background-completion turn reports it |
| `StopFailure` (no subagent marker) | Close `prompt_id` → `failed`; capture raw `error` (`Stop`/`StopFailure` are mutually exclusive per prompt — H2); `backgroundTasks` unchanged |
| Transcript interrupt for `currentPromptId` (daemon, each liveness-poll tick, state `working`/`planning`/`needs_input`, prompt not closed) | An interrupt emits no hook (kb:fact/interrupt-recorded-in-transcript). Only an interrupt line newer than the one already acted on for that prompt counts, so a prompt reopened after an interrupt is closed again only by a new interrupt: close the prompt → `idle`; clear `attention` and `failure`; `unread` as `Stop`; `lastActivity` and `backgroundTasks` unchanged |
| `PreCompact`, state `started` / `idle` / `failed` | A compaction outside a turn: `compactions++`; adopt its `prompt_id` as current, marked as the compaction's → `working` (never `planning`, whatever the latch); clear `attention` and `failure` |
| `PreCompact`, state `working` / `planning` / `needs_input` | A compaction inside a turn: `compactions++`, no transition, current prompt unchanged |
| `SubagentStop` | Persist only |
| `SessionEnd` (`reason:"clear"`) | `/clear` in progress: no effect on `alive` (no `SessionEnd` has one); the successor `SessionStart(source:"clear")` follows |
| `SessionEnd` (any other reason) | Persist only: no effect on `alive`, `endedAt` or state — `alive` flips when the liveness poll (`kb:anchor/state.liveness`) finds the pane gone |
| Terminal attach (`kb:anchor/terminal.ws`, `kb:anchor/terminal.shell-ws`) | `unread := false`, persisted and broadcast iff it changed; **no transition** |
| Status-line post | Title / model / context / Claude's-directory refresh (`kb:anchor/ws.session` value semantics) + account usage (`kb:anchor/ws.usage`), applied outside the state machine; **never a state source** — no effect on any state-machine-owned field (INV-1) |
| Unknown `hook_event_name` | Persist + log; inert (forward compatibility) |

Every row whose result is not `idle` also clears `unread` (`kb:anchor/ws.session`'s `unread ⇒ idle`
invariant is held in one place, the state setter).

`needs_input` exits through the same table: the user answering in the terminal produces
turn-activity from the agent that raised it (→ `ACTIVE`), a Stop-family event (→
`idle`/`failed`), or a transcript interrupt (→ `idle`). Nothing else clears it — if Muster missed the resolving event, the stale timer *is* the honest signal
(ux-flows §3.5).

Some turns end with no trace at all: an Esc before any output (API retries included) and an
interrupted compaction emit no hook, no transcript line and no `idle_prompt`, so the session
reads `working` until the next prompt (kb:fact/interrupt-before-output-leaves-no-trace). This gap
is accepted; no terminal-derived signal fills it.

<!-- kb:anchor state.ordering -->
### Ordering & loss tolerance

Hooks are best-effort, at-most-once, unordered, timestamp-free. Rules, in priority order:

1. Events apply in ingest (`seq`) order — arrival order is the only order there is.
2. A Stop-family event closes its `prompt_id`. A later **unmarked** main-agent `PreToolUse` or
   `PermissionRequest` for it is a re-invoked turn and reopens it as the current prompt; every
   other unmarked event for it (tool end, batch end, notification, idle notice) is a straggler
   that changes nothing (the measured hazard: tool-end events interleaving past a `Stop`). A
   `Stop`/`StopFailure` on a closed prompt still lands as its own row says. **Subagent-marked** events for a closed prompt are not stragglers — they
   are a background subagent still running under the parent's prompt id (measured 2.1.259)
   — and transition the state without reopening the prompt. Resumption is ordinary: each
   background completion arrives as a `UserPromptSubmit` with a fresh `prompt_id`, closed
   by its own `Stop`.
3. Any turn-scoped event with an unseen `prompt_id` starts that turn — every transition
   into `ACTIVE` self-heals a lost predecessor.
4. Not every turn closes: a killed session emits neither `Stop` nor `StopFailure`
   (H2 probe) — which is why liveness is independent (`kb:anchor/state.liveness`), and why the state machine
   must never *wait* for an event to make progress.

The state machine and these guards get exhaustive table-driven unit tests (conventions —
"the logic the whole tool rests on").

<!-- kb:anchor state.liveness -->
### Liveness

`alive` is decided by **tmux pane existence on the muster socket** — polled (~5 s) and
event-nudged (PTY EOF, End, and a non-clear `SessionEnd`'s bounded pane re-check — about every 200 ms for up to 3 s). A pane is believed gone only when the tmux server
itself is reachable: a server-level failure is transient and leaves every session as it was,
rather than reading as N simultaneous deaths. `SessionEnd` itself never writes `alive`
(`kill -9` emits nothing; `reason` can't distinguish crash from clean exit). A dead
session keeps its last `state`, greys out, sorts last, and offers Resume/Remove.

**Reconcile at daemon start** runs synchronously, before `/ws` or `GET /api/state` can
answer. It takes **one** `tmux list-sessions` snapshot and decides ownership by name — a row owns
`muster-<id>` — rather than trusting the stored `alive` flag or `tmuxTarget`
(kb:adr/lifecycle-reconcile-converges-with-the-socket,
kb:adr/lifecycle-ended-rows-kept-until-remove):

- `muster-<id>` **live on the socket** → the row owns it. `tmuxTarget` and `tmuxPane` are
  re-derived from tmux and persisted if they changed, and the row is `alive:true` — whatever the
  stored flag said. This repairs a row still holding the launch placeholder, a row whose window
  id went stale, and a row wrongly marked ended (a kill that failed, or a crash between a
  resume's spawn and its persist). **A row is never deleted while its pane is alive.**
- `muster-<id>` absent, `alive=1` (died while the daemon was down, or a reboot) → `alive:false`,
  `endedAt` = the startup time (the true death time is unknown and not guessed). Kept, resumable.
- `muster-<id>` absent, `alive=0` (ended in an earlier daemon lifetime) → kept exactly as it is,
  `endedAt` unchanged. A start deletes no row (kb:adr/lifecycle-ended-rows-kept-until-remove).

A row-level failure is logged and reconcile continues, so one failing write cannot skip the shell
sweep below for a whole daemon lifetime.
- A `muster-<n>` tmux session with no row → logged at warn, never adopted and never
  killed (Muster only manages what it started). Its `<n>` does raise the session-id watermark, so
  a leftover pane can never collide with a future launch even though nothing reclaims it.
- A terminal tmux session, `muster-<n>-shell` or `muster-<n>-shell-<m>` (`kb:anchor/sessions.shell`) → **killed**, unconditionally, whatever its
  `<n>`, and never reported as an unknown session. Shells are deliberately non-persistent;
  since tmux sessions outlive musterd, "the daemon forgets them" has to mean this sweep
  actively kills them, or a restart leaks a live shell with nothing pointing at it.
  Adopting one instead would be persistence by the back door.

**Daemon shutdown leaves sessions running** by default — they are meant to outlive a
restart. `musterd -on-exit=ask|leave|kill` (default `ask`): with a TTY on stdin and ≥1
live session, `ask` prompts once ("N live sessions on tmux socket X — kill them? [y/N]",
10 s timeout → No); without a TTY `ask` behaves as `leave`. `kill` (or a `y`) takes a
final snapshot, kills each live session's tmux session and sets its row `alive=0` before
exit — so the next startup shows it ended and resumable.

## History

`docs/history/protocol-changelog.md` — the milestone map this contract was built against and
the per-plan changelog, newest last. `git log -- docs/protocol.md` has the diffs.
