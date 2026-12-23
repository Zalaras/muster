# Claude Code versions

**Verified range: <!-- versions:range -->2.1.246–2.1.357<!-- /versions:range --> —
declared in `internal/claudecode/observed_versions.txt` and asserted by `make canary`.**

Versions `make canary` has gone green on (one row per green run outside the range, appended
by `go run ./tools/versions bump`; this table is generated — edit the record, not the table):

<!-- versions:table -->
| version | verified on | run |
| --- | --- | --- |
| 2.1.246 | 2026-08-29 | m4-canary |
| 2.1.267 | 2026-09-10 | canary-full-coverage |
| 2.1.269 | 2026-09-12 | make canary |
| 2.1.270 | 2026-09-13 | make canary |
| 2.1.280 | 2026-09-23 | make canary |
| 2.1.283 | 2026-09-27 | make canary |
| 2.1.284 | 2026-09-29 | make canary |
| 2.1.285 | 2026-09-30 | make canary |
| 2.1.286 | 2026-09-30 | make canary |
| 2.1.289 | 2026-10-05 | make canary |
| 2.1.296 | 2026-10-12 | make canary |
| 2.1.300 | 2026-10-14 | make canary |
| 2.1.301 | 2026-10-15 | make canary |
| 2.1.303 | 2026-10-19 | make canary |
| 2.1.304 | 2026-10-20 | make canary |
| 2.1.308 | 2026-10-22 | make canary |
| 2.1.310 | 2026-10-26 | make canary |
| 2.1.316 | 2026-10-31 | make canary |
| 2.1.317 | 2026-11-03 | make canary |
| 2.1.322 | 2026-11-12 | make canary |
| 2.1.325 | 2026-11-16 | make canary |
| 2.1.326 | 2026-11-17 | make canary |
| 2.1.328 | 2026-11-19 | make canary |
| 2.1.329 | 2026-11-20 | make canary |
| 2.1.330 | 2026-11-21 | make canary |
| 2.1.333 | 2026-12-01 | make canary |
| 2.1.334 | 2026-12-02 | make canary |
| 2.1.335 | 2026-12-03 | make canary |
| 2.1.336 | 2026-12-03 | make canary |
| 2.1.337 | 2026-12-06 | make canary |
| 2.1.339 | 2026-12-08 | make canary |
| 2.1.346 | 2026-12-12 | make canary |
| 2.1.352 | 2026-12-18 | make canary |
| 2.1.355 | 2026-12-22 | make canary |
| 2.1.357 | 2026-12-23 | make canary |
<!-- /versions:table -->

## Why a range, not a pin

Muster reads Claude Code's hook payloads and status-line JSON. Neither is a documented,
stable interface: field names, delivery semantics and even *which transport works* have
already been observed to differ from the documentation. The step-1 spikes measured all of
it against 2.1.233 — see `spikes/FINDINGS.md` and `docs/history/spikes/canary-fields.md` — and every one
of those measurements is an assumption baked into the daemon.

Earlier this was a single pinned version, equality-checked at startup. That produced a
manual bump ritual that fell behind reality on its own terms: an installed Claude Code
went green on `make canary` while the pin still named an older version, and the daemon's
own drift warning had nothing useful to tell the one person running it — "drift from
pinned 2.1.246" means nothing to anyone who didn't set the pin (#6).

The declaration now matches what Muster actually knows: a **floor** (the oldest version
`make canary` has gone green on) and a **verified ceiling** (the newest). A version inside
that range — including one nobody has literally run, sitting between two observed rows —
is `verified` by inference, not by having been individually driven through the canary.
Muster still builds no version-gated adapters and no change-point table: every shape in
`docs/history/spikes/canary-fields.md` has held from 2.1.233 through 2.1.267, and every recorded delta
has been an addition. The range exists to make the declaration honest, not to gate
behaviour on it.

## Why auto-update is NOT disabled

There is exactly one `claude` binary on this machine (`~/.local/bin/claude`), used for all
of the developer's work, not just Muster's managed sessions. Freezing it would mean giving up
Claude Code updates everywhere in exchange for Muster's convenience.

So the decision (2026-08-16, reaffirmed 2026-09-10) is **detect and classify, don't
freeze**:

