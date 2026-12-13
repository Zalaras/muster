# Plan: sweep-2026-12-13-b-1

**Format**: 2
**Status**: completed
**Shape**: fix
**Work Type**: daemon
**E2E Scope**: none
**Fixture plan**: none
**Render fixtures**: none
**Features**: connection, cli
**Touches**: ingest, surfaces, launch
**Description**: The tokens file gets one owner (`internal/clientauth`) for its location, its atomic write and its read, so a client command run while the daemon starts never reads it part-written; the `MUSTER_SESSION` variable name gets the same single owner beside the data-dir variable.

## Symptom

### e1 — A client command during daemon startup can fail on the tokens file

- [ ] **A client command during daemon startup can fail on the tokens file** — a `musterd`
  client command run while the daemon is starting can report "not a Muster tokens file" because it
  reads the file part-written. Expected: a client never sees a part-written tokens file, and the
  tokens file has one owner for its location, writing and reading. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

### e9 — The Muster session variable is named in two packages

- [ ] **The Muster session variable is named in two packages** — the `MUSTER_SESSION` environment variable name is defined separately by the tmux client and by the Claude Code adapter. Expected: one owner for the name, beside the data-dir variable, that both use. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

## Findings

Full research, `## Answers` included: `plans/sweep-2026-12-13-b/research/e1.md`,
`plans/sweep-2026-12-13-b/research/e9.md`. The agents read those files for the per-line detail;
what binds is below.

### e1

**Reproduced** (research, a scratch test through `go test -overlay`, no tree edit): a writer loop
on today's `writeTokensFile` against a reader doing what `cli.locate` does —

```
--- FAIL: TestScratch_TokensFileReaderNeverSeesPartialWrite (44.71s)
    zz_race_test.go:39: part-written reads: 31255 / 200000
```

— and with `tokens.go` overlaid to write through `atomicfile.Write`, nothing else changed:
`part-written reads: 0 / 200000`, PASS.

**Cause.** `cmd/musterd/tokens.go:70` writes with `os.WriteFile`, which truncates the existing file
and then writes it; the daemon does this on every startup (`cmd/musterd/main.go:437`) after the
listener is bound. A client reading between the truncate and the write gets an empty or short file,
and `internal/cli/client.go:47-51` reports "is not a Muster tokens file". The repo's atomic writer
(`internal/atomicfile.Write`: temp file, fsync, rename) is not used. Under that sits ownership: the
file's location (the default data dir in `internal/cli/client.go:24`, the joined path built at
`tokens.go:69` and `client.go:39`), its writing (`cmd/musterd/tokens.go`) and its reading and
validation (`cli.locate`) live in three packages; `internal/clientauth` holds only the name and the
struct. Nothing made writer and reader agree on an atomicity rule.

**What did not hold.** Nothing — held as written.

**Left to the implementer by the research** (no developer decision needed): the shape of
`ReadTokens`' errors (sentinel or typed), so long as `cli.locate` keeps its four user-facing
messages exactly; and the `cmd/musterd` black-box tests reading the file through the owner's struct
instead of a private copy of it.

**Developer's answer (2026-12-13)**: go.

### e9

**Reproduced**: `rg -n 'const .*= "MUSTER_(SESSION|DATA_DIR)"' --type go` prints one declaration of
the data-dir name (`internal/clientauth/clientauth.go:5`) and two of the session name
(`internal/tmux/tmux.go:26`, `internal/claudecode/settings.go:26`). The only thing tying the two is
a test asserting they are equal (`internal/server/shells_test.go:422`). Four more hand-spelled
copies of the name sit in `tools/plugin-eval/run.go:288` and `tools/plugin-eval/world.go:222,283,334`.

**Cause.** tmux declared its own copy for the environment scrub (862678bc) instead of extracting an
owner; the adapter's declaration (`settings.go:21-26`) is the original. `MUSTER_SESSION` is a Muster
name, not a Claude Code format fact, so moving it out of `internal/claudecode` does not weaken that
package's boundary; `internal/clientauth` imports nothing internal, `internal/tmux` already imports
it, and `internal/claudecode` importing it adds no cycle. `internal/cli/call.go` uses
`internal/claudecode` only for this name, so that import goes away.

**What did not hold.** Nothing. No other variable name is declared in two packages.

**Developer's answer (2026-12-13)**: go, `tools/plugin-eval` literals move too.

## Requirements

### Must Have

- **REQ-1**: A reader never sees a part-written tokens file: every write replaces the file by
  rename (a new file, never an in-place rewrite), so a read concurrent with any number of writes
  returns one complete version. (e1) → D1
- **REQ-2**: The tokens file is still mode 0600 after every write, including a write of identical
  content over a file whose mode was loosened. (e1) → D1
- **REQ-3**: `internal/clientauth` is the one owner of the tokens file: `clientauth.DefaultDataDir()`
  (the default data dir), `clientauth.WriteTokens(dataDir, TokensFile) error` (through
  `atomicfile.Write`, then the mode forced) and `clientauth.ReadTokens(dataDir) (TokensFile, error)`
  (read, decode, non-empty `uiToken`). No other production package declares the default data dir or
  joins the tokens file's name onto a directory; the daemon and the client both call the owner.
  (e1) → D5, D6
