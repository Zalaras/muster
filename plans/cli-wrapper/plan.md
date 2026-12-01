# Plan: cli-wrapper

**Created**: 2026-12-01
**Status**: completed
**Work Type**: daemon
**E2E Scope**: none
**Fixture plan**: none
**Render fixtures**: none
**Features**: cli
**Touches**: connection
**Description**: Client commands on the `musterd` binary that wrap the daemon's HTTP API, so everything the dashboard can do can be done from a shell.

## Overview

`musterd` gains client commands. `musterd session list`, `musterd group create …` and the rest each
send one request to a running daemon, print the answer and exit. With no command word `musterd`
starts the daemon exactly as it does today. It is one binary: the release, the installer and the
self-updater are untouched.

The client is a thin wrapper. It finds the daemon and its UI token in `<data-dir>/tokens.json` and
sends the token as the auth cookie, so the daemon needs no change and the protocol stays as it is.
Every rule about what a value may be stays in the daemon; the client only shapes arguments into the
documented request and prints the documented response.

It is a tool a person runs. Nothing here is aimed at an agent; this is the first step of
`TODO.md` § Post v1 "Let an agent drive Muster", which stays open, as does #125. It closes no
backlog entry. `cli` is a **new feature**: its `docs/features/cli/spec.md` is created at approval.

## Requirements

### Must Have

- [ ] REQ-1: **Dispatch.** When the first argument is a command word, `musterd` runs that client
  command and exits. It starts no daemon, runs no tmux preflight and writes nothing to the data
  dir. With no arguments or only flags it starts the daemon as today; `-version` and `-update` are
  unchanged. A first argument that is neither a flag nor a known command is a usage error.
