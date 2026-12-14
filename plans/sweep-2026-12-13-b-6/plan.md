# Plan: sweep-2026-12-13-b-6

**Format**: 2
**Status**: completed
**Shape**: refactor
**Work Type**: daemon
**E2E Scope**: none
**Fixture plan**: none
**Render fixtures**: none
**Features**: reader, card-location
**Touches**: update, launch, past-sessions, ingest, connection, focus, canary
**Description**: "Is this path inside that folder" and "resolve the path or clean it" get one owner (`internal/pathutil`) that every caller uses; the test transcript helper stops copying Claude Code's folder naming and is handed the path the adapter computes; the render fixture's `init` transcript line comes from the adapter's test helpers.

## Symptom

### e10 — "Is this path inside that folder" is written four times

- [ ] **"Is this path inside that folder" is written four times** — the reader, self-update, plan lookup and session location each check whether a path sits under a folder in their own way (one by string prefix), and "resolve the path or clean it" is written several times too. Expected: one small path owner that every caller uses. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

### e13 — The test transcript helper copies Claude Code's folder naming

- [ ] **The test transcript helper copies Claude Code's folder naming** — the test helper that writes transcripts names their folder with its own copy of Claude Code's path encoding, which already lacks production's length limit. Expected: the test helper asks the adapter for the path, so tests and production can't disagree. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

### e14 — A render fixture writes a raw Claude Code transcript line

- [ ] **A render fixture writes a raw Claude Code transcript line** — one render fixture scenario writes a Claude Code `init` transcript line by hand instead of through the adapter's test helpers, the one place Claude Code's format may live. Expected: the line comes from the adapter's test helpers like the scenario's other lines. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

No GitHub issue.

## Findings

Full research, `## Answers` included: `plans/sweep-2026-12-13-b/research/e10.md`, `e13.md`,
`e14.md`. The agents read those files for the per-line detail; what binds is below.

### e10

**Reproduced** (research, a scratch program): the three containment methods disagree —

```
dir=/a/b   path=/a/b       rel+IsLocal=true  elsewhere-prefix=true  confine-prefix=false
dir=/a/b   path=/a/b/c     rel+IsLocal=true  elsewhere-prefix=true  confine-prefix=true
dir=/a/b   path=/a/bc      rel+IsLocal=false elsewhere-prefix=false confine-prefix=false
dir=/a/b   path=/a/b/../bc rel+IsLocal=false elsewhere-prefix=true  confine-prefix=true
dir=/      path=/x         rel+IsLocal=true  elsewhere-prefix=true  confine-prefix=false
dir=/a/b/  path=/a/b/c     rel+IsLocal=true  elsewhere-prefix=true  confine-prefix=false
dir=/a/b   path=a/b/c      rel+IsLocal=false elsewhere-prefix=false confine-prefix=false
```

**Cause.** Containment is written five times: `internal/reader/reader.go:41` (`lexicallyUnder`,
Rel + IsLocal) and `:71,76` (`Confine`, a string prefix on `dir + separator`),
`internal/selfupdate/install.go:126` (`withinDir`, Rel + IsLocal, arguments `(path, dir)`),
`internal/claudecode/plan.go:109-119` (inline Rel + IsLocal), `internal/session/location.go:38`
(`Elsewhere`, a string prefix). "Resolve the symlinks, else clean" is written in
`internal/session/location.go:41` (`ResolvePath`), `internal/gitutil/gitutil.go:128`
(`resolveFrom`: join a relative path to dir first), `internal/claudecode/launchtranscripts.go:54`
(`resolveTranscriptDir`), `internal/session/addeddirs.go:32-35` (join, then `ResolvePath`) and
`internal/claudecode/claudecodetest/transcripts.go:30-34` (inline; e13 deletes it).

