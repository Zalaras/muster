# Minor check: notifications

Minors from approved parts (kb:adr/process-minors-verified-not-re-reviewed), checked by the orchestrator
by reading `git diff <review commit>..HEAD` against each issue's "what a fix must make true".

## Cycle 2 — maintainability part (approved), review commit e630b7bb

| Issue | Commit | Satisfied how |
|---|---|---|
| maintainability Minor 1 (`internal/server/notifybrowser.go:browserFinder:no design line`) | 1ffcce73 | `daemon-implementation.md` § Fix Attempt 1 (review cycle 1) carries a `design:` line for `browserFinder` naming `locate.SpotlightFinder` as the sibling and why it stays in `internal/server`, and one for `notifyEventPrefs` as the single owner of event name → pref field. Also closes cycle-1 Minor 6: a `size:` line names `server.go:New` with a reason covering the added callbacks and fan-outs. Written by the orchestrator (plan-log wording) because the daemon fix agent reported these lines but committed none. |
| maintainability Minor 2 (`web/src/features/notify.ts:isShown:copies notes.ts visible`) | 68af903f | One helper: `web/src/dom.ts:46 isShown` and `:50 lowestShownBottom`; `notes.ts:79` (`slotBounds`) and `notify.ts:103` (`placeStack`) both call `lowestShownBottom`; no local `visible`/`isShown` remains in either. The measurement is shared, so the "either share it or explain the two lists" clause is met by sharing; each caller keeps its own anchor list. Tested in `web/src/dom.test.ts` (73b68f77). |
| maintainability Minor 3 (`web/src/features/settingstab.ts:re-export:only barrel re-export in web/src`) | 68af903f, 73b68f77 | `settingstab.ts` has no `export { … } from` (count 0); `settingstab.test.ts` imports `isSettingsTab` from `../render/settings`, the one import path. |