- **REQ-4**: The client's four exit-3 messages are unchanged, with their wrapped causes: "no
  tokens.json in … : Muster has not run with that data directory" (`fs.ErrNotExist`), "cannot read
  tokens.json in …" (the read error), "… is not a Muster tokens file: …" (the JSON error) and "… is
  not a Muster tokens file: no uiToken". (e1) → D2
- **REQ-5**: `clientauth.SessionEnvVar` is the one declaration of the `MUSTER_SESSION` name, beside
  `DataDirEnvVar`; the tmux scrub, the generated wrapper script, the pane environment at launch,
  the client's `this` session lookup and `tools/plugin-eval` all use it, and no other non-test Go
  file under `internal`, `cmd` or `tools` spells the name. The pane still never inherits the
  variable from the tmux client's environment and the wrapper still reads it. (e9) → D3, D4, D7, D8

## Affected Files

### Daemon (daemon-impl)

- `internal/clientauth/clientauth.go` — REQ-3: `DefaultDataDir` (moved from `internal/cli`),
  `WriteTokens`, `ReadTokens`; imports `internal/atomicfile`. REQ-5: `SessionEnvVar`.
- `cmd/musterd/tokens.go` — REQ-1, REQ-3: `writeTokensFile` is removed.
- `cmd/musterd/main.go` — REQ-3: the `-data-dir` default comes from `clientauth.DefaultDataDir()`
  (:159); `prepareServing` writes through `clientauth.WriteTokens` (:437).
- `internal/cli/client.go` — REQ-3, REQ-4: its default-data-dir function is removed; `locate` calls
  `clientauth.ReadTokens` and maps its errors onto the same `unreachablef` messages.
- `internal/cli/call.go` — REQ-3: `clientauth.DefaultDataDir()` (:53). REQ-5: the three uses at
  :177-181 become `clientauth.SessionEnvVar`; the `internal/claudecode` import goes.
- `internal/claudecode/settings.go` — REQ-5: its declaration and comment (:21-26) are removed; the
  wrapper script body (:363) uses `clientauth.SessionEnvVar`.
- `internal/tmux/tmux.go` — REQ-5: its declaration (:26) is removed; the scrub (:797) and the
  comment above it (:790) use `clientauth.SessionEnvVar`.
- `internal/server/launcher.go` — REQ-5: the pane environment (:228) uses `clientauth.SessionEnvVar`.
- `tools/plugin-eval/run.go`, `tools/plugin-eval/world.go` — REQ-5: the hand-spelled name
  (run.go:288, world.go:222,283,334) becomes `clientauth.SessionEnvVar`.