**Found at plan time, beyond the research's list** (measured on this tree with
`rg -n 'EvalSymlinks\([^)]*\); \w+ == nil' --type go internal cmd test`): three more
"resolve, else keep" copies the research either did not list or classed as failing hard —
`cmd/musterd/main.go:222` (the running binary's path), `internal/server/renderfix.go:120` (the
render rig's root) and, in the canary harness, `test/canary/claudebin_test.go:31` and
`test/canary/harness_turns_test.go:394`. They are the same idea and move with the rest
(kb:adr/process-extraction-moves-every-copy). The research's ownership check also matched
the open-path handler's `strings.HasPrefix(raw, "/")` (an is-absolute test in `internal/server`,
not containment); the check below is tightened to a prefix on `dir + separator` so it stays out.

**What did not hold.** The entry's "four times": containment is five copies (the reader has two).

**Developer's answer (2026-12-13)**: go with the recommendation — keep the reader security
check's exact current rule (`Under(dir, p) && p != dir` for `Confine`); zero behaviour drift.

One residue of that rule, as the research measured it (the `dir=/` row above): with the old
string prefix a reader directory of `/` confined nothing (`//` never matched); with
`Under(dir, p) && p != dir` it confines every `.md` under `/`, which is what
kb:adr/reader-served-paths-confined-to-directory-or-plan says ("under `s.Dir`") and what
`PathQualifies` already did. No other input changes. Named again under Reviewer-Verified and in
the result so the developer sees it at `/land`.

### e13

**Reproduced**: `rg -n 'A-Za-z0-9-|EvalSymlinks' internal/claudecode/launchtranscripts.go
internal/claudecode/claudecodetest/transcripts.go` prints the encoding regex and the resolve step
in both files. An import of the adapter from the helper package is a cycle (research: `go vet` —
"import cycle not allowed in test", ten `package claudecode` test files import `claudecodetest`).

**Cause.** `internal/claudecode/claudecodetest/transcripts.go:11-17,31-35` copies
`nonTranscriptDirChar` and the resolve-and-clean step from
`internal/claudecode/launchtranscripts.go:44-58`; its comment calls the copy sanctioned because
the adapter exported nothing for it. `claudecode.TranscriptPath` has been exported since.

**What did not hold.** "Already lacks production's length limit" — `TranscriptPath` applies no
cut either; the two produce the same path today. A duplication, not a behaviour bug.

**Developer's answer (2026-12-13)**: go, with the recommendations (shape B: `WriteTranscript`
takes the transcript file's path; callers get it from `claudecode.TranscriptPath`).

### e14

**Reproduced**: the D10 search (the hand-spelled line, over `internal/server`, `cmd` and
`internal/session`) prints `internal/server/renderfix_scenarios_reader.go:96`; `rg -n
'"init"|subtype' internal/claudecode --glob '*.go'` prints nothing (no builder exists). Baseline: `make -s check-render-fixtures` —
`render fixtures up to date (144 scenarios)`.

**Cause.** `writeReaderPlan` (`//go:build renderfix`) spells the transcript `init` line inline
beside a `claudecodetest.PlanAttachmentLine` call
(kb:adr/ingest-wire-shaped-fixtures-via-claudecodetest).

**What did not hold.** The research gives the edit to daemon-tests ("both files are test code").
Neither file is a `_test.go` file, and `.claude/hooks/pretool-guard.py` lets daemon-tests write
only `*_test.go`, `testdata/` and `test/**`; both edits are daemon-impl's.

**Developer's answer (2026-12-13)**: go with the recommendation — e14 stays the single init
line; the other hand-written hook bodies in Go tests are filed as their own TODO entry (done:
`TODO.md`, "Go tests outside the adapter hand-write Claude Code hook payloads").

## Requirements

### Must Have

- **REQ-1**: `internal/pathutil` is the one owner of path containment and resolve-or-clean, a
  leaf package importing only the standard library: `Under(dir, path string) bool` — lexical,
  `filepath.Rel` then `filepath.IsLocal`, true for `dir` itself, no filesystem access;
  `Resolve(path string) string` — `filepath.EvalSymlinks`, else `filepath.Clean` of the input;
  `ResolveFrom(dir, path string) string` — a relative `path` is joined to `dir`, then `Resolve`.
  (e10) → D2
