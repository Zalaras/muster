# Isolation audit, 2026-12-13

Read-only sweep of `web/src` and the Go daemon for capabilities with more than one owner: code
living in one feature's folder but used by others, and assembly, rules or constants written in two
or more places. Measured against `docs/conventions.md` § Design ("One owner per concept"; "A
capability with a second user gets its own owner", kb:adr/process-second-user-extracts-owner).
Two read-only agents did the sweep; the main session spot-checked the top claims (marked ✔).
The markdown renderer was the starting point and is already filed in `TODO.md` § Tweaks.

## Two causes behind most findings

1. **A second user borrowed instead of extracting.** Notes → reader's markdown, notes →
   ingest's body cap, restart → groups' `batchReport`, notes → connection's `CONNECTING_WORD`,
   the daemon root → `cli.DefaultDataDir`, tmux → its own copy of `MUSTER_SESSION`.
2. **A shared helper was extracted later and the older copies were never moved onto it.**
   `hovertip.ts` was extracted with `cardtip.ts` left as its own copy; `popover.ts` was extracted
   with the restart panel left on its hand-rolled version. Both have drifted.

The new convention covers cause 1. Cause 2 needs one more clause: an extraction moves every
existing copy onto the new owner in the same change.

## Web — ranked by maintenance cost

| # | Finding | Drift | Since | Proposed owner |
|---|---------|-------|-------|----------------|
| 1 ✔ | Reader DOM template (55 lines) is in both `web/index.html:636` and `web/doc.html:27`; every reader UI change edits both (2dd01f8e, 741fb2e8, 055f40f4, 31fd7095) | none yet (identical) | a7ba245e | `render/reader.ts` builds it in TS, both pages call it |
| 2 ✔ | Restart panel (`features/restart.ts:84-131`) hand-rolls outside-click, Escape, focus restore instead of `render/popover.ts` | yes — no close/reposition on scroll or resize; Escape on document vs panel | 9a6994b2 (popover extracted later, fc7599f4) | `createPopover` |
| 3 | Rail timer tip `render/cardtip.ts:21-68` duplicates `render/hovertip.ts:25-76` | yes — cardtip closes a detached anchor and re-places on refresh, hovertip does neither | b4c1e28a; hovertip extracted 0e547a30 without moving it | `createHoverTip` |
| 4 ✔ | Confirm-dialog wiring four times (`render/confirm.ts`, `render/update.ts:126`, `render/groupdialogs.ts`, `features/restart.ts:160`); each controller re-adds "close on daemon status" | yes — restart's status handler closes the panel, not its confirm dialog | 9a6994b2 | `render/confirm.ts` `wireDialog` + one `closeOnStatus` |
| 5 | `batchReport` lives in `features/groupscopy.ts` but serves actions, restart, groups; restart retypes `settleBatch` and skips `track()` (cards not marked in flight — intent unverified) | yes | f1b01255, third user 9a6994b2 | `features/actions.ts` exposes the settle path |
| 6 | Connection wording in three places: `connectionhealth.ts:4`, `reader/notice.ts:6,29`, `notesview.ts:5`; notes imports the connection feature's module | yes — two `UNREACHABLE_TEXT` values, a hard-coded literal | da590c90 → b5c45d34 | one `connectionwords.ts` beside `ConnectionStatus` |
| 7 | Pop-out page boot copied (`doc.ts:21-37`, `note.ts:10-20`); pop-out URLs built in `features/reader.ts:608` and `noteswindows.ts:21`; theme-hint script ×3 (deliberate; `theme.ts:45` comment names only two) | small — the stale comment | b5c45d34 | `popout.ts`: `bootPopout`, `popoutUrl` |
| 8 | Low cost: note glyph class ×2, six plural helpers, shortcut labels hand-written apart from `shortcuts.ts`, `bypassChip` ×3 | none seen | various | case by case |

Fine: storage keys, time formatting, `basename`, breadcrumbs, terminal theme, socket handler
composition, the diff feature, clipboard, chord table, note-presence rule.

## Go — ranked by maintenance cost

| # | Finding | Drift | Since | Proposed owner |
|---|---------|-------|-------|----------------|
| 1 ✔ | `MUSTER_SESSION` defined in `internal/tmux/tmux.go:26` and `internal/claudecode/settings.go:26`; a rename in one silently re-opens the env leak the scrub fixed | none yet | 862678bc | `clientauth.SessionEnvVar` beside `DataDirEnvVar` |
| 2 ✔ | `tokens.json` has three owners (`clientauth` shape, `cmd/musterd/tokens.go` writer, `internal/cli/client.go` reader + checks); the default data dir lives in feature package `cli` and the daemon borrows it | yes — writer uses `os.WriteFile`, not `atomicfile`; a client during startup can read a truncated file | 7d3d2e42 | `clientauth`: `DefaultDataDir`, atomic `WriteTokens`, `ReadTokens` |
| 3 | Transcript-folder encoding copied into `claudecodetest/transcripts.go:17` from `claudecode/launchtranscripts.go:44` | slight — test copy skips the 200-char cap | 8bbb10b0 | test helper calls an exported `claudecode.TranscriptPath` |
| 4 ✔ | Unknown session 404: `unknown_session` via `parseSessionID` (~20 handlers) vs hand-written `not_found` in `terminal.go:315,320`, `shells.go:256`; both written into `docs/protocol.md` | yes — contract drift | 8d488b72 before cceb5b78 | `parseSessionID`; needs a protocol change |
| 5 | "Path under dir" ×4 (`reader.lexicallyUnder`, `selfupdate.withinDir`, `claudecode.IsUnderDefaultPlansDir`, `session.Elsewhere`) and "resolve or clean" ×4 | method differs (`Elsewhere` uses string prefix) | 6302943f … 31fd7095 | leaf `internal/pathutil`: `Under`, `Resolve` |
| 6 | Note route uses ingest's 20 MiB `maxIngestBodyBytes` (`server/note.go:39`) | none yet | 83b3c756 | its own `maxNoteBodyBytes` |
| 7 | `-open-cmd` run in `cmd/musterd/open.go:27` and `server/openpath.go`; default `"open"` spelled twice | small — two timeouts, one fallback | — | one opener + one default |
| 8 | Hand-written transcript line in `server/renderfix_scenarios_reader.go:95` (renderfix build tag, test-only) | n/a | 9856655d | `claudecodetest.InitLine()` |

Fine: all tmux calls go through `internal/tmux`; no Claude Code format outside `internal/claudecode`;
session identity keyed on the tmux target; atomic writes all via `atomicfile` except item 2; one
store time codec; no feature package imports another's internals.