- `musterd` calls `claudecode.CheckVersion()` in the background once it is serving, and again
  whenever the `claude` binary file changes, and classifies the installed version as `unknown | below | verified | above` against the observed range. `below` and
  `above` log a warning; `verified` logs info; none of the four ever stops the daemon
  starting or serving (INV-3).
- `make canary` asserts the same classification, and — from M4 — that the payload fields
  still exist.
- A green, non-offline `make canary` run **automatically extends the range**: see "The
  green ritual" below.

For the record, if a hard freeze is ever wanted: there is **no dedicated settings key**.
The only mechanism is the environment variable, set in the `env` block of
`~/.claude/settings.json`:

```json
{ "env": { "DISABLE_AUTOUPDATER": "1" } }
```

`autoUpdatesChannel` (`"stable"` / `"latest"`) selects a channel but cannot disable updates.

## The green ritual

**`/claude-code-upgrade` drives this ritual end to end** (`.claude/skills/claude-code-upgrade/SKILL.md`);
this section is the reference it follows, and stays the source of truth for why.

`make canary` (non-offline) ends with `go run ./tools/versions bump`, which runs
automatically after a green `go test`. The target first resolves `claude` to its versioned
binary and pins that path for the whole run (`MUSTER_CANARY_CLAUDE_BIN`) and for bump
(`-claude-bin`). The auto-updater repoints the `claude` symlink, and on 2026-09-30 it did so
mid-run: the unpinned bump then recorded the new version, which no test had run against.
Bump records the pinned binary's version and names any newer one now on `PATH` as
unverified.

- Installed version **inside** the verified range (including the ceiling itself, when
  `MUSTER_CANARY_FORCE` is unset — see "Skipping on an unchanged install" below) — prints
  that nothing needs recording, exits 0, edits nothing.
- Installed version **outside** the range (`below` or `above`) — appends
  `<installed> <today> make canary` to `internal/claudecode/observed_versions.txt`, runs
  `go run ./tools/versions gen` to regenerate every fragment in `README.md` and this file,
  prints a `git diff --stat` summary and a commit hint, and exits 0. **The tree is left uncommitted** — review the diff, then:

  ```sh
  git commit -am "fix(versions): record Claude Code <installed> as verified by make canary"
  ```

  A `fix` commit cuts a patch release (docs/conventions.md §Commits), so anyone already on
  `<installed>` stops seeing the warning as soon as the release ships. No **test** needs a hand
  edit: `internal/claudecode`'s unit tests recompute the ceiling from the rows rather than
  restating it (they did until 2026-09-12, and the ritual never said so).

  **A bump is not finished until `make gen-kb` has run.** The record and the fragments `gen`
  rewrites are not the only files that move, though this section claimed so until 2026-09-13.
  Facts guarded by the canary carry the symbolic ceiling `verified: <floor>..canary`, which
  `go tool kb` resolves against the record when it renders, so every generated file listing one
  embeds the literal ceiling — `docs/INDEX.md`, the per-feature `INDEX.md` files and
  `.claude/rules/*.md`, ~21 files. A ceiling bump makes all of them stale and `make check-kb`
  fails them. Commit `30c4cf8` is the proof: it committed the record and the two fragments alone
  and left the tree red until an unrelated commit repaired it by accident. Run `make gen-kb`,
  then `make check`, and commit the regenerated files with the record.

  Fact records themselves are **not** edited by a green bump: `..canary` ceilings follow the
  record automatically, and the literal ceilings on `guard: none` facts are deliberately frozen
  at what was measured. Those move in the red ritual only.
- Record file already has **uncommitted changes** when `bump` runs — refuses, exits
  non-zero, naming the reason; nothing is edited (a green run never overwrites work in
  progress on the one file it writes to).

`MUSTER_CANARY_OFFLINE=1` never bumps (it prints its own no-op line) and never touches the
record, regardless of the installed version.

## The red ritual

A red `make canary` is a real interface change. There is no version-gated adapter
machinery to extend — because there has never yet been a change point to hang one off — so
the first one is added by hand:

1. **Diagnose.** Read the fact record the failing assertion guards (`go tool kb ls
   --type fact`, `docs/facts/`); it names the field or behaviour that changed.
