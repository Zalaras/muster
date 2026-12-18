# Muster backlog — done items

Ticked `TODO.md` entries, moved here when they are finished so the backlog agents read stays the
size of the open work. Same milestone headings, same order, entries verbatim (each carries its own
✅ date and plan). An issue counts as triaged iff its `issues/N` link appears in `TODO.md` **or**
here — the triage program reads both, writes only `TODO.md`. Moved out of `TODO.md` on 2026-09-11.

## Setup ✅ done 2026-08-16
<!-- kb: adr/canary-exact-pin-bumped-after-green-runs, adr/canary-claude-auto-updater-left-on -->

- [x] Name settled (**Muster**); repo, module `github.com/Zalaras/muster`, binary `musterd`

- [x] Go toolchain: module, golangci-lint v2 config, testify

- [x] Frontend stack settled: Vite + TypeScript, no framework; `.nvmrc` pins Node 24.19.0

- [x] Playwright scaffold + smoke test

- [x] Canary skeleton, executable inventory from `spikes/canary-fields.md`

- [x] Version pin documented (`docs/claude-code-pin.md`); drift detection in `musterd`

- [x] Backlog (this file)

## Before M0
<!-- kb: adr/process-web-unit-tests-vitest, adr/process-e2e-per-run-ports-and-sockets-no-reuse, adr/process-doc-upkeep-backstop-in-orchestrator, adr/process-interface-probe-rig-in-repo, adr/theme-instrument-visual-direction, adr/stack-system-font-stacks-only, adr/nongoal-attention-ribbon-post-v1, adr/launch-hybrid-mru-directory-memory -->

- [x] **AI build harness — base** (next-steps.md item 3): `CLAUDE.md`, project
      `.claude/settings.json` allow-list, context7 MCP (`.mcp.json`), stack patterns
      (SPEC §5 + `docs/conventions.md`). Done 2026-08-16.

- [x] **H1 — multi-agent pipeline** (built 2026-08-16): mdrostering's skills + agents
      adapted to Muster — `/spec`, `/plan-work`, `/orchestrate`, `/work-status`; agents
      `daemon-impl`/`daemon-tests`/`web-impl`/`web-tests`/`e2e-specs`/`review-work`
      (Sonnet workers + Opus review); Vitest added (`make web-test`); Playwright now
      uses per-run ports with no server reuse; doc-upkeep backstop replaces MDR's
      changelog check; workflow section added to CLAUDE.md.
      **Acceptance passed 2026-08-22**: the m0-skeleton plan ran through `/plan-work` +
      `/orchestrate` end to end (e2e-specs → impl ∥ impl → tests ∥ tests → e2e-validate →
      review), approved on the first review cycle with zero fix waves.

- [x] **H2 — `interface-probe` skill** (done 2026-08-16): rig ported to `test/rig/`
      (`newprobe.sh`, `capture/`, `failproxy/`; instances stamp into `/tmp/muster-probe`
      to keep parent CLAUDE.md files out of probe sessions), encoded as
      `.claude/skills/interface-probe/SKILL.md`; `spikes/RIG.md` marked historical.
      Acceptance passed: Stop-vs-StopFailure settled (mutually exclusive per prompt),
      and `--resume` verified while the rig was warm. See `docs/history/spec-changelog.md` (H2 entry).

- [x] **UX flows** (next-steps.md item 4, first half; done 2026-08-16): new-session flow
      and the launch/worktree data layer settled — SPEC §9 Q2 resolved. Written up in
      `docs/design/ux-flows.md`; `docs/history/spec-changelog.md` has the entry.

- [x] **Visual design** (item 4, second half; done 2026-08-16): **direction A "instrument"**
      chosen; `docs/design/design-system.md` written and wired into `review-work`'s
      checklist (the placeholder is gone). System font stacks only — nothing vendored,
      nothing fetched. Attention ribbon deferred post-v1. Tiled view designed
      (`docs/design/mockups/d-tiled.html`) as an **M2+** surface.

## M0 — Skeleton
<!-- kb: adr/lifecycle-migrations-add-tables-when-written, adr/ingest-wire-shaped-fixtures-via-claudecodetest, adr/theme-banner-tokens-not-rose, adr/process-e2e-per-run-ports-and-sockets-no-reuse, adr/connection-commands-http-ws-push-only -->

- [x] Write down the daemon↔UI protocol before coding it: WS message contract, HTTP
      endpoints, and the state-machine transitions, precisely (next-steps.md item 5).
      Done 2026-08-20 → `docs/protocol.md` (v1; per-milestone map in its §8)

- [x] `musterd`: HTTP + WebSocket server, token auth on localhost (SPEC §2.6).
      Done 2026-08-22 (plan `m0-skeleton`, via `/orchestrate`)

- [x] SQLite via `modernc.org/sqlite`, WAL; schema per SPEC §7 — M0 ships only the
      tables it writes (`kv`, `event`); `session`/`repo`/`usage_sample` land with the
      milestones that first write them. Done 2026-08-22

- [x] `internal/claudecode` ingest: hook receiver + status-line receiver (both shapes,
      per-`claude_session_id` seq, bounded async queue). Done 2026-08-22

- [x] Web shell that connects and stays connected (backoff reconnect, daemon-down
      banner, protocol-version gate). Done 2026-08-22

- [x] E2E harness that runs a scratch daemon (per-run port + data dir, sqlite3 oracle,
      `restart()`). Done 2026-08-22

- [x] **D4 check vs test bodies** — resolved 2026-08-22 (the developer chose the helper over
      narrowing the check): `internal/claudecode/claudecodetest` now exports the
      wire-body builders (`RawHookBody`, `EnvelopedHookBody`); the split literal in
      `internal/server/ingest_test.go` is gone and D4 stands unchanged at full strength.

- [x] **Daemon-down banner colour** — resolved 2026-08-22: dedicated `--banner-bg` /
      `--banner-line` / `--banner-fg` tokens added to design-system §1 (values from
      `a-instrument.html`'s `.down`) and `web/src/style.css` repointed; `--rose` again
      means Failed only.

- [x] Minor (same review) — resolved 2026-08-22: the E2E harness now drains and buffers
      the scratch daemon's stdio, dumps the tail on unexpected exit, and appends it to
      the never-became-healthy error.

Retired from `TODO.md` 2026-09-23 when the finished-milestone sections were dropped:

Design constraints already settled by the spikes — do not re-derive:

- Hooks carry **no timestamp or sequence number**. Assign a monotonic per-session `seq` at
  ingest; `prompt_id` / `tool_use_id` are the only correlation keys.
- Hook receipt must **return 200 immediately and process asynchronously**. A slow receiver
  taxes every turn by its `timeout`, additively, per hook. Use timeouts of **1–2 s, not 5**.
- `SessionStart` is **silently never delivered over `type:"http"`** — needs a
  `type:"command"` wrapper. Everything else works over HTTP.
- Session identity keys on the **tmux target**, not Claude's `session_id` (`/clear` starts a
  new one in the same pane).

## M1 — Sessions exist ✅ done 2026-08-22 (plan `m1-sessions`, via `/orchestrate`)
<!-- kb: adr/launch-browse-via-daemon-not-native-chooser, adr/launch-form-seeds-model-and-permission-mode, adr/canary-exact-pin-bumped-after-green-runs, adr/canary-verified-range-observed-not-pinned, adr/process-e2e-per-run-ports-and-sockets-no-reuse, adr/rail-attention-sort-order, fact/stopfailure-replaces-stop -->

- [x] Launch `claude` in tmux from the dashboard (directory picker + title).
      Done 2026-08-22 — plus `GET /api/browse` (daemon-backed folder browser; the
      "native chooser" idea was wrong — browsers never reveal absolute paths)

- [x] Ingest `SessionStart` / `Stop` / `StopFailure` / `Notification` — envelope binding
      by `musterSession`, raw routing by Claude session id, unknown ids persist unrouted

- [x] State machine: Started · Planning · Working · Needs-Input · Failed · Idle
      (`internal/session` over neutral `StateInput`; interpreter in `internal/claudecode`)

- [x] Session list UI: title, state, repo/branch, time-in-state, blocked-longest first

- [x] Lay the masthead out with the **view switcher slot present** even though Tiles ships
      in M2 — adding the second view must move nothing

- [x] **Settle first:** does `Stop` also fire alongside `StopFailure`, or is it replaced?
      **Replaced — never both** (H2 probe 2026-08-16, SPEC §9.3). Caveat: a killed session
      emits *neither* (only `SessionEnd`), so the state machine must not assume every
      prompt closes with a Stop-family event.

- [x] Latch `permission_mode` forward — it is absent from `SessionStart`, `SessionEnd`,
      `Notification`, `StopFailure` and `PreCompact`, and from the status line entirely

- [x] **Claude Code pin — deferred to post-v1** (decided 2026-08-22): the drift stands
      (pin 2.1.233, installed 2.1.240, measurements against three versions) until v1
      ships. *Update 2026-08-29:* pin bumped to 2.1.246 on the first green full canary
      (the ritual, not a strategy change); the rethink below still stands. Then **rethink the pin strategy itself**, not just bump it: Claude Code
      releases most weekdays, so a static pin + manual canary ritual churns constantly.
      Candidates: a scheduled canary run that auto-bumps the pin on green; pinning a
      *floor* + canary-on-drift instead of an exact version; or accepting drift and
      making the canary the nightly authority.
      *Update 2026-09-07:* folded into the pre-v1 **"Version the Claude Code interface"**
      item (Pre-v1 Cleanup) — a declared supported range decides the pin's role, so settle
      that first rather than picking a pin strategy on its own.
      **Done 2026-09-10 (plan `version-claude-interface`)**: the pin is gone; the range is an
      observed record extended automatically by a green `make canary` (SPEC §8; spec-changelog 2026-09-10).

- [x] Browse E2E off the real `$HOME` — done 2026-08-22 (review cycle-1 Minor 13, second
      half): `musterd -browse-root` (empty = home) is now `GET /api/browse`'s no-param
      default and the Up ceiling (protocol §3.6 updated); the E2E harness passes a
      per-run root inside its scratch data dir and `browseScratchDirectory()` replaced
      the home-dir helper — no test touches the real home directory anymore.

- [x] Cosmetic (cycle-3 minor): ⌘N with the modal open fell through to the browser's
      new-window shortcut. Fixed 2026-08-22 — `preventDefault()` now precedes the
      `dialog.open` guard in `web/src/render/launch.ts`.

- [x] One-off sweep of the dead tmux socket files in `/private/tmp/tmux-501/` — done
      2026-08-22 (258 `muster*` files removed, zero tmux processes running). The
      structural fix (sockets in the per-run scratch dir) is queued in M2 below.

## M2 — Terminal panes ✅ done 2026-08-23 (plan `m2-terminal`, via `/orchestrate`; approved review cycle 2)
<!-- kb: adr/surfaces-one-tmux-session-per-session, adr/surfaces-detach-on-destroy-on, adr/surfaces-shared-attach-single-pty, adr/surfaces-one-live-client-per-session, adr/tiles-sticky-live-membership, adr/tiles-live-top-n-snapshot-rest, adr/process-e2e-per-run-ports-and-sockets-no-reuse -->

- [x] PTY ↔ WebSocket bridge to tmux; xterm.js panes; click-to-focus; typing.
      Done 2026-08-23 — `internal/termbridge` (creack/pty) + `/ws/terminal/{id}`
      (`internal/server/terminal.go`); one-live-client takeover (4000), pane-ended (4001)
      + liveness nudge. Topology change: one tmux session per Muster session
      (`muster-<id>`), which forced a REQ-4 amendment — `detach-on-destroy on`, because
      `off` made a dead session's attach client hop to another session and misroute
      keystrokes (review cycle-1 Critical 3, measured).

- [x] **Tiles view** — done 2026-08-23: live grid + snapshot strip, sticky membership
      (top-N at entry/density change only; promotion by click), density 2×2/3×2,
      "ended" placeholder in place on death

- [x] View switcher in the masthead + **⌘\\** toggle (+ ⌘1–9 focus/promote); view AND
      density persist via `PUT /api/prefs` → kv → `prefs` broadcast, survive reload and
      daemon restart. Geometry moves, never duplicates (INV-3, tmux-oracle-tested)

- [x] Sizing: `pty.Setsize` then `tmux resize-window`, in that order; `resize-pane`
      banned by check D5

- [x] One geometry per session — rail/strip cards are static metadata cards, never a
      second live client (INV-2 asserted browser-side and via `#{session_attached}`)

- [x] tmux owns scrollback: xterm `scrollback: 0` (check W3)

- [x] `TERM`/`LANG` set explicitly on the attach PTY (REQ-6); launch env unchanged from M1

- [x] `⟳n` compaction counter E2E (M1 follow-up) — done 2026-08-23: plan table row +
      E14 test (PreCompact → `⟳1`, second → `⟳2`)

- [x] tmux socket litter (M1 follow-up) — done 2026-08-23: `-tmux-socket` accepts a path
      (`-S` iff it contains `/`); E2E harness, Go tests (`t.TempDir()`) and `test/rig`
      all use per-run scratch-dir sockets (check D12); leftover shared-dir sockets swept

## M3 — Gauges (plan `m3-gauges` approved 2026-08-23; run via `/orchestrate m3-gauges`)
<!-- kb: adr/usage-sample-dedup-by-value, adr/usage-context-gauge-shows-tokens-and-compactions, adr/usage-unknown-renders-word-not-track, adr/usage-history-persisted-not-rendered, adr/usage-masthead-model-from-freshest-sample -->

- [x] Status-line POST ingestion, de-duplicated (posts arrive in close pairs ~435 ms apart).
      Done 2026-08-23 (m3-gauges, review-approved cycle 2): value-level dedup in
      `internal/usage.Aggregator`; `event.received_at` stamped RFC3339Nano (the M0 review
      minor), though `seq` remains the only ordering authority

- [x] Per-session context gauge — done 2026-08-23: card `.r3` + tile `.ctxinfo` render
      track + rounded % + compact absolute tokens alongside the existing `⟳n` counter;
      `hot` at ≥ 60%

- [x] Account usage bars — done 2026-08-23: masthead design-system gauges for both buckets
      + model readout; epoch `resets_at` converted in `internal/claudecode`, `warn` ≥ 60%

- [x] Render **"unknown", not an empty gauge** — done 2026-08-23: null bucket/context
      renders the word "unknown" with zero track markup, asserted on all three surfaces
      (INV-3), null-is-not-0% asserted end-to-end (E2)

- [x] Persist `usage_sample` history — done 2026-08-23: migration `0003_gauges.sql`,
      rows written only on value change; no history UI in v1 (per plan)

Retired from `TODO.md` 2026-09-23 when the finished-milestone sections were dropped:

> **Caveat, added 2026-08-23 after manual testing:** every item below is implemented and
> passes its tests, but all of it was validated against *synthesized* status-line posts.
> The real chain never delivered a single one — see M4's unquoted-command-path entry —
> so these surfaces have not yet been seen rendering real data. Re-verify there.

## M4 — Durability → v1 complete
<!-- kb: adr/lifecycle-reconcile-before-first-snapshot, adr/lifecycle-liveness-from-pane-existence, adr/lifecycle-shutdown-leaves-sessions-running, adr/lifecycle-resume-rebinds-existing-session, adr/canary-drives-installed-claude-through-production-chain, adr/canary-interactive-dialog-rows-accepted-residual, adr/ingest-all-hooks-command-wrappers, adr/ingest-hook-entries-permanent, adr/ingest-shell-quote-at-write-boundary, adr/actions-remove-allowed-on-live-session, adr/process-tests-run-space-bearing-data-dir -->

- [x] Reconcile on daemon start; tmux pane existence is the authority on liveness
      (`SessionEnd` never fires on `kill -9`) — shipped 2026-08-27 (plan `m4-reconcile`):
      synchronous `Reconcile` before serving; `alive=0` rows swept, `alive=1`-no-pane rows
      marked ended and kept for one resume chance; unknown `muster-*` panes logged, never adopted.

- [x] **Stopping the daemon does not stop the sessions it launched** — settled 2026-08-27 (plan
      `m4-reconcile`): option (b). Sessions survive by policy; `-on-exit` flag `ask` (TTY prompt,
      10 s → leave) | `leave` | `kill`. Original observation 2026-08-25
      during the m4-hook-quoting REQ-9 run: `make run` was SIGTERM'd at 21:39 while haiku
      session 3 was live; the daemon shut down cleanly but `tmux -L muster ls` still showed
      `muster-3` with a real `claude` inside it, burning subscription with nothing tracking
      it (the DB row stayed `alive=1`). Nothing in shutdown touches the tmux server, and
      the muster socket outlives musterd. Decide the policy explicitly as part of reconcile:
      either (a) daemon shutdown kills its tmux server (`tmux -L muster kill-server`) so
      sessions never outlive the process — simple, but a daemon restart under a live
      session (which the hook-entry-lifetime entry says must work) becomes impossible; or
      (b) sessions are meant to survive a restart, in which case reconcile-on-start must
      re-adopt them (pane exists → alive, re-bind on next hook) **and** the dashboard needs a
      "daemon down / sessions still running" cue plus the end/remove flow so an orphan can
      be killed from the UI. Until decided, the manual-testing rule is: kill sessions from
      the dashboard *before* stopping the daemon, and check `tmux -L muster ls` after.

- [x] `--resume` for dead sessions — shipped 2026-08-27 (plan `m4-reconcile`): `POST
      /api/sessions/{id}/resume`, `KindResumeBind` lands in `idle`. Mechanics verified by the H2 probe (`source: "resume"`,
      same `session_id`); the M4 work is building reconcile on top of it

- [x] Full canary E2E — shipped 2026-08-29 (plan `m4-canary`, main-session build, not
      `/orchestrate`): `test/canary/harness_test.go` drives the real binary through the
      production settings→sh→wrapper→POST chain from a space-bearing data dir; 3 haiku
      turns + 1 zero-token run, ~40 s. Green twice on 2.1.246 → pin bumped 2.1.233 →
      2.1.246 (`docs/claude-code-pin.md`). Accepted residual: plan-mode sequence,
      `PermissionRequest`, `Notification`, `SubagentStop` stay skipped
      (`needsInteractiveDialog`). New wire fact recorded: on the auth-failure exit claude
      does not await hooks — Muster's curl wrapper loses `SessionEnd` there (`spikes/canary-fields.md`).

- [x] Surface "daemon down" prominently — while it is down, every managed pane fills with
      hook-error lines. **Scope correction (2026-08-23):** this item assumed *managed*
      panes. Measured otherwise — the hook entries live in the directory's
      `.claude/settings.local.json`, so with musterd stopped every Claude Code session in
      that directory prints `PreToolUse:Bash hook error connect ECONNREFUSED
      127.0.0.1:8765` per tool call, Muster-launched or not (observed in the developer's own
      editing session in the muster repo, with no daemon running and no Muster session
      live). The banner only covers the dashboard; the noise in unmanaged sessions has no
      surface at all. See the per-directory-hooks and hook-entry-lifetime entries below —
      same file, same root. **Resolved 2026-08-27 (plan `m4-hook-lifetime`)**: the noise
      itself is gone rather than merely surfaced. Every hook Muster registers, including
      `SessionStart` and the status line, is now a `type:"command"` wrapper that exits 0
      silently when the daemon is unreachable — Claude Code sees a clean exit, never an
      inline `hook error`. The dashboard banner (`web/src/render/banner.ts`, unchanged) is
      therefore now the *only* daemon-down surface, and it is honest: no managed pane
      fills with error lines anymore.

- [x] **End / remove a session** — shipped 2026-08-27 (plan `m4-reconcile`): End/Remove/Resume
      with confirm dialogs on mainhead, cards and tile footers; Remove allowed on a live session
      (ends first); ended cards sort to the bottom with the last captured pane as the dead
      surface. Originally found missing during manual testing 2026-08-23: there is
      no delete flow at all (`docs/protocol.md` §5.5 reserves the `sessionRemoved` type but
      nothing sends it; `session.Manager.DeleteSession` exists only as the launch-failure
      rollback path, called from `internal/server/sessions.go`; no `kill-session` in
      production code; the cards/tiles carry no buttons). Sessions therefore accumulate
      forever — a dead session's card stays visible with no way to clear it, and the only
      escape is `tmux -L muster kill-session` by hand, which still leaves the row. Two
      distinct actions to design, not one: **end** (kill the pane on a live session) and
      **remove** (delete the row + broadcast `sessionRemoved`, only sane once dead). Decide
      whether removal is allowed on a live session at all, and how it interacts with M4's
      resume affordance (a removed session can never be resumed — its `claude_session_id`
      goes with the row).

- [x] **Per-directory hooks instrument every Claude Code session in that directory** —
      investigate; found 2026-08-23. Muster writes its hooks into the *directory's*
      `.claude/settings.local.json` (settled by the 2026-08-20 probe: only the local file
      honors `hooks`/`statusLine`/`allowedHttpHookUrls`), which is per-directory and not
      per-pane — so any Claude Code session the developer runs in that directory outside Muster
      also POSTs to `/ingest`. Measured: one such outside session accounted for 46 of the
      51 rows in the real `event` table (and still climbing while it ran), all correctly
      persisted unrouted (`resolveSessionID` → `persisting unrouted`), which also floods
      the log. Functionally harmless (routing
      already refuses to guess), but it grows the DB with events Muster will never use and
      puts prompt-adjacent metadata from unmanaged sessions into it. Options to weigh:
      drop unrouted events instead of persisting them (loses the M0 debugging affordance
      and the unknown-id audit trail — D9/Edge Case 11 chose to keep them deliberately, so
      this is a spec-level revisit, not a tweak); keep persisting but rate-limit the log
      line; prune unrouted rows on a retention policy; or gate ingest on the envelope so
      only enveloped (Muster-launched) posts are stored. Caveat on the measurement above:
      the unquoted-command-path bug found the same day leaves *every* event unrouted, which
      exaggerates the symptom — re-measure once that is fixed, before choosing an option.
      **Resolved 2026-08-27 (plan `m4-hook-lifetime`)**: chose the "gate ingest on the
      envelope" option in spirit, but reached it by making every hook a command wrapper
      that exits before posting anything when `$MUSTER_SESSION` is unset — an unmanaged
      session in an instrumented directory now posts **zero** requests (measured ~6 ms
      early-exit cost per event, vs. ~48 ms for a real post) rather than posting and being
      dropped unrouted. `event` rows from unmanaged sessions stop accumulating entirely;
      the existing unrouted-persistence path (D9) is unchanged for the raw/legacy case.