Sanctioned test-file breakage (daemon-impl's Handoff names each; daemon-tests repairs them):
`cmd/musterd/tokens_test.go`, `cmd/musterd/dispatch_test.go`, `internal/server/shells_test.go`,
`internal/server/plugin_harness_test.go`.

### Tests (daemon-tests — not daemon-impl)

- `cmd/musterd/tokens_test.go` — new, red-first (see Proof); re-homed to
  `internal/clientauth/clientauth_test.go` after green and deleted here.
- `internal/clientauth/clientauth_test.go` — REQ-1, REQ-2, REQ-3: the writer and reader tests.
- `cmd/musterd/dispatch_test.go` — :81, :100 read the default from `clientauth`.
- `cmd/musterd/onexit_test.go`, `cmd/musterd/open_test.go`, `cmd/musterd/port_proc_test.go` — the
  private copy of the tokens-file struct (onexit_test.go:114-121) and the two hand-joined reads
  (onexit_test.go:227, open_test.go:104) move onto `clientauth.TokensFile` / `clientauth.ReadTokens`;
  the JSON keys stay what `TestTokensFileKeys` pins.
- `internal/server/shells_test.go` — `TestTmuxScrubbedEnvVarNameMatchesTheWrapperContract` is
  deleted: with one declaration it compares a constant with itself.
- `internal/server/plugin_harness_test.go` — :337 uses `clientauth.SessionEnvVar`.
- `internal/cli/helpers_test.go`, `internal/cli/plugin_harness_test.go`, `internal/cli/errors_test.go`
  — a fixture that writes a *valid* tokens file may write it through the owner; the deliberately
  malformed ones stay hand-written. The assertions of `TestExitErrorKeepsItsCause` do not change.

## Proof

- **e1, red today and green after** — written by **daemon-tests**, red-first, in
  `cmd/musterd/tokens_test.go` (package `main`), against today's `writeTokensFile`, because the
  owner's functions do not exist yet and a red-first test must compile:
  - `TestWriteTokensFile_ReplacesTheFileRatherThanRewritingIt` — write once, `os.Stat`, write
    different content, `os.Stat` again; failing assertion today
    `assert.False(t, os.SameFile(before, after))` (an in-place rewrite keeps the inode, a rename
    replaces it). Deterministic.
  - `TestWriteTokensFile_ReaderNeverSeesAPartWrittenFile` — one goroutine alternates the writer
    between two token values until the test ends; the test reads the file 20 000 times, decoding it
    and checking `uiToken` as `cli.locate` does; failing assertion today: the count of reads that
    failed to decode or carried neither value is zero (about 15 % fail today).

  After green the writer these two call no longer exists in `cmd/musterd`. daemon-tests' ordinary
  pass re-homes both, unchanged in what they assert, to `internal/clientauth/clientauth_test.go` as
  `TestWriteTokens_ReplacesTheFileRatherThanRewritingIt` and
  `TestWriteTokens_ReaderNeverSeesAPartWrittenFile` (calling `WriteTokens` and `ReadTokens`), deletes
  `cmd/musterd/tokens_test.go`, and adds there, green from the start:
  `TestWriteTokens_ForcesMode0600OnIdenticalRewrite` (write, `chmod 0644`, write the same content,
  assert mode `0600` — guards `atomicfile.Write`'s identical-content early return) and a
  `TestReadTokens` table for the four error cases with their wrapped causes. The red-first run is
  the re-homed pair's red evidence (kb:lesson/rehomed-guard-claim-shown-red-first): the move
  changes the function called, not the assertion.
- **e1, pin, green today and after** — `internal/cli/errors_test.go` `TestExitErrorKeepsItsCause`
  and `TestNoTokenInMalformedTokensFiles`, unchanged: the client's messages and causes (D2).
- **e9** — a constant de-duplication has no behaviour a test could falsify (the one test tying the
  two declarations is green today and stops compiling). Its Proof is the checks lines D7 and D8, red
  today on the files Affected Files names; no agent writes them, the orchestrator runs them before
  and after. The existing guards D3 (the pane never inherits the variable) and D4 (the wrapper reads
  it) stay green.
- **e1, ownership** — checks lines D5 and D6, red today on `internal/cli/client.go`,
  `cmd/musterd/tokens.go` and the three `cmd/musterd` test files; orchestrator-run.

## Edge Cases

1. The daemon restarts on the same port, so the tokens file's content is identical: the atomic
   writer skips the rename, and the mode is still forced to 0600 → D1
2. The tokens file is missing, unreadable, not JSON, or has no `uiToken`: the client's message and
   wrapped cause for each are what they were → D2

## Acceptance Criteria

### Automated Checks

```checks
D1 go test -count=1 -run 'Tokens' ./internal/clientauth/ ./cmd/musterd/
D2 go test -count=1 ./internal/cli/
D3 go test -count=1 -run 'TestNewSession_PaneNeverInheritsMusterVariablesFromTheClientEnvironment' ./internal/tmux/
D4 go test -count=1 -run 'TestWriteWrapperScripts' ./internal/claudecode/
D5 ! rg -n 'func DefaultDataDir|filepath\.Join\([^)]*TokensFileName' --type go -g '!internal/clientauth/**' -g '!**/*_test.go' internal cmd tools
D6 ! rg -n 'tokensFileShape' --type go internal cmd
D7 ! rg -n '"MUSTER_SESSION"' --type go -g '!*_test.go' -g '!internal/clientauth/**' internal cmd tools
D8 ! rg -n 'MusterSessionEnvVar' --type go internal cmd tools test
D9 make lint
```

### Reviewer-Verified

- `cli.locate`'s four messages read exactly as before (REQ-4), and `ReadTokens` carries no
  user-facing wording of its own that the client then repeats.
- `internal/clientauth` stays a leaf: it imports `internal/atomicfile` and nothing else internal.
- The black-box wire assertions that spell the variable name literally in test files
  (`internal/tmux/tmux_test.go`, `internal/claudecode/settings_test.go`,
  `internal/cli/plugin_harness_test.go`, `test/canary/harness_test.go`) are unchanged.

## Doc Delta

No feature spec sentence changes: `docs/features/cli/spec.md` names the file and the exit-3 causes,
which stay true; `cmd/musterd/CLAUDE.md:17` ("rewritten and re-chmodded 0600 on every startup")
stays true.

**diagram** (`docs/diagrams/daemon-components.md`, kb:diagram/daemon-components) — becomes true:
`internal/clientauth` owns the tokens file's name, shape, default data dir, atomic write and read,
the auth cookie's name rule, and the two pane variable names; it imports `internal/atomicfile`
(new edge); `internal/claudecode` imports `internal/clientauth` for the `MUSTER_SESSION` name (new
edge); `internal/tmux` and `internal/server` take both variable names from it. Stops being true:
the `cmd → cli` edge's "default data dir" (the edge keeps "runs a command word"); the
`cli → claudecode` edge (`Rel(cli, cc, …)`), which no longer exists.

## Out of scope

- `web/e2e/helpers/daemon.ts:505`, `Makefile:256-257` and `internal/claudecode/plugin_test.go:222`
  read `tokens.json` from outside Go or as a fixture path; they consume the file format and cannot
  import a Go owner.
- The `MUSTER_RESTARTED` literal spelled three times inside `cmd/musterd` (main.go:276,277;
  update.go:39) — one package, a separate matter from e9.