2. **Branch the fix inside `internal/claudecode`.** Key the new behaviour off the
   classified installed version (`claudecode.Classify`/`CheckVersion`), keeping the old
   path for versions below the change point — the adapter boundary exists precisely so a
   Claude Code change is a one-package repair (docs/conventions.md "Boundary"). If a fix
   wants to leak outward into `cmd/musterd` or `internal/server`, that is a signal the
   boundary is being violated, not that the boundary is wrong.
3. **Extend the canary** to assert both the old and the new shape, so a future regression
   in either direction is caught.
4. **Record the change point** in `docs/facts/`: close the old fact's `verified` range and
   retire it, and write the new shape as a new fact citing it, rather than silently
   overwriting what the record used to say — the facts' job is to describe reality across
   the whole verified range, not just the latest version.
5. **Re-run `make canary`.** Green now bumps per "The green ritual" above.

Rolling back instead (`claude update <version>`) to keep working at your own pace is always
available — `claude update` accepts `stable`, `latest`, or a specific version.

## Skipping on an unchanged install

`test/canary/harness_test.go`'s `TestMain` compares the installed version against
`Verified()` (the ceiling) before running anything. If they're equal and
`MUSTER_CANARY_FORCE` is unset, the harness and live tiers skip with a printed reason —
zero tokens, no Keychain read — since nothing about the installed Claude Code has changed
since the last green run; the static tier and the classification test still run.

**Force a full run anyway** with `MUSTER_CANARY_FORCE=1 make canary` — the convention for a
plan review that needs canary evidence even when the installed version hasn't moved, since
a change inside `internal/claudecode` itself is not exercised by an unforced canary on an
unchanged install. `MUSTER_CANARY_OFFLINE=1` always wins over `MUSTER_CANARY_FORCE=1`: no
session, no Keychain, no bump, regardless of either flag or the installed version.

## Inferred versions are honest, not verified

A version strictly between two rows in `internal/claudecode/observed_versions.txt` — say
2.1.255, when the record holds 2.1.246 and 2.1.267 — classifies as `verified` without ever
having been individually run through `make canary`. That is a deliberate inference, not an
oversight: Claude Code's interface has shown no change points across the whole recorded
range, so treating every in-between version as covered is the honest description of what
Muster actually knows, and is stated as such in the masthead and in `docs/history/spikes/canary-fields.md`
rather than implied silently.

## Current state of the canary

`make canary` is real since 2026-08-29 (plan `m4-canary`), brought to full interface
coverage on 2026-09-10 (plan `canary-full-coverage`), and extended to the verified range on
2026-09-10 (plan `version-claude-interface`). `test/canary/harness_test.go` drives the
**installed** `claude` through the production chain — `WriteWrapperScripts` +
`MergeSettings` into a scratch repo's `.claude/settings.local.json`, from a data dir whose
path contains a space — and captures the wrapper's enveloped POSTs on an in-test server.
Three tiers: a harness that launches real sessions, a static tier that scans the installed
binary, and a live tier that calls the real Keychain and usage API. ~5 min wall time (307 s on 2.1.280).

One key in those settings is **not** production's: the harness adds
`statusLine.refreshInterval` after `MergeSettings` returns, because production omits it and an
idle managed session therefore posts nothing at all to observe
(kb:adr/canary-refresh-interval-key-canary-only). Everything else is the production chain
verbatim, except in four runs. Run G appends `--allowedTools Bash` to `BuildArgv`'s argv
(kb:adr/canary-interrupt-run-preallows-bash). Runs I and J set `ANTHROPIC_BASE_URL` to an
in-test fail server, with `CLAUDE_CODE_MAX_RETRIES=0` (kb:adr/canary-api-failures-induced-in-process).
Run H's `PostToolUse` replies are held for 1.5 s by the capture server, not by the settings
(kb:adr/canary-hook-await-measured-by-held-ingest-response).