- [x] **Muster never removes its own hook entries** — found 2026-08-23, the flip side of
      the entry above. `MergeSettings` writes into `.claude/settings.local.json` on launch
      and nothing ever takes those entries back out: not daemon shutdown, not session end,
      not the (unbuilt) remove-a-session flow. So a stopped daemon leaves the directory
      permanently instrumented against a dead port. The entries genuinely must survive a
      daemon *restart* (musterd can be restarted under a live session and the pane's
      Claude Code re-reads nothing), so "strip on shutdown" is wrong as stated — the real
      question is what the entries' lifetime is keyed to. Options: reference-count against
      live sessions in that directory and strip when the last one ends (needs the
      end/remove flow below, and a crash still leaks); strip on clean shutdown only and
      accept the crash case; leave them and make the hook wrapper fail silently when the
      daemon is unreachable, so the cost of a stale file is zero noise instead of a line
      per tool call (cheapest, and arguably the honest one — hook delivery is best-effort
      by design). Note the HTTP hooks are Claude Code's own `type:"http"` entries, so the
      silent-failure option can only be reached by routing them through a wrapper script
      too, which is a protocol-shape change, not a one-liner. Immediate workaround while
      this is open: delete the file (Muster's launch rewrites it).
      **Resolved 2026-08-27 (plan `m4-hook-lifetime`), decided with the developer**: entries are
      **permanent by design** — no reference-counting, no strip-on-shutdown. The
      "route through a wrapper so failure can be silent" option is what was built (every
      event, not just SessionStart/status-line, is now `type:"command"`), which changes
      the cost of a stale entry from "a line of noise per tool call" to a silent 6–32
      ms/event `sh` exit (measured, `spikes/FINDINGS.md` "command-hook latency probe"),
      dissolving the lifetime question rather than answering it. The one residual: a
      moved/deleted data dir leaves entries pointing at missing scripts, and they are
      **not** self-healing: `isMusterEntry` matches command paths exactly (deliberately,
      so a foreign script sharing a basename is never deleted), so a later launch with a
      different `-data-dir` cannot recognise the old entries and adds its own beside
      them — the directory accumulates one dead entry per event per abandoned data dir,
      and Claude Code prints a "no such file" error per event, forever (measured in the
      m4-hook-lifetime review rig, 2026-08-28). Workaround: delete the stale entries or
      the file (Muster's launch rewrites it). Accepted residual, not solved here.

- [x] **Command-hook paths are not shell-quoted** — shipped 2026-08-25 (plan `m4-hook-quoting`). — the live bug behind M3's gauges never
      having rendered real data (found 2026-08-23, diagnosis in this file's git history).
      `MergeSettings` writes `hooks.SessionStart[].command` and `statusLine.command` as
      bare paths, so the default macOS data dir (`~/Library/Application Support/Muster`,
      `cmd/musterd/main.go`) splits on its space when the shell invokes it and **both
      wrapper scripts silently never run**: zero `SessionStart` and zero `status_line`
      events ever reached the real daemon. Everything downstream follows from that —
      `claude_session_id` never binds (`Manager.Apply` binds only on
      `KindBind`/`KindClearRebind`), so every HTTP hook persists unrouted and every card
      reads "no signal yet" forever; the usage aggregator stays empty (masthead
      permanently "unknown", `usage_sample` at 0 rows); the M3 context gauge, model
      readout and status-line title are all blank. Mechanic proved locally: a 0700 script
      at a space-bearing path runs on direct exec and dies `rc=127` under `sh -c`.
      Decision taken (the developer, 2026-08-23): **fix by shell-quoting the path**, not by
      relocating the data dir — the `command` field is a shell command line, not a path
      field, so a tool writing a path into it must quote it, and `-data-dir` already
      accepts arbitrary paths. Work, in order:
  - [x] **Probe first — done 2026-08-25** (`/interface-probe`, against **2.1.245**;
    `spikes/FINDINGS.md` 2026-08-25 addendum, `test/rig/captures/capture-{4,5}.jsonl`):
    (a) **it is a shell** — the TUI printed `/bin/sh: /tmp/muster: No such file or
    directory` for the bare space-bearing `SessionStart` command, while every http hook
    in the same session arrived; the status line failed *silently* (no render, no post,
    no error). (b) quoting a space-free path is harmless (control: bare/`'…'`/`"…"` all
    delivered). (c) both `'…'` and `"…"` deliver on the space-bearing path. **Quoting is
    the fix**; the relocate-the-scripts fallback is not needed. Bonus: `refreshInterval`
    is seconds and ticks while idle (open question below closed).
  - Single-quote with `'` → `'\''` escaping, not double quotes — `"…"` still
    interpolates `$`, backticks and backslashes.
  - **`isMusterEntry` must match quoted *and* bare.** It recognizes Muster's own
    command entries by exact string equality against the config paths
    (`internal/claudecode/settings.go`); teaching it only the new quoted form makes
    every existing `settings.local.json` unrecognizable, so the stale bare entry
    survives the wholesale-replace and the file accumulates two entries per event, one
    permanently broken. This is the part most likely to be got wrong.
  - Keep `SettingsConfig` holding raw paths — quote at the write boundary only — and
    keep `MergeSettings` byte-identical on a second call with the same config.
  - Audit the other path-into-shell sites in the same pass. Already checked and clean:
    the launch path is argv all the way (`BuildArgv` → `tmux new-session … -- argv…`
    via `exec.Command`, no shell), and `writeEnvelopeScript` already quotes the URL in
    `curl "%s"`; `$MUSTER_SESSION`/`$TMUX_PANE` are interpolated unquoted into the
    envelope JSON (daemon-controlled, but worth a look).
  - Record the quoting rule in `docs/protocol.md` §4.2 so a later refactor can't undo it.

- [x] **Coverage gap that let the above ship green** — shipped 2026-08-25 (plan `m4-hook-quoting`). — pairs with the entry above; the
      milestone isn't done without it. Three holes: (1) no test uses a data dir with a
      space — the H2 rig stamps into `/tmp/muster-probe` and the E2E harness into
      `mkdtemp(…, "muster-e2e-")`, both space-free, so the *default production path* is
      the one path nothing exercises; (2) **nothing anywhere executes the generated
      wrapper scripts the way Claude Code does** — the E2E fake `claude`
      (`web/e2e/helpers/daemon.ts`) is an echo loop that never reads
      `settings.local.json`, and every spec synthesizes ingest POSTs directly, so the
      settings → shell → script → POST → route → gauge chain has never once run in CI;
      (3) the canary asserts nothing about command-hook execution. Fixes: flip the E2E
      `mkdtemp` prefix to contain a space (all 71 specs then exercise it for free); add a
      test that reads the *generated* `settings.local.json`, pulls `statusLine.command`
      verbatim, runs it **through `sh -c`** with `MUSTER_SESSION`/`TMUX_PANE` set and a
      status-line payload on stdin, and asserts a routed `status_line` event plus a
      `usage_sample` row — no real `claude` needed, and it is the single assertion that
      would have failed on day one; add a canary assertion for the real binary per the
      probe's finding. Then **manually re-verify every M3 surface against real data**
      (masthead bars, per-session context row, model readout, status-line title) — none
      of them has ever rendered anything but synthesized input, so M3's "done" is
      unproven, not wrong.

- [x] **D5 regression guard (m4 review Major, non-blocking)** — shipped 2026-08-27 (plan
      `m4-reconcile`, `TestMergeSettings_ForeignCommandHookOnSessionStartSurvives`). Was: no committed test puts a
      *foreign* `type:"command"` hook on `SessionStart` alongside Muster's quoted entry (the
      existing foreign-hook test uses `PostToolUse`, an HTTP-owned event). Behaviour hand-probed
      correct; add the unit test in `internal/claudecode/settings_test.go`. See
      `plans/m4-hook-quoting/review.md`.

- [x] **Tiles grid loses focus on reorder** — shipped 2026-08-27: shared `web/src/render/focus.ts` capture/restore used by both `reconcileCards` and `reconcileTilesGrid`; Tiles re-sort E2E added (proven red without the fix: `Received: inactive`); the `FakeDomNode` shim now blurs on detach so the two formerly-vacuous unit tests exercise the restore branch (plus a stub-focus proof test). Was (m4-reconcile review cycle 4, Minor 2 — measured):
      `reconcileTilesGrid` in `web/src/main.ts` still `insertBefore`s without re-focusing, so a
      focused tile-footer End/Remove button falls to `<body>` on a real priority change. The rail
      got the fix (`reconcileCards`); port the same logical-identity re-focus, then add the Tiles
      half of the keyboard-survives-reorder E2E (Minor 3). Two of the nine `reconcileCards`
      focus unit tests are vacuous under the `FakeDomNode` shim (Minor 1) — the E2E case is the
      real guard; tighten or drop them.

- [x] **R2 real-haiku End → Resume check** — done 2026-08-30 (run manually by the developer). (m4-reconcile Reviewer-Verified R2, not run by the
      pipeline — it burns subscription): `claude --model claude-haiku-4-5-20251001` "say hi",
      End from the dashboard, Resume, confirm the enveloped `SessionStart(source:"resume")`
      carries the same `session_id` interactively on the pinned binary and the badge reads
      `idle`; record in `spikes/canary-fields.md` (placeholder note added there). Kill it after.

Retired from `TODO.md` 2026-09-23 when the finished-milestone sections were dropped:

**Plan split (decided 2026-08-25, after m4-hook-quoting; don't re-derive):**
- **A `m4-reconcile`** — next. Reconcile on start + daemon-shutdown-vs-running-sessions
  policy (one design question, decide together) + end/remove a session (reconcile needs a
  "dead, confirmed" sink) + `--resume` on top. Also absorbs the D5 regression guard below.
- **B `m4-hook-lifetime`** — after A. Per-directory hooks, never-removed hook entries, and
  the "daemon down" surface: one root (`.claude/settings.local.json`), one protocol-shape
  question (route HTTP hooks through a wrapper so failure can be silent). Depends on A's
  end/remove flow if the reference-counting option is picked.
- **C `m4-canary`** — independent. Unskip `test/canary/canary_test.go` (incl.
  `TestCommandHookPathQuoting`); the pin-bump gate. Burns real subscription per run.

## Pre-v1

- [x] **Flaky: drop-paste E14 in `web/e2e/plain-shell.spec.ts`** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) (added 2026-09-15) — "a file
  dropped on a shell surface pastes its escaped path (E14, REQ-11)" went red once in three full
  `make e2e` runs on an unrelated tree, `Pane isn't connected — nothing pasted`
  (`web/src/terminal/drop.ts:92`): the drop lands before the pane attaches, an attach race that
  only fires under full-suite worker fan-out (6/6 green in isolation). Found by
  `plan:mermaid-support`'s review cycle 5, which touches nothing that spec exercises. Costs a
  ~4-minute sweep to rediscover, and will bite the next plan's reviewer the same way.

- [x] **Flaky: `TestInstalledVersion_DescendantHoldingStdoutDoesNotHangStartup`** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) (added
  2026-09-15) — `internal/claudecode/version_test.go:96` asserts a 15 s wall-clock bound around a
  subprocess with a 2 s `WaitDelay`, and fails on the first `make test` after a `make e2e` sweep
  (green twice in isolation immediately after: `ok … 7.1s`, `ok … 6.8s`). A 15 s bound on a
  contended machine is the flake. Named by `plan:mermaid-support`'s review cycle 5 after cycle 4
  saw it as an anonymous red.

- [x] **`triage`'s `CheckVersion` regex rejects dev-build version strings** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) —
  `internal/triage/checks.go`'s `reVersion` (`^[0-9]+(\.[0-9]+)*(-[A-Za-z0-9.]+)?$`) requires no
  leading `v` and only one `-suffix` group. A local dev build's `musterd.version` comes from
  `git describe --tags --always --dirty` (`Makefile:6`), e.g. `v0.12.6-9-gc6056aa` — leading `v`
  plus a second dash in the commit-count/hash suffix, so it fails the regex on both counts. The
  field gets silently dropped (`ValidateSnapshot`), which alone is enough to route an otherwise
  clean, self-filed (`OWNER`/`MEMBER`) issue to the facts-only path (`Route`'s `Flags dominate
  association` rule) — confirmed by pulling #24 and #25's raw snapshots and diffing keys against
  `Schema`; both trip on exactly this field, nothing else. Fix: loosen `reVersion` to accept the
  `git describe` shape (optional leading `v`, optional `-N-gHASH`, optional `-dirty`), or
  normalize `musterd.version` before embedding it in the snapshot.

- [x] **Restore focus when an action button goes `disabled` on a daemon drop** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) — app-wide, not
  reader-specific. Every action button (`mainhead` End/Resume/Remove, dead-surface Resume, tile
  actions, and the `claude | shell | docs` segment) sets `disabled = !connected`; if one holds
  keyboard focus when the socket drops, focus falls to `<body>` and the user must Tab back from the
  top. Predates the reader (`ac2b62c`); surfaced by the `markdown-viewing` review (cycle 4), where
  fixing only the reader's instance was deliberately declined as inconsistent. Fix once, for all of
  them.

- [x] **Pop-out paints "musterd unreachable" for 1-2 frames on load** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) — `/doc.html` shows the
  unreachable notice for an 11-14 ms window before its socket's first `hello` (measured twice:
  94→105 ms and 116→130 ms, over the placeholder body, which itself first paints at 139/172 ms).
  `RenderFrame.connected` collapses `"connecting"` and `"reconnecting"` to one input
  (`app.ts:99`), so `ReaderInstance.render` maps both to the unreachable text. The fix means
  teaching that render a third connection input — live code shared by four hosts — which the
  `markdown-viewing` reviewer judged not worth doing inside that plan (cycle 6, note 1). Sub-
  perceptual today; do it with the next change to that render path.

- [x] **An open pop-out doesn't follow a live theme change** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) — it keeps the theme it loaded with
  until reloaded (measured: dashboard `instrument`→`light`, pop-out stays dark; reload fixes it).
  `initTheme` runs only in `main.ts`, so `/doc.html`'s theme comes entirely from its first-paint
  hint script, which reads `localStorage` once. Nothing false is asserted and the plan required
  only the hint script (W19), but two windows side by side in opposite themes is user-visible.
  From the `markdown-viewing` review, cycle 6 note 2.

- ~~**`make refs` is red in any fresh clone or worktree** / **`make check` cannot pass in a git worktree**~~ — **dropped 2026-09-16** (the developer, during pre-v1 non-feature triage): both entries described the same gap (`dead-refs.py` resolving gitignored paths); removed from the backlog rather than fixed.

<!-- kb: adr/process-composition-roots-registration-only, adr/process-one-name-per-feature, adr/rail-user-owned-manual-order-default, adr/tiles-slot-stable-grid-never-self-sorts, adr/theme-no-traffic-light-state-palette, adr/usage-model-window-polled-from-oauth-api, adr/launch-picker-recent-sidebar-plus-browse-list, adr/tiles-new-session-button-in-toolbar, adr/connection-dashboard-embedded-in-binary, adr/release-builds-cross-compiled-on-linux, adr/release-distribution-github-release-not-brew, adr/release-no-ci-test-job-yet, adr/issue-payload-allowlist-never-dump, adr/process-e2e-explicit-fixtures, adr/process-faked-subprocess-boundary, adr/process-exec-waitdelay-on-pipe-owning-commands, adr/canary-plan-mode-step-three-sole-residual, adr/canary-verified-range-observed-not-pinned, adr/process-repo-public, adr/release-install-front-door-curl-sh, adr/update-check-pref-governs-checking-only, adr/process-transient-displays-not-oracles, adr/triage-program-not-model-between-github-and-todo -->

- [x] **Render mermaid diagrams in the docs reader** ✅ done 2026-09-15 (plan `mermaid-support`, via `/orchestrate`; approved review cycle 5) (added 2026-09-15) — the reader
  (`kb:spec/reader`, `marked` in `web/src/render/reader.ts`) shows ```` ```mermaid ```` fences as
  plain code. Render them as diagrams, client-side, inside the existing sanitizer boundary
  (`kb:adr/issue-preview-is-the-leak-check` still holds — no remote fetch, no raw HTML/script
  passthrough from the diagram source; a malformed diagram degrades to the fenced source, never
  breaks the page). Motivation: the kb is about to gain C4/domain/state/sequence/ER diagrams in
  mermaid for both agents and humans, and the reader is where a human reads them.

- [x] **Markdown viewing** — ✅ done 2026-09-14 (plan `markdown-viewing`, via `/orchestrate`;
  approved review cycle 6). Shipped as the `docs` third surface: the reader, its file nav and
  outline, the pop-out at `/doc.html`, the transcript-scan plan locator and `docChanged`. Render a session's markdown files in the dashboard, including
  whatever plan a Claude Code session is working from. **Spiked 2026-09-13** on branch
  `spike/markdown-viewing` (worktree `../muster-spike-markdown`, prototype only, not for
  landing); findings, numbers and the proposed shape are in
  `docs/history/design/markdown-viewing.md` — **read it before planning**. The wire fact it
  rests on is `kb:fact/plan-file-path-in-transcript`. Short version: the plan's path is
  derivable from the `transcript_path` every hook carries (39 of 39 plan-mode sessions on
  this machine resolve; the whole 176 MB corpus scans in under half a second), a `PostToolUse`
  `Write` on that path is the change signal already on the wire, and rendering costs about
  24 kB gzip in the browser (marked + DOMPurify) or 150 kB in the binary (goldmark +
  bluemonday). Decisions left for `/plan-work`: renderer side (browser recommended), where
  the viewer sits (third surface segment vs a drawer), what counts as "a session's markdown
  files", and whether a mtime poll backs the hook signal — plus an ADR for the pinned deps.

- [x] **`/claude-code-upgrade` skill** — ✅ done 2026-09-13 (direct on `main`: the skill, a
  correction to the ritual doc, a `CLAUDE.md` pointer and this move). Filed as "a thin wrapper
  over the version ritual in `docs/claude-code-versions.md` (canary → extend the verified range →
  README → commit)", deferred on the grounds that the doc alone sufficed. Both halves of that
  turned out wrong. Two of the four steps were already automated — `make canary` ends with
  `go run ./tools/versions bump`, which appends the row and rewrites the version fragments, so
  nobody hand-edits a range. And the doc was wrong where it mattered: it claimed the record and
  those fragments were the **only** files a bump touches. Facts guarded by the canary carry the
  symbolic ceiling `verified: <floor>..canary`, which `internal/kb` resolves when it renders, so
  ~21 generated files (`docs/INDEX.md`, the per-feature `INDEX.md` files, `.claude/rules/*.md`)
  embed the literal ceiling and go stale on a bump. Commit `30c4cf8` proved it by committing
  three files and leaving `make check-kb` red until an unrelated commit repaired it by accident.
  The skill exists for the judgement the doc omitted: run `make gen-kb`, commit the regenerated
  files with the record, never `git commit -am` (which `bump` itself prints), and never touch a
  fact record on a green run. Carried from the retired session plan (`next-steps.md` §6, deleted
  2026-09-11).

- [x] **Installer verifies `checksums.txt.minisig` too** — ✅ **decided, not built** 2026-09-12
  (direct on `main`: an ADR, a README section and this move; no code changed).
  `kb:adr/release-installer-signature-check-not-built` records the refusal. A public key pasted
  into a script fetched from `raw.githubusercontent.com` arrives from the same host, over the
  same TLS, as the assets it would police, so it is no independent trust root the way the
  `//go:embed`-ed key in `musterd` is — the gain is confined to release assets being tampered
  with while repo contents are not. And macOS ships no Ed25519 verifier (measured 2026-09-12:
  `/usr/bin/openssl` is LibreSSL 3.3.6 and `openssl list -public-key-algorithms` names none;
  there is no `signify`), so any check means a Homebrew prerequisite on the one-line front
  door. Projects that sign verify in the tool, not the bootstrap script — the shape
  `internal/selfupdate` already has. `README.md` § "Verifying a first install yourself" now
  says what the SHA-256 check does and does not cover and carries a `minisign -Vm` recipe, run
  end-to-end against v0.12.2 before it was written in: the signature verifies with the
  committed key (trusted comment `muster 0.12.2`), and a flipped byte in `checksums.txt` is
  refused, exit 1. Build-provenance attestation (`actions/attest-build-provenance` plus `gh
  attestation verify`), which *would* root trust outside the host, is the unbuilt alternative
  and is deliberately **not** carried as an item — raise it if release integrity ever needs to
  survive a GitHub account compromise.

- [x] **Canary: assert the unguarded facts** ✅ done 2026-09-12 (branch `canary-unguarded-facts`,
  direct — not through `/orchestrate`: one test package plus records, whose only gate is an
  interactive `make canary` that has to run in the main session, kb:lesson/subagent-never-woken-by-harness).
  Raised in Track 3 phase 3 when 22 of 46 fact records were left carrying `guard: none` — a
  measured claim nobody re-checks, and invisible to `make check`, since `check-kb` only
  validates a guard that *is* named (`internal/kb/record.go`, `check.go`). **Seven facts gained
  a guard** and flipped to `verified: <lo>..canary`, at **no extra haiku turns** — the harness
  still runs A–E: `headless-fires-full-hook-sequence` → `TestHookTransport` (the assertion
  already existed, only the citation was missing); `local-settings-honoured` →
  `TestLocalSettingsHonoured`; `config-dir-breaks-oauth` → `TestConfigDirBreaksOAuth` (the run
  A/run C contrast, plus the isolation half); `sessionend-reason-ambiguous` →
  `TestSessionEndReasonAmbiguous`; `clear-mints-new-session-id` → `TestClearMintsNewSessionID`;
  `refresh-interval-seconds` → `TestRefreshIntervalIsSeconds`;
  `shift-tab-mode-cycle-fires-no-hook` → `TestShiftTabFiresNoHook` (not in the original list —
  it postdated it — but zero-token in the same window). Run D's ~60 s wait for `idle_prompt`
  became a keystroke tier: `S-Tab`, then `/clear`, then the kill
  (kb:adr/canary-run-d-holds-two-claude-sessions) — so one `$MUSTER_SESSION` now spans two
  claude sessions and three existing status-line tests filter on `preClearClaudeID()`. The
  canary also writes one settings key production omits, `statusLine.refreshInterval`
  (kb:adr/canary-refresh-interval-key-canary-only): without it an idle managed session posts
  nothing and the fact has nothing to observe. Measured on the verifying run (2.1.269,
  first green, no reruns): 13 idle status posts over 60.19 s, mean gap 4.63 s, widest 5.021 s;
  the same run extended the verified range to 2.1.269. **Deliberately still `guard: none`** (15
  records, all rituals with a stated reason): `status-session-name-source` — reclassified from
  the automatable list, because a one-turn session may never derive a name, so the assertion
  would pass or fail on luck; `permission-request-races-terminal-prompt` (a race);
  `trust-prompt-preselects-yes` (`status: retired`); and the 12 already named
  (`permission-mode-auto-model-gated`, `status-line-has-no-model-bucket`, `fable-model-alias`,
  `trust-prompt-preselects-exit`, `stopfailure-error-taxonomy`, `hooks-not-awaited-on-failure-exit`,
  `subagent-hooks-carry-agent-id`, `background-tasks-field`, `background-completion-new-prompt-id`,
  `subagent-permission-request-marked`, `status-posts-arrive-in-pairs`, `hook-delivery-best-effort`).

- [x] **Make the project knowledge searchable as it grows** ✅ done 2026-09-12 (Track 3, direct on `main`, 32 commits b0545e7..HEAD) (Track 3; planned 2026-09-11, executing
  directly on `main` in ~13 sessions; plan and appendices in `~/.claude/plans/alright-i-ve-put-in-wild-sifakis*.md`).
  Knowledge becomes typed records with strict frontmatter — decisions as ADRs (one per question,
  slug ids, `accepted|proposed|superseded|rejected`), measured Claude Code facts bound to the canary
  test that guards them and the version range they hold on, lessons tagged by pipeline role,
  runbooks, references, and one `spec.md` per feature whose frontmatter is the feature registry
  (the 17 `code-breakup` names + lifecycle, canary, triage, release). `tools/kb` (Go, in
  `internal/kb`) generates the indexes, per-feature protocol slices and `.claude/rules/<feature>.md`
  path-scoped rules, checks every invariant (`make check-kb`, in `make check` and the gates
  baseline), and answers `kb pack --plan --role` / `kb for <path>` / `kb show <id>` so agents read
  what their job needs instead of the whole estate. Citations are `kb:<type>/<slug>` tokens;
  `docs/protocol.md` stays the single contract source with stable `kb:anchor` ids per heading.
  Hand-written nested CLAUDE.md in 17 directories (no rationale, tokens only). Settled: slugs not
  sequence numbers; one ADR per decision (~145 from the history files); no search index, no
  embeddings, no LLM at query time. Phases: tool + wiring → registry stubs + anchors + citation
  rewrite → facts → ADR batches ×5 → specs (SPEC.md shrinks to ~1.5k words) → lessons/runbooks +
  skill rewiring → nested CLAUDE.md ×2 → freeze history. ☑ tool (2026-09-11: `internal/kb` +
  `tools/kb`, 63 tests; `make check-kb` in `make check` and the gates baseline; empty store green)
  ☑ anchors (2026-09-11: 22 feature registry stubs own every file under `internal/`, `web/src/`,
  `web/e2e/`; 42 `kb:anchor` ids in `docs/protocol.md`, numbers stripped, `sessionUpsert`/`prefs`/
  `sessionRemoved` split; 525 `kb:anchor/` citations replace every numbered protocol reference;
  generated `.claude/rules/`, per-feature `INDEX.md` + `contract.md`, `docs/INDEX.md`)
  ☑ facts (2026-09-12: 43 records in `docs/facts/`, 23 guarded by a named canary test with
  `verified: <lo>..canary`, 20 `guard: none`; the canary field inventory frozen from `spikes/` to
  `docs/history/spikes/canary-fields.md` with a marker per row, `scripts/kb-conserve.py` 0 failures)
  ☑ ADRs (2026-09-12: 212 records in `docs/adr/` from all 44 spec-changelog entries, 29
  protocol-changelog bullets, 11 done-item headings, 5 plan decisions, the 20 interview rows and
  SPEC's former non-goals, stack and open-questions sections — one per question; 15 superseded, 24 rejected, 3 proposed; every history unit
  carries a marker, `scripts/kb-conserve.py` 0 failures on all four files; `interview-notes.md`
  frozen to `docs/history/`) ☑ specs (2026-09-12: 22 feature `spec.md` bodies, `SPEC.md` 1,324 words, `docs/references/data-model.md`, build order frozen)
  ☑ lessons+rewiring (2026-09-12: 41 lessons, `release-signing` runbook, design narratives frozen to `docs/history/design/`; every
  agent reads `kb pack --plan --role`, plan-work writes proposed ADRs, orchestrate flips them at Completion, land refuses a
  leftover proposed ADR, review-work carries the KB row and the deviation Major, retro writes lesson records)
  ☑ nested CLAUDE.md (2026-09-12: 17 directories, 150–250 hand-written words each, generated trailer names the covering features)
  ☑ freeze (2026-09-12: spec and protocol changelogs, interview notes, canary inventory and design narratives frozen;
  `scripts/kb-conserve.py` 0 failures on every history file; 323 records; `make check` green). Follow-ups worth knowing:
  a two-feature `daemon-impl` pack is ~17k words (single features 4.7–8.4k; the 8,000 WARN is informational), the ADR count
  came out at 213 not ~145 (one per question), and `orchestrate/SKILL.md` remains over its 5,000-word warn threshold.

- [x] **Dismantle the two composition-root hotspots so plans can run in parallel** — one plan,
  `full-stack`, via `/orchestrate` (the developer, 2026-09-11: single plan for both sides, files not
  sub-packages for now). Scaling check 2026-09-11: `web/src/main.ts` is 1,425 lines and has been
  edited by 21 commits (40 element lookups, ~20 module-level `let` state variables, every
  feature's event wiring); `internal/server` is already 45 files but every feature adds a field
  to the 25-field `Server` struct, a twin field in `Config`, and a line in `routes()`, so any two
  plans collide on the same three files. The cause is structural: plans list "`main.ts` — wire X"
  under Affected Files, agents comply, and review judges against the plan, so nothing pushed back.
  Scope: (1) `main.ts` and `server.go` become composition roots only — build dependencies, call
  each feature's init/mount, a couple of hundred lines each. (2) Web: one controller module per
  feature with an `init(deps)` entry, following the shape `render/launch.ts` (`initLaunchModal`),
  `render/settings.ts` and `render/issue.ts` already use; the loose features (usage block, rail
  sort/count, views + density, theme, update banner, connection status, shortcuts) move into
  controllers, and their module-level state moves with them or into `SessionStore`. (3) Go: each
  feature owns a small handler type with its own dependencies and a `Mount(mux, …)` (or
  equivalent); `Server` keeps mux, auth, hub, lifecycle. Feature files stay inside
  `internal/server` — the coupling to remove is the struct, not the directory. (4) E2E: one spec
  file per feature named for the same seam as its web controller, helpers in
  `web/e2e/helpers/<feature>.ts`; split the grab-bags `actions.spec.ts` (1,653 lines, 23 tests)
  and `views.spec.ts` when the plan touches them. (5) Rules so it does not regrow:
  `docs/conventions.md` names the two composition roots and the exemplar files ("a new feature
  is a new module with an init, registered in one line in `main.ts`"); `plan-work` may list a
  composition root under Affected Files only for a one-line registration; `review-work` flags
  logic landing in a composition root. Behaviour is unchanged throughout — the full E2E suite is
  the oracle, no new specs beyond the split.
  ✅ done 2026-09-11 (plan `code-breakup`, via `/orchestrate`; approved review cycle 2): `web/src/main.ts` 1,425 → 127 lines, `internal/server/server.go` 564 → 300; 15 web controllers under `web/src/features/`, 12 Go feature types with `mount`; `actions.spec.ts`/`views.spec.ts` split into `tiles.spec.ts`/`rail-cards.spec.ts` (299 `test(` calls unchanged, 302/302 green); rule in `docs/conventions.md` § Composition roots.

- [x] Change how the left sidebar works. Sessions should be pinned in the order they are opened but allow the user to update the order by dragging and also allow "pinnng" (using pin icon) sessions (automatically go to the top in order of pinned). — **Done 2026-08-30 (plan `order-sidebar`)**: daemon-owned `pinned`/`railPos`, whole-card drag (insert-and-shift), pin control, rail-head Manual/Attention toggle (`prefs.railSort`, default manual), strip follows the rail order. Follow-ups from the review (`plans/order-sidebar/review.md`): (1) decision `cmd-n-ordering` dissent — ⌘1–9 now follows the rail, so there is no keyboard path to "jump to the neediest session"; consider a dedicated shortcut. **Done 2026-09-04 (plan `shortcut-fixes`): ⌥⌘0 jumps to the neediest session, ignoring the rail's sort mode and the pinned block; decision `cmd-n-ordering` Option A stands unchanged. Dissent discharged.** (2) ~~Minor `[daemon-impl]`: `maxRailPosLocked`'s doc comment says "returns 1 + the largest" but the function returns the largest or `-1`.~~ **Fixed 2026-09-06 (plan `v1-cleanup`, REQ-10).** (3) ~~Minor `[daemon-impl]`: `handlePinSession`/`handleSetOrder` put `err.Error()` in the 500 body where every other handler in the package sends a fixed string.~~ **Fixed 2026-09-06 (plan `v1-cleanup`, REQ-8).** (4) ~~Minor `[web-impl]` (review cycle 2): `focusNth`'s doc comment says "the same order the rail/strip currently display" but the strip renders that order minus live tiles, so in Tiles ⌘3 is not the strip's third card — comment accuracy only.~~ **Fixed 2026-09-04 in passing by plan `shortcut-fixes`** (`web/src/main.ts:414-419`). (5) ~~`[note]`: the pinned-block separator (`.pinned-last`, `#343a4a` 1px) reads weakly against ordinary dividers — as REQ-9 specified, but worth a look.~~ **Addressed 2026-09-06 (plan `v1-cleanup`, REQ-15)**: `.card.pinned-last` moves from `--line-control` to `--edge`, the token whose documented role is boundaries at ≥ 3:1. Thickness stays 1px.

- [x] User should be able to move the grids around in the grid view so they can order them as they please. This would be done by dragging the title bar. I'm also wondering if we want status icons (dot - green, orange/yellow and red) in the title to quickly show if running, idle or error. — **Done 2026-08-29 (plan `move-tiles`)**: header drag, insert-and-shift, grid never auto-sorts. The status dot was already shipped (state-coloured per design-system §3); the green/orange/red palette was deliberately not adopted (§3 forbids reusing state colours), a hover `title` with the state word was added instead. Deferred: keyboard reorder, persisting order across reloads.

- [x] Look to see if we can also put in Fable as a model in the options (create new session) and update the usage indicator to include the weekly Fable limit. — **Third bar shipped 2026-08-30 (plan `usage-model-bar`, decision (b))**: musterd polls `GET /api/oauth/usage` with the read-only Keychain OAuth token (5-min poll + ↻ refresh), `#usage-model-week` readout with a model `<select>` persisted as `prefs.usageModel`. The "add Fable to the launch model select" half shipped 2026-08-30 with plan `new-session-dialog` (segmented Model control gains a `fable` preset). This might need to be dynamic for new models in the future? Might be worth investigating that 3rd bar (specific model not the 5h or weekly usage). This is also displayed in the `/usage` command that Claude Code has
  - **Probed 2026-08-30 (static, against installed 2.1.251):** the third bar is **not in the
    status line** — the builder explicitly emits only `five_hour`/`seven_day`/`spend_limit`
    and drops the per-model window `seven_day_overage_included` ("Fable 5 limit"). `/usage`
    gets it from `GET /api/oauth/usage` `limits[]` (`kind:"weekly_scoped"`,
    `scope.model.display_name`, `percent`, `resets_at`) with the OAuth token. Details:
    `spikes/FINDINGS.md` 2026-08-30 addendum. **Decision (resolved 2026-08-30 → (b), shipped as `usage-model-bar`; kept as history):** (a) wait for the status
    line to grow it (re-check on each pin bump — default), or (b) musterd calls
    `/api/oauth/usage` with the Keychain OAuth token (SPEC §2.3 change + credential
    handling). The "add Fable to the model select" half is independent and can proceed.

- [x] Improve the Create new session dialog, especially the file explorer and selecting a directory. The dialog is messy, even the model select is "squashed". File explorder should be in a view that shows the parents and should auto use whatever directory is currently select rather than having to "apply" the selection. Similar to the Mac Finder interface. — **Done 2026-08-30 (plan `new-session-dialog`)**: Finder-style picker — persistent Recent sidebar + clickable breadcrumb + single child listing where the listed directory *is* the selection (no Browse…/Up/"Use this folder"), segmented Model (gains `fable`) and Start-in controls, stacked full-width form, `Launch in <path>` footer readout, 720px fixed-height dialog (picker panes scroll internally).

- [x] Create new session from tile view — **Done 2026-08-30 (main-session build)**: a `New session` button in the Tiles density toolbar (`#tiles-new-session-button`) drives the same `#launch-dialog` as the rail button and ⌘N; a launch made from Tiles is promoted into the grid (demoting the lowest-priority tile when full) instead of landing in the strip. E2E: `web/e2e/tiles-launch.spec.ts` (private daemon per test). No protocol change.

- [x] Embed the dashboard into the `musterd` binary so it ships as a single self-contained
  executable (precondition for the CI/GoReleaser follow-up; entry added retroactively — the
  review found no pre-existing TODO item to tick, `plans/embed-dashboard/review.md` Major 2) —
  **Done 2026-08-31 (plan `embed-dashboard`)**: `internal/webui` embeds `internal/webui/assets/`
  via `//go:embed all:assets`, Vite builds straight into it (`.gitkeep`-restoring `closeBundle`
  plugin keeps the tree clean), `-web-dist` default flips to `""` (embedded) and becomes a dev
  override, an assetless binary fails fast at startup naming both remedies, `make e2e` orders
  `web-build build`. Follow-ups from the review (`plans/embed-dashboard/review.md`, both Minor
  `[daemon-impl]`): (1) ~~"`Makefile:66` — `clean`'s `rm -rf bin web/dist` is the last live
  mention of the retired path, and unlike `.gitignore:11-12` it carries no `# Historic:`
  comment saying why" — add the same one-line historic comment.~~ (2) ~~REQ-3's fatal branch has no
  automated regression guard (only the cycle-1 hands-on D5 check): add the reviewer's one-line
  seam — `checkWebDist(webDist string, embedded fs.FS, log zerolog.Logger)` with `run()` still
  passing the real `webui.FS()` — so daemon-tests can assert the fatal error and its two-remedy
  wording deterministically.~~ **Both fixed 2026-09-06 (plan `v1-cleanup`, REQ-11 and REQ-9).**

- [x] Add CI that builds and publishes a shippable binary, with automatic semantic versioning
  — **Done 2026-08-31**: `.github/workflows/release.yml` runs on push to `main` (plus
  `workflow_dispatch`), computes the next version with `svu` from the conventional commits,
  tags it, and publishes darwin `amd64`/`arm64` archives via GoReleaser (`.goreleaser.yaml`).
  Builds run on `ubuntu-latest` — every Go dep is pure Go, so `CGO_ENABLED=0` cross-compiles
  darwin, and the repo being private makes macOS runners cost 10x. Tag and release are one
  job deliberately (a `GITHUB_TOKEN` tag push cannot trigger another workflow). Release
  builds set `MUSTER_RELEASE=1` so Vite drops the 955 kB sourcemap the `embed-dashboard`
  review flagged; every other build path keeps it. Distribution is the GitHub Release
  (`make install` / `gh release download`) — **Homebrew deliberately deferred** to any
  open-sourcing, since a private tap needs
  `GitHubPrivateRepositoryReleaseDownloadStrategy` plus a permanent
  `HOMEBREW_GITHUB_API_TOKEN`. **No test/lint job yet** — the developer's call pending possible
  open-sourcing; the release build is the de facto compile gate, and adding `make check` as
  a step is a one-liner when wanted. Trigger table lives in `docs/conventions.md` § Commits.
  *2026-09-10:* open-sourcing moved into this section (see the flip item below), so all three
  parked calls here — Homebrew tap, test/lint job, macOS-runner cost — become live there.

- [x] File a GitHub issue from the dashboard (dogfooding capture) — entry added
  retroactively; the review found no pre-existing TODO item to tick
  (`plans/issue-capture/review.md` cycle 3, orchestrator Major) — **Done 2026-08-31 (plan
  `issue-capture`, via `/orchestrate`; approved review cycle 3)**: masthead `Issue` button →
  `#issue-dialog` with session scope select, server-held strict-allowlist snapshot
  (`POST /api/issue/captures` → `POST /api/issues`), full-body preview asserted byte-identical
  to the posted GitHub body (INV-2, SHA-256-verified in review), auth via `gh auth token` at
  time of use, `internal/ghissue` isolated from all muster-internal packages. Hard exclusions:
  prompt text, hook payloads, status-line JSON, pane captures, assistant text (title,
  lastActivity, failure.message), directory/branch/repo/worktree, Claude session id value,
  account usage. Follow-up already filed separately: app-wide `.btn:disabled` sweep (M5+).

- [x] **tmux-installation review cycle 1 Minors** — all six resolved 2026-09-01 in one `fix(preflight)`
  commit: the two fatal paths now print the spec's trailing blank line (measured `\n \n m u s t e r d :`
  with `od -c`, and pinned by three new assertions — proven red without the fix), `tmuxUpgradeRemedy`
  joins `tmuxInstallRemedy` as a const the README test asserts against, `:33` is `errors.New`, and the
  README prose plus the two stale comments are corrected. Was
  (`plans/tmux-installation/review.md`, all six left open at an approved review — no agent was
  respawned, per the pipeline's Minors-only rule):
  - `[daemon-impl]` The plan's UI spec illustrates a **blank line** between the report block and
    the `musterd:` verdict line for both fatal cases; the implementation prints none. Measured
    with `od -c`. `cmd/musterd/preflight.go:33,42` — add a trailing `fmt.Fprintln(stderr)` on the
    two fatal paths (not the warning path, which has no verdict line following it).
  - `[daemon-impl]` `brew upgrade tmux` is an inline literal in `fmt.Errorf`
    (`cmd/musterd/preflight.go:33`) while the install remedy is the `tmuxInstallRemedy` const.
    Both are quoted by README, so both deserve one source — promote a `tmuxUpgradeRemedy` const
    and have `TestReadmeTmuxRemedyMatchesPreflight` assert against it rather than a re-typed
    literal (`preflight_test.go:150`).
  - `[daemon-impl]` `cmd/musterd/preflight.go:33` calls `fmt.Errorf` with a constant string and
    no format verbs — `errors.New` is the right call (the sibling at `:42` genuinely formats).
  - `[daemon-impl]` Two README prose inaccuracies. `README.md:92-93` says the preflight "only
    runs once musterd actually starts serving" — it runs *before* the data dir is created and
    the port is bound, which is the whole point of D4; say "only runs when musterd actually
    starts". `README.md:53`'s "— same as the note below:" dangles; what follows is the remedy
    fence itself, not a note.
  - `[daemon-impl]` `internal/tmux/preflight.go:17` — "NewSession **above** uses ..."; both
    `NewSession` and `applyServerOptions` live in `tmux.go`, not above that declaration.
  - `[e2e-specs]` `web/e2e/helpers/daemon.ts:420` still asserts stdin `"ignore"` (=`/dev/null`)
    "is never a character device" — precisely the falsehood REQ-9 exists to correct: `/dev/null`
    **is** a character device, it simply is not a terminal. Reword to "is never a *terminal*".

- [x] **Re-evaluate how tests are run across the codebase** — settled 2026-09-06 directly on
  `main` (not via `/orchestrate`; the pipeline's own rules were among the files). The standing
  rule is `docs/conventions.md` §Testing; measurements and reasoning in
  `docs/design/test-strategy.md` (§Decision). In brief: E2E daemons come only from
  `web/e2e/helpers/fixtures.ts` (`daemon` fresh per test by default, `startDaemon` for
  runtime-computed options, `fileDaemon()` only for title-scoped files — the audit found most
  per-test files legitimately need isolation, so "one daemon per file" is a per-file call
  recorded in a plan's new **Fixture plan** header); `playwright.config.ts` carries the load
  policy (`workers: 4`, `expect.timeout` 15 s, `timeout` 60 s); `web/scripts/e2e-lint.sh`
  (run by `npm run e2e` and `gates.sh`) forbids `startScratchDaemon` in specs, `@playwright/test`
  imports in specs, and fixed sleeps (`settleFor()` is the one sanctioned hold); Go tests cross
  subprocess boundaries through an injectable run func (`internal/tmux` preflighter, the
  `-claude-bin` pass-through for `claude --version`, a walk-only Locator in `internal/server`).
  Verified: `go test -count=1 ./...` 5/5 green at 26–28 s (was intermittently red);
  `make e2e` 3/3 green, 281/281, 76 s at 4 workers vs a 72–78 s baseline at 6 (baseline 1 red
  in 2 runs on a non-retrying `expect` after `page.goto`). Also found and fixed: the harness
  wrote a fresh stub `claude` per daemon and macOS charges ~270 ms (serialised) for the first
  exec of a new script — one shared stub per run now (`ensureSharedStubClaude`). The history
  that triggered it (three measured load flakes, 2026-09-03) is in the design note.

- [x] **`internal/server` handler tests still build a real tmux server per test** (~35 of the
  `terminal_test.go`/`plainshell_test.go`/`shells_test.go`/`sessions_test.go` tests exercise
  404/409/cookie/JSON plumbing that only needs a session row to look dead or alive). Audit
  2026-09-06: `internal/session` already has consumer-side `PaneChecker`/`PaneSnapshotter`/`Killer`
  interfaces with fakes; what is missing is a session-*creation* seam (`NewSession`/`NewNamedSession`)
  and an attach seam over `termbridge.Attach` in `internal/server`. Keep real tmux for the PTY
  stream, geometry, takeover/misroute and kill-scoping tests (docs/conventions.md §Testing). A
  daemon plan through `/plan-work`: it changes production seams. `internal/server` is 25 s of the
  27 s `make test` wall time today. — **Done 2026-09-06 (plan `v1-cleanup`)**: `internal/server` declares
  consumer-side `paneSpawner` and `paneConn`/`attachFunc` interfaces (REQ-1, REQ-2) with
  nil-defaulting `Config.TmuxClient`/`Config.Attach` overrides, and the 20 tests named on the
  plan's keep-real list's complement now run against fakes. The 25 tests whose assertions are
  genuinely tmux-observable keep a real server, by the plan's list rather than agent judgement.
  Measurement recorded in `docs/design/test-strategy.md`.

- [x] **Deduplicate the per-test tmux socket helper** — the same ~10-line `os.MkdirTemp` +
  `t.Cleanup(kill-server)` idiom (with its 104-byte `sun_path` comment) is copy-pasted in
  `internal/tmux/tmux_test.go:29`, `internal/termbridge/termbridge_test.go:29,44`,
  `internal/server/{sessions,terminal,shells}_test.go`, `cmd/musterd/{open,onexit}_test.go`. One
  `internal/testutil` (or `internal/tmux/tmuxtest`) helper; pair with the item above. — **Done 2026-09-06 (plan `v1-cleanup`)**
  (REQ-4): `internal/tmux/tmuxtest` — a separate package, not a `_test.go` file, because
  `internal/server`, `internal/termbridge` and `cmd/musterd` all need it and Go test files are
  not importable. The ~104-byte `sun_path` rationale lives on the helper.

- [x] **Startup can hang forever on `claude --version`** (found 2026-09-07 by the worktree
  spikes' history census, branch `spike/worktree-conflicts`, `spikes/worktree/S5-census.md`
  finding 4): `internal/claudecode/version.go:31` is `exec.CommandContext(ctx, bin,
  "--version").Output()` with no `cmd.WaitDelay`, so the 5 s `versionCheckTimeout` kills the
  binary but `Output()` still waits for stdout EOF — any child the binary leaves holding the
  pipe hangs `musterd` before its first log line. Reproduced against `e0319f8` with the e2e
  stub of the time (a sleep loop): 244/244 e2e red, and a leaked scratch daemon still answered
  nothing on `/healthz` 23 min later; `feec502`'s stub answering `--version` masked it rather
  than fixing it. Fix: set `WaitDelay` (≈1 s) on the command; add a unit test with a stub that
  spawns `sleep` and exits. Note `e0319f8` went straight to `main` with the suite red — the
  land queue's verify gate (post-v1, `docs/design/worktree-conflicts.md`) is the process fix.
  Fixed by REQ-1/REQ-2/REQ-3: `cmd.WaitDelay` on all seven pipe-owning `exec.CommandContext`
  sites, with discriminating tests in `internal/claudecode` and `internal/tmux` (a stub that exits
  while a backgrounded `sleep` still holds stdout). `docs/conventions.md` now carries the rule. — **Done 2026-09-07 (plan `post-worktree-spike-issues`, via `/orchestrate`, approved review cycle 2)**

- [x] **Three load-flaky tests, measured across 25 × (check + e2e) census runs 2026-09-07**
  (same census; details and per-run logs in `S5-census.md` findings 1–3): (1)
  `TestHandleTerminal_TakeoverNeverLeavesTwoClientsAttachedAtOnce` failed 11 times, always at
  ~5.2 s with an empty capture, on trees where identical code passes; 1.4 s green alone at
  HEAD — fails even under `nice -n 5` with nothing else running. (2) `TestPreflight_TooOld`
  failed twice at exactly 2.00 s — a timeout-shaped assertion. (3) `actions.spec.ts:640`
  "Tiles: End from a tile footer keeps the tile in its slot…" was red on 33 trees in the
  pair-0…17 stretch and still flaked on later green trees. 16 of 25 merges had a spurious red
  from these three alone; together with the `views.spec.ts` E7 entry under M5+ they make any
  automated gate (queue or CI) cry wolf on roughly one land in three until fixed or retried.
  **Corrected 2026-09-07** (plan `post-worktree-spike-issues`; measured against `main` @ `2aea5ee`
  in `plans/post-worktree-spike-issues/validation.md`): findings (2) and (3) were **already fixed
  before this plan** and are not open work — the census only saw them because its pair index
  increases with recency and every tree at index ≤ 25 predates both fixes. (2)
  `TestPreflight_TooOld` was fixed by `e0319f8`: the census failures ran a real `tmux -V`
  subprocess out to `preflightTimeout` (2.00 s), while HEAD's test is `fakePreflighter(...)` with
  no subprocess at all. (3) `actions.spec.ts:640` was fixed by `feec502`, which replaced the
  one-shot `expect(neighbourWidthAfter).toBe(...)` with `expect.poll(neighbourGeometry)` plus
  `expectAllTileGeometrySettled`; all 15 failures are on trees ≤ 17 and every tree containing
  `feec502` ran 281/281, so the census's "still flaked on pairs 21, 24, 27, 28" is a grep artefact
  that matched the test's name in the ✓ *pass* list. The same commit fixed the `theme.spec.ts`
  flake this file's baseline notes. Only (1), the takeover test, is live work. **The headline
  above therefore does not hold for today's tree** — the worktree/land-queue design
  (`docs/design/worktree-conflicts.md`) should not be planned against "one land in three".
  (1) the takeover test now reads tmux's initial repaint before writing its marker (REQ-7);
  (2) and (3) were already fixed before this plan — see the correction above.
  `./cmd/musterd` and `./internal/server` are each 5/5 green (D10/D11). — **Done 2026-09-07 (plan `post-worktree-spike-issues`, via `/orchestrate`, approved review cycle 2)**

- [x] **E2E fixture leaks the scratch daemon when `start()` fails** (same census, finding 5):
  when the daemon never became healthy, the helper's teardown threw `Cannot read properties
  of undefined (reading 'teardown')` and neither the daemon nor its `stub-claude.sh` was
  killed — ~730 hung `musterd` processes and 893 `muster e2e-*` tmpdirs accumulated from two
  runs before they were noticed and killed. Measured against the `e0319f8`-era helper; verify
  the current `web/e2e/helpers/fixtures.ts`/`daemon.ts` pair kills the spawned process and
  removes the tmpdir when `spawnAndWait` throws, and add the guard if not.
  Fixed by REQ-4/REQ-5/REQ-12: a failed `ScratchDaemon.start()` routes through `teardown()` and
  rethrows the original diagnostic; `make e2e-fixture-leak-check` gates it and was proven to
  discriminate (exit 0 with the guard, exit 1 without). — **Done 2026-09-07 (plan `post-worktree-spike-issues`, via `/orchestrate`, approved review cycle 2)**

- [x] **Bring `make canary` up to full interface coverage** (split out 2026-09-09 from the
  versioning item below, which it **blocks**) — ✅ done 2026-09-10 (plan `canary-full-coverage`,
  via `/orchestrate`). Shipped: run C is a four-way `--permission-mode` sweep on the
  zero-token unauth path; run D launches through `BuildArgv` with `--name` + plan mode and
  waits for `Notification{idle_prompt}`; new run E resumes D through the production argv
  (closes the manual R2 check) and drives an unanswered `ExitPlanMode` for `PermissionRequest`
  + `permission_prompt`; a static tier asserts the interface strings in the installed bundle
  (`CLAUDE_CODE_SCROLL_SPEED` from `LaunchEnv()`, theme enum, usage path/header,
  `claudeAiOauth`, `find-generic-password`, `permission-mode`); a live tier runs the production
  Keychain reader, `FetchUsage` + a raw shape check, and `ReadThemeFamily` (fail, never skip).
  Residual rituals named in `docs/claude-code-pin.md`: plan-mode step 3, `agent_id` on
  subagent-originated hooks, the `fable` alias. Two measured facts changed the plan mid-run:
  2.1.267 preselects "No, exit" on the trust prompt (harness now reads the marker), and the
  `ExitPlanMode` `PermissionRequest` carries no `permission_suggestions` (optional now; nothing
  in production reads it). Pin bump 2.1.246 → installed is the step-2 ritual after `/land`.
  Original entry kept below for the record. The canary is the inventory-of-record for what
  Muster depends on, but it asserts roughly two-thirds of the surface — so a declared version
  range could only be honest about the asserted part. Close the gaps first.

  **Asserted today** (`test/canary/canary_test.go`, four real runs A–D, ~40 s, ~3 haiku turns):
  pin == installed, and the status line's own `version` agreeing with `claude --version`; hook
  transport (command wrapper + envelope on every event; an unmanaged session posts nothing); the
  per-event field inventory for `SessionStart`, `UserPromptSubmit`, `PreToolUse`, `PostToolUse`,
  `Stop`, `StopFailure`, `SessionEnd`, plus the `permission_mode` always/never split and
  `SessionStart.model` as a bare string; `StopFailure` replacing `Stop` with
  `error: authentication_failed`; status-line `rate_limits`, the `seven_day` key, epoch-int
  `resets_at`, float `used_percentage`; unknown-vs-zero; command-hook path quoting under a
  space-bearing data dir; and `settings.go`'s written hook config implicitly, since the chain is
  production `WriteWrapperScripts` + `MergeSettings`.

  **Not asserted — the work:**
  - `CLAUDE_CODE_SCROLL_SPEED` — already owed as a pre-v1 sub-item under
    [#13](https://github.com/Zalaras/muster/issues/13) above; fold it in here rather than doing it
    twice. Unsupported interface, so an upstream rename degrades silently.
  - launch flags beyond what runs A/D happen to use: `--model`, `--name`, and
    `--permission-mode`'s four values — a rename on an unexercised one fails nothing
  - `--resume`, and the End → Resume same-`session_id` check (still manual, M4)
  - `theme.go`'s `~/.claude.json` top-level `theme` key
  - `credentials.go`'s Keychain item shape
  - `usageapi.go`'s `GET /api/oauth/usage` response — its own comment says "re-checked on every
    Claude Code pin bump", i.e. by hand
  - the four `needsInteractiveDialog` rows: the plan-mode sequence, `PermissionRequest`,
    `Notification`, `SubagentStop`. Deliberately skipped 2026-08-29 (a send-keys-driven permission
    dialog is too fragile for a gate) — decide per row whether that still stands, whether it is now
    automatable, or whether it stays an `/interface-probe` ritual named in `docs/claude-code-pin.md`.
  - **not** a surface: transcript paths. Nothing in the tree reads a transcript — `transcript_path`
    arrives on every hook and is unused — so there is nothing to assert or version there.

  Constraints: every added run burns real subscription (haiku only, trivial prompts, kill the
  session — CLAUDE.md), so prefer folding assertions into the existing four runs over adding runs.
  `MUSTER_CANARY_OFFLINE=1` must stay a zero-token path.

- [x] **Version the Claude Code interface — support a range of versions, not just the pin**
  (asked 2026-09-07): Muster assumes exactly one Claude Code wire format today — the shapes
  measured against the pin (`docs/claude-code-pin.md`, currently 2.1.246). Drift is a startup
  warning and the stated posture is "fix Muster that week" (SPEC §8). That is not enough for a
  shipped v1: the user's `claude` auto-updates and may sit anywhere, so an older or newer binary
  has to keep working. **Every interfacing point with Claude Code must become explicitly
  versioned** — the shape Muster expects, and the version range that shape is known to hold for.

  The surface to version (all of it stays inside `internal/claudecode/` — hard rule unchanged):
  - hook payload shapes and delivery semantics — which events exist and which fields each
    carries (`ingest.go`, `interpret.go`, inventory in `spikes/canary-fields.md`)
  - status-line JSON, both shapes (`status.go`)
  - launch CLI flags and `--resume` behaviour (`launch.go`)
  - the hook config Muster writes into a project `.claude/settings.json` (`settings.go`)
  - transcript paths, theme (`theme.go`), Keychain credentials (`credentials.go`) and the
    `GET /api/oauth/usage` response (`usageapi.go`)

  Shape of the work — for `/spec` to settle, not decided here:
  - a **declared supported range**: a floor version, and what musterd does below it (refuse with
    a named remedy vs. degrade), open-ended above with best-effort + the drift warning
  - **per-field version applicability** recorded in `spikes/canary-fields.md` (each field gains
    a "since"/"until"), so the inventory can answer "does this still hold on 2.1.x?"
  - **version-gated adapters** where shapes actually diverge — resolved once from the detected
    version at startup, never per payload, and never by sniffing terminal output (hard rule)
  - how the supported range is *established* — see the notes below; the canary keeps running
    against one version only (the installed one)
  - user-facing wording: this subsumes
    [#6](https://github.com/Zalaras/muster/issues/6) (drift warning is developer-facing) — a
    declared supported range is what makes that warning sayable in user terms.

  Notes on the intended mechanism (the developer, 2026-09-07 — not yet a design, capture only):
  - The canary still runs against **the currently installed version only**. There is no
    multi-version canary rig; nothing about the "install several `claude` builds" shape is wanted.
  - The supported range accretes from green canary runs: **from wherever we started, up to the
    last version the canary passed on.** A green run changes nothing — it just extends the top of
    the range. So the range is a record of what has been observed, not a claim made in advance.
  - When a run goes **red**, that version is a real interface change: add the new shape behind the
    version gate and **keep the old code** so the older versions stay supported. Update the canary
    (and `spikes/canary-fields.md`) for the new shape at the same time. Each red run becomes a
    known **change point**; the adapters are the intervals between change points.
  - The wrinkle is knowing **where old code stops being useful** — i.e. which side of a change
    point an *unseen* version falls on, since nothing was ever run against the versions in between.
    Candidate answer: a **small in-built canary** — a cheap probe musterd can run at startup on an
    unknown version, enough to tell which of the two adjacent known shapes it matches, and pick
    that adapter. Keep it minimal (it runs on real launches, unlike `make canary`) and it must not
    burn subscription — the `interface-probe` rig (`test/rig/`) is the model for what it asks.

  Interactions: the post-v1 **"rethink the pin strategy itself"** item (M1 follow-ups, above)
  folds into this — with a range, the pin is the *tested* version rather than the only supported
  one. Landing this changes SPEC §8's dependency posture and needs a `docs/history/spec-changelog.md` entry.

  *Spec written 2026-09-10 — `plans/version-claude-interface/spec.md`; next is `/plan-work`.* The
  declaration shape was chosen: observed-versions record as single source of truth (floor/ceiling
  derived), classification `unknown|below|verified|above` with warn + best-effort on both sides,
  protocol 2 hello, masthead icon + hover text (#6), canary skips on the verified version and
  appends the version + regenerates docs on a green run outside the range; version-gated adapters
  and the startup probe are **out** (zero change points). Earlier parking note kept for the record:
  the 2026-09-09 `/spec` run stopped at the goal question; no plan dir was written. What it
  established, so the next run does not re-derive it: there are **zero observed change points**
  today — every shape in `spikes/canary-fields.md` has held from 2.1.233 through 2.1.259, and the
  recorded deltas are *additions* (the subagent fields), not divergences — so the version gates
  have nothing to gate yet and the in-built startup probe has nothing to disambiguate. And a
  declared range can only honestly claim what the canary asserts, which is why the **canary
  coverage** item above was split out to land first. The open goal question is whether this item is
  a truthful *declaration* (a floor, defined behaviour below it, honest wording for
  [#6](https://github.com/Zalaras/muster/issues/6), per-shape applicability in `canary-fields.md`,
  gate structure established but empty) or the full mechanism built against a hypothetical change
  point. Resume with `/spec version-claude-interface` once coverage lands.
  **Done 2026-09-10 (plan `version-claude-interface`, via `/orchestrate`)** as the *declaration*:
  `internal/claudecode/observed_versions.txt` record → `Floor()`/`Verified()`, `Classify`
  `unknown|below|verified|above`, protocol 2 `hello.claudeCode {installed,floor,verified,status}`,
  masthead ⚠ + hover text (#6), `musterd -version` range, canary skip-on-ceiling +
  `tools/versions bump|gen|check`, `docs/claude-code-versions.md`. Version-gated adapters and the
  startup probe are deliberately not built (zero change points) — the red-canary ritual in the
  new doc is where the first gate gets added.

- [x] **Open-source the repo — flip `Zalaras/muster` to public** — **done 2026-09-10**
  (`scripts/go-public.sh --yes`, three runs: gh too old, post-flip lock, then clean; every §2
  setting verified against the printed output and anonymously — `docs/go-public.md`, SPEC
  changelog 2026-09-10). Left for the developer by hand: fork-PR template check, Issue button from a
  running `musterd`. The three unblocked items are the next entries below. Was (moved into
  pre-v1 on 2026-09-10, the developer's call; the two install items below depend on it and came with it).
  Nothing left to decide: the procedure is `docs/go-public.md` (§1 pre-flip is done bar its two
  mechanical last checks), the reasoning is `docs/design/open-sourcing.md`, licence is MIT
  (`docs/history/spec-changelog.md` 2026-09-04) and the contribution policy is issues yes, PRs no.
  `scripts/go-public.sh` applies the **[script]** steps — dry-run by default, has never been
  run, and **must not be run unasked**. Three things the flip turns into live calls rather than
  hypotheticals, all noted in the release-workflow item above: the **test/lint CI job** held
  "pending possible open-sourcing" (`make check` as a step is a one-liner), the deferred
  **Homebrew tap** (a public repo needs no private-tap token — plan it with the two items
  below), and macOS runners, which stop costing 10x once the repo is public.

- [x] **A real `curl | sh` installer** — the second half of
  [#7](https://github.com/Zalaras/muster/issues/7) (the first half, the broken README command,
  shipped 2026-09-02). ✅ **done 2026-09-10** (`scripts/install.sh`, direct fix, no pipeline —
  shell + Makefile + docs only; #7 was already closed by `c71a759`, so nothing to close).
  Homebrew was **split out** on the developer's call and is its own item below. What it does:
  resolves "latest" through the `/releases/latest` **redirect** rather than the API
  (unauthenticated `api.github.com` is 60 req/hr per IP; the redirect is unmetered),
  downloads the arch archive plus `checksums.txt`, **verifies the SHA-256** — the thing
  starship's much-copied installer does not do, and the standard criticism of this install
  shape — then `tar`-selects the `musterd` member into `~/.local/bin`. POSIX `sh` (macOS
  `/bin/sh` is bash 3.2 in POSIX mode); no sudo, no confirmation prompt (piped, stdin *is*
  the script). `--version`/`--bin-dir`/`--arch`/`--base-url`/`--help`, each with a
  `MUSTER_*` env equivalent; the last two exist so the arm64 and failure paths can be run
  on an Intel Mac. `make install` is now a one-line wrapper around it, so the arch/temp-dir/
  tar/shadow logic exists once and `gh` has left the install path entirely. Two bugs were
  found by running it, per the #7 lesson: piped `--help` printed nothing (self-parsing `$0`,
  which is not the script when piped), and an unwritable `--bin-dir` was only discovered
  *after* a 5 MB download.

- [x] **Post-open-source: revisit the install instructions** (asked 2026-09-09; **moved from
  post-v1 into pre-v1 on 2026-09-10**, the developer) ✅ **done 2026-09-10** — the README was written
  for a private repo (every path through `gh release download`, `make install` carrying the
  same `gh` dependency). Rewritten around the new installer, and on the developer's follow-up
  instruction the review covered the **whole file, not just § Install**: 194 → 115 lines.
  Cut the "Why Muster" naming blockquote, the `claude-session-manager-handoff.md` note, the
  `## Layout` tree (whose closing line still said "M0 adds the HTTP/WS server"), `## Status`'s
  milestone prose, all four `gh` fences with ~30 lines of rationale behind them, and the
  `## Prerequisites`/`## Requirements` duplication. Added a dashboard **screenshot** and a
  licence section; the `Issue`-button detail moved into `CONTRIBUTING.md`, which had been
  pointing *back* at the README for it. The two load-bearing strings survive by test:
  `TestReadmeTmuxRemedyMatchesPreflight`'s two `brew` remedies and the `versions:range`
  fragment. Auto-update, the other half of this item, is split out below.

- [x] **Auto-update for `musterd`** — **Done 2026-09-10 (plan `auto-update`, via `/orchestrate`, review approved cycle 2)**: `updateCheck` pref (default on, check-only), daemon-side daily check via the `/releases/latest` redirect, Settings badge + Updates section, minisign-verified **Update** / **Update and restart** (in-place re-exec, sessions re-adopted) and `musterd -update`; install kinds `dev`/`homebrew`/`unmanaged`/`installer`; GoReleaser `signs:` block and `docs/release-signing.md`. Landing needs the two CI secrets (`MINISIGN_SECRET_KEY`, `MINISIGN_PASSWORD`) or the next release fails at the sign step by design. Originally **split out of the install-instructions item on
  2026-09-10**; the install-instructions half shipped with the installer above. Muster ships
  as a GitHub Release binary with no update path at all — a user who installs once never
  learns a newer version exists. Wants a `/spec` pass, not a decision here; the questions
  are at minimum: check-only (a dashboard "update available" cue reading the releases API)
  vs. self-replacing binary; where the check runs and how often; opt-out; how it interacts
  with a daemon that has live tmux sessions attached (a restart must not orphan them —
  reconcile already exists, M4); and signing/verification of the downloaded archive. Note
  the deliberate contrast with Claude Code's own auto-updater, which Muster leaves on and
  does not manage (`docs/claude-code-pin.md`). The installer now verifies a SHA-256, which
  is a precedent for the "signing/verification" question rather than an answer to it.
  *Spec written 2026-09-10 — `plans/auto-update/spec.md`; plan approved 2026-09-10 — `plans/auto-update/plan.md`; orchestrated 2026-09-10 on `plan/auto-update` — review `plans/auto-update/review.md`.*
  Settled in the interview: one on/off pref (default on) that governs **checking only** — off
  means no network call at all; apply is always explicit via an **Update** button (swap, then
  "restart musterd to finish") or **Update and restart** (swap + in-place re-exec, confirm step
  names the plain-terminal shells that will close) or `musterd -update` (swap only); daemon-side
  check at startup + every 24 h via the `/releases/latest` redirect; **minisign-signed
  `checksums.txt`** with the public key compiled in (key + CI secret are the developer's to create);
  `dev` builds show nothing, Homebrew/unexpected paths badge but disable apply with the remedy.

- [x] **Fix the `terminal.spec.ts` E12 parallelism flake before v1** — `web/e2e/terminal.spec.ts:235`
  ("killing the stub's tmux session shows the ended placeholder") failed the first full `make e2e`
  of `auto-update`'s review cycle 2 and passed the immediate re-run; the reviewer measured roughly
  1 run in 2 that day (`plans/auto-update/review.md` note 1). The spec's own comment at `:243`
  already admits "transient timeouts only under full-suite parallelism" and only widened the
  timeout to 15 s. Find the actual cause in the terminal-attach path under load (or the fixture),
  don't widen the timeout again. The developer, 2026-09-11: must be fixed before v1.
  **Cause found 2026-09-11** (timed probe, 15 kills, 1 reproduced): not the attach path and not
  load. The `4001` overlay E12 asserts on is a ~25 ms transient — the probe measured the overlay
  appearing 5–9 ms after `kill-window` and `#dead-surface` replacing the whole terminal region
  ~30 ms after, every time, because `pumpPTYToSocket` closes the socket with `4001` and then
  immediately `Nudge`s the liveness poll, whose `alive:false` upsert makes `render()` dispose the
  `TerminalSurface` (`pane.ts` then ignores the late `close` event via `disposed`). Whenever the
  browser handles the state-WS upsert before the terminal-WS `close` event, the overlay never
  renders and the region is gone — the assertion cannot pass within 15 s or 15 min. E12 predates
  m4-reconcile's dead surface (m2, 2026-08-23); the REQ-13 test in the same file was repointed at
  `#dead-surface` then, E12 was not. Fix: assert the durable end state (dead surface visible,
  region unmounted, `alive:false`) and leave the `4001` close code to
  `TestHandleTerminal_KillingTheTmuxSessionCloses4001AndNudgesLiveness`, which already covers it.
  **Fixed 2026-09-11** (branch `fix/e12-durable-oracle`, direct, no pipeline): E12 and
  `views.spec.ts`'s tile-kill test (the same oracle, inside a tile) now assert the socket closed
  (`TerminalSocketTracker`), the dead surface's `.endcap`, and the region unmounted;
  `terminalOverlay` no longer matches "session ended"; e2e-lint rule 4 rejects the oracle;
  `make e2e-soak SPEC=<file> N=<n>` added for proving flake fixes. Evidence:
  `make e2e-soak SPEC=terminal.spec.ts N=20` → 400 passed; `SPEC=views.spec.ts N=20` → 340
  passed; full `make e2e` ×3 green (see commit). Rule recorded in `docs/conventions.md` §Testing
  and `docs/design/test-strategy.md` "Transient displays are not oracles".

- [x] **`/triage` hardened against prompt injection from public issues** ✅ done 2026-09-11 (direct on `main`, plan `triage-hardening`)
  — the repo went public 2026-09-10, so an issue body is attacker-controlled text, and the
  skill's `allowed-tools: … Bash …` was *granting* prompt-free Bash for the very turn that
  ingested one (`allowed-tools` grants, it does not restrict). The real target was `TODO.md`,
  which every later `/orchestrate` and `/plan-work` session reads with full tools. Now
  `tools/triage` fetches, sanitises, routes, validates, splices and commits; a
  `triage-proposer` subagent holding only `Read` summarises one artifact each; untrusted
  issues render from enums plus one verbatim-checked quote, so no model-authored prose
  reaches this file. Design and residual risks: `docs/design/triage-hardening.md`.

- [x] Bump Vitest 4 → 5 ✅ done 2026-09-12 (direct on `main`, no pipeline). Deliberately held
  out of the 2026-09-11 dependency pass (the developer: handle the major in its own session). Vitest
  5.0.0 needs Node ≥22.12 and Vite ≥6.4 and the tree was already past both (Node 24.21, Vite
  8.3), so `vitest` was the only package that moved — there is no `@vitest/ui`, coverage or
  browser package here. **No test needed changing.** The entry's stated risk did not hold:
  Vitest 5's new `clearMocks: true` default clears mock *call history only* — `mockClear()`
  resets `calls`/`contexts`/`instances`/`invocationCallOrder`/`results`/`settledResults` and
  leaves implementations and the `…Once` queue to `mockReset()`, whose default is unchanged
  (`@vitest/spy/dist/index.js:142` and `:151`; the migration guide says the same). The clear
  also runs in `onBeforeTryTask`, *before* `beforeEach`, so anything a hook configures is safe
  by construction. The one breaking pattern — call history accumulated in a `beforeAll` or an
  earlier `it` — appears nowhere in `web/src`: zero `beforeAll`, zero `vi.spyOn`, no mock
  implementation or return value configured outside a hook or a test body, and every
  call-count assertion intra-test. The two longest-lived mocks already defend themselves —
  `render/tiledrag.test.ts:108` calls `mockReset()` in `beforeEach` and `render/dead.test.ts:19`
  calls `vi.resetAllMocks()` in `afterEach`, both stricter than the new default. (Eight files
  touch `vi.*`, not six: this entry had missed `render/sessions.test.ts` and
  `terminal/notice.test.ts`, both `vi.stubGlobal`/fake-timers only.) The rest of the v5
  breaking list missed this suite as predicted — top-level-only `vi.mock`/`vi.hoisted`, no
  unawaited `.resolves`/`.rejects`, no `expect.poll`, no `sequential`, no `bench`, no removed
  entry points, config in `web/` so the dropped parent-dir search is moot. Also dropped
  `passWithNoTests: true` from `web/vitest.config.ts` — vestigial since M0 and now able only to
  hide an `include` glob that stops matching. Evidence: `make web-test` → 31 files / 1446 tests
  passed on v5.0.0, `make check` green, `make e2e` → 302 passed, and no `clearMocks` pin in the
  config.

- [x] **`isThemeChoice` should derive from the theme registry** ✅ done 2026-09-13 (direct on
  `main` — two files and a test, no pipeline). `web/src/features/settings.ts` hard-coded the four
  radio values as a second copy of the theme list. Since the daemon stores `prefs.theme` opaquely
  behind a slug pattern (`kb:adr/theme-pref-enum-follow-not-nullable` — "the client owns the
  registry"), that guard was the *only* validation between a radio click and the PUT, so a THEMES
  entry it didn't know left its radio looking fine and doing nothing: the `change` listener just
  dropped the click. Nothing would have caught it — `settings.ts` has no unit test by design
  (`plans/new-ui-design-colors/web-tests.md:58-64` names this guard as "not worth a seam of its
  own"; Vitest runs in Node with no jsdom) and the E2E only exercises the three themes that ship.
  Fixed by moving the guard to `web/src/theme.ts`, the registry module, as
  `value === "follow" || isThemeName(value)` — reusing the private `isThemeName` that already had
  the `readonly string[]` idiom, rather than duplicating it one module away from the list it
  reads. `"follow"` stays a literal: it is a choice, not a registry member. `settings.ts`'s
  type-only import of `ThemeChoice` became a mixed value+type import; no new module edge
  (`theme.ts` → `protocol.ts` → nothing, and `features/theme.ts` already imported it as a value).
  Evidence the derivation is real, not just tidier: with a fourth entry `"nord"` temporarily added
  to `THEMES` and nothing else touched, `web/src/theme.test.ts` stayed green (33 passed); pasting
  the old hand-listed body back under the same registry failed the new test —
  `× accepts every registered theme name (derived from THEMES, not hand-listed)`,
  `AssertionError: expected false to be true`. Registry restored to the three shipped themes;
  `make check` green (1452 Vitest, all Go packages ok, contrast 0 failures, kb 333 records
  0 problems, dead-refs 0 missing) and `npx playwright test theme.spec.ts` → 17 passed, including
  E4 (picking Dark reaches `GET /api/state` as `prefs.theme === "dark"`) and INV-7. **Deliberately
  left alone:** `web/index.html` hard-codes the four radios and `web/e2e/helpers/theme.ts`'s
  `ThemeRadioLabel` plus E2's `toHaveCount(4)` hard-code the four labels, so
  `docs/features/theme/spec.md`'s "a source block in the stylesheet plus an entry in the client
  registry" is still only partly true. Those three are a deliberate pin on the shipped UI — a test
  asserting four radios *should* fail when a fifth theme is added, which is loud. The guard was
  the only one of the four that failed silently. Generating the radios from `THEMES` would mean
  reshaping the registry from a string tuple into entry records carrying display labels, which
  wants its own ADR. Cite: `plans/new-ui-design-colors/review.md` (cycle 1, Minor 1, `[web-impl]`).

Retired from `TODO.md` 2026-09-23 (dropped or resolved, previously kept struck through):

~~**Text-size setting**~~ — **dropped 2026-09-13**, `kb:adr/nongoal-ui-scaling-delegated-to-browser-zoom`.
A `/spec` pass established the want was *UI* size, not text size; every spacing dimension in
`web/src/style.css` is a pixel literal, so a `--fs-root` pref would grow type inside chrome that
doesn't move. Browser zoom scales the pixel layer and the terminal together and persists per origin
(the daemon's address is a fixed default), so it is the control. Don't re-derive; revisit only if
the mobile/responsive pass rem-ifies the pixel layer.

- ~~Layering note (m3 review cycle-1 Minor 3)~~ — resolved 2026-08-23 (m3 retro chore):
  `InterpretStatus` now returns its own neutral `StatusAccount`/`StatusBucket` types and
  `internal/server`'s `processStatus` maps them into a `usage.Sample` at the §9.6 seam;
  `go list -deps ./internal/claudecode` no longer includes `internal/usage` or
  `internal/store`.
- ~~Durability nit (m3 review cycle-2 Minor 4)~~ — resolved 2026-08-23 (m3 retro chore):
  `Record` now persists the `usage_sample` row *before* committing to memory and
  broadcasting, so a failed write leaves `Current()` on the last persisted sample and the
  retry is never deduped away (regression test
  `TestAggregator_Record_PersistFailureLeavesMemoryUnchanged`; safe to drop the lock
  across the write because Record runs only on the single ingest worker goroutine, R4).

- [x] **Conventions to settle** ✅ done 2026-09-24 (plan `maintainability-cleanup`, run by the main session with agents; findings ledger `plans/maintainability-cleanup/findings.md`) — one docs-first plan: each settles a rule in
  `docs/conventions.md`, then applies it. The same kind of work as the Codebase maintainability
  cleanup above, so it can ride that pass.
  - [x] **Settle where a controller's DOM-free decision module lives** ✅ done 2026-09-23 (plan `maintainability-cleanup`, unit W6a: `docs/conventions.md` § Composition roots now names the case, and both modules moved to `web/src/features/`) — `docs/conventions.md`
    § Composition roots and `web/src/render/CLAUDE.md` call `render/` "pure DOM builders", yet
    `render/focusrestore.ts` and `render/launchrestore.ts` are DOM-free decisions kept there to
    avoid a `sessions/→api` dependency. Either the rule names this case or the two modules move.
    From `plans/new-session-improvement/`.
  - [x] **Stale plan IDs in `update.go` doc comments** ✅ done 2026-09-24 (unit X1: the rule already existed in `docs/conventions.md` § Comments; about 1,500 non-test comment lines were swept across `internal/`, `cmd/` and `web/src`) — several comments in
    `internal/server/update.go` carry auto-update's plan IDs (e.g. the `(D16)` at line 256), so
    a reader chasing one in a later plan that touched the file finds nothing, and `dead-refs`
    cannot check plan IDs. Decide whether code comments cite plan IDs at all, then apply it.
    From `plans/rail-card-improvements-2/`.

- [x] **Codebase maintainability cleanup** ✅ done 2026-09-24 (plan `maintainability-cleanup`, run by the main session with agents; findings ledger `plans/maintainability-cleanup/findings.md`) (filed 2026-09-22 at the developer's request; the
  measured audit is `plans/_audit/code-quality-2026-09-22.md`) — one big pass, separate from the
  review-agent redesign that is meant to keep it standing afterwards. The pipeline reviewer has
  only ever checked plan and convention conformance: across all 58 review files, 0 findings on
  patterns/principles/coupling, 3 on duplication, 5 on concurrency. Measured starting points:
  `go test -race ./...` fails (one race, a test fake in `internal/server/shellscroll_test.go`;
  `make test` never runs the detector); `dupl` 7 hits (all tests) and `funlen` 50, neither linter
  in `.golangci.yml`; `internal/session/manager.go` is 1699 lines with 34 lock sites;
  `web/src/protocol.ts` 877 and `api.ts` 745. The review redesign (2026-09-22, the
  `review-split` docs branch) already landed the mechanical half: `make test-race` is a failing baseline
  gate (the test-fake race is fixed), and `make size-warn` reports `funlen`, `dupl` and files over
  500 lines as **warnings the maintainability reviewer reads, never failures**
  (`kb:adr/process-size-linters-warn-never-fail`). What remains for this session: a newcomer's read
  per package and per `web/src` directory against `docs/conventions.md` § Design — sibling
  divergence, duplicated helpers and logic (run a clone detector on the TypeScript side; `dupl` sees
  Go only), coupling, dead code — then split the hotspots the warnings name (`manager.go`,
  `main.run`, `server.New`, `protocol.ts`, `api.ts`), each commit naming the convention it restores.
  `/review-maintainability <plan> Scope: <paths>` runs the new reviewer over a directory.

- [x] **Session `Manager` write ordering** ✅ done 2026-09-24 (plan `maintainability-cleanup`, run by the main session with agents; findings ledger `plans/maintainability-cleanup/findings.md`) — units F1 and FW-D1/FW-D1b — one daemon plan: both are writes that leave
  `Manager.mu` before they finish. Both touch `internal/session/manager.go`, which the Codebase
  maintainability cleanup above splits — land this first, or fold it into that pass.
  - [x] **`observeWrite` can write an older plan back over a newer one** —
    `internal/server/reader.go` reads the session, then calls `SetPlan(…, sess.PlanPath, true)`
    under a separate lock; a transcript scan committing a new plan between the two is
    overwritten by the old path. Make the exists-flip a compare-and-set inside `Manager.mu`
    (flip only if the stored path still equals the one read). From `plans/frontmatter/`.
  - [x] **Session setters persist out of order** — every `Manager` setter mutates under
    `Manager.mu`, then writes SQLite and broadcasts after unlocking, so two writers to one
    session can persist in the opposite order to their in-memory commit, leaving the stored row
    stale until the next write. From `plans/frontmatter/`.

- [x] **Canary coverage for the resume/bypass facts** — the six 2026-09-27 transcript, resume and
  bypass fact records have no guard test, so a Claude Code bump that changes them passes
  `make canary`. Expected: each one a canary can observe has a guard. From
  `plans/resume-and-dangerously-allow/`.
  ✅ done 2026-09-29 (follow-up to plan `resume-and-dangerously-allow`): five of the six facts now have a canary guard (runs K–M plus a bypass row in run C); `no-running-session-signal` stays unguarded because observing it needs `~/.claude/sessions/`.

- [x] **Pipeline gate fixes** — the any-owner sub-item; the parent and its web-lint sub-item stay open in `TODO.md`.
  - [x] **Investigate an any-owner rule for `features-scope.sh`** — today a changed file fails
    the gate unless *every* feature owning it is in the plan's `**Features**` header, so editing
    one handler in a shared file (the session handler file was owned by launch, actions, rail
    and rename until it was split) pulls in every co-owner and grows each role's pack by about
    11,000 words. Find out
    whether one owner is enough; `doc-reconcile.md` Step 1 would have to change to match.
    Background: `plans/new-session-improvement/decisions/features-scope/`,
    `kb:adr/process-features-scope-answered-by-widening-header`.
    ✅ done 2026-10-06 (direct on `main`): resolved without an any-owner rule — one owning spec per source file (`7b4b57eb`), the session handler split (`8c3a2cff`), and a `**Touches**` header the scope gate widens itself, packing a touched feature as spec and contract only (kb:adr/process-touched-features-widen-without-stopping).

- [x] **Restructure TODO.md so its sections can be picked up as work** — the sections have grown
  by origin and date rather than by what could be worked on together, so it is hard to pick a
  coherent piece of work from the list. Regroup the sections so each one reads as a unit that
  can be planned and picked up.
  ✅ done 2026-10-19 (a hand edit on `main`): § Issues regrouped into units of work, each a `### Together —` or `### On its own —` group, with § Not yet grouped for new `/triage` entries; § Pre-v1 keeps only features that need a `/spec` or ADR first, and its notes.

## Issues

- [x] **Ingest: corroborate an envelope against the pane it came from** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) — `resolveSessionID`
  (`internal/server/ingest.go`) trusts an envelope's `musterSession` on bare map membership
  (`Manager.Exists`): no pane check, no `created_at`, no generation. `session.tmux_pane` has been
  labelled "envelope corroboration" since `0002_sessions.sql:24` and is compared nowhere, and
  `event.tmux_pane` is persisted and never read. Deferred from plan `session-lifecycle`, which
  closed the severe case a different way — ids are now monotonic
  (`kb:adr/lifecycle-session-ids-monotonic-never-reused`), so a stale pane can no longer bind to a
  *different* session that reused its id. The residual window is a straggler from before a resume,
  on the same row, which is benign. Worth its own plan because the e2e fixtures hardcode
  `musterSession: 1` (`web/e2e/helpers/payloads.ts:84-108`), so the blast radius is wide — and
  `plans/plain-terminal-session/test-specs.md:196` records this repo already being bitten once by a
  fixture that silently enveloped to session 1.

- [x] **`-on-exit=kill` does not kill shells, and the prompt does not say so** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) — `EndAll` and
  `Server.Shutdown` never touch `shellRegistry`, so after a "kill" shutdown every
  `muster-<n>-shell` is still on the socket, reaped only by the *next* daemon start's reconcile.
  If the user never restarts, they run indefinitely — including a nested `claude` firing unrouted
  hooks (`kb:adr/surfaces-shell-pane-carries-no-session-env`). The `ask` prompt says "N live
  sessions … kill them?" and does not mention the shells it will leave. Either kill them too or say
  so; `kb:adr/surfaces-shell-lifetime-until-exit-remove-or-reconcile` currently lists exit, Remove
  and reconcile — not shutdown — so changing it is a decision, not a bug fix. **Decided 2026-09-16
  (the developer): kill them too.** `kill` kills every shell alongside the sessions and the `ask` prompt
  counts them ("N live sessions and M shells"); `leave` leaves shells running as it does sessions
  (reconcile kills them at the next start regardless). The fixing plan carries a `proposed` ADR
  superseding the record above, adding shutdown-with-kill to the shell's lifetime list.

- [x] **Raw tmux stderr is echoed into HTTP error bodies** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) — `sessions.go`'s `end_failed` and
  `launch_failed` paths and `shells.go`'s `shell_spawn_failed` put `err.Error()` straight into the
  response the dashboard renders. Plan `session-lifecycle` removed the worst instance (a name
  collision no longer surfaces raw stderr), but the general pattern remains: tmux vocabulary
  reaching the user, and paths leaking into a browser.

- [x] **`TestIngestRouting_StragglerFromBeforeAClearNeverMovesTranscriptOrPlan` fails under
  `-race`, and flakes under load** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) — a fixed 2 s `require.Eventually` that cannot absorb either.
  Verified 2026-09-14: 3/3 failures under `-race` on untouched `main`, passes without it. Then
  observed again 2026-09-15 **without** `-race`, during a full `make check` on a loaded machine,
  passing on an immediate re-run of the package — so "`-race` only" was too narrow: the detector
  is just one way to push it past its own deadline. `make check` does not pass `-race`, so the
  gate sees this only as an occasional flake. Not a product bug and not caused by plan
  `session-lifecycle` (which touches neither ingest routing nor the reader path), but the next
  person to hit it will reasonably assume they broke something. Give it a deadline proportional
  to the work, or drive it off a signal instead of a timer.

- [x] **REQ-12 of `session-lifecycle` shipped on inspection** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) — the per-id shell lock,
  `ErrSessionExists` tolerance and bounded tmux contexts in `internal/server/shells.go` have no
  failing test behind them, and neither do `KillSession`'s still-there / check-failed branches or
  REQ-11's lock as used by Launch (D19 drives only Resume). Disclosed to review rather than
  implied as covered. If a deterministic test for any of them becomes cheap, add it.

- [x] **A context timeout reaches Go as an `ExitError`, not `context.DeadlineExceeded`** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) — found by
  review cycle 3 while checking whether `session-lifecycle`'s new bounded contexts opened a second
  door into the connection-failure collapse. `exec` surfaces a deadline kill as
  `*exec.ExitError("signal: killed")`, so a hung tmux killed at its deadline reads as a normal
  non-zero exit — i.e. as "gone". It is **not** a live defect today, and the reviewer traced every
  bounded call site to confirm that: `KillSession`'s verification runs on the same already-expired
  context and `exec` returns `ctx.Err()` before starting a process, the liveness poll's context is
  the unbounded daemon context, and `endLocked`'s post-kill check only runs after a kill that
  already succeeded. But that safety rests on two incidental facts. Give `KillSession`'s verify its
  own fresh context, or bound the liveness poll, and it becomes a real defect with no test in the
  way. Worth a guard or at least a comment at each of those two sites.

- [x] **Edge case 5 of `markdown-render-fixes` is unpinned** ✅ done 2026-09-16 (plan `general-cleanup`, via `/orchestrate`; approved review cycle 1) — "a `docChanged` for the previously
  open file arrives while a *different* file's open is in flight" cites `→ E10`, but E10 asserts a
  routed write for the **open** file and a window `focus` event; neither drives the else branch the
  case describes (`openPath` has already moved, so only dots refresh). Found by the retro's
  duplicate-criterion sweep, not by a failure — the behaviour may well be correct, it is just
  untested. Either add the assertion to `web/e2e/reader.spec.ts` or re-mark the case
  `→ untested: <reason>`.

- [x] **tmux: wrong-output** ([#26](https://github.com/Zalaras/muster/issues/26)) — fixed
  2026-09-15 by plan `session-lifecycle`. The reported error was a symptom: session ids were
  recyclable SQLite rowids that also served as the tmux session name *and* the ingest bearer
  credential `MUSTER_SESSION`, so an orphaned `muster-1` plus a freed id 1 wedged every launch
  permanently — and, worse and unreported, let a stale pane's hooks bind to a new session that
  reused its id. Ids are now monotonic and floored above the socket
  (`kb:adr/lifecycle-session-ids-monotonic-never-reused`); reconcile converges rows with tmux
  instead of the database (`kb:adr/lifecycle-reconcile-converges-with-the-socket`); kill is
  idempotent but verified (`kb:adr/actions-kill-is-idempotent`); actions serialise per session
  (`kb:adr/actions-serialized-per-session`). Proven at both levels: D3 at the daemon boundary
  and E1 through the real launch dialog, both authored red before the fix existed.

  The developer's original code-reading lead was correct on every point, and all three of
  their candidate fixes were considered: ids no longer reuse, the spawn retries at a higher id, and
  adopt-or-kill was deliberately **rejected** — it would have destroyed a running pane because
  the database forgot it. An orphan is made harmless instead, never killed.
<!-- kb: adr/surfaces-tmux-preflight-at-startup, adr/theme-two-layer-tokens-not-white-label, adr/drop-daemon-locates-original-never-stages, adr/focus-rail-click-focuses-terminal, adr/launch-permission-modes-offered-four-tabbed, adr/surfaces-scroll-speed-via-launch-env, adr/surfaces-scrollback-affordance-not-built, adr/shortcuts-option-command-family-off-reserved-chords, adr/rename-muster-owned-title-override-wins, adr/lifecycle-subagent-marked-events-not-stragglers, adr/rail-current-marker-means-shown-in-focus, adr/theme-contrast-floors-above-aa, adr/theme-type-scale-tokens-15px-root, adr/surfaces-shell-is-attach-target-not-session -->

- [x] **tmux dependency is unhandled at first launch** ([#2](https://github.com/Zalaras/muster/issues/2))
  — on a machine without tmux the first launch dies with the raw exec error
  (`spawning tmux session: tmux new-session: exec: "tmux": executable file not found in $PATH`).
  Either bundle tmux or preflight the dependency at startup and name the remedy
  (`brew install tmux`); the failure has to be legible before v1 either way. Same seam as
  #4 — one plan can close both.

- [x] **Install instructions are insufficient** ([#4](https://github.com/Zalaras/muster/issues/4))
  — the GitHub Release is the only distribution path (Homebrew deliberately deferred, see
  the CI item above), so `README.md` has to carry the whole story: separate Intel and Apple
  Silicon archives, where the binary belongs, and how to verify it runs. Pairs with #2.

- [x] **Contrast pass + design tokens** ([#3](https://github.com/Zalaras/muster/issues/3)) ✅ done 2026-09-02 (plan `new-ui-design-colors`, via `/orchestrate`, approved review cycle 1; lands with `/land new-ui-design-colors`, which closes #3)
  — some text fails on contrast, and the fix is structural rather than a one-off colour
  tweak: move `web/src/style.css` onto a token system with a standard light/dark pair and
  room for custom themes. Touches the design system (`docs/design/design-system.md`),
  so it wants a `/spec` pass before planning. Note the M5+ `.btn:disabled` affordance item
  is the same layer — if this lands first, fold that pass into it.
  **Spec written 2026-09-02** → `plans/new-ui-design-colors/spec.md` (three built-in themes:
  Instrument/Dark/Light, AA-everywhere contrast gate, Settings dialog + `theme` pref, daemon
  polls Claude's `~/.claude.json` theme key for the terminal ground; `.btn:disabled` pass
  folded in). Planned and built 2026-09-02.

- [x] **Dropping a file on a terminal pane navigates the browser** ([#8](https://github.com/Zalaras/muster/issues/8))
  — in a real terminal a dragged file inserts its path; in the dashboard Safari (and likely
  every other browser) opens the file, losing the dashboard. Nothing in `web/src/` handles
  `dragover`/`drop` outside the tile and rail reorder, so the browser default wins. The cheap
  half is worth doing alone: preventing the default on the pane stops the navigation. Matching
  terminal behaviour is the hard half — a drop yields a `File` blob and never a filesystem
  path (deliberately, for security), so the path must come from elsewhere: the `/api/browse`
  picker already in the tree, or a daemon-side staging write. Decide which before planning.
  **Done 2026-09-03** (plan `file-drop-fix`, approved review cycle 2, on `plan/file-drop-fix` —
  lands with `/land file-drop-fix`, which closes #8). Neither of the two options above: the daemon
  *locates the original file* — the page uploads the dropped bytes to `POST /api/sessions/{id}/locate`,
  the daemon asks Spotlight (`mdfind`, exact name + size) then walks the session directory, byte-compares
  candidates and returns the single identical path (`404 not_located` / `409 ambiguous` otherwise; never
  writes a copy). The page pastes it Terminal.app-escaped with a trailing space via xterm's paste and
  focuses the pane; a document-level guard swallows every foreign drag so nothing navigates; text-only
  drops paste verbatim; per-surface `role="status"` notices for every outcome. Follow-ups from the
  approved review (`plans/file-drop-fix/review.md`, cycle 2 Minors, none routed — agents tagged only
  with Minors are not spawned):
  - ~~`[web-impl]` The in-flight `Locating <name>…` notice auto-hides after 5 s while the request is
    still running — `showNotice` in `web/src/terminal/pane.ts` arms the 5 s timer for every non-null
    text; REQ-6 ties the hide to the failure text only. Arm the timer only for the failure branch.~~
    **Fixed 2026-09-06 (plan `v1-cleanup`, REQ-12/REQ-13)**: the show/clear/auto-hide logic is now one
    module (`web/src/terminal/notice.ts`) that both `terminal/pane.ts` and `render/dead.ts` delegate
    to, and only outcome notices arm the 5 s timer.
  - ~~`[daemon-impl]` `Locator.walkCap` and `Locator.spotlightTimeout` (`internal/locate/locate.go`) are
    set by `New()` and never read — the acting values are baked into `SpotlightFinder`/`WalkFinder`.
    Drop the fields, or have `Locate` use them.~~ **Fixed 2026-09-06 (plan `v1-cleanup`, REQ-7)**: the
    two fields are deleted; `DefaultWalkCap`/`DefaultSpotlightTimeout` stay where the finders consume
    them.
  - `[daemon-impl]` A nil `Locator` panics the handler (`internal/server/locate.go` dereferences
    `s.locator` unguarded while `Config.Locator`'s comment invites tests to leave it nil). A two-line
    guard returning `500 internal_error` turns the panic into a diagnosable error.

- [x] **Sidebar click doesn't move focus into the terminal** ([#11](https://github.com/Zalaras/muster/issues/11))
  — clicking a rail card should leave you able to type immediately; it used to select the
  session but leave keyboard focus on the card, so the pane needed a second click.
  **Done 2026-09-02** (plan `terminal-focus`, approved review cycle 1, on
  `plan/terminal-focus` — lands with `/land terminal-focus`, which closes #11). Web-only, no
  protocol or schema delta: `TerminalSurface` gained `focus()`, called once from the rail
  card's pointer-click callback after `render()`. Scope settled at planning: the rail
  pointer click only — ⌘1–9, Enter/Space on a card and the Tiles strip deliberately keep
  their behaviour, and a dead session's card leaves focus in place. Shares the `main.ts`
  seam with `shortcut-fixes` (#5 below) but touched neither `focusNth` nor the keydown
  listener; `shortcut-fixes` may now run.

- [x] **The launcher's "auto-accept" isn't auto mode** ([#12](https://github.com/Zalaras/muster/issues/12)) ✅ done 2026-09-03 (plan `fix-auto-mode-select`, via `/orchestrate`, approved review cycle 2; lands with `/land fix-auto-mode-select`, which closes #12). Shipped the second option: the "Start in" control is now `manual │ accept edits │ plan │ auto`, `auto` is requestable end-to-end, `bypassPermissions`/`dontAsk` stay unoffered pending §4.4.
  — picking it on a new session gives edit access, not auto. The wire is self-consistent
  (`web/index.html:130` sends `acceptEdits`; `BuildArgv` emits `--permission-mode
  acceptEdits`), but Claude Code separately reports a mode literally named `auto` — which is
  what the reporter's own snapshot shows once the session is running — and muster cannot
  request it: `bypassPermissions` appears nowhere in the tree. Decide the fix: rename the
  radio so it can't be read as Claude's `auto`, or add a fourth option that really asks for
  it. The second wants the guardrails the §4.4 permissions UI (M5+) implies.
  - [x] Follow-up (review Minor, `plans/fix-auto-mode-select/review.md` cycle 2 Minor 1, `[web-impl]`) — **Done 2026-09-06 (plan `v1-cleanup`)** (REQ-14):
    "Two comments on the new REQ-6 code describe a world the fix removed — `web/src/api.ts:52-57`
    and `web/src/render/launch.ts:99-103`. `api.ts` says '`setPermissionMode` is the only caller',
    but `selectedPermissionMode` is a second caller … `launch.ts` says the fallback handles
    '`null` coerced to the empty string by callers', but the same fix dropped both `?? "default"`
    coercions … Reword both to name both callers and to say the function takes `null` directly."

- [x] **No scrollback affordance on the terminal pane, and scrolling is slow** ([#13](https://github.com/Zalaras/muster/issues/13))
  ✅ done 2026-09-03 (direct fix, no pipeline — one const + two call sites + unit tests).
  Investigated in `spikes/S6-scroll-bandwidth.md`, which disproved **both** of the causes this
  entry previously asserted. Scrolling is now **5 lines per wheel notch** instead of ~1, via
  `CLAUDE_CODE_SCROLL_SPEED` (`internal/claudecode/launch.go`, merged into the launch *and*
  resume env by `LaunchEnv()`), measured 4.9 lines/notch end to end through a Muster-launched
  session. **The scrollbar half is won't-fix, not deferred**: Claude Code emits `ESC[?1049h`
  itself on a bare PTY with no tmux in the loop (S6 §1), so the alternate screen — and the
  absence of any buffer to scroll — is Claude Code's doing, not tmux's and not
  `pane.ts`'s `scrollback: 0`, which merely documents it. Raising `scrollback` changes
  nothing; neither would dropping tmux.
  Two claims in the old entry are now disproved and must not be reintroduced:
  **(a)** "a wheel gesture reaches tmux copy-mode instead" — it does not; with `mouse off`
  the wheel goes to Claude Code, which requests mouse tracking itself (S6 §1/§5).
  **(b)** "what's needed is a design pass on surfacing copy-mode from the browser" — copy-mode
  would open onto an **empty buffer**: with Claude Code in the alt screen, `capture-pane -S
  -2000` returns exactly the visible screen (30 of 30 lines, against 76 with the alt screen
  disabled — controlled A/B, S6 §2). That design pass would have shipped nothing.
  Two follow-ups are owed and are **not** covered by this fix. One is pre-v1:
  - [x] `make canary` must assert `CLAUDE_CODE_SCROLL_SPEED`. ✅ done 2026-09-10 in plan
    `canary-full-coverage`: the static tier asserts every `LaunchEnv()` key as a byte string in
    the installed bundle (rename/removal detection only; the effect stays measured in S6). Was:
    It is an unsupported interface
    (absent from `claude --help`, found by reading strings out of the binary), so an upstream
    rename degrades silently back to ~1 line/notch rather than failing. Measured on **2.1.259**
    while the pin is **2.1.246** — re-confirm against the pinned build (`docs/claude-code-pin.md`).
    *2026-09-09:* folded into the pre-v1 **canary coverage** item (Pre-v1 Cleanup) — do it there
    with the rest of the uncovered surface, not on its own.

  The other, **terminal bandwidth (`tmux -CC`)**, was moved to post-v1 on 2026-09-09 (the developer) —
  it is a separate plan of its own, not a loose end of this fix. See the M5+ entry.

- [x] **README's install command doesn't work on Apple Silicon** ([#7](https://github.com/Zalaras/muster/issues/7))
  ✅ done 2026-09-02 (direct fix, no pipeline — doc + Makefile only). The README's by-hand
  block is now **two full per-arch fences** (arm64 and amd64), each downloading into a fresh
  `mktemp -d` and extracting with `-C ~/.local/bin` — which kills the `--clobber` and the
  glob-plus-member failures by construction rather than by patching the symptoms — plus a
  prose note saying *why* the temp dir is load-bearing so a later edit can't undo it, and a
  latest-vs-pinned note (no tag = latest, which is *why* `--pattern` is mandatory there; a tag
  as first argument pins — both verified, `v0.3.0` fetched and ran as `musterd 0.3.0`) closing
  a gap in the old lead-in, which offered "a specific version" and then showed no way to ask
  for one. The
  shadowing half is answered with verification rather than a location change: "Confirm it
  worked" now runs `command -v musterd` **before** `-version` and explains that a mismatch
  means a stale copy earlier in `$PATH` is what `-version` just reported. Both commands were
  run end to end before being written down (arm64 and amd64, twice each, rc=0 — re-runnable
  without `--clobber`); `chmod +x` is *not* needed, the archived binary is already
  `-rwxr-xr-x`. Two extras found while verifying: `make install` had no shadow warning (added,
  same wording as the README), and — pre-existing, worse — its recipe chained with `;` and no
  `set -e`, so a failed `gh release download` still printed `installed …` and **exited 0**
  (measured: rc=0 on a broken-auth run; now `make: *** [install] Error 4`, rc=2).
  **Deliberately not done: the `curl | sh` installer the issue also asks for** — it waits on
  open-sourcing, which moved into Pre-v1 Cleanup on 2026-09-10; see the entry there (it was
  post-v1/M5+ until then). Was: the block at `README.md:76-79` failed three
  separate ways, all reproduced by the reporter:
  `tar -xzf musterd_*.tar.gz musterd` passes the glob *and* a member name, so tar sees five
  arguments (`tar: accepts at most 1 arg(s), received 5`); a second `gh release download`
  aborts (`musterd_0.2.1_darwin_arm64.tar.gz already exists (use --clobber to overwrite
  file...)`); and `~/.local/bin/musterd` loses to an existing `/usr/local/bin/musterd`
  earlier in `$PATH`, so an upgrade silently keeps running the old binary. The reporter's
  working four-line version is in the issue. Beyond patching those lines the issue asks for a
  real install path — the `curl | sh` script most non-brew tools ship — since Homebrew stays
  deferred. This is the ground #4 was ticked for: the text written to close #4 is the text
  that's broken.

- [x] **⌘N collides with the browser** ([#5](https://github.com/Zalaras/muster/issues/5))
  ✅ done 2026-09-04 (plan `shortcut-fixes`, via `/orchestrate`, approved review cycle 2;
  lands with `/land shortcut-fixes`, which closes #5).
  — the new-session shortcut is swallowed by Safari's own new-window binding. Muster
  shouldn't override browser defaults; rebind to something unclaimed and re-check the
  ⌘1–9 focus shortcuts for the same problem while in there.
  **Shipped**: ⌘N → **⌥⌘N**, ⌘1–9 → **⌥⌘1–9**, new **⌥⌘0** jump-to-neediest; bare ⌘N is no
  longer intercepted at all. Matching moved off `event.key` onto `event.code` in one pure
  module (`web/src/shortcuts.ts`) — `event.key` cannot express an ⌥-chord (⌥N is `"˜"`).
  Web-only, no protocol or schema delta. Chords settled by measurement — `spikes/S5-key-probe.md`, re-runnable probe
  at `spikes/key-probe.html`:
  - **⇧⌘N (the suggestion originally in this item and in #5) is reserved in *both* Safari
    and Chrome** — private/incognito window. It was never a fix; that is why the plan
    exists rather than a one-line rebind.
  - Settled table: ⌘N → **⌥⌘N**, ⌘1–9 → **⌥⌘1–9**, plus **⌥⌘0** jump-to-neediest, which
    also discharges the `cmd-n-ordering` dissent (order-sidebar follow-up 1 above). ⌘\ and
    ⌘↑ measured safe in both browsers and stay put.
  - Caveat to carry forward: Chrome does *not* reserve ⌘-digits, and Safari's ⌘1–9 rows
    went unmeasured — so there is no evidence ⌘1–9 was ever broken here. The rebind rests
    on ⌥⌘ being provably clear in both browsers, not on an observed failure.
  - The E2E suite cannot verify any of this: Playwright injects below the browser chrome
    (`web/e2e/views.spec.ts:110` pressed `Meta+1` green the whole time ⌘N was broken).

- [x] **No way to rename a session after it starts** ([#10](https://github.com/Zalaras/muster/issues/10)) ✅ done 2026-09-03 (plan `ui-text-and-focus`, via `/orchestrate`, approved review cycle 2; lands with `/land ui-text-and-focus`, which closes #10, #16, #18 and #19).
  — the reporter wants to click the title and edit it. Today `title` is set once from the
  launch form via `claude --name` and thereafter refreshed from the status line's session name
  whenever present (`docs/protocol.md` §5.3, M3 semantics); there is no rename route, and
  `POST /api/sessions` is the only place a title is accepted. So this is a protocol delta (a
  new endpoint) *plus* a precedence rule that delta must settle — a manually chosen name has to
  survive the next status-line post, which means a "manual title wins" flag on the session row,
  not just a write. Wants a `/spec` pass before planning.

- [x] **Clicking the already-active view segment discards an open rename** ✅ done 2026-09-03 (plan `claude-status-fixes`, via `/orchestrate`, approved review cycle 1; lands with `/land claude-status-fixes`, which closes #14, #15 and #20). Follow-up from
  `ui-text-and-focus` (review cycle 2 Minor 1, `plans/ui-text-and-focus/review.md`): the
  `mousedown` guard on `viewFocusBtn`/`viewTilesBtn` in `web/src/main.ts` calls
  `cancelOpenRenames()` unconditionally, so clicking **Focus** while already in Focus (or Tiles in
  Tiles) drops the typed text with zero PUTs, where REQ-14's blur-commit should apply — the
  gesture is not a view switch. Fix: guard each listener by the view it would select
  (`if (view !== "focus") cancelOpenRenames()` and the mirror), which also stops a right- or
  middle-click on the switcher from cancelling an edit. Add an E2E pin beside the four
  view-switch cancel tests in `web/e2e/rename.spec.ts`.

- [x] **E7 spec variable misnamed** — follow-up from `claude-status-fixes` (review cycle 1
  Minor 1, `plans/claude-status-fixes/review.md`): in `web/e2e/subagent-status.spec.ts`'s E7
  test "the variable holding `failed.stateSince` is named `lastActivityBefore` … compared
  against `resumed.stateSince` two lines later, and the comment beside it talks about
  `lastActivity`, so a maintainer reads the assertion as being about a field it never
  touches. Rename to `stateSinceBefore`." Cosmetic; fold into the next E2E touch. — **Done 2026-09-06 (plan `v1-cleanup`)** (REQ-16).

- [x] **Six E2E comments still name the pre-plan chords** — follow-up from `shortcut-fixes`
  (review cycle 1 Minor 1, `plans/shortcut-fixes/review.md`): "Six internal comments across
  the suite still name the pre-plan chords, after the same pass renamed comments in the five
  files it did touch. Each is a comment a maintainer reads while deciding what a test covers,
  and each now describes a binding that no longer exists" — `web/e2e/shell.spec.ts:28`
  (quotes the placeholder as `"No sessions yet — ⌘N to launch"`; the string is now `⌥⌘N`),
  `web/e2e/helpers/picker.ts:11`, `web/e2e/views.spec.ts:112`,
  `web/e2e/rail-order.spec.ts:582,584`, `web/e2e/terminal.spec.ts:407`. Wrong-but-inert —
  every assertion beside them is correct, which is why the suite is green. Note for the
  fixer: `rail-order.spec.ts:582-586` describes a *past* decision, so `⌥⌘1–9` is the right
  replacement there rather than a rewording. Cosmetic; fold into the next E2E touch. — **Done 2026-09-06 (plan `v1-cleanup`)**
  (REQ-17). The plan's cited line numbers were stale against the tree; the six sites were matched
  by content.

- [x] **A session reads Idle in the rail while it is still working** ([#14](https://github.com/Zalaras/muster/issues/14)) ✅ done 2026-09-03 (plan `claude-status-fixes`, via `/orchestrate`, approved review cycle 1; lands with `/land claude-status-fixes`, which closes #14, #15 and #20).
  — "Had this session go IDLE in the UI on the sidebar while it's still working and editing
  files". The issue's own snapshot corroborates it rather than just reporting it: `state idle
  since 2026-09-01T16:05:07Z` with events running to `16:07:08Z` and the last ten ending
  `PreToolUse, PostToolUse, status_line` — so tool activity arrived *after* the Idle and did
  not move the state back. Prime suspect is the Edge Case 2 straggler guard
  (`internal/session/machine.go:20`): `KindTurnActivity` returns early with no transition when
  the prompt id it carries has already been closed by a `Stop`, which makes genuine post-`Stop`
  work under that same prompt id indistinguishable from a late straggler. **Probed
  2026-09-03 (2.1.259, `spikes/FINDINGS.md` → "subagent / background-task probe"): root cause
  confirmed.** A background subagent's `PreToolUse`/`PostToolUse` carry the *parent turn's*
  `prompt_id` and arrive after that turn's `Stop`, so the guard drops them; they are
  distinguishable by `agent_id`/`agent_type` (present on every subagent tool hook, absent on
  main-agent ones), and `Stop.background_tasks` is non-empty while the work is outstanding.
  Resumption is already handled: each completion arrives as a `UserPromptSubmit` with a fresh
  `prompt_id` closed by its own `Stop`. Fix direction: let subagent-tagged tool hooks bypass
  the straggler guard (a flag/kind derived in `internal/claudecode`, never a parse elsewhere)
  and use `background_tasks` as the E2E oracle; do not hold "working" on `background_tasks`
  alone, since a backgrounded shell keeps it non-empty indefinitely. Ready to plan; independent
  of #15's attention fix, though one plan can carry both.

- [x] **Attention stays latched on "needs permission" after work resumes** ([#15](https://github.com/Zalaras/muster/issues/15), [#20](https://github.com/Zalaras/muster/issues/20)) ✅ done 2026-09-03 (plan `claude-status-fixes`, via `/orchestrate`, approved review cycle 1; lands with `/land claude-status-fixes`, which closes #14, #15 and #20).
  — "Doesn't need my permission it's currently thinking but UI says needs permissions".
  Confirmed in the tree, not just plausible: `internal/session/machine.go`'s `KindTurnActivity`
  branch latches `permission_mode` and sets the active state but never clears `sess.Attention`
  — only `KindTurnClosed`, `KindTurnFailed` and a re-bind (`machine.go:47,59,109`) do. The
  snapshot shows the consequence: `state working since 2026-09-01T16:28:57Z` alongside
  `attention permission since 2026-09-01T16:17:54Z`, eleven minutes stale, which violates
  §5.3's unconditional "attention iff needs_input" invariant that the same file's comment
  claims to hold. Clear attention on turn activity and add the unit test that would have caught
  it (`internal/session/machine_test.go` has no activity-after-permission case). Same seam
  as #14. Re-filed as #20 against musterd 0.5.0 — "I accepted the plan in auto mode but it now
  says needs your permission but it's running and thinking and no permission prompt is present",
  with `state working since 13:01:42Z` against `attention permission since 12:08:05Z`, a
  53-minute latch. Two things that adds: the cause is unchanged in the current tree
  (`machine.go:18` still returns from the `KindTurnActivity` branch without touching
  `sess.Attention`, while `:47`, `:59` and `:109` are the only clears), and the path in is
  plan-acceptance into auto mode — so the missing unit test should cover activity arriving
  after a permission latch *under a mode change*, not just under a steady mode. One fix closes
  both.

- [x] **The rail never shows which session the Focus pane is displaying** ([#16](https://github.com/Zalaras/muster/issues/16)) ✅ done 2026-09-03 (plan `ui-text-and-focus`, via `/orchestrate`, approved review cycle 2; lands with `/land ui-text-and-focus`, which closes #10, #16, #18 and #19).
  — "it should better show which session you have active in that nav". Measured: `focusedId` is
  `web/src/main.ts`-local (`main.ts:136`) and is never passed to `reconcileCards`
  (`web/src/render/sessions.ts:283`), so a card's only visual cue is CSS `:focus-within`
  (`web/src/style.css:523`) — transient DOM focus that disappears the moment you click into the
  terminal, which is the normal case. Wants a persistent selected-card treatment threaded from
  `focusedId` through the render pass, on the new design tokens; the same card renders in the
  Tiles strip, so decide whether the marker means "focused in Focus view" or "live in the
  current view". A design-system §3 question — state colours are already spoken for.

- [x] **Dark themes still read too dim after the contrast pass** ([#18](https://github.com/Zalaras/muster/issues/18)) ✅ done 2026-09-03 (plan `ui-text-and-focus`, via `/orchestrate`, approved review cycle 2; lands with `/land ui-text-and-focus`, which closes #10, #16, #18 and #19).
  — "in the darker themes (not light) the text needs to be lighter it's still a little hard to
  see". Filed against musterd 0.5.0, i.e. *after* `new-ui-design-colors` shipped its
  AA-everywhere gate, so this is a follow-up on the landed token system and not a re-file of
  #3: the gate passes while the result still reads dim, which points at the muted/secondary
  foreground tokens sitting *at* the AA floor rather than above it. Re-check the Instrument and
  Dark ramps against a target above AA for body text (AAA where it's cheap) and record which
  tokens moved. Pairs with #19 — one pass over `style.css` can close both.

- [x] **No type scale — text is too small on a large screen** ([#19](https://github.com/Zalaras/muster/issues/19)) ✅ done 2026-09-03 (plan `ui-text-and-focus`, via `/orchestrate`, approved review cycle 2; lands with `/land ui-text-and-focus`, which closes #10, #16, #18 and #19).
  — "It's a little small on a large screen. How are we doing text size?" Badly, is the honest
  answer: `web/src/style.css` carries ~40 hardcoded `font-size` literals between 10px and 16px
  (`10.5px`, `11.5px`, `12.5px` among them) and no `--fs-*` tokens at all, so unlike colour
  after #3 there is nothing to turn. The structural fix mirrors that colour work — a named type
  scale in tokens — and then one decision: does the user get a size control (a `prefs` scale
  factor alongside `theme`, which the Settings dialog already has a home for), or do we simply
  move the ramp up. Pairs with #18.

- [x] **Offer a plain shell session, not only a Claude Code one** ([#21](https://github.com/Zalaras/muster/issues/21))
  — "I find myself sometimes swapping to terminal to run git commands or something I don't
  want to use ! with claude. I think we should offer a 'plain' terminal session. So select a
  file and it will start with that as the pwd." A session kind that runs the user's shell in a
  chosen working directory instead of `claude`. Net-new scope, not a defect: SPEC.md has no
  non-Claude session type, and `internal/server/sessions.go:152,222` is the only launch path —
  both calls go through `claudecode.BuildArgv`, so the kind has to branch there. The harder half
  is state: every signal muster has arrives from Claude Code's hooks and status line, so a plain
  session has no state machine, no attention, no context gauge and no model, and the rail card,
  the launcher and the ⌘1–9 shortcut/focus behaviour each need a defined shape for a session
  that is only alive or ended. The tmux/PTY layer and the terminal pane already carry it
  unchanged. Decide the card shape and whether a plain session is addressable by the shortcuts
  before implementing.

  **Specced 2026-09-05** — `plans/plain-terminal-session/spec.md`. The session-kind framing
  above was weighed and **deferred**: the first pass is a shell *tabbed to an existing Claude
  session*, in that session's directory, with no session row, no rail card and nothing in
  SQLite. One toggle control in the tile header and the Focus pane swaps the surface body;
  the shell outlives the Claude session and dies on Remove. The full session kind, a global
  untethered terminal and restore-across-restart moved to the M5+ terminal follow-up below.
  **Shipped 2026-09-05** via `/orchestrate plain-terminal-session` (branch
  `plan/plain-terminal-session`): the tabbed shell as specced, with the tile control in the
  footer rather than the header (measured — see the plan's Implementation Notes) and a
  `--shell-pip` token instead of teal (`plans/plain-terminal-session/decisions/shell-pip-hue/`).
  Footer overflow measured 0 at both 1152px and 1024px in the shipped build, so the plan's
  documented 6px 1024px floor is pessimistic. The richer shape stays in M5+ below.
  Follow-ups from the review (`plans/plain-terminal-session/review.md` cycle 2, both Minor,
  left open at an approved review; **both fixed 2026-09-06 (plan `v1-cleanup`, REQ-5 and REQ-18)**):
  (1) `[daemon-impl]`: `shellRegistry.spawned`
  (`internal/server/shells.go`) is write-only state — written in `Ensure`, deleted in `Kill`,
  read nowhere; `PaneExists` is the source of truth and `mu` makes `Ensure` safe, so the map
  can be deleted with `Ensure`/`Kill` behaving identically. (2) `[e2e-specs]`: the "DEAD tile
  with its directory removed" test in `web/e2e/plain-shell.spec.ts` leaks its scratch
  directory if an assertion throws before its mid-test `dirA.cleanup()`; the Focus variant
  above it uses a `cleaned` guard plus `if (!cleaned) await cleanup()` in `finally` — use
  the same shape.

- [x] **Jumping file explorer arrow** ([#24](https://github.com/Zalaras/muster/issues/24))
  — when minimizing the file explorer, the arrow jumps to next to the path instead of staying
  on the right; jarring, and the arrow is lost. ✅ done 2026-09-14 (plan `markdown-render-fixes`,
  via `/orchestrate`; approved review cycle 2). One never-hidden nav toggle, last in the docbar
  and holding the bar's only auto margin, replaced the two-position arrow pair
  (kb:adr/reader-nav-toggle-is-one-fixed-button); measured right edge identical open and
  collapsed.

- [x] **No loading state for markdown files** ([#25](https://github.com/Zalaras/muster/issues/25))
  — slight delay loading a markdown file with no loading state; wants a loading spinner or
  similar. ✅ done 2026-09-14 (plan `markdown-render-fixes`, via `/orchestrate`; approved review
  cycle 2). A user-initiated open moves the bar synchronously, greys the reading area out
  (`aria-busy`) and names the file on the status line, with a `loading…` body placeholder while
  nothing has rendered and a `loading…` tree row while the listing is in flight; re-fetches of the
  open file stay silent (kb:adr/reader-loading-cue-never-clears-a-rendered-body).

- [x] **Canary coverage for the 2026-09-23 probe facts** ✅ done 2026-09-23 (a plan and a commit, no `/orchestrate`: test-only) — the six facts the probe recorded all
  carry `guard: none`: kb:fact/hook-await-per-event, kb:fact/interrupt-emits-no-turn-end,
  kb:fact/stopfailure-error-by-status, kb:fact/subagent-hooks-during-permission-wait,
  kb:fact/tool-failure-hook-events and kb:fact/status-line-around-failed-turns. Guard at least
  the interrupt fact and the `PostToolUse`-not-awaited ordering, the two most likely to change
  Muster's behaviour on a bump. The fail-proxy's new `-message`/`-header` flags and
  `CLAUDE_CODE_MAX_RETRIES=0` make the `StopFailure` mapping a cheap zero-token run.
  Landed as canary runs G–J: an Esc interrupt mid-tool, a parallel `Read` batch whose
  `PostToolUse` replies the capture server holds 1.5 s, an eight-row zero-token `StopFailure`
  sweep and an all-failing interactive session, both against an in-test fail server
  (`test/rig/failapi`). Five of the six facts now carry a guard. kb:fact/subagent-hooks-during-permission-wait
  stays a named residual in `docs/claude-code-versions.md`: it needs a subagent plus an
  unanswered permission prompt. Two forced green runs on 2.1.280, 6 haiku turns each.

- [x] **Usage gauge is a little squashed on small 14" screen** ([#52](https://github.com/Zalaras/muster/issues/52)) ✅ done 2026-09-23 (small fix, no plan) — the masthead usage gauge
  cramps at a 14" laptop width (filed from Focus view, 2x2, one session). No screenshot; reproduce
  at the laptop's viewport width with the model-window selector showing before planning. Scope
  is the masthead's layout at that width, not UI scaling
  (`kb:adr/nongoal-ui-scaling-delegated-to-browser-zoom`).
  Reproduced at 1512px: the masthead's content measures about 1780px, so each gauge's reset
  suffix wrapped onto three lines and the row grew from 46px to 63px. Fixed by never wrapping
  masthead text, narrowing the bars to 40px and tightening the gaps below 1840px, and truncating the model
  name with a hover title (kb:adr/usage-masthead-narrow-width-shrinks-bars-truncates-model).

- [x] **Mainhead actions pushed off-screen by an unbreakable title** — a long session title
  with no break opportunity never ellipsises, so End, Resume and Remove are pushed past the
  viewport. Expected: the title truncates with an ellipsis and the actions stay in view. From
  `plans/resume-and-dangerously-allow/`.
  ✅ done 2026-09-29 (follow-up to plan `resume-and-dangerously-allow`): the mainhead title ellipsises, giving up width before the meta line, and End, Resume and Remove stay in view.

- [x] **The pending-resume hold does not survive a daemon restart** — after musterd restarts, a
  resumed row that has not yet bound no longer holds its Claude session, so the Resume list
  offers that session again and a second resume of it starts. Expected: the row keeps holding
  the session across a restart until it binds or ends. From `plans/resume-and-dangerously-allow/`.
  ✅ done 2026-09-29 (follow-up to plan `resume-and-dangerously-allow`): the hold is stored with the session row and cleared when it binds or ends (kb:adr/launch-resume-pending-hold-persisted).

- [x] **Text cut off in the file outliner** ([#67](https://github.com/Zalaras/muster/issues/67)) — in the
  docs reader, long text in the file nav/outline runs off screen. It should stay inside the
  panel.
  ✅ done 2026-09-30 (direct fix on `main`, no pipeline): file and folder names in the nav truncate
  with an ellipsis and show their path on hover, folder counts and changed dots stay in view, and
  outline headings and the files header's directory path wrap inside the panel.

- [x] **Rename End to Stop** ([#75](https://github.com/Zalaras/muster/issues/75)) — End is easily
  mistaken for removing the session. The action that stops Claude should read Stop.
  ✅ done 2026-10-05 (direct fix on `main`, no pipeline): the mainhead and tile-footer button and
  the confirm dialog read Stop; the endpoint and the `ended` state keep their names.

- [x] **Dragging a file does not enable focus** ([#36](https://github.com/Zalaras/muster/issues/36)) — dropping a file on a Claude session does
  not snap focus back to that terminal.
  ✅ closed 2026-10-05, not a bug (no change): Terminal.app behaves the same — after a drop from
  Finder, Finder stays the active app until the terminal is clicked. The drop already moves DOM
  focus into the session's terminal, so one click on the browser window is all it takes.

### Together — a launch request in flight

Filed 2026-09-26 by the developer from `plans/maintainability-regressions/proposed-backlog.md`.

- [x] **Launch can be pressed again while a launch is in flight** ✅ done 2026-10-06 (plan `launch-inflight-guard`, via `/fix`) — during the ~1 s pre-check a
  second press sends a second launch. Launch should stay disabled until the first one answers.
  From `plans/maintainability-regressions/`.

### Together — launching a session (#81, #68)

- [x] **Add effort to launch options** ([#68](https://github.com/Zalaras/muster/issues/68)) ✅ done 2026-10-15 (plan `effort`, via `/orchestrate`; all three review parts approved in cycle 2) — the
  launch dialog should offer an effort level, and wherever the model shows, its effort should
  follow in brackets — kept current when the effort changes, as the model is, and right on
  resumed sessions.

### On their own

- [x] **Hover for cache takes too long to show** ([#99](https://github.com/Zalaras/muster/issues/99)) ✅ done 2026-10-16 (plan `cache-hover`, via `/fix`) — The
  hover that shows cache information takes too long to appear. Expected: The cache hover should
  appear much more quickly.
  Filed 2026-10-16 from musterd 0.22.2 / Claude Code 2.1.293, focus view, session working.
  Labels: bug, rail, perf, ux.

- [x] **Missing underline from mock ups for GitHub cache expiring soon** ([#92](https://github.com/Zalaras/muster/issues/92)) ✅ done 2026-10-15 (plan `cache-timing`, via `/fix`) —
  a rail card's cache-warmth timer read "expiring" (under 5 minutes) and still read the same more
  than 30 minutes later, and the dotted underline the mockups show for the last stretch of the
  cache lifetime never appeared. The timer should track the real cache lifetime, and the underline
  should appear in its last 15% as the `rail-card-organise` mockups show.

- [x] **Renaming in Muster does not rename Claude session** ([#71](https://github.com/Zalaras/muster/issues/71)) ✅ done 2026-10-15 (plan `rename-claude-session`, via `/fix`) —
  renaming a session in Muster leaves Claude Code's own session name unchanged. A rename should
  reach both.

- [x] **File explorer for docs resets expanded on tab swap** ✅ done 2026-10-12 (plan `reader-expanded-persists`, via `/fix`) ([#82](https://github.com/Zalaras/muster/issues/82)) — the
  docs reader's file explorer collapses its expanded folders when the developer switches to
  another session, or from Docs to the Claude or Shell tab and back. It should keep what was
  expanded.

- [x] **Tool hooks surface `hook error` after a daemon update** ([#54](https://github.com/Zalaras/muster/issues/54)) — seen
  again 2026-09-30 after plan `maintainability-regressions` closed it: `PreToolUse`/`PostToolUse`
  report "Failed with non-blocking status code: No stderr output", seemingly only on the first
  message of the first new session after musterd updates (not yet confirmed). No Muster hook
  should ever report an error.
  ✅ closed 2026-10-15 (no change): the developer has not seen it since the 2026-09-30 sighting;
  the issue was already closed by plan `maintainability-regressions` on 2026-09-26.

### Together — masthead indicators (#79, #80, #85) ✅ done 2026-10-12 (plan `masthead-indicators`, via `/orchestrate`; all three review parts approved in cycle 2)

- [x] **Change deamon connection strong to icon** ([#79](https://github.com/Zalaras/muster/issues/79)) — the
  masthead's daemon-connection text should become an icon: red when not connected, green when
  connected, yellow while musterd restarts or updates, with the details on hover.
  ✅ done 2026-10-12 (plan `masthead-indicators`): the connection text is a 6px dot on dedicated `--health-*` tokens — green connected, yellow while connecting or during the dashboard's own update restart, red once lost — with the state word kept for screen readers and the detail on hover (kb:adr/connection-health-dot).

- [x] **Add reset time to bar** ([#80](https://github.com/Zalaras/muster/issues/80)) — the masthead usage
  gauges should show when each window resets.
  ✅ done 2026-10-12 (plan `masthead-indicators`): every usage bar shows its reset as `(HH:MM)` today or `(HH:MM Ddd)` otherwise, with the full date on hover (kb:adr/usage-reset-time-bracketed).

- [x] **Remove the model from the top bar** ([#85](https://github.com/Zalaras/muster/issues/85)) — the
  masthead shows a model that seems to be only the latest session's launch model and never
  changes. The masthead should not show a model.
  ✅ done 2026-10-12 (plan `masthead-indicators`): the masthead model readout and the wire `usage.model` field are gone; usage history still records the model (kb:adr/usage-masthead-shows-no-model).

### Together — Focus view header (#73, #83) ✅ done 2026-10-13 (plan `title-crop-stop-resume-button`, via `/orchestrate`; all three review parts approved in cycle 2)

- [x] **Title squashed for no reason** ([#73](https://github.com/Zalaras/muster/issues/73)) — in the
  Focus view header the repo/branch line (`work / main`) wraps onto two lines though the header
  has plenty of room. It should stay on one line while there is room.

- [x] **Resume/Stop should be interchangeable** ([#83](https://github.com/Zalaras/muster/issues/83)) — the
  header's Stop and Resume should be one button that swaps between the two, rather than a
  greyed-out one taking space, without the layout shifting when Stop is clicked.
  ✅ done 2026-10-13 (plan `title-crop-stop-resume-button`): one Stop/Resume button in the same box under both labels; the ended age sits under the model in a reserved slot, so nothing moves at any width (kb:adr/actions-mainhead-one-stop-resume-button).

### Together — `MUSTER_SESSION` from the surrounding environment ✅ done 2026-10-13 (plan `tmux-server-env-leak`, via `/fix`)

Filed 2026-10-12 by the developer from `plans/reader-expanded-persists/proposed-backlog.md`.

- [x] **`make test` fails inside a Muster session** — run from a Claude session Muster launched,
  `TestShellRegistry_EnsurePaneEnvironmentNeverCarriesMusterSession` and
  `TestShellRegistry_RespawnsAfterExternalKillWithNoMusterSession` (`internal/server`) fail with
  `MUSTER_SESSION=[9]` where they expect `MUSTER_SESSION=[]`; with it unset they pass. They
  should pass whatever environment they run in.
  ✅ done 2026-10-13 (plan `tmux-server-env-leak`): the tests were right — the per-test tmux server inherited the variable from the test process; the daemon's tmux client now strips it, so they pass from any shell.

- [x] **Shell panes may inherit `MUSTER_SESSION` from the daemon's environment** — a `musterd`
  started from a terminal that already carries `MUSTER_SESSION` (a Claude session Muster
  launched) may hand it on to the shell panes it creates; not yet measured against a running
  daemon. A shell pane should never see `MUSTER_SESSION`, whatever environment the daemon was
  started in.
  ✅ done 2026-10-13 (plan `tmux-server-env-leak`): measured — a tmux server's global environment comes from the client that starts it and every pane inherits it, so a daemon started inside a managed pane did hand it on; `tmux.Client` now runs every tmux command without `MUSTER_SESSION`.

### Together — focus lands where the developer expects (#69, #76) ✅ done 2026-10-14 (plan `focus-lands`, via `/fix`)

- [x] **Focus click bug** ([#69](https://github.com/Zalaras/muster/issues/69)) — after typing in a
  session's terminal, clicking a rail card takes two clicks; sometimes also when only switching
  between rail cards. One click should always select a card, whatever holds focus.
  ✅ done 2026-10-14 (plan `focus-lands`): a render pass no longer rebuilds the card's context row, whose replacement under a press made Chrome drop the click; the row updates in place, as the tile header's does.

- [x] **Loss of focus swapping between tabs** ([#76](https://github.com/Zalaras/muster/issues/76)) — switching
  a session between its Claude, Shell and Docs tabs leaves keyboard focus dangling in the UI. The
  tab switched to should take focus.
  ✅ done 2026-10-14 (plan `focus-lands`): a surface switch from the Focus header or a tile footer moves keyboard focus into the terminal, or the reader's body for docs.

- [x] **Switching a session to its shell leaves keyboard focus on the `shell` button** — typing
  goes nowhere until the terminal is clicked. Same on `main` before the cleanup. From
  `plans/maintainability-cleanup/`.
  ✅ done 2026-10-14 (plan `focus-lands`): the same fix as the tab entry above — focus moves into the shell terminal once it is up.

- [x] **Keyboard focus drops to the page body after Check now** — pressing Check now by
  keyboard loses focus; it should stay on the button. From `plans/settings-update-failures/`.
  ✅ done 2026-10-14 (plan `focus-lands`): Check now stays focusable while its check runs (unavailable by `aria-disabled`), so focus stays on it.

### Together — the gate outside the developer's checkout

- [x] **Add a search bar for the markdown document** ([#94](https://github.com/Zalaras/muster/issues/94)) — The
  browser's built-in search over a markdown document also matches titles and other unwanted page
  items, so results are cluttered. Expected: The markdown document view should offer its own search
  bar that searches only the document content.
  Filed 2026-10-15 from musterd 0.21.1 / Claude Code 2.1.300, focus view, session started.
  Labels: enhancement, documents, ux.
  ✅ done 2026-10-17 (plan `docs-search-bar`, via `/orchestrate`; all three review parts approved in cycle 4 after the developer granted one more)

## Post v1
<!-- kb: adr/connection-installed-claude-classified-never-refused, adr/issue-disabled-button-affordance-deferred -->

- [x] **`views.spec.ts` E7 is load-flaky (1 failure in 5 full-suite runs, 2026-09-07)** — observed
  during plan `v1-cleanup`'s final gate sweep: "Cmd+\ toggles the view and Opt+Cmd+1 focuses the
  top-priority session regardless of launch order (E7)" failed with
  `expect(locator('[aria-label="Terminal: prio-a"]')).toBeVisible()` timing out at the full 15 s
  after `page.keyboard.press("Alt+Meta+Digit1")` — element never appeared, so the chord did not
  take effect. **Not caused by that plan**: its only change to the file is one comment character
  (`⌘1`→`⌥⌘1`), and it touches neither `web/src/shortcuts.ts` nor `web/src/main.ts`, so the whole
  ⌥⌘1/`focusNth` path is unchanged. Measured: 8/8 green running `views.spec.ts` alone, 4/5 green
  in full-suite runs — it only misses under cross-file load, the same family as the
  `theme.spec.ts:83` baseline flake in `docs/design/test-strategy.md`.
  **Mechanism found 2026-09-07** (plan `post-worktree-spike-issues`, REQ-6; read from source in
  `plans/post-worktree-spike-issues/validation.md`): the hypothesis first recorded here — "the
  keypress landing before the keydown listener is attached" — is **wrong**, and was not
  implemented against. `focusNth` (`web/src/main.ts:465`) reads `orderRail(store.values(),
  railSort)`, and `requestRailSort` (line 395) changes `railSort` only on the resulting `prefs`
  broadcast (INV-6), never optimistically. The test synchronised on
  `expect(page.locator("#rail-sort")).toHaveValue("attention")` — the `<select>`'s own DOM value,
  which flips on `selectOption` regardless of the round trip — so ⌥⌘1 could index into the still-
  manual order and focus `prio-b`. The fix waits on the rail's own DOM order (`railOrderIds`)
  instead. `main.ts`'s broadcast-only `railSort` is correct and was not made optimistic.
  Fixed by REQ-6: E7 now waits on the rail's own DOM order (`railOrderIds`) before ⌥⌘1, not on
  `#rail-sort`'s `<select>` value. 5/5 green (E2). — **Done 2026-09-07 (plan `post-worktree-spike-issues`, via `/orchestrate`, approved review cycle 2)**

- [x] **`internal/server` test-helper hygiene** — three Minors left open at plan `v1-cleanup`'s
  approved review (`plans/v1-cleanup/review.md` cycle 1, all `[daemon-tests]`; an agent tagged
  only with Minors is not re-spawned). All cosmetic, all in one file pair:
  - "`internal/server/terminal_test.go:32` — `newTerminalTestServer`'s doc comment says
    'Everything else in this file uses `newFakeTerminalTestServer`', but no such constructor
    exists; it is `newFakeTmuxTestServer` (`fakes_test.go`). A maintainer grepping the named
    symbol finds nothing. One-word fix."
  - "`internal/server/terminal_test.go:51-54` — `launchRealSession`'s doc comment still promises
    'a real Muster session row **and a real backing tmux session running argv**'. That is now
    false for its eighteen fakes-server callers in `plainshell_test.go` … This is precisely the
    trap D3 exists to guard against — a helper whose name and comment both say 'real' while doing
    nothing real — so it is worth a sentence saying the realness follows the server it is handed."
  - "`internal/server/fakes_test.go` — `containsExit` hand-rolls a substring scan that
    `bytes.Contains(p, []byte("exit"))` does in one line, with no behavioural difference. Delete
    the helper and inline the stdlib call."

  **Done 2026-09-09** (direct fix, no pipeline — CLAUDE.md's trivial-fix carve-out; all three are
  test-file comments plus one helper deletion, no assertion changed). Two of the three quoted
  findings were understated and the fix went past what they asked for:
  - The first is **not** a one-word fix. Renaming the symbol is right, but the sentence carrying
    it — "Everything else in this file uses …" — is false in the opposite direction: measured,
    `terminal_test.go` uses the real constructor **12** times and the fake **4**. The quantifier
    was dropped for the actual selection criterion (call shape/counts/error propagation → fake),
    so the comment can't go stale again when a test is added.
  - The second's counts are wrong: **not** "eighteen fakes-server callers in `plainshell_test.go`".
    Walking each call site against the constructor above it gives **9 fake / 8 real** in
    `plainshell_test.go` and **2 fake / 14 real** in `terminal_test.go` — eleven package-wide, and
    `plainshell_test.go` is a genuine mix, not a fakes-only file. Don't re-cite the 18. The comment
    now says the realness follows the server and the *name* applies to the session row; the helper
    was deliberately **not** renamed (33 call sites, no behavioural gain).
  - The third was accurate as written; `containsExit` is gone, `bytes.Contains` inlined.

- [x] **Version-pin warning is developer-facing** ([#6](https://github.com/Zalaras/muster/issues/6))
  — "drift from pinned 2.1.246" means nothing to someone who didn't set the pin. It should
  read as a support warning (this Claude Code version isn't verified yet; things past the
  pin may misbehave): a warning icon with a hover explanation and a dismiss. Post-v1 — the
  drift banner is correct today, just written for the person who wrote it.
  *2026-09-07:* the wording depends on the pre-v1 **"Version the Claude Code interface"** item
  (Pre-v1 Cleanup) — a declared supported range is what the warning would state; fix it there or
  right after. **Done 2026-09-10 (plan `version-claude-interface`)**: the readout says
  `claude <installed>` plus a ⚠ glyph whose hover text is "This Claude Code version has not been
  tested with Muster" (`above`) or "… — please update Claude Code" (`below`); no dismiss (dropped
  in the spec interview — the icon + hover text is the whole UI).

- [x] **App-wide `.btn:disabled` affordance pass** ✅ done 2026-09-02 (shipped inside plan `new-ui-design-colors`, REQ-8) — no disabled button anywhere in Muster had
  a visual disabled state (issue-capture review cycle 1, Minor 5: `#issue-submit-button`
  measured pixel-identical enabled vs disabled — `opacity: 1`, full amber, `cursor: pointer`;
  End/Resume/Remove in the masthead, tiles and dead surface share the gap). Settled Option B
  (user decision, `plans/issue-capture/decisions/disabled-button-affordance/decision.md`):
  ship issue-capture as-is, then do one app-wide disabled-state token pass in `style.css`.
  Cite: `plans/issue-capture/review.md`. **Folded into plan `new-ui-design-colors`
  (spec 2026-09-02, #3 above)** — do not plan separately.

- [x] **Drop the `lodash-es` override once mermaid stops needing it** — `web/package.json`
  carries `"overrides": { "lodash-es": "4.18.1" }`, added 2026-09-21 to clear Dependabot alerts 21
  (prototype pollution) and 22 (code injection). It exists because `mermaid@12.0.0` pins
  `chevrotain` at `~11.1.2` and every chevrotain 11.x pins `lodash-es` at exactly `4.17.23`,
  so neither `npm update` nor `npm audit fix` can move it — chevrotain only drops the
  dependency in 13.x, outside mermaid's range. After any mermaid bump, check
  `npm ls lodash-es`: once nothing pins it below the patched line, delete the block. Left in
  place it silently holds `lodash-es` back and nothing will warn. Done 2026-10-06 (93bc6ec9 dropped the block); confirmed 2026-11-20 that `npm ls lodash-es` resolves 4.18.1 with no override.

## Open questions carried forward
<!-- kb: adr/usage-no-source-interface, adr/launch-settings-local-json-not-settings-json, fact/resume-keeps-session-identity, fact/stopfailure-replaces-stop, fact/refresh-interval-seconds, fact/command-hooks-inherit-pane-env, fact/clear-mints-new-session-id, fact/local-settings-honoured, fact/hook-await-per-event, fact/subagent-hooks-during-permission-wait, fact/stopfailure-error-by-status, fact/interrupt-emits-no-turn-end, fact/tool-failure-hook-events, fact/status-line-around-failed-turns -->

- [x] **`--resume` never exercised** — settled (H2 probe 2026-08-16): `SessionStart` fires
      with `source: "resume"` and the **same** `session_id`/`transcript_path`, so reconcile
      can re-bind deterministically. (Interactive resume / different-cwd not exercised.)

- [x] **`Stop` alongside `StopFailure`?** Settled (H2 probe 2026-08-16): replaced, never both.

- [x] **`refreshInterval` unit** — settled 2026-08-25 (quoting probe, 2.1.245): **seconds,
      and honoured while idle** — `refreshInterval: 5` posted every 5.00 s through 60 s of
      idle. Relevant to the M5+ staleness follow-up: setting it is enough to keep the
      masthead bars ticking; the usage dedup absorbs the repeats.

- [x] **Usage-source interface shape** (SPEC §9.6) — settled 2026-08-23 (m3-gauges
      planning): a neutral `Sample` type + one aggregator in `internal/usage`; no Go
      interface type until a second source exists. Protocol-side seam was already
      settled 2026-08-20 (`usage.source` field, `docs/protocol.md` §5.4).

- [x] **Hook command wrappers and the pane environment** — settled (probe 2026-08-20,
      against 2.1.237): the `SessionStart` wrapper and status-line script see both
      `$TMUX_PANE` and `tmux new-window -e`-injected vars, headless and interactive.
      Protocol §4.2's envelope binding is measured, not assumed.

- [x] **`SessionStart.source` on `/clear`** — settled (probe 2026-08-20): it's
      `source: "clear"` with a new `session_id`, preceded by `SessionEnd` with
      `reason: "clear"` for the old id. A `reason:"clear"` SessionEnd is NOT a death hint.

- [x] **Where Muster writes its per-directory Claude Code config** — settled (probe
      2026-08-20): `.claude/settings.local.json` alone honors `hooks`, `statusLine` and
      `allowedHttpHookUrls`, and Claude Code gitignores it — so M1 writes the local file
      and the ingest token never lands in committable config.

- [x] **Hook ordering under heavy concurrency** — settled (interface probe 2026-09-23,
      2.1.280, production command-hook transport): `SessionStart`, `UserPromptSubmit`,
      `PreToolUse` (per tool), `PostToolBatch` and `Stop` are awaited; `PostToolUse` does not
      hold the next tool, so across a batch the next `PreToolUse` can arrive first (7 of 8
      with 1 s hooks); `StopFailure` is fire-and-forget. Within one tool `Pre` always precedes
      `Post`. The ordering guards absorb every inversion seen; the race that *does* mis-state
      a session is a background subagent's activity during a permission wait
      (kb:fact/hook-await-per-event, kb:fact/subagent-hooks-during-permission-wait).

- [x] **`StopFailure` error taxonomy** — settled (same probe): the enum is 13 values on
      2.1.280, 9 induced with a per-status mapping; 529 maps to `server_error` and
      `overloaded` is never produced. Does `StopFailure` cover every turn end? No — an Esc
      interrupt emits no hook at all and no `idle_prompt` follows
      (kb:fact/stopfailure-error-by-status, kb:fact/interrupt-emits-no-turn-end,
      kb:fact/tool-failure-hook-events).

- [x] **Status-line behaviour on failure paths** — settled (same probe): an interactive
      session whose calls all fail still posts at startup and once per failed turn, with null
      context and cost 0; `rate_limits` appears only if an (error) response carries the
      unified headers. No usable context data (kb:fact/status-line-around-failed-turns).

## Together — the shell tab (#31, #33, #45) ✅ done 2026-09-22 (plan `terminal-fixes-cleanup`, via `/orchestrate`; approved review cycle 3)

- [x] **Blue dot on shell is distracting** ([#31](https://github.com/Zalaras/muster/issues/31)) — the shell tab's blue dot reads as "needs your
  attention" when it only means the shell has started; that probably needs no indicator at all.

- [x] **Shell doesn't allow opt-arrow** ([#33](https://github.com/Zalaras/muster/issues/33)) — Option-Arrow word-skip emits "3D" instead of
  navigating. Shortcuts native to the CLI should survive into the shell.

- [x] **No scrollbar on the shell** ([#45](https://github.com/Zalaras/muster/issues/45)) — mouse-wheel scrolling cycles through the previous
  commands instead of scrolling the buffer.

  Shipped: the pip and its colour token are gone, replaced by a monochrome spinner while the
  shell runs foreground work and a tick when it finishes (#31); Option+Arrow and Cmd+Arrow are
  translated to their readline equivalents on a shell surface only (#33); and the wheel scrolls
  the pane's real tmux history through a `scroll` control frame the daemon turns into copy-mode
  commands, with tmux mouse mode left off so drag-to-select still works (#45).

## Together — rail cards (#30, #34, #38, #42) ✅ done 2026-09-22 (plan `rail-card-improvements`, via `/orchestrate`; approved review cycle 2)
<!-- kb: adr/launch-new-session-button-in-masthead, adr/rail-unread-marker-neutral-dot, adr/rail-activity-line-turn-aware-default-with-pref, adr/rail-card-state-row-then-wrapping-title, adr/rail-card-title-foreground-token, adr/rail-attention-order-your-turn-before-active, adr/rail-unread-inferred-from-live-terminal-client -->

- [x] **Why is Idle not above Working** ([#30](https://github.com/Zalaras/muster/issues/30)) — with Attention sort selected the rail cards put
  IDLE below WORKING, though IDLE is the state arguably needing attention and WORKING is not.

- [x] **Read/Unread IDLEs** ([#34](https://github.com/Zalaras/muster/issues/34)) — once a session goes IDLE after a response there is no way to tell
  which ones you have already read.

- [x] **Railcard headings aren't useful cut off** ([#38](https://github.com/Zalaras/muster/issues/38)) — titles truncate too early to tell
  sessions apart, which is the whole point of the rail. Wrap the title, or show more of it
  before cutting.

- [x] **Should your last message be the railcard description?** ([#42](https://github.com/Zalaras/muster/issues/42)) — show your own last
  message rather than Claude's, since yours is shorter. Possibly a setting. Overlaps the
  proper-description work in #17 — rank the two together.

  Shipped: the card leads with a state row and lets the title wrap, with a three-step density
  pref in the rail head and the New session button moved once into the masthead (#38); a session
  whose turn closes while no terminal client is attached is unread, inferred by the daemon from
  its terminal registry, shown as a neutral dot and cleared on attach (#34); attention order puts
  needs input, failed, unread idle and started ahead of planning and working, with read idle last,
  one comparator shared with Option-Command-0 and the Tiles pick (#30); and the activity line is
  turn-aware by default — your prompt while a turn is open, Claude's reply once it closes — behind a
  Settings pref offering prompt, reply or both (#42).


## Together — rail card second pass and the update check (#48, #49, #50, #51) ✅ done 2026-09-22 (plan `rail-card-improvements-2`, via `/orchestrate`; approved review cycle 2)
<!-- kb: adr/rail-card-title-leads-and-density-ramp-corrected, adr/update-check-pref-governs-automatic-checking-only, adr/update-manual-check-is-a-synchronous-post -->

### Together — rail card layout, second pass (#49, #50)

Both amend the same accepted decision, `kb:adr/rail-card-state-row-then-wrapping-title`
(2026-09-22, plan `rail-card-improvements`, the developer's pick from side-by-side mockups), so
one superseding ADR covers the group; both land in `web/index.html` and `web/src/style.css`
with no protocol delta, and the Tiles strip follows either way because it shares the card
template (E7/E16). Both readings below come from the stylesheet, not the built app — confirm
each as a computed property in the browser before planning, per the lesson this very plan's retro
left (`kb:lesson/mockup-vindicates-markup-not-cascade`).

- [x] **Comfortable and Expanded are inverted, and compact should keep the context bar** ([#49](https://github.com/Zalaras/muster/issues/49))
  — two asks; the second was added to the issue after it was filed. **(a)** "When selecting
  Comfortable you get Expanded and vice versa." Read from the code, not reproduced in a browser:
  nothing is crossed at the click — each button carries its own `data-density`
  (`web/index.html:65-73`) and the click just PUTs that value
  (`web/src/features/rail.ts:72-75`). The inversion is in the render. Comfortable is the base
  card and puts **no** clamp on `.activity` (`web/src/style.css:1972-1978`), so an activity line
  wraps to as many lines as it needs; expanded adds `-webkit-line-clamp: 3`
  (`web/src/style.css:2114-2120`), which is a *cap*. So expanded is never taller than
  comfortable and is shorter the moment a line would run past three lines — the reported swap,
  exactly. The ADR and `docs/features/rail/spec.md:40-43` describe that same inversion
  ("expanded lets the activity line run to three lines"), so the design is what is wrong here,
  not a drift from it: comfortable wants its own clamp with expanded left uncapped, or the two
  labels swap. **(b)** Show the gauge track in compact too — "it doesn't take any vertical
  space", which is true: the track is a flex item in the same `.r3` row as the percent and token
  numbers, so hiding it with `body[data-rail-density="compact"] .r3 .ctx { display: none }`
  (`web/src/style.css:2096-2098`) buys no height. That rule is REQ-4 of the just-landed plan and
  its sentence in `docs/features/rail/spec.md:40-43` ("compact … drops the gauge track") moves
  with it.

- [x] **Swap Status and Title around in the Rail Card** ([#50](https://github.com/Zalaras/muster/issues/50)) — "Title should be at the top".
  Today `.r0` (state badge, timer, pin) leads and `.r1` carries the title
  (`web/index.html:296-303`) — that is option C of the ADR above, so this reverses a decision
  that is four commits old and needs the superseding ADR before it is planned; read that ADR's
  rejected option B first ("give the title its own row and drop the badge and timer beside the
  repo line"), which is close to what is now being asked for. Two things the swap has to answer
  rather than assume: `.r0` also holds the pin button and the state timer, so leading with the
  title either lifts the pin above it or splits that row; and the density deltas are keyed on
  the row classes (`body[data-rail-density="compact"] .r1/.r2/.r3`,
  `web/src/style.css:2070-2098`), so the margin rhythm is re-tuned, not just reordered.

- [x] **Need Check for Updates button** ([#48](https://github.com/Zalaras/muster/issues/48)) — a user-initiated "check now" control in the
  dashboard. The issue body is empty (title only), so everything below is read from the code, not
  from the report. All of it ships except the manual trigger: the daemon checks once after listen
  and then every `-update-check-interval` (default 24 h), broadcasts `update`
  (kb:anchor/ws.update), and `POST /api/update/apply` (kb:anchor/update.apply) plus
  `GET /api/update/restart-impact` (kb:anchor/update.restart-impact) already drive the
  Update-and-restart confirm. What is missing is a way to ask *now* rather than waiting up to a
  day. The only user-reachable trigger today is toggling the `updateCheck` pref off and on —
  setting it true "triggers an immediate check" (`docs/protocol.md` § prefs) — which is a side
  effect of a settings toggle, not a button. Needs a protocol delta: there is no check anchor,
  only `update.apply` and `update.restart-impact`, so this adds one. It must not become a way for
  the browser to reach github.com — the daemon checks, never the browser.

  On its own deliberately: nothing else open shares the update seam — auto-update itself landed
  2026-09-10, and the Homebrew tap entry in Pre-v1 Cleanup touches it only through "which binary
  wins on `$PATH`", not this code path.

- [x] **Shell "tick" looks like a down arrow** ([#51](https://github.com/Zalaras/muster/issues/51)) — "Should look like a tick".
  Confirmed by reading the shape rather than the screen: the done indicator is a CSS-drawn
  check — a **9×9** box showing only `border-bottom` and `border-left`, rotated `-45deg`
  (`web/src/style.css:693-698`). Equal sides give equal arms, so the glyph is a symmetric V,
  i.e. a chevron; a tick needs unequal arms (a box roughly half as wide as it is tall, so the
  short stroke reads as the down-arm and the long one as the up-arm). The tile-footer override
  that shrinks it to 7×7 (`web/src/style.css:718-721`) needs the same proportion. Nothing
  asserts the geometry — presence and the `data-act` value are the tested contract
  (`web/src/terminal/surfaceswitch.ts:151-156`) — so this is a `style.css`-only change that
  reads from the stylesheet and wants the same in-browser confirmation as #49/#50, and it
  breaks no test. Grouping considered: it is a different feature from #49/#50 (surfaces, not
  rail) under a different decision (`kb:adr/theme-shell-pip-retired-for-activity-indicator`),
  but all three are style-only with no protocol delta, so it can ride that plan if one is cut.

  Shipped: the rail card now leads with its wrapping title and puts the state row (badge, timer,
  pin) beneath it, on the rail and on the Tiles strip alike since they share one template (#50);
  the density ramp is monotonic again — comfortable clamps the activity line to three lines,
  expanded lets it run, compact still drops it — and the gauge track renders in all three
  densities, which measured as costing no height at all (#49); every activity line carries its
  full text as a hover title, since comfortable now clamps where it did not before. The shell
  done indicator is a box wider than it is tall, so its two arms are unequal and it reads as a
  tick rather than a symmetric chevron, on the Focus mainhead and in the tile footer both (#51).
  Settings gained a `Check now` button backed by `POST /api/update/check`, which performs one
  release check synchronously and returns the result or the reason it failed; the
  "Check for updates daily" pref now governs only the daemon's own schedule, a user-initiated
  check runs regardless of it, and the update object carries `canCheck` so the button can say
  when checking is possible at all (#48).

## Together — the plan and document tab (#35, #46; #44 in M5+ is the same seam) ✅ done 2026-09-23 (plan `frontmatter`, via `/orchestrate`; approved review cycle 3)
<!-- kb: adr/reader-frontmatter-flat-table-raw-fallback, adr/reader-frontmatter-key-column-may-break, adr/reader-plan-sticky-once-named -->

- [x] **Plan missing** ([#35](https://github.com/Zalaras/muster/issues/35)) — a plan was not visible after the fact; unclear whether Claude cleans it
  up or it is genuinely lost. Needs reproducing before it can be scoped.

- [x] **Handle frontmatter in renderer** ([#46](https://github.com/Zalaras/muster/issues/46)) — the markdown renderer shows frontmatter as one
  large paragraph blob at the top of the file instead of parsing it.

  Shipped: a leading YAML frontmatter block is split off before the markdown parser sees it and
  renders as a key/value table above the body — built from text nodes only, values verbatim,
  with a fixed layout that gives keys 40% of the width and lets them wrap so no tile scrolls
  sideways — or as a raw preformatted block when it is not flat `key: value` lines; it never
  enters the outline (#46). #35 was not reproduced; the fix closes the class of routes that
  emptied the slot instead: once a session has named a plan it keeps it, a scan that finds no
  plan (a `/clear`'s fresh transcript, a deleted transcript) keeps the path and re-checks
  whether the file exists, and only a scan naming another plan replaces it — decided in one
  locked section of the session manager (#35).

## Together — the new-session flow (#28, #29, #41) ✅ done 2026-09-23 (plan `new-session-improvement`, via `/orchestrate`; approved review cycle 4)

- [x] **New Session Reset** ([#28](https://github.com/Zalaras/muster/issues/28)) — picking a folder in the new-session dialog resets the options
  already chosen, even when it is the same folder. Also change the default mode to manual or
  auto, never accept-edits. Addendum: can we see what the claude default is and use that otherwise default to auto. Also remember the last selection and use that

  Shipped: when there is nothing to restore (no recents, or a remembered mode with no radio),
  Start in falls back to **auto**, including the static default in the markup. Clicking a Recent
  still restores that directory's last model and mode, as the developer asked. The dialog's
  open-time restore no longer overwrites a model or mode the user picked first, and a Recent the
  user clicks during it wins outright. A first recent whose directory is gone falls back to the
  browse root. The addendum, reading Claude Code's configured default, was declined: it lives in
  user-level settings Muster never reads, so auto is the fallback instead.

- [x] **Block model selection** ([#29](https://github.com/Zalaras/muster/issues/29)) — a session can be launched with a model that is not
  available (e.g. Fable) and Claude then errors when changing it. Block the selection, or refuse
  the launch — erroring after the fact is not user-friendly.

  Shipped: before anything is written, a launch checks the model against the installed Claude
  Code's model catalog with a zero-token `--bare` run. A model the catalog doesn't describe is
  refused with `model_unrecognized`, and the dialog stays open with its fields intact. A check
  that can't run fails open. Every Start-in mode, manual included, is now sent as an explicit
  `--permission-mode` flag, because with no flag Claude Code started in its configured default
  (auto on the developer's machine).

- [x] **Starting a new session should open the new session** ([#41](https://github.com/Zalaras/muster/issues/41)) — starting a session while
  another runs leaves you on the running one instead of navigating to the one you just started.

  Shipped: a successful launch opens the launched session. In Focus it becomes the focused
  session, and in both views keyboard focus moves into its terminal, so typing (or answering the
  trust prompt) reaches it at once. Focus and the number chords share one "bring forward" owner.
  The rail's scroll is left alone, as it is for the chords.

## Together — the Settings Updates panel (#53, and the update-check error) ✅ done 2026-09-25 (plan `settings-update-failures`, via `/orchestrate`; approved review cycle 4)

Both are what `#update-status` tells the developer when an update can't go ahead.

- [x] **Check update shows the new update but cannot update** ([#53](https://github.com/Zalaras/muster/issues/53)) — on 0.18.0 the panel shows
  0.18.1 available with Update and Update-and-restart disabled and the unmanaged remedy
  (`not installed by the muster installer — run: curl … install.sh | sh`), although that copy
  was installed by `install.sh` on another machine (the developer, 2026-09-23). It should offer
  the update.

  Shipped: the installer-or-unmanaged half of the install classification is re-derived at the
  start of every release check, automatic or Check now, so a blocker that clears enables Update
  without a restart. An unmanaged remedy names the running binary's path and the concrete
  reason (an unwritable directory with the probe's error, or the enclosing git checkout), and
  `musterd starting` logs the executable path. The cause on the developer's laptop was not
  recoverable; the next occurrence names itself.

- [x] **Shorten the Settings update-check error** — with the release host down,
  `#update-status` prints Go's whole transport chain verbatim (`update check failed: requesting
  http://…/latest: Head "http://…/latest": dial tcp …: connect: connection refused`): four
  wrapped lines, the URL twice, pushing the action row down. Decide how much of the chain to
  show. From `plans/rail-card-improvements-2/`; moved here from Pre-v1
  2026-09-23 to sit with #53.

  Shipped: a failed check or download reaches the panel as one sentence naming what failed and
  the innermost cause (`couldn't reach the release host (connection refused)`), never a URL;
  the full chain goes to the daemon log at warn. The Settings dialog also no longer overflows
  on a long remedy. Added in planning: an Update-and-restart now shows the banner as updating
  while the daemon is down, reloads each window on reconnect, and confirms `Updated to v…`.

## Together — regressions since the maintainability cleanup (#54, #55, #58) ✅ done 2026-09-26 (plan `maintainability-regressions`, via `/orchestrate`; approved review cycle 4)

Filed by the developer 2026-09-25 on 0.18.3, each as new since the cleanup landed. None of the
three came from the cleanup. #54's entry stays in `TODO.md` as a watch entry until 2026-10-02.

- [x] **Lag when starting a new session** ([#55](https://github.com/Zalaras/muster/issues/55)) — there is a delay after clicking
  Launch that was not there before. Launching should feel immediate again.

  Shipped: the model-catalog check (about 1 s, shipped in v0.18.1, not the cleanup) now runs when
  the New Session dialog opens, for the four presets in parallel, and its verdicts are cached
  against the resolved `claude` binary's path, size and mtime, so a Claude Code update re-checks.
  Launch reads the cache and normally runs no check. An unrecognised preset that is not selected
  is disabled; an unrecognised selected model stays selected, is marked invalid with the reason
  under the Model row, and blocks Launch until another is picked.

- [x] **Scroll in Claude not as smooth as it was before the refactor** ([#58](https://github.com/Zalaras/muster/issues/58)) — scrolling
  the Claude terminal is choppier than it was. It should scroll as smoothly as before.

  Investigated — no Muster change: nothing on the Claude surface's scroll path changed across
  the cleanup (xterm options, wheel handling, PTY pump, scroll-speed env, dependencies). Likely
  Claude Code's self-update to 2.1.281/2.1.282 in the same days; the developer's manual A/B
  against 2.1.280 settles it.

## Together — resume a past session and bypass permissions (#61, #62) ✅ done 2026-09-28 (plan `resume-and-dangerously-allow`, via `/orchestrate`; all three review parts approved in cycle 3)

- [x] **Resume old Claude session** ([#62](https://github.com/Zalaras/muster/issues/62)) — an easy way to resume Claude sessions
  that were not started in Muster.
  ✅ done 2026-09-28 (plan `resume-and-dangerously-allow`): the New session dialog's Resume tab lists a directory's Claude Code sessions from their transcripts and resumes one in its recorded mode.

- [x] **Bypass permissions** ([#61](https://github.com/Zalaras/muster/issues/61)) — offer the bypass-permissions mode at launch
  ("dangerously allow"). kb:adr/launch-bypass-and-dontask-unoffered (rejected, 2026-09-03) holds
  it back until the permissions UI (§3.4, in the order above) supplies guardrails, so it lands
  with or after that.
  ✅ done 2026-09-28 (plan `resume-and-dangerously-allow`): a fifth Start-in mode with danger guardrails (warning line, `Launch without checks`, a `bypass` chip), never restored as a default (kb:adr/launch-bypass-offered-with-danger-guardrails).

## Together — Needs Input transitions and turn-state gaps (#32, #40, #57, #59, #60, #64) ✅ done 2026-10-01 (plan `status-inconsistencies`, via `/orchestrate`; all three review parts approved in cycle 2)

### Together — Needs Input state transitions (#32, #40, #57)

- [x] **Stuck on needs input** ([#32](https://github.com/Zalaras/muster/issues/32)) — after suggesting changes to a plan the session stayed on Needs
  Input until the first response came back, only then flipping to Planning.
  ✅ done 2026-10-01 (plan `status-inconsistencies`): feedback on a plan fires only `PostToolBatch`, which Muster now registers as turn activity, so the card moves to Planning at once (kb:fact/plan-feedback-emits-only-post-tool-batch).

- [x] **Needs Input disappears while giving input** ([#40](https://github.com/Zalaras/muster/issues/40)) — answering a run of Claude questions
  flips the state back to Planning after the first one, while more remain and Claude is idle.
  ✅ done 2026-10-01 (plan `status-inconsistencies`): answering a question fires nothing; the flip came from a background subagent's hooks. A wait now ends only on activity from the agent that raised it (kb:adr/lifecycle-attention-owned-by-raising-agent).

- [x] **Needs Input is shown on /clear** ([#57](https://github.com/Zalaras/muster/issues/57)) — running `/clear` puts the card on
  Needs Input. A freshly cleared session should read idle.
  ✅ done 2026-10-01 (plan `status-inconsistencies`): the idle notice that follows `/clear` carries no prompt id and now changes nothing (kb:fact/clear-idle-prompt-carries-no-prompt-id).

### Together — turn-state gaps (#59, #60, #64)

The first two were filed by the developer 2026-09-23 from the interface probe that settled the
hook-ordering, `StopFailure` and status-line open questions; #59 is the probe's interrupt gap,
since reported from real use.

- [x] **A background subagent clears a main-agent permission wait** — while the main agent
  waits on a permission prompt and a background subagent is still working, the card leaves
  Needs Input and can sit on `working` with the permission dialog on screen until it is
  answered.
  ✅ done 2026-10-01 (plan `status-inconsistencies`): subagent activity no longer ends a main-agent wait, and a main Stop keeps a subagent's wait (kb:adr/lifecycle-attention-owned-by-raising-agent).

- [x] **Interrupt from me still shows working in rail card** ([#59](https://github.com/Zalaras/muster/issues/59)) — after Esc
  interrupts a turn, the card reads `working` until the next prompt. It should leave `working`
  when the interrupt lands.
  ✅ done 2026-10-01 (plan `status-inconsistencies`): an interrupt emits no hook; the daemon reads the transcript's interrupt line each poll tick and lands `idle` within ~5 s, also for Esc or No on a permission prompt (kb:adr/lifecycle-interrupt-read-from-transcript).

- [x] **Running a command in Claude does not change the status from IDLE** ([#60](https://github.com/Zalaras/muster/issues/60)) — while
  a command is still running in the Claude session, the card reads idle. It should show that
  something is running: `working`, or a new status. If the command is a backgrounded shell,
  kb:adr/lifecycle-subagent-marked-events-not-stragglers accepted idle for that case and would
  need superseding first.
  ✅ done 2026-10-01 (plan `status-inconsistencies`): the card stays `idle` and shows `1 background task` (or `<n> background tasks`) as its last line while the latest Stop reports background work running (kb:adr/lifecycle-background-tasks-count-not-state).

- [x] **IDLE while working** ([#64](https://github.com/Zalaras/muster/issues/64)) — once a
  subagent finished, the card went idle while the main agent kept working. It should stay
  `working` until the main agent's turn ends.
  ✅ done 2026-10-01 (plan `status-inconsistencies`): unable to reproduce on 2.1.285 (probe 2026-09-30, kb:fact/agent-tool-async-by-default; the events were on another machine); closed with the turn-state work.

### Together — a card's branch, directory and model going stale

- [x] **A session's branch doesn't update after a checkout** — switching branch in a session's
  directory (from Claude, its shell, or outside Muster) leaves the old branch on the card. The
  dashboard should show the branch the directory is on now.
  ✅ done 2026-10-01 (plan `stale-dirs-models-branches`): the daemon re-reads the launch directory's branch on a repo poll (`-repo-poll`, default 5 s) while the session is alive (kb:adr/lifecycle-branch-refreshed-by-repo-poll).

- [x] **Confirm whether a session's directory should follow Claude's working directory** — Claude
  can change directory mid-session (a `cd`, entering a worktree), but the card keeps the launch
  directory. Probe what Claude Code reports first; if the directory does move, the card's
  directory and branch should follow it.
  ✅ done 2026-10-01 (plan `stale-dirs-models-branches`): probed 2026-10-01 (kb:fact/cwd-follows-claude-mid-session); the card, shell and reader stay on the launch directory and a dim `↳` readout shows where Claude is when it works in another checkout (kb:adr/lifecycle-card-shows-launch-directory-marks-claude-elsewhere).

- [x] **A card's model name is empty or stale after the model changes in a session.** From the
  maintainability cleanup (2026-09-24).
  ✅ done 2026-10-01 (plan `stale-dirs-models-branches`): a bind naming a different model shows the id until the status line confirms the display name, so it is never blank (kb:adr/lifecycle-bind-model-display-name-is-id).

## Together — rail groups and bulk remove (#74, #27) ✅ done 2026-10-05 (plan `groups`, via `/orchestrate`; approved in the fourth review cycle after the developer granted one more)

- [x] **I'd like to be able to group sessions** ([#74](https://github.com/Zalaras/muster/issues/74)) —
  put sessions (e.g. a set of review sessions) in a named group that collapses in the rail, its
  header giving a short overview: how many are running, need input, idle.
  ✅ done 2026-10-05 (plan `groups`): named, collapsible rail sections with a per-state summary and hover popover, made from the rail ⋯ menu, ⌥⌘G, the selection bar, the launch dialog's Group row or the Focus header's group control; groups are daemon rows broadcast whole, membership rides the session upsert, and order, collapsed state and membership survive restart (kb:adr/rail-groups-daemon-rows-whole-list-broadcast, kb:adr/rail-pin-invariant-scoped-per-section).
- [x] **Remove All Sessions** ([#27](https://github.com/Zalaras/muster/issues/27)) — a bulk "remove everything" action to start from a
  clean slate, plus the option to select several sessions and remove those.
  ✅ done 2026-10-05 (plan `groups`): Select mode in the rail head with a checkbox per card and header and a bar offering Move to, Ungroup, Stop…, Remove…, All and Done; Select → All → Remove… empties the rail through one daemon batch that reports done, skipped and failed (kb:adr/actions-bulk-stop-remove-are-daemon-batches).

### Filed 2026-10-06 by the developer from the plans' proposed-backlog.md files ✅ done 2026-10-06 (fixed on `main` straight after `/land groups`: 7d2886ec, e911b8ab, 0bece4f2)

- [x] **`unknown_session` carries two message strings** — `POST /api/groups` answers an unknown
  session id with `unknown session` while the older endpoints say `unknown session id`; one
  string would do. From `plans/groups/`.
- [x] **Two terminal tests flake under the race detector** —
  `TestHandleTerminal_SecondSocketSupersedesTheFirst` and
  `TestHandleShellTerminal_ScrollErrorIsLoggedNotFatal` each failed once in a full
  `make test-race`, pass alone and on re-run. From `plans/groups/`.
- [x] **`#rail-count` reads an empty string with zero sessions** — with no sessions the rail
  count renders `""` rather than `0`. From `plans/groups/`.

## Together — card state follows what Claude is doing (#65, #66, #70, #72, #78, #86, #87) ✅ done 2026-10-13 (plan `state-issues`, via `/orchestrate`; approved review cycle 2)

- [x] **Compacting has not state in Muster** ([#65](https://github.com/Zalaras/muster/issues/65)) — while
  `/compact` runs the card reads idle, though the session can't take input until it finishes.
  It should show a busy state, new or reused.
  ✅ done 2026-10-13 (plan `state-issues`): a compaction begun outside a turn reads `working` (kb:adr/lifecycle-compaction-reads-working).

- [x] **After compaction it goes to Started state** ([#66](https://github.com/Zalaras/muster/issues/66)) — once
  compaction finishes the card reads `started`. Decide whether it should read idle (unread)
  instead.
  ✅ done 2026-10-13 (plan `state-issues`): its compact `SessionStart` lands `idle`, with `unread` as a `Stop` sets it (kb:adr/lifecycle-compaction-reads-working).

- [x] **Went from Planning to Working** ([#70](https://github.com/Zalaras/muster/issues/70)) — while
  Claude was still planning, with no plan accepted, the card switched from planning to working. It
  should read planning until plan mode really ends.
  ✅ done 2026-10-13 (plan `state-issues`): only main-agent events move the mode latch; a subagent's declared mode is its own (kb:adr/lifecycle-mode-latch-main-agent-only).

- [x] **Needs Input on background agent** ([#72](https://github.com/Zalaras/muster/issues/72)) — the
  card reads needs input while a background agent is still running. It should not ask for input
  while background work is in progress.
  ✅ done 2026-10-13 (plan `state-issues`): an `idle_prompt` never raises `needs_input`; on an open turn it ends the turn into idle (kb:adr/lifecycle-idle-prompt-ends-turn-never-attention).

- [x] **API Error still says WORKING** ([#78](https://github.com/Zalaras/muster/issues/78)) — a turn
  failed with an API error; after the developer cancelled the last message and Claude was back at
  idle, the card still read working. It should read idle once Claude is.
  ✅ done 2026-10-13 (plan `state-issues`): accepted gap, no code change: an Esc before any output leaves no hook or transcript trace, so the card reads `working` until the next prompt (kb:adr/lifecycle-early-interrupt-gap-accepted).

- [x] **Showing network error when it went IDLE** ([#86](https://github.com/Zalaras/muster/issues/86)) —
  after a turn finished and Claude was back at idle, the card read failed with `server_error`. It
  should read idle while Claude is idle.
  ✅ done 2026-10-13 (plan `state-issues`): a subagent-marked `StopFailure` changes no state (kb:adr/lifecycle-subagent-stopfailure-not-session-failure).

- [x] **After /rc it says needs input as status** ([#87](https://github.com/Zalaras/muster/issues/87)) —
  about a minute after running `/rc`, the card read needs input although nothing was waiting on
  the developer. A local command should leave the card as it was.
  ✅ done 2026-10-13 (plan `state-issues`): a local command's orphan `idle_prompt` no longer raises `needs_input` (kb:adr/lifecycle-idle-prompt-ends-turn-never-attention).

### Filed 2026-10-12 by the developer from the plans' proposed-backlog.md files ✅ done 2026-10-13 (plan `comment-pass-edited`, a plan and a commit)

- [x] **The comment pass keeps comments a plan did not write** — on `masthead-indicators` the
  pass removed module headers from `features/connection.ts`, `features/usage.ts` and
  `render/masthead.ts`, plus `UsageInfo`'s doc comment and the `shellsBusy?` note, all of which
  predate the plan. Expected: a comment that existed before the plan survives the pass, even
  where the plan edited it; weigh against the judge's edited-comment rule. From
  `plans/masthead-indicators/`.
  ✅ done 2026-10-13 (plan `comment-pass-edited`): a block the branch edited by at most half its lines is judged on truth alone, and its `previously:` shows only its own removed lines (kb:adr/process-comment-pass-edited-comment-judged-on-truth).

### Together — rail card (#56, #77, #84) ✅ done 2026-10-14 (plan `rail-card-organise`)

One `/orchestrate` run covers all of this group.

- [x] **Add right click for rail card** ([#56](https://github.com/Zalaras/muster/issues/56)) — a custom
  right-click menu on a rail card carrying each of its actions. The card shows no buttons of its
  own: Stop is already gone from it, and Resume and Remove leave its hover row too, so the menu is
  where all three live (Stop on a live session; Resume and Remove on an ended one). It also
  carries Move to (each group, New group…, No group) and Pin/Unpin.
  ✅ done 2026-10-14 (plan `rail-card-organise`): a right-click, the context-menu key or Shift+F10 opens the card menu (Stop…, or Resume… and Remove…, then Move to and Pin/Unpin), and no card renders an action button (kb:adr/rail-card-right-click-menu-holds-session-actions).

- [x] **cannot drag when multiple selected** ([#77](https://github.com/Zalaras/muster/issues/77)) —
  organising sessions into groups should be quick by drag, in both sort modes:
  - With several sessions selected in the rail, dragging moves them into a group together.
  - Attention order: a card that is not selected can still be dragged into or out of a group (onto
    a group's cards or its title area); only its group changes, and its place in the section stays
    the computed attention order.
  - Manual order: dragging already reorders; a card dropped among a group's cards or on a group's
    title area always ends up in that group, and one dropped among Ungrouped ends up in none.
  ✅ done 2026-10-14 (plan `rail-card-organise`): cards drag in both sort modes; in attention mode a drop changes only the group, and in Select mode a selected card carries the whole selection (kb:adr/rail-cards-drag-in-both-sort-modes-selection-together).

- [x] **I want to be able to see my cache warmth** ([#84](https://github.com/Zalaras/muster/issues/84)) —
  a session's timer shows at a glance whether its prompt cache is still warm. Chosen design (mockup
  `plans/cache-warmth/mockups/timer-tint.html`, the Recommended row):
  - The timer of a session between turns (idle or needs input) fades in a straight line from
    bright white right after a request to today's timer grey at expiry, over that session's own
    cache lifetime, and stays grey once cold. No state colour is used.
  - In the last 15% of the lifetime (about 9 minutes of an hour) the timer also gets a dotted
    underline.
  - Working and started timers stay as they are today.
  - Hovering the timer gives one line: "cache warm · cold in 6m", "cache cold · ~24k to re-send",
    "cache warm · refreshing" (working) or "cache unknown · no reply yet" (before the first reply,
    or whenever the warmth is not known).
  - A group header shows one extra timer after its state dots: the most recently active session
    between turns, tinted and underlined the same way. Hovering it reads "3 of 4 warm · next cold
    in 15m" or "all 2 cold". The header's popover gives each session its own tinted timer.
  ✅ done 2026-10-14 (plan `rail-card-organise`): wherever warmth is known the card and group-header timers fade over the cache lifetime and are underlined in the last 15%, with the warmth named on hover; it is kept until `/clear` (kb:adr/rail-timer-tinted-wherever-cache-warmth-known, kb:adr/usage-cache-warmth-kept-until-clear-read-against-client-clock). This replaces the entry's "working and started stay as today" line, by the developer's call at planning.

- [x] **Canary guards the prompt-cache status-line fields** — after the first turn, the canary
  asserts that the status line carries `prompt_cache` with a `ttl` and that `expires_at` is about
  the last request plus 3600 s, so `kb:fact/prompt-cache-status-shape` has a guard.
  ✅ done 2026-10-14 (plan `rail-card-organise`): `TestPromptCacheExpiryIsStopPlusTTL` asserts `expires_at` is Stop plus the interpreted ttl, which is read and never assumed to be 3600 s (kb:fact/haiku-main-cache-ttl-5m-on-2-1-299). It ran green on 2.1.300 and guards kb:fact/prompt-cache-status-shape.

### On their own — issue labels (#43) ✅ done 2026-10-15 (plan `triage-rework`, a plan and a commit)

- [x] **Issue tag management** ([#43](https://github.com/Zalaras/muster/issues/43)) — the label
  scheme is defined (`docs/conventions.md` § Issue labels), every open issue is labelled, and
  `/triage` applies labels from validated names (plan `triage-rework`, 2026-10-15). Ticks when
  that plan lands with `closes #43`.

### Together — launching a session (#81, #68)

- [x] **Taking long time to launch a new session** ([#81](https://github.com/Zalaras/muster/issues/81)) — a
  newly launched session took a long time to come up, with six live sessions at the time, and
  musterd logged the model check failing for every model in the launch dialog:
  `model-catalog check failed; unchecked error="context deadline exceeded"` for `haiku`,
  `fable`, `sonnet` and `opus`. A launch should be ready promptly, and the model check should
  complete. #89 logs a call to Claude Code being killed the same
  way; the two may share a fix.
  ✅ done 2026-10-15 (plan `claude-version-watch`, via `/fix`): the cause was the first run of a newly installed `claude` binary, which macOS holds ~11 s, not the six sessions. The daemon now runs `claude --version` as soon as the binary file changes, so that wait is paid before a launch rather than during one (kb:fact/new-claude-binary-first-run-slow-on-macos).

### Together — the installed Claude Code version (#89, #88)

- [x] **Getting error running claude --version** ([#89](https://github.com/Zalaras/muster/issues/89)) — musterd
  logged `could not determine claude code version error="running claude --version: signal:
  killed"`, and the dashboard showed the installed Claude Code version as unknown. The installed
  version should always be read and shown. #81 logs the launch's model check timing out the
  same way; the two may share a fix.
  ✅ done 2026-10-15 (plan `claude-version-watch`, via `/fix`): the version check runs in the background after the daemon starts serving, with a 30 s bound, re-runs when the binary changes, and each new result is pushed to open dashboards in a `claudeCode` message.

#### Missing tests ✅ done 2026-10-19 (two `test` commits on `main`, no plan)

- [x] **No test covers the launch rollback after a failed record.** From `plans/maintainability-cleanup/`.
  ✅ done 2026-10-19: `TestLauncher_RecordLaunchFailureRollsBack` (`internal/server/launcher_record_failure_test.go`) fails the record after the spawn and asserts launch_failed, one kill of the spawned tmux session and no session left behind.

- [x] **`internal/boundedwait` has no tests of its own.** From `plans/maintainability-cleanup/`.
  ✅ done 2026-10-19: `internal/boundedwait/boundedwait_test.go` pins both halves — returns silently once the group is done, warns once and gives up when ctx ends first.

#### What a session records (#93, #101) ✅ done 2026-10-19 (plan `see-added-dirs`, via `/orchestrate`)

#93 and #101 ask for the same thing; one change closes both. All three add something per session
that the dashboard shows.

- [x] **I'd like to be able to see what directories I've added to the session** ([#93](https://github.com/Zalaras/muster/issues/93)) — The
  report title asks for a way to see which directories have been added to a session, and the
  dashboard shows no such list. Expected: The dashboard should show the additional directories that
  have been added to a session.
  Filed 2026-10-15 from musterd 0.21.1 / Claude Code 2.1.293, focus view, session started.
  Labels: enhancement, sessions, ux.
  ✅ done 2026-10-19 (plan `see-added-dirs`, via `/orchestrate`): the Focus header's folder line ends in `+N` while directories are added, and hovering its readout opens a panel listing the location and each added directory with its branch and path.

- [x] **I want to see the added directories** ([#101](https://github.com/Zalaras/muster/issues/101)) — After
  directories are added to a Claude Code session with the add-dir command, there is no way to see
  afterwards which ones have been added. Expected: Muster should track the directories added to a
  session and show them so the developer can see which ones were added.
  Filed 2026-10-16 from musterd 0.22.2 / Claude Code 2.1.293, focus view, session started.
  Labels: enhancement, sessions, claude-code.
  ✅ done 2026-10-19 (plan `see-added-dirs`, via `/orchestrate`): the Focus header's folder line ends in `+N` while directories are added, and hovering its readout opens a panel listing the location and each added directory with its branch and path.

#### Docs reader ✅ done 2026-10-19 (plan `search-bar-text-length`, via `/fix`)

- [x] **Search box in docs should go to the first arrow** ([#102](https://github.com/Zalaras/muster/issues/102)) — In
  the docs search box there is a large gap between the text input and the first arrow button.
  Expected: The gap between the text input and the first arrow button should be small, like the gap
  between the two arrow buttons.
  Filed 2026-10-17 from musterd 0.23.0 / Claude Code 2.1.302, focus view, session idle; 1 image attached.
  Labels: bug, documents, ux.
  ✅ done 2026-10-19 (plan `search-bar-text-length`, via `/fix`): the count reads `No results` instead of going blank and reserves its longest text's width, so the bar keeps one width.

#### Daemon internals: ingest and the self-updater

- [x] **The ingest endpoint accepts hook bodies of any size.** From `plans/maintainability-cleanup/`.
  ✅ done 2026-10-19 (plan `daemon-internals-fixes`, via `/fix`): a post over 20 MiB is answered `200` and dropped with a log line naming its kind; the largest real payload measured was 703 KB.

- [x] **The self-updater swaps in the new binary with its own temp-file-and-rename writer** —
  it should use the daemon's shared atomic write (a fresh temp name, synced before the rename).
  From `plans/maintainability-regressions/`.
  ✅ done 2026-10-19 (plan `daemon-internals-fixes`, via `/fix`): the shared write moved to `internal/atomicfile`, and the updater, the wrapper scripts and the settings write all call it.

#### Shell pane ✅ done 2026-10-19 (plan `shell-pane-fixes`, via `/fix`)

- [x] **Shell terminal follow-ups** — one web plan over the shell pane (`web/src/terminal/`,
  `web/src/style.css`):
  - [x] **Unit-test the real wheel accumulator** — `shellkeys.test.ts`'s `accumulateFrame`
    mirrors `pane.ts`'s private sub-line accumulation instead of calling it, so reverting the fix
    in `pane.ts` leaves those tests green (only the `shell-scroll.spec.ts` E2E catches it). Lift
    the step into `shellkeys.ts` as a pure `(accum, deltaY) => { accum, lines }` that `pane.ts`
    calls. From `plans/terminal-fixes-cleanup/`.
    ✅ done 2026-10-19 (plan `shell-pane-fixes`, via `/fix`).
  - [x] **Reduced-motion rule for the activity spinner** — `shellact-spin` (0.7 s infinite) is
    the stylesheet's only animation, and nothing in `web/src` or `docs/design` handles
    `prefers-reduced-motion`. Stop or slow the spin under it. From
    `plans/terminal-fixes-cleanup/`.
    ✅ done 2026-10-19 (plan `shell-pane-fixes`, via `/fix`).

#### Launch dialog ✅ done 2026-10-19 (plan `launch-dialog-fixes`, via `/fix`)

- [x] **A model refusal can move focus after the selection changed** — in one open dialog:
  submit model A (refused), change to B and submit, change back to A and click Title; B's
  refusal moves focus to the custom-model field. A refusal should move focus only while the
  refused model is still the selection. From `plans/maintainability-regressions/`.
  ✅ done 2026-10-19 (plan `launch-dialog-fixes`, via `/fix`).

- [x] **Launch dialog briefly shows the wrong effort** — for up to 1.5 s after the launch dialog
  opens, Effort can read `default` before settling on the directory's remembered level. The
  dialog should open showing the remembered level. From `plans/effort/`.
  ✅ done 2026-10-19 (plan `launch-dialog-fixes`, via `/fix`).

#### What a session records (#95) ✅ done 2026-10-21 (plan `session-notes`, via `/orchestrate`; approved review cycle 4)

- [x] **I'd like to be able to add a note to my session** ([#95](https://github.com/Zalaras/muster/issues/95)) — The
  author wants to attach their own persistent note to a session, separate from titles and rail
  summaries. Expected: Each session should support a persistent user-written note that the author
  can add and keep.
  Filed 2026-10-15 from musterd 0.21.1 / Claude Code 2.1.293, focus view, session working.
  Labels: enhancement, sessions, ux.
  ✅ done 2026-10-21 (plan `session-notes`, via `/orchestrate`).

## Tooling and docs

- [x] **Clean up `TODO.md`'s structure and how the backlog is worked** ✅ done 2026-10-22 (a plan and a commit, in the session that restructured the file) — which sections exist,
  how entries group and rank, and what `/triage` appends where; for now every new entry files
  under `## Issues` and is moved by hand. Filed 2026-10-15 by the developer during the triage
  rework.

- [x] **`make check` fails in a fresh clone or worktree** ✅ done 2026-10-31 (a plan and a commit; fact records name their capture files in the body, not `refs:`; `/interface-probe` says the same; a fresh clone's `kb check` went from 53 problems to 0) — `check-kb` reports `refs` entries for
  `test/rig/captures/*.jsonl` that match no file; it passes only in the developer's checkout. From `plans/maintainability-cleanup/`.

- [x] **Pipeline gate fixes** ✅ done 2026-10-31 (a plan and a commit; the wave-2 gate runs `make web-lint` whenever `web/` changed) — one tooling plan (releases nothing), both in
  `.claude/skills/orchestrate/scripts/`:
  - [x] **Run `make web-lint` in the wave-2 gate** — `gates.sh`'s wave cases hard-code
    build/lint/test/web-build/web-test/e2e, and Biome reaches a wave only when a plan authors
    `make web-lint` in its ```` ```checks ```` block. `terminal-fixes-cleanup` authored none, so a
    format error passed every wave gate and was caught only by hand (`bbad9cf`). Add `web-lint`
    to the wave-2 case so no plan can forget it. From `plans/terminal-fixes-cleanup/`.

- [x] **The E2E sweep takes about nine minutes and is most of the gate's time** ✅ done 2026-10-31 (a plan and a commit; closed by the developer: the re-levelling cut it to 647 tests in 5.8 min (2026-10-26), enough for now) — 1,001 tests
  ran in 8.7 min at 4 workers (2026-10-19; 715 in 5.9 min on 2026-10-06). The median test is
  1.34 s, which is the harness floor for a daemon, a browser page and one or two launches, so
  the 743 tests under 2 s are 42% of the time and are nearly all floor; the 73 tests over 5 s
  (window sweeps, restart flows, timer waits) are another 32%. The sweep should take a fraction
  of that without dropping coverage. Levers with their measured returns, largest first: move
  floor-bound files to Vitest, more workers (needs an ADR and soaks), pre-start the tmux server
  in the fixture, coarser sweep steps; sharing daemons returns the least. Since 2026-10-19 the
  gates run the sweep scoped to a plan's specs per cycle and the whole suite once at Final
  Validation (kb:adr/process-e2e-gates-scoped-full-sweep-once-at-completion), so it runs less
  often; this entry is about how long one run takes.
  Measurements: `plans/_audit/test-audit-2026-10-19.md`; the earlier ones in
  `plans/_audit/test-audit-2026-10-06.md` § "Where the time goes".

- [x] **Two E2E specs fail on a release-tag commit** ✅ done 2026-10-31 (a plan and a commit; `make e2e` and `make e2e-soak` stamp `bin/musterd` `<describe>-e2e`; both specs green on a tagged scratch commit (29 passed)) — `shell.spec.ts:47` and
  `update.spec.ts:449` fail whenever HEAD is exactly a release tag (e.g. `main` right after a
  release). Each passes alone on an ordinary commit. From `plans/maintainability-cleanup/`.

- [x] **Four E2E specs go red when a second Playwright suite shares the machine** ✅ done 2026-10-31 (a plan and a commit; two of the four are the release-tag specs (fixed), one is the `embedded.spec.ts` entry (closed) and the `rail-cards.spec.ts` test was removed 2026-10-14; the gate lock still holds) —
  `shell.spec.ts:47`, `update.spec.ts:456`, `rail-cards.spec.ts:226`, `embedded.spec.ts:76`
  failed with another suite alive in a second worktree, and passed alone every time
  (`docs/history/design/test-strategy.md`, 2026-09-26). The gate lock now keeps a second suite
  out; these four are the ones to look at if the lock ever has to go.

- [x] **`embedded.spec.ts:76` may be macOS holding a freshly copied musterd** ✅ done 2026-10-31 (a plan and a commit; closed unreproduced: 60 of 60 green under `make e2e-soak N=15`; a fresh copy's first exec measured 1.0–1.2 s against the 10 s wait) — the embedded
  fixture copies a new `musterd` for every start and waits 10 s for `/healthz`; it went red alone,
  under the gate lock, with empty output (2026-10-15). A daemon start should pass whatever the
  binary's age. From `plans/claude-version-watch/`.

- [x] **Rule on the E2E re-levelling's borderline tests** ✅ done 2026-10-31 (a plan and a commit; ruled by the developer: every shape stays as it is, the two deleted tests are not restored; rulings in `plans/_audit/test-audit-2026-10-20-relevel.md`) — the 2026-10-20 re-levelling left
  about 34 tests in E2E that could arguably be render tests. It also deleted two "with the
  daemon down" E2E tests after porting them to the render tier. Rule on each of the seven
  shapes in `plans/_audit/test-audit-2026-10-20-relevel.md` § Borderline. The per-batch
  sections under `plans/_audit/relevel/` give both readings of every test. Expected: each
  shape is either moved, kept as a journey with the reason recorded, or unblocked by the
  harness capability it names. The two deleted tests are restored from 2018bab6 if the ruling
  is that the connection-level failure is the claim. From `plans/_audit/`.

- [x] **Revisit every doc size budget** ✅ done 2026-10-31 (a plan and a commit; the developer raised the feature-spec budget to 1000 words in `kb.yaml`, the one budget forcing cuts; the others stay as they were) — filed by the developer 2026-10-21 after `session-notes`. Runs keep
  trimming text to fit a budget (feature specs at 800 words, hand-written `CLAUDE.md` prose at 400,
  diagram bodies at 300, record summaries at 160 characters, role packs at 30,000) and may be
  cutting information that was useful. Each budget should be checked against what it now forces out,
  and kept, raised or replaced so that fitting it never deletes a true, useful sentence.
  Already over one: `docs/features/connection/spec.md` is 837 words after `custom-port`, so its next
  change needs a split-or-raise decision first. From `plans/custom-port/`.

- [x] **Code cites external docs** ✅ done 2026-10-31 (a plan and a commit; dropped by the developer: `kb:` citations stay, as `docs/conventions.md` § Comments asks) — Go and TS comments (and test names) carry `kb:` citations
  to records under `docs/`; code should carry no citations to external docs. Reverses
  `docs/conventions.md` § Comments, which asks for them — change it there first. From
  `plans/settings-update-failures/`.

- [x] **Plan IDs remain in test-file comments** ✅ done 2026-10-31 (a plan and a commit; ~2,650 comment lines across 340 test files reworded, code tokens unchanged; test titles keep their IDs; the per-agent comment check now flags plan IDs in test files) — about 370 lines; production code is clean.
  From `plans/maintainability-cleanup/`.

- [x] **Render tests that hold the banner up by closing `/ws` may flake** ✅ closed 2026-11-05 (no change: measured, not a flake; the developer's call). The gap is real but no hit test can see it. Every `hello` resets the reconnect backoff, so the faked socket reopens every 500 ms (8 sockets in 4 s), and a MutationObserver saw `#banner` hide 7 times in 4 s, about 6 ms each. But 1,500 one-shot `elementFromPoint` probes, the same check as `hitIn`, hit the banner every time, including under 12 CPU hogs (load average 224) with Chrome throttled 6×. The three daemon-down tests (`notes-places.spec.ts` banner and readout, `notes-window.spec.ts` R13) passed 150/150 at 8 workers and 150/150 at 12 workers under that load. The hide seems to happen while the faked `hello` and close are handled back to back, so Playwright never gets a turn in between. The entry came from a cycle-3 review note, and no failure was ever observed. If these tests do flake, the fix is to send `hello` on the first socket only and let later ones close silently: zero banner changes, measured — the banner/readout-over-panel
  render tests in `web/render/notes-places.spec.ts` cycle the socket every ~500 ms, so a hit test
  that lands in the gap could fail. Green in every gate run so far. From
  `plans/popped-out-note-enhance/`.

- [x] **`web/src/reader/CLAUDE.md` does not name `query.ts`** ✅ done 2026-11-05 (a plan and a commit; the brief names `query.ts` and also `notice.ts`, which it omitted too; shortened the `paths.ts` aside to stay at 399 words) — the shared `?session=` parse lives in
  `web/src/reader/query.ts`, which the reader directory brief omits (it is at its word budget). From
  `plans/popped-out-note-enhance/`.

## Bugs

- [x] **Branch diff should show diff to base branch** ([#138](https://github.com/Zalaras/muster/issues/138)) ✅ closed 2026-12-18 (no code change: checked live, a session on its own branch shows the branch's commits against `main`; the report came from a launch checkout on `main`, which falls back by design, kb:adr/diff-follows-launch-directory-checkout) — The
  branch diff view shows only uncommitted changes instead of the difference between the branch and
  its base branch. Expected: The branch diff should show the changes between the current branch and
  its base branch.
  Filed 2026-12-08 from musterd 0.36.1 / Claude Code 2.1.339, focus view, session working.
  Labels: bug, documents.

- [x] **Interrupt didn't return to IDLE status** ([#127](https://github.com/Zalaras/muster/issues/127)) ✅ closed 2026-11-19 (research `interrupt-to-idle-bug`, no code change: the accepted early-interrupt gap, kb:adr/lifecycle-early-interrupt-gap-accepted) — After
  pressing Esc to interrupt a session, its status stays as working instead of returning to idle.
  Expected: An interrupted session should return to the idle status once the interrupt happens.
  Filed 2026-11-19 from musterd 0.30.3 / Claude Code 2.1.322, focus view, session working.
  Labels: bug, lifecycle.

- [x] **5h gauge showing 100% after reset** ([#105](https://github.com/Zalaras/muster/issues/105)) ✅ done 2026-10-26 (plan `usage-bar-consistency`) — The
  5h usage gauge still shows 100% after the limit window reset, and neither the refresh button
  beside the gauge nor a browser page reload updates it. Expected: The 5h gauge should show the
  reset usage value after the window resets, and the refresh button or a page reload should update
  it.
  Filed 2026-10-20 from musterd 0.24.0 / Claude Code 2.1.304, focus view, session failed.
  Labels: bug, usage.

- [x] **Shutdown's `/ws` close code disagrees with the protocol** ✅ done 2026-10-22 (plan `ws-close-code-1`, via `/fix`) — musterd closes dashboard
  sockets with 1000 at shutdown; `docs/protocol.md` says 1001. From `plans/maintainability-cleanup/`.

- [x] **A card shows alive for up to 5 s after Claude exits** ✅ done 2026-10-23 (plan `bugs-one-batch-1`, via `/fix`) when no terminal is attached. From
  `plans/maintainability-cleanup/`.

- [x] **Right click menu with multiple select only applies action to one** ([#97](https://github.com/Zalaras/muster/issues/97)) ✅ done 2026-10-23 (plan `bugs-one-batch-1`, via `/fix`) — With
  several items selected, the right click menu applies its action to only one item instead of all of
  the selected items. Expected: The right click menu should apply its action to all selected items
  rather than just the one under the pointer.
  Filed 2026-10-15 from musterd 0.21.2 / Claude Code 2.1.300, focus view, session working.
  Labels: bug, rail, ux.

- [x] **Closing notes should take focus back to Claude typing** ([#111](https://github.com/Zalaras/muster/issues/111)) ✅ done 2026-10-23 (plan `bugs-one-batch-1`, via `/fix`) — After
  closing the session note with Esc, keyboard focus does not return to the Claude typing area.
  Expected: Closing the note with Esc should give focus back to Claude typing.
  Filed 2026-10-22 from musterd 0.25.1 / Claude Code 2.1.308, focus view, session idle.
  Labels: bug, focus.

- [x] **I don't want my position in the doc reset on swapping sessions** ([#109](https://github.com/Zalaras/muster/issues/109)) ✅ done 2026-10-23 (plan `bugs-one-batch-1`, via `/fix`) — Switching
  between sessions, or between tabs such as docs, shell and claude, resets the scroll position in
  the document being read. Expected: The scroll position in a document should be preserved when
  swapping sessions or tabs and coming back.
  Filed 2026-10-21 from musterd 0.25.1 / Claude Code 2.1.306, focus view, session started.
  Labels: bug, documents, ux.

- [x] **Check the Focus view's first-attach terminal height** ✅ done 2026-10-23 (plan `bugs-one-batch-1`, via `/fix`) — the size note's reserved row
  was restored; confirm the terminal is not a row short on first attach. From
  `plans/maintainability-cleanup/`.

- [x] **A hard wheel flick swallows the next wheel the other way** ✅ done 2026-10-23 (plan `bugs-one-batch-1`, via `/fix`) — after a hard downward
  flick over a shell surface, the next several wheel-ups do nothing before the pane starts
  scrolling up. Reversing direction should scroll the other way straight away. From
  `plans/shell-pane-fixes/`.

- [x] **"Could not reach musterd." stays after the daemon is back** ✅ done 2026-10-23 (plan `bugs-one-batch-1`, via `/fix`) — after an action fails while
  musterd is down, the action-error line keeps that message once the connection returns, until
  the next action replaces it. It should clear when the daemon is reachable again. From
  `plans/effort/`.

- [x] **The pop-out reader keeps the old dashboard after Update and restart** ✅ done 2026-10-23 (plan `bugs-one-batch-1`, via `/fix`) — dashboard
  windows reload onto the new version; an open pop-out should too. From
  `plans/settings-update-failures/`.

- [x] **running musterd on one profile blocks another** ([#107](https://github.com/Zalaras/muster/issues/107)) ✅ done 2026-10-23 (plan `custom-port`, via `/orchestrate`) — With
  two user profiles on one laptop, musterd running under one profile prevents it from running under
  the other, and the installation cannot be updated from one user despite both being admins.
  Expected: Each user profile should run its own musterd in isolation, and the installation should
  be updatable from either admin user.
  Filed 2026-10-21 from musterd 0.25.1 / Claude Code 2.1.306, focus view, session idle.
  Labels: bug, process, install.

- [x] **Problem with overlap for new note** ([#106](https://github.com/Zalaras/muster/issues/106)) ✅ done 2026-10-26 (plan `remove-unread-right-click-1`, via `/fix`) — Hovering
  the note on a rail card shows it, then about a second later the file path and branch hover appears
  and overlaps the top of the note. Expected: The file and branch hover should only trigger over the
  file and branch, not over the note, or the note should be isolated from it.
  Filed 2026-10-21 from musterd 0.25.1 / Claude Code 2.1.293, focus view, session idle.
  Labels: bug, rail, ux.

- [x] **Sessions survive only one daemon start after their tmux server is gone** ✅ done 2026-11-03 (plan `sweep-2026-11-03-1`, via `/fix`) — filed by the
  developer 2026-09-22 during `rail-card-improvements` planning. After a computer restart, or a
  crash that also took the tmux server, sessions come back once as ended, resumable cards, and
  the next restart of musterd clears the whole rail. A crash must not clear sessions. #47 below
  is the same defect; #39 in Post v1 is the same seam.

- [x] **I lost my session from yesterday (I think)** ([#47](https://github.com/Zalaras/muster/issues/47)) ✅ done 2026-11-03 (plan `sweep-2026-11-03-1`, via `/fix`) — three sessions left open were
  gone after stopping musterd and killing tmux. They should come back on restart as resumable
  rows, even though Claude itself has quit.

- [x] **Focus lands nowhere after a keyboard Dismiss of the effort warning** ✅ done 2026-11-03 (plan `sweep-2026-11-03-2`, via `/fix`) — pressing Dismiss
  on the Focus header's effort-mismatch strip with the keyboard hides the strip and leaves focus
  on the page itself. Focus should land somewhere sensible in the header. From `plans/effort/`.

- [x] **Group arrow for minimise and maximise is too small to see** ([#113](https://github.com/Zalaras/muster/issues/113)) ✅ done 2026-11-03 (plan `sweep-2026-11-03-2`, via `/fix`) — The
  group arrow used to minimise and maximise a group is too small to see. Expected: The group arrow
  should be large enough to see clearly and use to minimise or maximise a group.
  Filed 2026-10-26 from musterd 0.26.0 / Claude Code 2.1.293, focus view, session started.
  Labels: bug, rail, ux.

- [x] **The daemon connection icon in the UI is above the popped out note** ([#116](https://github.com/Zalaras/muster/issues/116)) ✅ done 2026-11-06 (plan `sweep-2026-11-06-1`, via `/fix`) — The
  daemon connection icon in the dashboard is drawn above the popped out note, overlapping it.
  Expected: The popped out note should appear above the daemon connection icon, which should not
  cover it.
  Filed 2026-11-04 from musterd 0.28.0 / Claude Code 2.1.318, focus view, session idle.
  Labels: bug, masthead, documents, ux.

- [x] **Port not saving** ([#120](https://github.com/Zalaras/muster/issues/120)) ✅ done 2026-11-06 (plan `sweep-2026-11-06-2`, via `/fix`) — After setting the
  port to 8766 twice, a plain start still tries port 8765 and fails because the address is already
  in use; the save-port prompt appears but the choice does not persist. Expected: A port the author
  chose and saved should be used on later starts without needing the port flag.
  Reported error: "listen tcp 127.0.0.1:8765: bind: address already in use".
  Filed 2026-11-06 from musterd 0.29.0 / Claude Code 2.1.317, focus view, session idle.
  Labels: bug, settings.

- [x] **IDLE while WORKING** ([#122](https://github.com/Zalaras/muster/issues/122)) ✅ done 2026-11-12 (plan `sweep-2026-11-12-1`, via `/fix`) — A session
  shows as idle on the dashboard while the main session is still working through a turn, possibly
  after switching to the docs tab. Expected: A session that is actively working in a turn should
  show a working state rather than idle.
  Filed 2026-11-10 from musterd 0.29.1 / Claude Code 2.1.322, focus view, session idle.
  Labels: bug, lifecycle.

- [x] **Says Working but is actually Needs Input** ([#123](https://github.com/Zalaras/muster/issues/123)) ✅ done 2026-11-12 (plan `sweep-2026-11-12-1`, via `/fix`) — A
  session is shown as Working in the dashboard while it is actually waiting for the user, which is
  the Needs Input state. Expected: A session that is waiting on the user should be shown as Needs
  Input rather than Working.
  Filed 2026-11-10 from musterd 0.29.1 / Claude Code 2.1.322, focus view, session working; 1 image attached.
  Labels: bug, lifecycle.

- [x] **The loading animation on the shell tab is off-center** ([#126](https://github.com/Zalaras/muster/issues/126)) ✅ done 2026-11-17 (plan `sweep-2026-11-17-1`, via `/fix`) — The
  loading spinner on the shell tab shifts position while it is spinning instead of staying centered.
  Expected: The loading spinner should stay still in the center and only rotate.
  Filed 2026-11-16 from musterd 0.30.0 / Claude Code 2.1.322, focus view, session idle.
  Labels: bug, shell, ux.

- [x] **Keep getting blank session when swapping session** ([#128](https://github.com/Zalaras/muster/issues/128)) ✅ done 2026-11-19 (sweep `temp-blank-session`, fixed by hand on `main`: the auth cookie is named by port, kb:adr/connection-auth-cookie-named-by-port) — Clicking
  another session leaves the session window blank, and clicking back is also blank; a page refresh
  shows nothing for a while before reloading, and the blank state recurs on the next swap. Expected:
  Switching sessions should show the selected session's content right away instead of a blank
  window.
  Filed 2026-11-19 from musterd 0.30.3 / Claude Code 2.1.328, focus view, session working.
  Labels: bug, focus, sessions, perf.

- [x] **A stale terminals list can switch a window away from a terminal it just created** ✅ done 2026-11-20 (plan `stale-terminals-list-1`, via `/fix`) — a
  terminals list sent before a spawn, arriving after the spawn's reply, replaces the new terminal with
  the lowest one. Expected: a terminal the window asked for stays shown until a list that includes it
  arrives. From `plans/better-terminal/`.

- [x] **A new terminal can be treated as already ended while it runs** ✅ done 2026-11-20 (plan `terminal-ended-rule-1`, via `/fix`) — filed by the developer
  2026-11-20 from `plans/stale-terminals-list-1/proposed-backlog.md`. A terminal just made is not
  switched to when a rename or close reply for the same session arrives before the list that
  includes it, or when the daemon's listing right after the spawn fails. Expected: a terminal the
  daemon reports as made is shown while it runs (`kb:adr/surfaces-terminal-ended-read-from-lists`).

- [x] **Stopping musterd waits up to five seconds on a connection that never sent a request** ✅ done 2026-12-02 (plan `sweep-2026-12-01-1`, via `/fix`) —
  stopping or restarting musterd within a few seconds of a dashboard page load takes up to five
  seconds; the E2E harness force-kills its scratch daemon at that mark in about one test in ten, and
  a full sweep takes 17–19 minutes where it took 6–7. Expected: musterd stops promptly when all that
  holds it is a connection that has sent nothing, after a grace of about a quarter of a second; a
  request already in progress still gets its full time to finish. From `plans/gate-run-cost/`.

- [x] ~~**Long background tasks note the session as IDLE**~~ ([#96](https://github.com/Zalaras/muster/issues/96)) — **closed 2026-12-02** (the developer, working as decided: `kb:adr/lifecycle-background-tasks-count-not-state` — idle plus a background-task count — stands): A
  session running a long background task is shown as IDLE on the dashboard, and the author asks
  whether this is intended or whether it should show WORKING. Expected: A session with a long
  background task still running should show WORKING rather than IDLE, unless an existing decision
  says otherwise. May need a decision on what counts as working before it is a fix.
  Filed 2026-10-15 from musterd 0.21.2 / Claude Code 2.1.300, focus view, session idle.
  Labels: bug, lifecycle.

- [x] ~~**planning status dropped after last message**~~ ([#110](https://github.com/Zalaras/muster/issues/110)) — **closed 2026-12-02** (the developer, working as decided: the subagent case of #96; `kb:adr/lifecycle-background-tasks-count-not-state` stands): A
  session in plan mode went to idle after the main session replied that it was waiting on two
  subagents, instead of staying in its planning status. Expected: A session in plan mode that is
  waiting on subagents should keep showing its planning status rather than dropping to idle.
  Filed 2026-10-21 from musterd 0.25.1 / Claude Code 2.1.306, focus view, session idle.
  Labels: bug, lifecycle.
  Researched 2026-11-03 and held out of a `/fix` sweep: nothing here is specific to plan mode — it is
  the same question as #96, and today's behaviour is the accepted
  kb:adr/lifecycle-background-tasks-count-not-state, so a change goes through `/spec` together with
  #96. Research: `plans/sweep-2026-11-03/research/e3.md`.

- [x] **Can't use the select for the group** ([#124](https://github.com/Zalaras/muster/issues/124)) ✅ done 2026-12-02 (the developer confirmed it working; closed with no fix landed) — In
  select mode in the rail, the group's own select-all checkbox cannot be clicked; sessions only
  highlight as selected when each is picked one by one. Expected: The group checkbox should select
  or unselect all sessions in that group at once.
  Filed 2026-11-11 from musterd 0.29.1 / Claude Code 2.1.293, focus view, session started.
  Labels: bug, rail, ux.

- [x] **The focus header squashes a short directory and branch name** ✅ done 2026-12-03 (plan `directory-squash-1`, via `/fix`) — in the focus view header,
  a short directory name (`muster`, `ple…`) and branch name (`main`, `set…`) are cut off with an
  ellipsis even though the header has plenty of empty space to the right. Expected: the directory
  and branch names show in full whenever the header has room for them, and are cut only when space
  truly runs out.

- [x] **Switching tabs in the launch and settings dialogs changes their size** ([#130](https://github.com/Zalaras/muster/issues/130)) — Changing
  the launch dialog's tab (New / Resume) changes its height, and changing the Settings dialog's tab
  (General / Notifications) does the same, which makes the surrounding content jump around.
  Expected: both dialogs keep one size across their tabs so nothing jumps around.
  Filed 2026-11-20 from musterd 0.30.3 / Claude Code 2.1.329, focus view, session idle; Settings
  dialog added 2026-12-06.
  Labels: bug, launch, ux.
  ✅ done 2026-12-08 (plan `muster-plugin-harness`, via `/orchestrate`)

- [x] **Plugin folder rewritten on every daemon start** ✅ done 2026-12-08 (plan `sweep-2026-12-08-1`, via `/fix`) — Every daemon start deletes and rewrites
  the Claude plugin folder, so a running session that reads it at that moment can see a missing or
  half-written file. Expected: a running session always sees a complete old or new copy of each
  file, and an unchanged plugin is not rewritten. From `plans/muster-plugin-harness/`.

- [x] **A client command during daemon startup can fail on the tokens file** ✅ done 2026-12-13 (plan `sweep-2026-12-13-b-1`, via `/fix`) — a `musterd`
  client command run while the daemon is starting can report "not a Muster tokens file" because it
  reads the file part-written. Expected: a client never sees a part-written tokens file, and the
  tokens file has one owner for its location, writing and reading. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **The restart confirm dialog stays open when the daemon goes away** ✅ done 2026-12-13 (plan `sweep-2026-12-13-b-2`, via `/fix`) — every other confirm
  dialog closes when the daemon's status changes; the restart-sessions confirm stays open.
  Expected: it closes like the others, with one shared rule for closing confirm dialogs on a status
  change. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **The Claude restart panel stays put on scroll and resize** ✅ done 2026-12-13 (plan `sweep-2026-12-13-b-2`, via `/fix`) — other anchored panels close
  or move with the page; the restart panel stays where it opened. Expected: it behaves like every
  other anchored panel, through the same popover owner. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **Restarting from the restart panel doesn't mark cards busy** ✅ done 2026-12-13 (plan `sweep-2026-12-13-b-2`, via `/fix`) — during a Stop, Resume or
  Remove the affected rail cards' menus show busy; during a restart from the restart panel they do
  not. Expected: a restart marks its cards busy like any other batch action, through one batch
  path. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **The branch diff compares against the remote's default branch, not the local one** ✅ done 2026-12-18 (plan `sweep-2026-12-18-1`, via `/fix`) — a
  branch made from local `main` with unpushed commits shows those commits in its Branch diff.
  Expected: the Branch diff compares against the local default branch, and the remote's only when
  there is no local one; the viewer says which it used and that it is not the branch this one was
  made from, as an ⓘ beside `Branch` (mockup B, `plans/diff-base/mockups/base-note.html`).
  Filed 2026-12-18.

## Tweaks

- [x] **Add mark unread right click option** ([#103](https://github.com/Zalaras/muster/issues/103)) ✅ done 2026-10-26 (plan `remove-unread-right-click-1`, via `/fix`) — There
  is no right-click option to mark a session as unread or read. Expected: A right-click menu option
  should let the user mark a session as unread or read.
  Filed 2026-10-19 from musterd 0.23.0 / Claude Code 2.1.303, focus view, session idle.
  Labels: enhancement, rail, ux.

- [x] **Add the remove option without me having to Stop** ([#104](https://github.com/Zalaras/muster/issues/104)) ✅ done 2026-10-26 (plan `remove-unread-right-click-1`, via `/fix`) — In
  the right-click menu a session must be stopped before the Remove option becomes available.
  Expected: The right-click menu should offer Remove directly, without requiring the session to be
  stopped first.
  Filed 2026-10-19 from musterd 0.23.0 / Claude Code 2.1.303, focus view, session idle.
  Labels: enhancement, lifecycle, ux.

- [x] **Remove the Stop and Remove buttons from the Focus header** ✅ done 2026-10-26 (plan `remove-unread-right-click-1`, via `/fix`) — filed by the developer
  2026-10-26: "remove the Stop and Remove buttons from the top right in the focus header". Expected:
  the header's top right holds no Stop, Resume or Remove button; a single always-visible ⋯ opens the
  same menu as right-clicking the session's rail card.

- [x] **Adjust right click menu order** ([#115](https://github.com/Zalaras/muster/issues/115)) ✅ done 2026-11-03 (plan `sweep-2026-11-03-2`, via `/fix`) — In
  the right click menu, the Move To entry, including its No group option, sits above other items
  instead of at the bottom. Expected: The Move To entry, including the No group option, should
  appear at the bottom of the right click menu.
  Filed 2026-11-02 from musterd 0.27.2 / Claude Code 2.1.293, focus view, session working.
  Labels: enhancement, rail, ux.

- [x] **Popped out note should stay just on the session** ([#112](https://github.com/Zalaras/muster/issues/112)) ✅ done 2026-11-04 (plan `popped-out-note-enhance`, via `/orchestrate`; approved review cycle 3) — After
  switching sessions, the popped out note stays visible in the newly selected session instead of
  belonging only to the session it was popped out from. Expected: A popped out note should be tied
  to its own session and only show on that session, and the pop out should be movable anywhere in
  the window.
  Filed 2026-10-23 from musterd 0.25.3 / Claude Code 2.1.293, focus view, session idle.
  Labels: enhancement, sessions, documents, ux.

- [x] ~~**If a session just started then we can upgrade that too**~~ ([#118](https://github.com/Zalaras/muster/issues/118)) — **dropped 2026-11-06** (the developer, at the `sweep-2026-11-06` stop; issue closed): a behind `started` session is already offered the upgrade and queued until free, per `kb:adr/restart-busy-sessions-queued-until-free`, which stands. When
  a newer Claude Code version is available for restarting sessions, a session that has just started
  is not offered the upgrade. Expected: A session in the started state should be treated like an
  idle one and be eligible for restart onto the newer Claude Code version.
  Filed 2026-11-05 from musterd 0.29.0 / Claude Code 2.1.318, focus view, session started.
  Labels: enhancement, sessions, lifecycle.

- [x] ~~**Add restart option to right click menu**~~ ([#119](https://github.com/Zalaras/muster/issues/119)) — **dropped 2026-12-02** (the developer: not doing; issue closed): There
  is no restart option in the right click menu, even though a restart mechanism onto the latest
  Claude Code version already exists. Expected: The right click menu should offer a restart action
  so a session can be restarted manually for other reasons, such as reloading an MCP.
  Filed 2026-11-06 from musterd 0.29.0 / Claude Code 2.1.293, focus view, session started.
  Labels: enhancement, rail, lifecycle, ux, claude-code.

- [x] **Rail and focus-header unit tests build fake pages** ✅ done 2026-12-13 (plan `sweep-2026-12-13-1`, via `/fix`) — `render/{sessions,focuskeep,mainhead,locationpanel,hovertip,focusview}.test.ts` hand-build fake DOM elements. Expected: none of them builds a page stand-in and the census no longer lists them; each claim is already checked in a browser, moved to a render test, or tested as a plain function; the rail drag render test checks the card keeps focus, and existing tests check elements are reused when a session's data changes. Filed 2026-12-13. Triage: `plans/_audit/test-audit-2026-12-12/fake-dom-triage/`.

- [x] **Masthead and update unit tests build fake pages** ✅ done 2026-12-13 (plan `sweep-2026-12-13-2`, via `/fix`) — `render/{masthead,update,banner,issue,context,actionerror,dead}.test.ts` hand-build fake DOM elements. Expected: none of them builds a page stand-in and the census no longer lists them; each claim is already checked in a browser, moved to a render test, or tested as a plain function; and the Updates section's busy state is checked in a browser. Filed 2026-12-13. Triage: `plans/_audit/test-audit-2026-12-12/fake-dom-triage/`.

- [x] **Tiles, settings, launch and notify unit tests build fake pages** ✅ done 2026-12-13 (plan `sweep-2026-12-13-3`, via `/fix`) — `render/{tiles,dragreorder,settings,options,selectbar,surfaceseg,dropguard,anchored,effortstrip,launch,launchpast}.test.ts` and `features/notify.test.ts` hand-build fake DOM elements. Expected: none of them builds a page stand-in and the census no longer lists them; each claim is already checked in a browser, moved to a render test, or tested as a plain function. Filed 2026-12-13. Triage: `plans/_audit/test-audit-2026-12-12/fake-dom-triage/`.

- [x] **The unit lint only warns on fake pages and flags seven that are not** ✅ done 2026-12-13 (plan `sweep-2026-12-13-4`, via `/fix`) — `unit-lint.sh` warns, never fails, on a Vitest file building a page stand-in, and its census flags 7 files that build none. Expected: a page stand-in fails the lint, and the census reports 0 with those 7 no longer flagged. After the three fake-page entries above land. Filed 2026-12-13. Triage: `plans/_audit/test-audit-2026-12-12/fake-dom-triage/`.

- [x] **The Muster session variable is named in two packages** ✅ done 2026-12-13 (plan `sweep-2026-12-13-b-1`, via `/fix`) — the `MUSTER_SESSION` environment variable name is defined separately by the tmux client and by the Claude Code adapter. Expected: one owner for the name, beside the data-dir variable, that both use. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **Notes and the docs reader render markdown separately** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-3`, via `/fix`) — a session note and a file in the
  docs reader each put their own markdown rendering together (body, frontmatter table, diagrams), so
  a change to how markdown renders has to be made twice, and the two already differ: a link in a
  note opens a new tab, a link in the reader does not. Expected: one markdown owner that both call,
  so the same markdown renders the same in both, with any difference (such as link targets) an
  explicit option of that owner (`docs/conventions.md` § Design, a second user gets its own owner).
  Filed 2026-12-13.

- [x] **The docs reader's layout exists twice** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-3`, via `/fix`) — the reader's page structure is written out in both
  the dashboard page and the pop-out docs page, so every reader layout change has to be made twice.
  Expected: one owner builds the reader's structure for both. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **Pop-out pages each repeat the dashboard's startup** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-3`, via `/fix`) — the docs and note pop-out pages each repeat the same startup steps (theme, update restart, clock, connection, socket), and their `?session=` links are built in two places. Expected: one pop-out owner that starts a page and builds its link, which both pages and their openers use. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **The rail timer tip behaves unlike other hover tips** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-4`, via `/fix`) — the rail card's timer tip keeps
  its own show, close and refresh rules, which already differ from the shared hover tip's. Expected:
  every hover tip, the timer tip included, comes from one owner and behaves the same. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **Shortcut labels are typed by hand** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-4`, via `/fix`) — buttons, tooltips and the page show chords such as ⌥⌘G, ⌥⌘N and ⌘↑ as hand-typed text, apart from the shortcuts table that binds them. Expected: every shown chord comes from the shortcuts table, so changing a binding changes its label. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **"musterd unreachable" reads differently in the reader and note window** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-5`, via `/fix`) — the docs reader
  and the note window show different unreachable texts, and the "connecting…" word is defined in
  more than one place. Expected: connection wording comes from one owner, so every surface says the
  same thing. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **The note glyph's look is decided in two places** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-5`, via `/fix`) — the rail and the tiles each decide the note glyph's class from whether a session has a note, and its markup is in the page twice. Expected: one owner for the glyph that both use. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **Plurals are written six ways** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-5`, via `/fix`) — six places pluralise a count with their own wording rule. Expected: one plural helper every count uses. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **"Is this path inside that folder" is written four times** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-6`, via `/fix`) — the reader, self-update, plan lookup and session location each check whether a path sits under a folder in their own way (one by string prefix), and "resolve the path or clean it" is written several times too. Expected: one small path owner that every caller uses. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **The test transcript helper copies Claude Code's folder naming** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-6`, via `/fix`) — the test helper that writes transcripts names their folder with its own copy of Claude Code's path encoding, which already lacks production's length limit. Expected: the test helper asks the adapter for the path, so tests and production can't disagree. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **A render fixture writes a raw Claude Code transcript line** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-6`, via `/fix`) — one render fixture scenario writes a Claude Code `init` transcript line by hand instead of through the adapter's test helpers, the one place Claude Code's format may live. Expected: the line comes from the adapter's test helpers like the scenario's other lines. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **The note route borrows ingest's request-size cap** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-7`, via `/fix`) — the note save route limits its request body with the hook ingest's 20 MiB cap, so changing ingest's cap changes the note route's. Expected: each route owns its own cap, sized for what it accepts. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **Two ways to run the open command** ✅ done 2026-12-14 (plan `sweep-2026-12-13-b-7`, via `/fix`) — the daemon runs the `-open-cmd` program once to open the dashboard at startup and again, separately, for terminal links, each with its own timeout, and the default `open` is spelled in two places. Expected: one opener with one default that both use. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [x] **The diff viewer forgets the chosen scope** ✅ done 2026-12-18 (plan `sweep-2026-12-18-1`, via `/fix`) — after choosing `Branch`, switching to
  another surface and reopening the diff, it opens on `Uncommitted` again. Expected: reopening the
  diff shows the scope last chosen for that session. Filed 2026-12-18.

## Features

- [x] **Need a way to restart all claude session with latest Claude version** ([#88](https://github.com/Zalaras/muster/issues/88)) ✅ done 2026-11-04 (plan `restart-latest-claude`, via `/orchestrate`; approved review cycle 2) —
  after Claude Code updates, the developer wants to restart every session onto the new version
  with each one resumed where it was, and also to restart just one session or just one group.
  Restart-all only: per-session and per-group restart were dropped by the developer at planning (2026-11-04).

- [x] **Code diff viewing** ✅ done 2026-11-20 (plan `diff-viewer`, via `/orchestrate`; approved review cycle 3) —
  view a session's code diff directly in the dashboard. Revisits
  `kb:adr/nongoal-diff-review-placeholder-button` (today's placeholder just opens the worktree
  in an editor, an acknowledged hack); would need a superseding ADR before being planned.

- [x] ~~**Add notifications**~~ ([#131](https://github.com/Zalaras/muster/issues/131)) — **closed 2026-12-02** (the developer, after the `notifications` plan shipped in-browser notifications in a7bc731c; delivery with the browser closed not pursued): Notifications
  that only appear in the browser can be missed, since the dashboard may not be in view. Expected:
  The daemon should handle notifications so they are delivered even when the browser is not open or
  visible.
  Filed 2026-11-20 from musterd 0.30.3 / Claude Code 2.1.329, focus view, session working.
  Labels: enhancement, process.

- [x] **Claude uses Muster through a skill plugin** ([#125](https://github.com/Zalaras/muster/issues/125)) — The
  author wants Claude to interact with Muster, with reading and writing a session's note as the
  first proof of concept. Expected: Muster ships a Claude Code plugin (a `muster` skill covering
  everything the `musterd` CLI offers, the note's read, create, edit and delete included) and loads it only into
  the sessions it launches, with `--plugin-dir`, never into the repo or `~/.claude`. The launch
  dialog has an opt-in, kept on the session, so resume and restart load it again. The skill stays a
  short command index that points at `musterd help <command>`, so it grows with the CLI, and its
  description names Muster so ordinary note-taking does not trigger it.
  Measured 2026-12-07 (24 fresh `claude -p` runs, Sonnet and Opus, all passed): plain CLI
  exploration averaged 8.7 s / 5.8 turns on Sonnet, an injected cheat sheet 3.5 s / 2.3 turns, a
  skill 6.0 s / 4.5 turns, at about the same cost. Trigger test: the skill fired on the three
  Muster or "session note" prompts and on none of four plain notes prompts.
  Filed 2026-11-11 from musterd 0.29.1 / Claude Code 2.1.293, focus view, session working.
  Labels: enhancement, sessions.
  ✅ done 2026-12-08 (plan `muster-plugin-harness`, via `/orchestrate`)

## Enhancements

- [x] **Tiles per group** ✅ done 2026-12-04 (plan `grouped-tile-view`, via `/orchestrate`; approved review cycle 4) — a Tiles view scoped to one group (the grid holds that group's live sessions, the strip the rest of it), reached from the group's ⋯ menu. The grid and strip ignore groups today. The tile footer's live (Stop) versus ended (age, Resume, Remove) row shapes, and the layout shift between them, are reworked here too, matching the Focus header's single Stop/Resume button (plan `title-crop-stop-resume-button` left the footer alone, 2026-10-13).

- [x] **Option to hide ended session in tile view** ([#134](https://github.com/Zalaras/muster/issues/134)) ✅ done 2026-12-04 (plan `grouped-tile-view`, via `/orchestrate`; approved review cycle 4) — Ended
  sessions stay visible in the tile view and in the rail cards, adding clutter with no easy way to
  hide them. Expected: There should be an easy toggle to hide ended sessions in tile view, a similar
  filter for rail cards, and possibly a global setting for the default on launch.
  Filed 2026-12-02 from musterd 0.35.2 / Claude Code 2.1.322, tiles view, session working.
  Labels: enhancement, tiles, rail, ux.

- [x] **Find a way to get claude tmp files** ([#121](https://github.com/Zalaras/muster/issues/121)) ✅ done 2026-11-12 (plan `claude-tmp-files`, via `/orchestrate`; approved review cycle 3) — Claude
  often writes markdown files into a temporary Claude directory whose path appears to include the
  session id, and the author cannot see them in the file explorer. Expected: The dashboard should
  provide a way to find and view the files Claude writes to its temporary session directory in the
  file explorer.
  Filed 2026-11-06 from musterd 0.29.0 / Claude Code 2.1.319, focus view, session idle.
  Labels: enhancement, documents, claude-code.

- [x] **Richer terminal functionality** ✅ closed 2026-12-01 (the developer, as enough for now after plan `global-terminal` shipped the Terminal view, terminal links, copy on select and ⌘K) — a second pass over the shell. The first pass
  (`plans/plain-terminal-session/spec.md`, #21 — cross-reference; the owning entry is in the history file)
  deliberately ships the smallest useful shell: one per Claude session, tethered to its
  directory, ephemeral. What a second pass could pick up, once there's real usage behind the
  choices rather than guesses — these are examples, not a committed list: a true `kind:
  "shell"` session row (own state, rail card, `⌥⌘1–9` addressability); a global terminal
  untethered from any session, with its own directory picker; VS Code-style shell restore
  across daemon restarts instead of reconcile killing orphans; a real tab strip rather than
  a single toggle; a rail-card marker so a shell
  running in a session you aren't viewing is visible in Focus view. Wants a `/spec` pass.

- [x] **Six command-line gaps the Muster plugin's evals found** — filed by the developer
  2026-12-08, from the 2026-12-07 eval run (`plans/muster-plugin/results.md`, #125).
  - `musterd session unread <id> on` exits 0 on a session that is not idle and marks nothing.
    Expected: it says the session was not marked, and exits non-zero.
  - A command cannot name the session it runs in without that session's id. Expected: a way to
    say "this session".
  - `musterd help diff comment` and `musterd help diff tick` show neither the comment's JSON nor
    what a tick key is. Expected: each shows the shape, with an example.
  - `musterd version` is not a command; the version is only in `musterd status`. Expected:
    `musterd version` prints it.
  - `musterd session note` can only replace the whole note. Expected: a way to add to it.
  - Under a daemon started with `-data-dir`, a `musterd` command run inside one of its sessions
    reaches the default data directory's daemon. Expected: it reaches the daemon that launched
    the session.
  ✅ done 2026-12-08 (plan `muster-plugin-harness`, via `/orchestrate`)
