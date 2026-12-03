# Plan: New Scratch Location Support

**Created**: 2026-12-03
**Status**: completed
**Work Type**: daemon
**E2E Scope**: new-specs
**Fixture plan**: reader-scratch.spec.ts daemon (the default; the new test asserts one session's scratch chip and listing)
**Render fixtures**: none
**Features**: reader
**Touches**: canary
**Description**: Accept Claude Code 2.1.335's `<tmp>/claude-<uid>/s/<12 digits>/scratchpad` folder alongside the old per-session-id shape, so the reader's tmp files work on both.

## Overview

From Claude Code 2.1.335 a session's `scratchpad_dir` is `<tmp>/claude-<uid>/s/<12 digits>/scratchpad`;
through 2.1.334 it was `<tmp>/claude-<uid>/<encoded cwd>/<session_id>/scratchpad`. The adapter's
well-formedness check (`internal/claudecode/files.go`, `wellFormedScratchpad`) requires the parent
folder to be the hook's `session_id`, so every 2.1.335 path is dropped and the reader's claude section
shows no tmp files. `make canary` on 2.1.335 failed `TestScratchpadDirPerSessionID` on exactly this
(run D and the `/clear` SessionStart); every other part of that test passed — the folder exists at
startup, `/clear` moves to a new folder and keeps the old one, `--resume` returns to the original, `-p`
sends null.

The daemon must accept **both** shapes at once: a running session keeps the binary it started on
(kb:fact/running-session-version-sources), so after an update one daemon can hold sessions on either
side of the change point. Acceptance is therefore decided by the path's shape, not by the installed
version. Binding the folder to the right session stays where it already is — the session moves its
folder only for a hook of its current Claude session id (kb:adr/reader-scratchpad-dir-from-hooks-persisted) —
so the new shape losing the session id from the path loses no guard the session relied on.

This is the red ritual (docs/claude-code-versions.md § The red ritual): adapter repair inside
`internal/claudecode`, canary extended to the shape of the installed version, old fact closed at
2.1.334 and a new fact for 2.1.335, then a green canary that records 2.1.335.

## Requirements

### Must Have
- [ ] REQ-1: A hook whose `scratchpad_dir` is an absolute, clean path ending `/s/<exactly 12 ASCII digits>/scratchpad` sets the session's scratchpad folder, on SessionStart, PreToolUse and PostToolUse alike.
- [ ] REQ-2: A hook whose `scratchpad_dir` has the old shape — absolute, clean, last element `scratchpad`, parent named the hook's own `session_id` — still sets it.
- [ ] REQ-3: Which shape is accepted never depends on the installed Claude Code version; both are accepted on every daemon.
- [ ] REQ-4: Everything else is still dropped: empty or null, relative, unclean, trailing slash, a last element other than `scratchpad`, a folder nested under the scratchpad, the old shape with another session's id as parent, the `/tmp/scratchpad` shape the E2E payloads send, a new-shape parent that is not exactly 12 ASCII digits (11, 13, or any non-digit), and a 12-digit parent whose own parent is not `s`.
- [ ] REQ-5: The canary asserts the new shape when the installed version is at or above 2.1.335 and the old shape below it; its `/clear`, `--resume`, startup-existence and `-p` assertions stay unchanged.
- [ ] REQ-6: The journey a developer sees — a SessionStart naming a new-shape folder with one `.md` in it shows `1 tmp`, and a `/clear` to another new-shape folder moves the chip with it while a straggler from the old id does not move it back — holds end to end.

## Protocol Contract

No protocol changes. `scratchpadDir` on the session wire stays the verbatim accepted path.

## Schema Changes

No schema changes required. A row's persisted old-shape folder stays as it is.

## Affected Files

### Daemon (daemon-impl)
- `internal/claudecode/files.go` — REQ-1, REQ-2, REQ-3, REQ-4: the scratchpad well-formedness check accepts the new shape as well as the old.
- `internal/claudecode/CLAUDE.md` (hand-written part, only if it describes the scratchpad shape) — REQ-1.

### Existing tests this breaks
- daemon-tests: `test/canary/resume_test.go:200-240` (`TestScratchpadDirPerSessionID`) — asserts only the old `<encoded cwd>/<session_id>/scratchpad` tail; REQ-5 makes it version-keyed. Its doc comment cites the fact record, which is replaced.
- daemon-tests: `internal/claudecode/files_scratchpad_test.go` — still passes; extended with the new shape's accept and reject rows (D1–D3).
- e2e-specs: `web/e2e/helpers/reader-scratch.ts:1-60` — its header documents only the old shape as "the measured shape"; `makeScratchpad` keeps building it (old-shape journeys stay), and a new-shape builder is added for E1.

## Edge Cases

1. A session started on 2.1.334 is still running after the binary moves to 2.1.335; its hooks keep naming the old shape → D2.
2. Sessions on both versions run in one daemon at once, each naming its own shape → D2 (the check is per payload, no shared state; shared with edge case 1).
3. `/clear` on 2.1.335: SessionEnd names the old digits folder, SessionStart{clear} the new one; the session moves only on the new id's hook → E1.
4. Late arrival: the `/clear` SessionStart applied before a late SessionEnd from the old id naming the old new-shape folder; the folder stays on the new one → E1 (shared with edge case 3).
5. A straggler PostToolUse from the old id after the rebind naming the old new-shape folder never moves it back → E1 (shared with edge case 3).
6. A `-p` session sends `scratchpad_dir: null` on 2.1.335 too (the canary's -p assertion passed) → D3.
7. A daemon restart with an old-shape folder persisted on a row, then hooks naming the new shape after the binary moved: the next well-formed hook of the current id moves it → untested: `SetScratchpad` is unchanged and shape-agnostic; covered by `internal/server/reader_scratch_test.go` today.
8. `--resume` under 2.1.335 of a session first started on 2.1.334: which shape it names is unmeasured; either is accepted → untested: needs two installed binaries, which the canary cannot hold.
9. `tasks/` and the new `started/` folder now sit in `<encoded cwd>/<session_id>/`, no longer beside `scratchpad/`; the reader only ever lists under the scratchpad folder, so they stay out → untested: no listing code changes; the existing tasks-beside E2E keeps the old shape.
10. A path such as `/tmp/s/123456789012/scratchpad` written by something other than Claude Code is accepted; the session-level binding to the current Claude id and the reader's confinement (`Confine` resolves symlinks) are the guards, as for the old shape → D1.

## Acceptance Criteria

### Daemon
- **D1**: `InterpretFiles` returns a new-shape `scratchpad_dir` verbatim for SessionStart, PreToolUse and PostToolUse payloads.
- **D2**: `InterpretFiles` still returns an old-shape `scratchpad_dir` whose parent is the payload's own `session_id`.
- **D3**: `InterpretFiles` returns no scratchpad for every REQ-4 case, null included, on every one of the three event types.
- **D4**: `TestScratchpadDirPerSessionID` picks the expected shape from the installed version against the 2.1.335 change point.
- **D5**: `make test` passes.
- **D6**: `make lint` passes.

### E2E
- **E1**: Launching a session whose SessionStart names a new-shape folder holding one `.md` shows `1 tmp` on the folded claude row; a `/clear` pair to a second new-shape folder holding none drops the chip, and a straggler from the old id naming the first folder leaves it on the second.

### Automated Checks

```checks
D5 make test
D6 make lint
D7 go build ./...
E1 make e2e
K1 make check-kb
```

### Reviewer-Verified

- **V1**: the shape knowledge (the `s` folder, the 12-digit parent) lives only in `internal/claudecode`; no other package inspects a scratchpad path's shape.
- **V2**: `make canary` on 2.1.335 is green, run once by the orchestrator, with its log kept as evidence.
- **V3**: the new fact record states the new shape with `verified: 2.1.335..canary`, and the old one is retired with `verified: 2.1.322..2.1.334`.

## Doc Delta

**reader** — becomes true:
- `docs/features/reader/spec.md` § Scratchpad cites both kb:fact/scratchpad-dir-per-session-id and the new fact record for the folder's shape.

**reader** — stops being true:
- nothing (the section never states the shape; it already says the daemon keeps the folder the current Claude session id named).

## Out of scope

Nothing.

## Implementation Notes

**Hints (non-binding):**
- The canary already measured the new shape: 2 interactive sessions (run D before and after `/clear`) and the resume run, log kept from the 2026-12-03 run. On this machine every one of 20 `s/` folders under `/private/tmp/claude-501/s/` had a 12-digit name; the plan requires exactly 12, so a length change surfaces as a red canary rather than passing unexamined.
- `internal/server/reader_scratch_test.go` builds old-shape paths via `t.TempDir()/<id>/scratchpad`; it tests binding, not shape, and needs no change.
- `claudecode.Classify`/`ParseVersion` in `internal/claudecode/version.go` compare versions; the canary test may use them for the change point.

**Decisions** (ADRs, `proposed` at approval):
- kb:adr/reader-scratchpad-accepted-by-shape-not-version — both shapes are accepted by path shape on every daemon, rather than keyed on the installed version (red ritual step 2's default), because a running session keeps its starting binary.
- kb:adr/reader-scratchpad-new-shape-exact-twelve-digits — the new shape's parent is exactly 12 ASCII digits under an `s` folder, as measured; a looser match was rejected so a change in Claude Code's naming is caught by the canary, not absorbed.

**Doc upkeep (orchestrator):**
- After gates pass, run `make canary` once (six haiku turns). Green bumps `internal/claudecode/observed_versions.txt` with 2.1.335 and rewrites the README / `docs/claude-code-versions.md` fragments; commit them on the branch.
- Only after that bump: retire `docs/facts/scratchpad-dir-per-session-id.md` (`status: retired`, `verified: 2.1.322..2.1.334`, `guard: none`, summary prefixed "Retired: through 2.1.334,") and add `docs/facts/scratchpad-dir-under-s-folder.md` (`verified: 2.1.335..canary`, `guard: TestScratchpadDirPerSessionID`, `refs` the old one) stating the new shape, that `tasks/` and `started/` stay in `<encoded cwd>/<session_id>/`, and the unchanged `/clear`, `--resume`, startup and `-p` behaviour. `check-kb` rejects a `verified` range outside the observed record, so the order matters.
- `make gen-kb && make check-kb`; generated files ride the same commit.
- The commit that lands is a `fix(reader)` patch (via `/land`), which also cuts the release recording 2.1.335.

Facts relied on: kb:fact/scratchpad-dir-per-session-id (re-checked against 2.1.335: path shape no longer holds; `/clear`, `--resume`, startup existence and `-p` null still hold per the canary), kb:fact/running-session-version-sources (why both shapes coexist).