| run | shape | cost | proves |
|---|---|---|---|
| A | headless `-p`, `$MUSTER_SESSION` set, one `echo hi` tool call | 1 haiku turn | SessionStart transport, hook field inventory, envelope on every event, quoting |
| B | same, no `$MUSTER_SESSION` | 1 haiku turn | an unmanaged session posts **nothing** |
| C ×5 | headless with an unauthenticated `CLAUDE_CONFIG_DIR`, one run per launch permission mode (no flag, explicit `default`, `plan`, `acceptEdits`, `auto`) | 0 tokens | `StopFailure{authentication_failed}` replaces `Stop`; `UserPromptSubmit.permission_mode` reflects each launch flag (`auto` on haiku may report `auto` or `default` — both accepted, logged) |
| D | interactive in tmux on a scratch socket, launched via `BuildArgv` with `Title: "Muster Canary"` and plan-mode permission, "say hi", then a bounded wait for the post-`Stop` `Notification{idle_prompt}`; then two keystroke checks in that idle window — `S-Tab`, and `/clear` — before the pane is killed | 1 haiku turn | status-line fields, unknown-vs-zero (pre-response post), `version`, `session_title`/`session_name` flowing through the flag, the idle-prompt Notification field inventory; the `refreshInterval` tick cadence across the ~60 s idle wait; Shift+Tab firing no hook; `/clear` minting a new `session_id` in the same pane and `SessionEnd.reason` values |
| E | a second tmux session on the same scratch socket, resuming run D's session via `BuildArgv` with `ResumeSessionID` (byte-for-byte what `internal/server`'s Resume builds), then a prompt that calls `ExitPlanMode`, waited on through `PermissionRequest` and the following `Notification{permission_prompt}`, killed **without answering the dialog** | 1 haiku turn | `SessionStart.source == "resume"` with `session_id`/`transcript_path` matching D (closes the R2 check); `PreToolUse → PermissionRequest` ordering and field inventory; the `permission_prompt` Notification sharing `PermissionRequest`'s `prompt_id` |
| F | no session: the production `claudecode.CheckModel`/`RunModelCheck` pair against the installed binary, once for `muster-canary-unrecognized-model` and once for the haiku preset (`--bare --no-session-persistence --model <m> -p ""`) | 0 tokens | the model-catalog pre-check still refuses a model the catalog lacks and passes one it knows (kb:fact/model-catalog-precheck-zero-token) |
| G | a third tmux session, `BuildArgv` plus `--allowedTools Bash`, one `echo start && sleep 30 && echo end` call; Esc 3 s after its `PreToolUse`, confirmed by "Interrupted" on the pane, then a 70 s quiet window | 1 haiku turn | an interrupt emits no `Stop`, `StopFailure` or `PostToolUse`, and no `idle_prompt` follows (kb:fact/interrupt-emits-no-turn-end) |
| H | headless, four parallel `Read` calls in one message, one of a missing file, `--output-format stream-json`; the capture server holds each `PostToolUse` reply 1.5 s | 1 haiku turn | the next `PreToolUse` does not wait on a `PostToolUse` hook (kb:fact/hook-await-per-event); a failed tool emits no `PostToolUse` (kb:fact/tool-failure-hook-events) |
| I ×8 | headless against an in-test fail server, one run per injected status/message | 0 tokens | the `StopFailure.error` mapping: 429 `rate_limit`, 500/529 `server_error`, 404 `model_not_found`, 401 `authentication_failed`, 400 by message `billing_error`/`invalid_request`/`unknown` (kb:fact/stopfailure-error-by-status) |
| J | a fourth tmux session against a fail server answering 429 with `anthropic-ratelimit-unified-*` headers, one prompt | 0 tokens | an all-failing session's status line: null context, zero cost, `rate_limits` taken from the error response's headers, no usage change across the failed turn (kb:fact/status-line-around-failed-turns) |
| Q | headless in default mode with `--plugin-dir` and `--settings` appended (the plugin copied under the space-bearing data dir) and a stub `musterd` first on `PATH`: load `muster:cli`, then `musterd session pin <id> on` and `musterd session end <id>` | 1 haiku turn | the plugin and its skill are listed at launch and the project's hooks still post; the skill's injected command passes the permission check, so the command carries the literal session id; an allowed command runs and one off the allow list needs approval (kb:adr/canary-plugin-runs-pass-the-flags-before-production-does) |
| R | the same flags under `bypassPermissions`, one `musterd prefs` | 1 haiku turn | the `prefs` deny holds when permissions are bypassed (kb:fact/settings-flag-deny-holds-in-bypass-and-auto) |
| S ×2 | resumes of run Q's session against a fail server, with the two flags and without | 0 tokens | a resume lists the plugin only when both flags are passed again (kb:fact/resume-needs-plugin-and-settings-flags-again) |
| T | interactive through `BuildArgv` with the model alias `sonnet`; no prompt is ever sent, and the pane is killed after its first status-line posts | 0 tokens | a model that supports effort carries `effort.level` on every status-line post (kb:fact/status-line-effort-key, kb:adr/canary-effort-run-launches-sonnet-and-sends-no-prompt) |