- **REQ-2**: Every copy is on the owner: no Go file under `internal` or `cmd` outside
  `internal/pathutil` (test files apart) declares a containment or resolve helper of its own,
  calls `filepath.IsLocal`, or tests containment by a string prefix on `dir + separator`; and no
  Go file under `internal`, `cmd` or `test`, test files included, hand-rolls "resolve the
  symlinks, else keep the path". `session.ResolvePath` no longer exists. (e10) → D6, D7
- **REQ-3**: `session.Elsewhere` decides its non-git branch by path components, never by string
  prefix: a Claude directory that only spells its way through the launch directory
  (`/scratch/../scratch2`) is elsewhere. Every row `TestElsewhere` holds today reads as before.
  (e10) → D1
- **REQ-4**: The reader's serving confinement keeps its rule — a requested file is served when
  it sits under the resolved directory (or the resolved scratch directory) and is not that
  directory itself, `Under(dir, p) && p != dir` — and its symlink resolve-or-reject is untouched.
  The change signal's scope test (`PathQualifies`) keeps the inclusive rule. (e10) → D3
- **REQ-5**: Nothing else a caller observes changes: self-update's Homebrew classification, the
  default-plans-directory test, added-directory normalisation, the repo poll's location, git
  worktree detection and the past-sessions listing answer as before. (e10) → D3, D4, D5
- **REQ-6**: `claudecodetest.WriteTranscript(t testing.TB, path string, lines ...string)` writes
  `lines` to the transcript file at `path`, creating its folder, and returns nothing; the package
  holds no folder-name encoding and resolves no symlink. Callers pass the path
  `claudecode.TranscriptPath(root, dir, id)` returns, so a fixture lands where
  `claudecode.PastSessions` looks by construction. (e13) → D5, D8, D9
- **REQ-7**: `claudecodetest.InitLine()` returns the transcript `init` line
  (`type: system`, `subtype: init`), and the reader render scenario writes that instead of a
  hand-spelled literal; the generated render fixtures are byte-identical. (e14) → D10, D11

## Affected Files

### Daemon (daemon-impl)

- `internal/pathutil/pathutil.go` — REQ-1: new; `Under`, `Resolve`, `ResolveFrom`. Its sibling
  leaf packages are `internal/atomicfile`, `internal/boundedwait`, `internal/keyedlock`.
- `internal/reader/reader.go` — REQ-2, REQ-4: `lexicallyUnder` is removed (`PathQualifies` calls
  `pathutil.Under`); `Confine`'s two prefix tests become the REQ-4 rule on `pathutil.Under`.
- `internal/selfupdate/install.go` — REQ-2: `withinDir` is removed; its two callers call
  `pathutil.Under(prefix, exePath)` — the argument order is the reverse of `withinDir(path, dir)`.
- `internal/claudecode/plan.go` — REQ-2: `IsUnderDefaultPlansDir`'s body ends in
  `pathutil.Under(DefaultPlansDir(home), path)`.
- `internal/session/location.go` — REQ-2, REQ-3: `Elsewhere`'s last line becomes
  `!pathutil.Under(launchDir, claudeDir)`; `ResolvePath` is removed.
- `internal/session/addeddirs.go` — REQ-2: `pathutil.Resolve` for the launch directory,
  `pathutil.ResolveFrom(launchDir, entry)` for each entry.
- `internal/server/reporefresh.go` — REQ-2: `session.ResolvePath` (:139, :204) becomes
  `pathutil.Resolve`.
- `internal/gitutil/gitutil.go` — REQ-2: `resolveFrom` is removed; `IsWorktree` calls
  `pathutil.ResolveFrom(dir, strings.TrimSpace(line))` (the trim parses git's output and stays
  at the call site).