- [ ] REQ-2: **Finding the daemon.** A command reads `tokens.json` in `-data-dir` (same default as
  the daemon's), takes the daemon's address and UI token from it, and sends the token as the
  port-named auth cookie. `-data-dir` is accepted by every command.
- [ ] REQ-3: **The command table** below. Each command sends the route it names, with the
  positional arguments shown; every other request field the route documents is a flag.
- [ ] REQ-4: **Output.** Success exits 0. `-json`, accepted by every command, prints the daemon's
  response body unchanged (nothing when there is none). Without it, by the table's Output column:
  `lines` — one item per line, its id first, fields tab-separated; `text` — the raw text; `json` —
  the response body as JSON; `id` — the new id alone; `none` — nothing.
- [ ] REQ-5: **Errors.** A refused request prints the daemon's own `message` on stderr and exits 1.
  A batch answer with a non-empty `failed` list prints the outcome and exits 1. A usage error
  prints one line naming the problem and exits 2. A daemon that cannot be reached exits 3.
- [ ] REQ-6: **Text and paths.** A launch directory may be relative; the command sends it absolute.
  A note, a title or a JSON body is taken from the argument, from `-file <path>`, or from stdin
  when the argument is `-`.
- [ ] REQ-7: **Help.** `musterd help` lists every command with a one-line description. Every
  command has its own help, reached two ways — `musterd help session launch` and
  `musterd session launch -h` — showing its usage line, what it does, and each flag with a
  one-line description. A group word (`musterd help session`, or `musterd session` alone) lists
  that group's commands. Help exits 0 and needs no running daemon. `musterd -h` says commands
  exist.
- [ ] REQ-8: **Coverage guard.** A test fails when a route the daemon mounts outside `/ingest/` and
  the static dashboard has neither a command in the table nor an entry in the left-out list.
- [ ] REQ-9: **Bypass.** `-mode bypassPermissions` is sent like any other mode, with no second flag
  and no warning: typing the mode out is the guardrail (the developer, 2026-12-01).
  `kb:adr/launch-bypass-offered-with-danger-guardrails` keeps governing the dashboard.

### Command table

`<id>` is a Muster session id; `<id>…` is one or more.

| Command | Route | Output |
|---|---|---|
| `status` | `GET /healthz` | text: the daemon's version and address |
| `state` | `GET /api/state` | json |
| `session list` | `GET /api/state` | lines: id, state, title, directory |
| `session launch <dir> -model M -mode P [-title] [-effort] [-group ID \| -new-group NAME]` | `POST /api/sessions` | id |
| `session launch <dir> -resume <claudeSessionId> [-group ID \| -new-group NAME]` | `POST /api/sessions` (resume form) | id |
| `session resume <id>` | `POST /api/sessions/{id}/resume` | none |
| `session end <id>…` | one id: `POST /api/sessions/{id}/end`; several: `POST /api/sessions/end` | none; several: json |
| `session remove <id>…` | one id: `DELETE /api/sessions/{id}`; several: `POST /api/sessions/remove` | none; several: json |
| `session restart <id>…` | `POST /api/sessions/restart` | json |
| `session title <id>` | `GET /api/state` | text |
| `session title <id> <text>` / `-clear` | `PUT /api/sessions/{id}/title` | none |
| `session note <id>` | `GET /api/state` | text |
| `session note <id> <text>` / `-clear` | `PUT /api/sessions/{id}/note` | none |
| `session pin <id> on\|off` | `PUT /api/sessions/{id}/pin` | none |
| `session unread <id> on\|off` | `PUT /api/sessions/{id}/unread` | none |
| `session group <groupId\|none> <id>…` | `PUT /api/sessions/group` | none |
| `session order <id>… -pinned N [-group ID\|none]` | `PUT /api/sessions/order` | none |
| `session pane <id>` | `GET /api/sessions/{id}/pane` | text |
| `session dismiss-effort-warning <id>` | `DELETE /api/sessions/{id}/effort-warning` | none |
| `past <dir>` | `GET /api/past-sessions` | lines: claudeSessionId, lastActiveAt, title |
| `group list` | `GET /api/state` | lines: id, name — Ungrouped as `0` |
| `group create <name> [<id>…]` | `POST /api/groups` | id |
| `group rename <groupId> <name>` | `PUT /api/groups/{id}` | none |
| `group collapse <groupId\|all> on\|off` | `PUT /api/groups/{id}`; `all`: `PUT /api/groups/collapsed` | none |
| `group order <groupId>…` | `PUT /api/groups/order` | none |
| `group delete <groupId> [-sessions ungroup\|move\|remove] [-to ID]` | `DELETE /api/groups/{id}` | json |
| `terminal list <id>` | `GET /api/state` | lines: n, name, busy |
| `terminal open <id>` | `POST /api/sessions/{id}/shell` | id (the terminal's `n`) |
| `terminal new <id> [-name NAME]` | `POST /api/sessions/{id}/shells`, then the name route when `-name` is given | id (`n`) |
| `terminal name <id> <n> <name>` / `-clear` | `PUT /api/sessions/{id}/shells/{n}/name` | none |
| `terminal end <id> <n>` | `DELETE /api/sessions/{id}/shells/{n}` | none |
| `docs list <id>` | `GET /api/sessions/{id}/reader` | lines: path |
| `docs read <id> <path>` | `GET /api/sessions/{id}/reader/file` | text |
| `diff summary <id>` | `GET /api/sessions/{id}/diff/summary` | json |
| `diff show <id> [-scope uncommitted\|branch]` | `GET /api/sessions/{id}/diff` | json |
| `diff review <id>` | `GET /api/sessions/{id}/diff/review` | json |
| `diff comment <id> <commentId> <json>` | `PUT /api/sessions/{id}/diff/comments/{commentId}` — the body is the documented JSON | none |
| `diff uncomment <id> <commentId>` | `DELETE /api/sessions/{id}/diff/comments/{commentId}` | none |
| `diff tick <id> [-add KEY]… [-remove KEY]…` | `POST /api/sessions/{id}/diff/ticks` | none |
| `usage` | `GET /api/state` | json: the `usage` object |
| `usage refresh` | `POST /api/usage/refresh` | none |
| `prefs` | `GET /api/state` | json: the `prefs` object |
| `prefs set <key>=<value>…` | `PUT /api/prefs` | none |
| `models <model>…` | `GET /api/models` | lines: model, verdict |
| `repos` | `GET /api/repos` | lines: path, branch, lastModel |
| `update check` | `POST /api/update/check` | json |
| `update apply [-restart]` | `POST /api/update/apply` | none |
| `update impact` | `GET /api/update/restart-impact` | json |
| `issue capture [-session ID]` | `POST /api/issue/captures` | text: the capture id on the first line, then the snapshot markdown |
| `issue file <captureId> -title T [-note N]` | `POST /api/issues` | text: the issue's URL |

**Left out** — the guard's list, each with its reason: `GET /auth` (the client sends the cookie
itself); `GET /api/browse` (the launch dialog's folder listing; a shell lists folders);
`POST /api/sessions/{id}/locate` (works around a browser hiding a dropped file's path);
`GET /ws` (`state` returns the same data on request); `GET /ws/terminal/{id}` and
`GET /ws/shell/{id}/{n}` (attaching a live terminal — held, see Out of scope).

## Protocol Contract

No protocol changes.

## Schema Changes

No schema changes required.

## UI Specifications

No dashboard change. The command table above is this plan's user-facing surface.

#### Invariants

- **INV-1 — a client command is only a client.** From any command, with or without a daemon
  running: no daemon is started, no tmux command is run, nothing in the data dir is created or
  changed.
- **INV-2 — the token stays private.** No command prints the UI token or the ingest token, on
  stdout or stderr, with or without `-json`, on success or on any error.
- **INV-3 — one owner per rule.** The client rejects only what it cannot shape into a request: a
  missing or surplus argument, an id that is not a number, an `on|off` that is neither. Every
  other value goes to the daemon unchanged and the daemon's answer is what the user sees.
- **INV-4 — everything is covered** (REQ-8), asserted over every mounted route, not a sample.

## Affected Files

### Daemon (daemon-impl)

- new under `internal/cli/*.go` — REQ-2 to REQ-9: finding the daemon, the command table, output,
  errors, help, and the left-out list the guard reads.
- `cmd/musterd/main.go` — REQ-1, REQ-7: a command word runs the client before any daemon startup
  step; `-h` mentions the commands.
- `README.md` — REQ-7: a short "Command line" section pointing at `musterd help`.

### Existing tests this breaks

- None found. No test passes `musterd` a positional argument (`rg -n 'NArg|fset\.Args' cmd/musterd`
  is empty), and no daemon route changes.

## Edge Cases

1. No `tokens.json` in the data dir: the message names the data dir and says Muster has not run
   there; exit 3. → D4
2. `tokens.json` is there but no daemon answers (the file outlives the daemon): the message says
   musterd is not running and names the address tried; exit 3. → D4 (shared with edge case 1)
3. The daemon refuses the cookie (a data dir from another install): the daemon's message; exit 1.
   → D5
4. `musterd foo` — today this starts the daemon and ignores `foo`; now a usage error, exit 2, and
   no daemon starts. → D2
5. A daemon flag before a command (`musterd -port 9000 state`): a usage error saying the command
   word comes first; exit 2. → D2 (shared with edge case 4)
6. The answer is not the error envelope — a route this daemon does not have, because the binary on
   disk was updated and the running daemon was not restarted: the message gives the HTTP status and
   says the running daemon may be a different version from this `musterd`; exit 1. → D6
7. A batch `end`, `remove` or `restart` where some ids fail: the outcome is printed; exit 1. → D7
8. A note that starts with `-` or spans lines: given through `-file` or stdin, it is stored byte
   for byte. → D8
9. `terminal new -name` where the terminal spawns and the naming is refused: the terminal's `n` is
   printed, then the daemon's message; exit 1; the terminal stays. → D9
10. Two daemons on one machine: `-data-dir` picks which, and each gets its own port-named cookie.
    → D3
11. Hook loss, `/clear`, a pane dying, a daemon restart mid-session: → untested: the client keeps
    nothing between runs and reads no hook or session-id state; a restart mid-command is case 2.

## Acceptance Criteria

### Daemon

- **D1**: `musterd` with no arguments or only flags reaches daemon startup as before.
- **D2**: a command word as the first argument runs the client and performs no daemon startup
  step; an unknown word and a flag-then-command each exit 2 with a one-line message.
- **D3**: a command reads the address and token from `tokens.json` under `-data-dir` and sends the
  cookie named for that address's port; against the server package's real auth guard the request
  is accepted.
- **D4**: a missing `tokens.json` and a refused connection each exit 3 with their own message.
- **D5**: a non-2xx envelope prints its `message` on stderr and exits 1, for 400, 401, 404 and 409.
- **D6**: a non-2xx answer that is not the envelope prints the status and the version hint; exit 1.
- **D7**: a batch answer with a non-empty `failed` exits 1; with an empty one exits 0.
- **D8**: text given as an argument, through `-file` and through stdin reaches the request body
  unchanged, a leading `-` and newlines included.
- **D9**: `terminal new -name` sends the spawn then the name; a refused name still prints `n` and
  exits 1.
- **D10**: every row of the command table sends exactly its method, path, query and body — one
  table-driven test, a row per command form.
- **D11**: every row prints its Output kind: `lines` rows put the id first, `id` rows print the id
  alone, `none` rows print nothing, and `-json` prints the response body unchanged.
- **D12**: a relative launch directory is sent absolute.
- **D13**: `musterd help` names every command in the table; a group word alone names its commands.
- **D21**: for every command in the table, `help <command>` and `<command> -h` print the same
  text, which holds its usage line and every flag it accepts; both exit 0 with no daemon running.
- **D14**: the coverage guard passes on today's routes, and fails when a route is added to the
  daemon with no command and no left-out entry.
- **D15**: no command's output contains either token, on success, on each error of D4 to D6, and
  with `-json`.
- **D16**: after any command, the data dir's file listing and modification times are unchanged.

### Automated Checks

`D19` scope: test files are outside the net. A test may import `internal/server` to mount the
real auth guard and to list routes; the client itself must not.

```checks
D17 make check
D18 go build ./...
D19 ! rg -n '"github.com/Zalaras/muster/internal/(tmux|store|session|server|claudecode)"' internal -g '**/internal/cli/*.go' -g '!*_test.go'
D20 make test-race
```

### Reviewer-Verified

- **V1**: the client validates nothing the daemon validates (INV-3) — read each command.
- **V2**: `musterd help` and each group's listing read clearly to someone who has not seen the API.
- **V3**: no Claude-Code-format knowledge and no tmux call appears in the client.

## Doc Delta

**cli** — becomes true (new `docs/features/cli/spec.md`):
- `musterd` followed by a command word is a client of a running daemon; it never starts one.
- The client finds the daemon and its UI token in the data dir's `tokens.json` and authenticates
  with the same cookie the dashboard uses; the daemon cannot tell the two apart.
- Every dashboard API route has a command or a named reason it has none, and a test holds that.
- Output is lines with the id first, raw text, or the daemon's JSON; `-json` is always the
  daemon's body. Exit codes are 0, 1 (refused), 2 (usage), 3 (daemon not reachable).
- Does not: attach to a terminal, wait on a session's state, validate values, or keep any state.

**cli** — stops being true: nothing.

**connection** — no doc change.

## Out of scope

- **Attach to a session's or a terminal's live screen from the command line** — the two terminal
  sockets have no command. Held by the developer 2026-12-01. Expected: a command that makes the
  shell it runs in the session's terminal until detached.

- **Launch a session on Claude Code's own defaults** — a launch must name a model and a starting
  mode, from the dashboard and from the command line alike (`-model` and `-mode` are required
  here; the developer, 2026-12-01). Expected: either may be left out, and Claude Code then decides
  it, as effort already works.

The rest is already carried by § Post v1 "Let an agent drive Muster" and is not filed again: a
`wait` command, a CLI-only token, a session cap, telling CLI launches from dashboard ones, a skill.

## Implementation Notes

**Hints (non-binding):**
- `cmd/musterd` already has the `run(args, stdin, stdout, stderr)` shape, which lets a test run a
  command in process.
- `tokens.json`'s `dashboardUrl` is `<base>/auth?token=…`; the base is the address. The cookie's
  name rule is `authCookieNameForHost` in `internal/server/auth.go`.
- `http.ServeMux` cannot list its patterns. Every route is a `"METHOD /path"` literal in a
  `mount` in `internal/server/*.go` (50 today), which a test can read from the source.
- `internal/server/helpers_test.go` has `newTestServer`; it is test-only and not importable.

**Decisions (each a `proposed` ADR at approval):**
- The client is subcommands of `musterd`, not a second binary.
- The client authenticates with the UI token from `tokens.json`; no CLI token.
- Every UI route has a command or a listed reason, held by a test.
- Output kinds and exit codes as REQ-4 and REQ-5.
- The client validates nothing the daemon validates.
- Bypass from the command line is the explicit mode flag, nothing more (REQ-9).
- `diff show` prints the daemon's JSON; a readable patch waits for the agent work that will use
  the CLI (the developer, 2026-12-01).

**Doc upkeep (orchestrator):** `kb:diagram/daemon-components` gains the client package and its
imports; `kb:diagram/containers` and `kb:diagram/context` gain the command line as a second HTTP
client of the daemon. `README.md` is guarded by `TestReadmeTmuxRemedyMatchesPreflight`.

**Release:** lands as `feat(cli)`, a minor bump.