**Static tier** (`test/canary/static_test.go`, `TestInstalledBinaryCarriesInterfaceStrings`):
resolves the `claude` on `PATH` through `EvalSymlinks` to the Mach-O bundle and scans it in
bounded overlapping chunks for the interface strings Muster depends on but cannot drive by
launching a session — every `claudecode.LaunchEnv()` key (today
`CLAUDE_CODE_SCROLL_SPEED`, read from the map so the assertion follows production rather
than spelling the variable), the theme enum members, the usage endpoint path and beta
header, the credential JSON key, the Keychain mechanism, the `permission-mode` flag
name, the `--plugin-dir` and `--settings` flags, and the model-catalog pre-check's catalog
sentence and its `--bare` and `--no-session-persistence` flags. One needle, the status-line effort
builder `effort:{level:`, is a fragment of source and is looked for only below 2.1.339
(kb:fact/binary-carries-no-source-text-from-2-1-339). It runs under `MUSTER_CANARY_OFFLINE=1` (no session, no network) and reports misses
by name and resolved path. A string surviving in the binary does not prove its semantics
are unchanged — it catches rename or removal, the silent-degrade failure class
`CLAUDE_CODE_SCROLL_SPEED` was named for.

**Live tier** (`test/canary/live_test.go`, gated on the same `MUSTER_CANARY_OFFLINE` skip):
runs the production Keychain reader for the current OS user and **fails** (never skips) on
`ErrNoCredentials`; calls the production `FetchUsage` and performs one raw
`GET /api/oauth/usage` with the real token, asserting response shape only; parses the real
`~/.claude.json` through `ReadThemeFamily`. Read-only, and the token/response body are never
printed — failure messages name keys only. A 401/403 or a parse failure fails the run rather
than skipping, since a skip would pass silently on the one machine this gate exists for.

`MUSTER_CANARY_OFFLINE=1 make canary` compiles the package and checks the classification
plus the static tier — no tokens, no network, no Keychain read. The harness never touches
`~/.claude/settings.json` (verify: `md5 -q` before and after), lives under `/var/folders`
(no parent `CLAUDE.md` leaks in), and tears all four tmux sessions and the scratch socket's
server down in `TestMain`.

**Still manual** (a named `/interface-probe` ritual, not a gated assertion): step 3 of the
plan-mode sequence, `PostToolUse{ExitPlanMode, permission_mode: "acceptEdits"}` — it needs
the permission dialog actually answered via `send-keys`, too fragile for a gate; `agent_id`
on subagent-originated hooks — a subagent costs ≥ 2 turns and Muster's only dependency on it
is that field; the `fable` model alias — verified by static inspection by hand; and
`session_name`'s auto-generated source (kb:fact/status-session-name-source) — it needs a
second interactive run without `--name`, and a one-turn session may never derive a name at
all, so the assertion would pass or fail on luck; and a background subagent's tool hooks
arriving while the main agent waits on a permission prompt
(kb:fact/subagent-hooks-during-permission-wait) — it needs a subagent (≥ 2 turns) and an
unanswered permission prompt in the same turn. `SubagentStop` itself is not a residual:
`interpret.go` treats it as `KindInert` and Muster reads nothing from it.

The fact records are the index of what is and isn't gated:
`go tool kb ls --type fact --guard none` lists every measured fact still carrying no
canary assertion.

If run E's `PermissionRequest` wait times out (haiku answered the `ExitPlanMode` prompt with
text instead of calling the tool) or the live tier's usage call returns a 5xx, treat it as
accepted gate flakiness of the same class as run A's `echo hi` failing to call a tool:
**rerun once before reading it as drift.**

A green canary is now **sufficient** to extend the verified range as far as Muster's
automated dependence on Claude Code goes; the three rituals above are the residual. For a
plan review that needs canary evidence, the convention is a full, forced `make canary` run
saved verbatim to `plans/<plan-name>/canary-run.log`
(`MUSTER_CANARY_FORCE=1 make canary 2>&1 | tee plans/<plan-name>/canary-run.log`), run once
per review cycle rather than delegated to a subagent or added to a checks block, since each
real run burns six haiku turns.