- `internal/claudecode/launchtranscripts.go` — REQ-2: `resolveTranscriptDir` is removed; its two
  callers (:72, :95) call `pathutil.Resolve`.
- `cmd/musterd/main.go` — REQ-2: `resolveInstall` (:222) uses `pathutil.Resolve`.
- `internal/server/renderfix.go` — REQ-2: `newRenderRig` (:118-122) uses `pathutil.Resolve`; its
  comment no longer names `ResolvePath`.
- `internal/claudecode/claudecodetest/transcripts.go` — REQ-6: the copied regex, its comment and
  the resolve step are removed; `WriteTranscript` takes the file's path.
- `internal/claudecode/claudecodetest/claudecodetest.go` — REQ-7: `InitLine()` beside
  `PlanAttachmentLine` and `SlugLine`.
- `internal/server/renderfix_scenarios_reader.go` — REQ-7: `writeReaderPlan` (:96) calls
  `claudecodetest.InitLine()`.

Sanctioned test-file breakage (daemon-impl's Handoff names each; daemon-tests repairs them):
`internal/session/addeddirs_test.go` and `internal/session/addeddirsinvariants_test.go` stop
compiling (`ResolvePath` is gone). The nineteen `WriteTranscript` call sites in
`internal/server/launcherpastlist_test.go`, `launcherpast_test.go`, `plugin_harness_test.go`,
`launcher_group_test.go` and `effortresume_test.go` **still compile** under the new signature —
every parameter is a string — and fail when run (the projects root is passed as the file path),
so the tests named by D5 are red between daemon-impl's commit and daemon-tests' pass. That is
expected; daemon-tests finds the call sites with `rg`, never by the compiler.

### Tests (daemon-tests — not daemon-impl)

- `internal/session/location_test.go` — REQ-3: one new row in `TestElsewhere`, red-first (Proof).
- `internal/pathutil/pathutil_test.go` — REQ-1: new, after green (Proof).
- `internal/session/addeddirs_test.go` — `TestResolvePath`'s rows move to the owner's
  `TestResolve` and the test is deleted here; `scratchDir`'s comment follows the rename.
- `internal/session/addeddirsinvariants_test.go` — :161 calls `pathutil.Resolve`.
- `internal/claudecode/claudecodetest/transcripts_test.go` — REQ-6: new, after green (Proof).
- `internal/server/launcherpastlist_test.go`, `launcherpast_test.go`, `plugin_harness_test.go`,
  `launcher_group_test.go`, `effortresume_test.go` — REQ-6: every `WriteTranscript` call gets its
  path from `claudecode.TranscriptPath`; whether one server-test helper beside `resolvedCwd`
  wraps the pair (several callers need the path back for `os.Chtimes`) is the tester's shape.
- `test/canary/claudebin_test.go` (:31), `test/canary/harness_turns_test.go` (:394) — REQ-2: the
  two "resolve, else keep" copies call `pathutil.Resolve`. Compile-checked only (`make lint`
  builds the `canary` tag); the canary itself drives a real `claude` and is not run here.

## Proof

Three refactors. No display, wire or stored value changes, and the developer refuses kept tests
that only check something is gone, so each entry's proof is the behaviour its owner holds plus
its ownership check lines, run by the orchestrator before (quoted in Findings) and after. A Go
test of a package that does not exist cannot compile, so only e10's one behavioural difference is
written red-first; the owner's own tests follow the implementation.

- **e10, red today and green after** — written by **daemon-tests**, red-first, as one new row in
  the existing `TestElsewhere` table (`internal/session/location_test.go`), beside "non-git
  sharing only a name prefix with the launch directory": a non-git Claude directory spelled
  through the launch directory, `launchDir: "/scratch"`, `claudeDir: "/scratch/../scratch2"`,
  `wantAway: true`. Failing assertion today: `assert.Equal(t, tc.wantAway, Elsewhere(…))` —
  expected `true`, the prefix test answers `false`. It is the one input class on which a copy
  disagrees with the owner's rule and can be reached through an exported function. (D1)
- **e10, the owner, green from the start** — written by **daemon-tests** in its ordinary pass
  after green, in `internal/pathutil/pathutil_test.go` (new): `TestUnder`, one table — the
  directory itself (true), a child (true), a sibling sharing a name prefix (false), a `..` escape
  (false), `/` as the directory (true), a trailing slash on the directory (true), a relative path
  against an absolute directory (false); `TestResolve`, one table over real directories — the
  four rows moved from `TestResolvePath` in `internal/session/addeddirs_test.go`, which is
  deleted in the same commit and named in the log; `TestResolveFrom` — a relative path is joined
  to the directory, an absolute one ignores it, and the result is resolved. (D2)
- **e10, guards, unchanged** — `internal/reader/reader_test.go` (`TestConfine`,
  `TestReaderPathQualifies`), `internal/reader/scratch_test.go`, `internal/selfupdate/install_test.go`
  (`TestClassify_Table`, `TestClassify_HomebrewChecksBeforeWritability`),
  `internal/gitutil/gitutil_test.go` (`TestIsWorktree_*`), `internal/claudecode/plan_test.go`
  (`TestIsUnderDefaultPlansDir`), `internal/claudecode/launchtranscripts_test.go`
  (`TestTranscriptPath`, `TestPastSessions_*`), `internal/session` (`TestNormalizeAddedDirs`,
  `TestAddedDirsInvariants_*`), `internal/server/reporefresh_test.go` (`TestRepoPoll_*`) and the
  reader handler tests (`TestHandleReaderFile_*`). None is edited beyond the `ResolvePath`
  rename. (D1, D3, D4, D5)
- **e10, ownership, red today and green after** — D6, D7; orchestrator-run.
- **e13, pin, green from the start** — written by **daemon-tests** in its ordinary pass after
  green, in `internal/claudecode/claudecodetest/transcripts_test.go` (new, `package
  claudecodetest_test`, as `promptreply_test.go` is): `TestWriteTranscriptLandsAtAdapterPath` —
  for a symlinked directory with a `.` and a `_` in its name, write through `WriteTranscript` at
  `claudecode.TranscriptPath(root, dir, "claude-abc")` and assert
  `claudecode.PastSessions(root, dir)` lists exactly that session id. Nothing is red today (the
  two copies agree); it pins the round trip every server past-sessions test relies on. (D9)
- **e13, guards** — the server tests that write transcripts, repaired onto the new signature and
  asserting what they asserted: `TestHandleListPastSessions_*`, `TestListPastSessions_*`,
  `TestLauncher_LaunchResume_*`, `TestLaunchPlugin_ResumeFormCarriesPluginAndRepoMemory`,
  `TestSpawnWithRetries_AGroupDeletedBeforeTheSessionRowIs404`. (D5)
- **e13, ownership, red today and green after** — D8; orchestrator-run.
- **e14** — no behaviour a test could falsify: the transcript is a scratch file the plan scan
  reads one attachment line from, and the fixtures must not change. Its proof is D10 (red today
  on `renderfix_scenarios_reader.go:96`) and D11, the fixture gate, green before and after;
  orchestrator-run, no agent writes a test.

## Edge Cases

1. The path is the directory itself: `Under` is true; `Confine` still refuses it → D2, D3
2. A sibling whose name starts with the directory's name (`/scratch2` beside `/scratch`) is not
   under it → D1, D2 (shared with edge case 1)
3. The directory is `/`: everything absolute is under it → D2 (shared with edge case 1; `TestElsewhere` holds the caller's row)
4. A path that does not exist resolves to its cleaned spelling → D2 (shared with edge case 1)
5. A reader directory of `/` now serves the `.md` files under it (Findings, e10) → untested: no
   kept test should pin a rule the developer was only told about in passing; named for `/land`
6. A directory whose encoded folder name passes 200 characters: `TranscriptPath` returns the
   unsuffixed candidate, as the helper did → untested: unchanged, and held by
   `TestPastSessions_LongDirectoryFoundByPrefix`

## Acceptance Criteria

### Automated Checks

```checks
D1 go test -count=1 -run 'TestElsewhere|TestNormalizeAddedDirs|TestAddedDirsInvariants' ./internal/session/
D2 go test -count=1 ./internal/pathutil/
D3 go test -count=1 ./internal/reader/ ./internal/selfupdate/ ./internal/gitutil/
D4 go test -count=1 -run 'TestIsUnderDefaultPlansDir|TestTranscriptPath|TestPastSessions|TestEncodeProjectsDirName' ./internal/claudecode/
D5 go test -count=1 -run 'PastSessions|LaunchResume|TestLaunchPlugin_ResumeForm|TestSpawnWithRetries|TestRepoPoll|TestHandleReaderFile' ./internal/server/
D6 ! rg -n 'func (lexicallyUnder|withinDir|resolveTranscriptDir|resolveFrom|ResolvePath)\b|filepath\.IsLocal\(|HasPrefix\(.*\+ ?(string\(os\.PathSeparator\)|"/")\)' --type go internal cmd -g '!internal/pathutil/**' -g '!*_test.go'
D7 ! rg -n 'EvalSymlinks\([^)]*\); \w+ == nil' --type go internal cmd test -g '!internal/pathutil/**'
D8 ! rg -n 'regexp\.|EvalSymlinks\(' internal/claudecode/claudecodetest/ -g '!*_test.go'
D9 go test -count=1 ./internal/claudecode/claudecodetest/
D10 ! rg -n '"subtype":"init"' -g '*.go' internal/server cmd internal/session
D11 make check-render-fixtures
D12 make lint
```

### Reviewer-Verified

- `internal/pathutil` imports only the standard library and holds no Claude Code knowledge.
- `Confine` reads `Under(dir, p) && p != dir` for both the directory and the scratch directory,
  and its three `EvalSymlinks` calls still reject on failure. The one input whose answer moved is
  a reader directory of `/` (Findings, e10).
- `selfupdate`'s two calls pass the prefix first and the binary's path second.
- `gitutil.IsWorktree` still trims git's output before resolving.
- `claudecodetest` holds no encoding and no symlink resolve; no server test spells the
  transcript folder's name.
- No kept test only checks that something is gone (the developer's standing ruling).

## Doc Delta

No feature spec sentence changes: `docs/features/reader/spec.md`'s confinement rule and
`docs/features/card-location/spec.md`'s elsewhere rule stay true as written.

**diagram** (`docs/diagrams/daemon-components.md`, kb:diagram/daemon-components) — becomes true:
`internal/pathutil` is a shared primitive (path containment and resolve-or-clean) beside
`atomicfile`, `boundedwait` and `keyedlock`, imported by `internal/reader`, `internal/selfupdate`,
`internal/claudecode`, `internal/session`, `internal/gitutil`, `internal/server` and
`cmd/musterd`. Stops being true: nothing.

## Out of scope

- `tools/runs/tokens.go:344-350` (`projectDir`) carries its own copy of the transcript folder
  encoding and of the resolve step. `tools/CLAUDE.md` puts `tools/runs` outside the
  `internal/claudecode` boundary on purpose; whether it should call `claudecode.TranscriptPath`
  and `pathutil.Resolve` is the developer's to file.
- `internal/server/launcherpast_test.go:28` `resolvedCwd` resolves symlinks and fails the test on
  an error — not "resolve, else keep", and it produces the cwd line's value, not a folder name.
- The `EvalSymlinks` callers that fail hard (the open-path handler's `mustReveal`,
  `internal/claudecode/modelcheck.go`, `internal/locate`, `Confine`) are a different rule.
- The other hand-written Claude Code hook bodies in Go tests — already filed in `TODO.md`.
