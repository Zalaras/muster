# Step 4 (web): consolidating repeated frontend tests

Date 2026-12-12, branch `plan/s4-web`. Applies findings 2.2 and 2.3 of `audit-web.md` under
`docs/conventions.md` § Writing tests (per language). Test files only; no `web/src` production
code, `web/e2e`, Playwright config or render fixture was touched.

## Numbers

| | before | after |
|---|---|---|
| Vitest, whole suite | 3,919 tests | 3,881 tests |
| Vitest, `web/src/api/*.test.ts` | 382 tests, 4,464 lines (incl. `testfakes.ts`) | 344 tests, 3,200 lines |
| `web/src/api/http.test.ts` | 34 tests, 121 lines | 113 tests, 732 lines |
| Render (Playwright `--list`) | 668 tests in 33 files | 668 tests in 33 files |
| Render, `web/render/**/*.ts` | 22,550 lines | 22,382 lines |

The render test count is unchanged: a claim looped over its host views is still one Playwright
test per view (each fails on its own), but there is one body per claim instead of one per view.

## 1. The HTTP error path, tested once (`web/src/api/http.test.ts`)

No endpoint wrapper maps an error itself: every `api/*.ts` function returns the shared decoder's
result unchanged (checked by reading each wrapper), so no endpoint kept an error test of its own.

`http.test.ts` now holds four tables:

- **Error envelope, per helper** (`requestJson`, `requestEmpty`, `requestText`,
  `requestFormData`): envelope decoded verbatim; `paths` kept when it is a string array; a
  non-array `paths` or one with a non-string dropped; undefined fields (the `id` on 409
  `already_open`) dropped; no `error` field, a non-string message, a missing code, a null body
  and a non-JSON body each fall back to `unknown_error`; one log line naming method, URL, code
  and message; a rejected fetch is `network_error`, logged.
- **Success responses**: a 2xx body through the parser; the parser rejecting it and a non-JSON 2xx
  body are `unknown_error`; `requestEmpty` treats exactly its success status as success without
  reading a body and any other status (2xx included) as an error; `requestText` returns the raw text.
- **The request sent**: JSON body with Content-Type and same-origin credentials; no body, no
  headers; keepalive only when asked; FormData posted without a Content-Type.
- **One row per endpoint wrapper** (51 rows, every exported endpoint, `putTitle`,
  `checkForUpdate`, `putPresence` and `postNotifyTest` newly covered): the method and URL it
  calls, every error code its own file used to test passing through unchanged (`paths` for
  `ambiguous`), and a rejected fetch resolving to `network_error`. This replaces the old
  33-row `network_error` loop.

Deleted per endpoint, each covered by the endpoint row (its code listed there) plus the envelope
table:

| File | Deleted tests (old title, shortened) | Covered by |
|---|---|---|
| update | applyUpdate 404 not_found, 409 update_unsupported, 409 nothing_to_apply, 409 shutting_down, 401 unauthorized; non-envelope body; non-JSON body; fetchRestartImpact 401 | rows `applyUpdate`, `fetchRestartImpact`; envelope rows "no error field", "not valid JSON" |
| terminal | locateDroppedFile 404 not_located, 409 ambiguous + paths, 413 too_large, 400 invalid_request, 404 unknown_session, 500 internal_error; non-array paths; non-string path; non-JSON body | row `locateDroppedFile` (paths on ambiguous); envelope rows "keeps a paths array", "ignores a non-array paths", "ignores a paths array containing a non-string" |
| diff | fetchDiffSummary 500 diff_failed, network_error; fetchDiffReview 404 unknown_session; put/delete/ticks 413 request_too_large (3 rows) | rows `fetchDiffSummary`, `fetchDiffReview`, `putDiffComment`, `deleteDiffComment`, `postDiffTicks` |
| globalshell | ensureGlobalShell 409 directory_missing, 500 shell_spawn_failed; openPath bad_request, not_found, open_failed | rows `ensureGlobalShell`, `openPath` |
| groups | createGroup 400, 404 unknown_session, non-JSON success body; updateGroup 404, 400 rename Ungrouped, non-JSON error body; putGroupsOrder 400; putAllCollapsed 400; deleteGroup 404 target, 400 | rows per function; success-table "never throws when a 2xx body is not valid JSON" |
| issue | captureIssueSnapshot 400, 404 unknown_session, 404 not_found, 401; fileIssue 400, 404, 409 capture_expired, 502 issue_auth_failed, 502 issue_post_failed, "never surfaces a bearer token" (the decoder returns the message verbatim and adds nothing), non-JSON body | rows `captureIssueSnapshot`, `fileIssue`; envelope row "decodes … verbatim, message and all" |
| prefs | putPrefs 400 field, 401, non-envelope, non-JSON, 400 usageModel; refreshUsage 404, 401, non-envelope, non-JSON | rows `putPrefs`, `refreshUsage`; envelope rows |
| reader | fetchReaderListing 409 directory_missing, 404 unknown_session; fetchReaderFile 400, 404, 413, non-JSON error body | rows `fetchReaderListing`, `fetchReaderFile`; envelope row "not valid JSON" (run for `requestText`) |
| sessions | endSession 404, 409 not_alive; resumeSession 409 not_resumable, 409 directory_missing, 500 launch_failed; removeSession 404, 500 end_failed, non-JSON; dismissEffortWarning 404; createShell 404, 409, 500, non-JSON; fetchPane 404 unknown_session, 404 no_snapshot; putSessionOrder 404 unknown_group; putSessionsGroup 404 + 400; setSessionUnread 404 (×2, per flag); endSessions/removeSessions 400, network_error (×2 each); putNote 404/400/413, network_error; restartSessions 400; createTerminal envelope; renameTerminal name_too_long/no_shell; closeTerminal no_shell | a row per function (`setSessionUnread` once: the flag does not reach the decoder); envelope rows |
| launch | launchSession 400, 500 launch_failed, non-envelope, non-JSON, 400 permissionMode list, 404 unknown_group, 400 both group keys; browse 400, 404; checkModels 400, 401, network; fetchPastSessions 400, 404, network, non-JSON; resumeFromList 400 combined, 400 empty, 404 unknown_claude_session, 409 already_open (drops `id`), network | rows `launchSession`, `browse (with path)`, `checkModels`, `fetchPastSessions`, `resumeFromList`; envelope row "drops fields the envelope does not define" |
| http (old) | the 33-row network_error loop and "does not call Response.json when fetch rejects" | the endpoint table's network_error assertion, per row |

Kept in the endpoint files: success decoding, each endpoint's own parser rejections (malformed
2xx bodies), and request shape (URL, method, body, keepalive pass-through).

Also: `fakeResponseThatThrows` in `web/src/api/testfakes.ts` lost its last user and was removed.

## 2. Render tests copied per host view

New `web/render/helpers/hosts.ts`: `HostView` (`Focus`, `Tiles`, `2×2 tile`, `3×2 tile`),
`inHost(host)` for the title phrase, and `forEachHost(hosts, (host, where) => test(…))`. The
spec registers the test inside the callback, so Playwright reports it at the spec's line (a
first version called `test()` inside the helper and every looped test was reported at
`helpers/hosts.ts:23`; changed before committing). The spec owns opening a host:
`reader-find.spec.ts` gained `openFindDoc(page, dashboard, file, host)`.

| Old tests | Now |
|---|---|
| reader-find: "…every match of a heading that wraps is readable in Focus" (clearance + 12 steps), "…forty matches … in a 3×2 tile, where the first lines run under the bar without the clearance" (14 steps), "… in a 2×2 tile" (14 steps) | one loop over Focus, 2×2, 3×2: first line clears the open bar and returns on close, then 14 steps, in every view |
| reader-find: frontmatter-table match "in Focus and in a 3×2 tile" (Focus only, Enter ×2, `bodyScrollTop==0`, table message) / "…top of a 3×2 tile's body" (Enter ×1) | one loop over Focus, 3×2 with the Focus body |
| reader-find: sideways scroll "…and back, in Focus" (start unscrolled, current text `far`, Shift+Enter wrap) / "…in a 3×2 tile" (none of those) | one loop over Focus, 3×2 with the Focus body |
| reader-find: bar keeps one width "in Focus" / "in a 3×2 tile" | one loop over Focus, 3×2 |
| reader-find: scrolled paragraph keeps its y, Focus / 2×2 / 3×2 tests, plus the end / near-end loop | one loop over spot (mid, end, near-end) × Focus, 2×2, 3×2 |
| shortcuts: "pressing Opt+Cmd+N in Focus opens the launch dialog (E1)" (still open a tick later) / "…in Tiles (E2, INV-5)" (no tick check) | one loop over Focus, Tiles with the tick check in both |

Every stronger body passed in every view it now runs in, so no view kept a weaker assertion.

Duplicated helpers folded:

- `boxOf` (5 helper copies + 1 in `notifications.spec.ts`) and the identical `Box` shape →
  `helpers/geometry.ts`. `helpers/focus.ts` and `helpers/reader-find.ts` re-export `boxOf`
  (and `Box`) because `web/e2e/helpers/focus-header.ts` and `reader-search.ts` import them from
  there and `web/e2e` is out of scope.
- `titled` (3 specs), `sessionTitled` (3 specs + `helpers/usage.ts`), reader-find's
  `sessionIdTitled`, `titlesOf` (2), `groupNamed` (2 specs + `helpers/usage.ts`) →
  `helpers/fixture-lookup.ts`. The merged lookups take the stronger form two copies had:
  exactly one match, else a thrown error naming the fixture and the count.
- `railCards` (2 specs) → `helpers/card-location.ts` beside `railCardByTitle`.
- `tokenColor` in `helpers/notes.ts` → the existing `helpers/style.ts` one (same probe).

Not folded, recorded for a later pass: `mainheadSurfaceButton` / `tileSurfaceButton` in
`helpers/reader-find.ts` and `helpers/surfaces.ts` find the button by different locators (role
group vs `.surfseg` class), so merging them would change which element is asserted on.
`terminalRegion` in `helpers/global-terminal.ts` and `helpers/surfaces.ts` take different
arguments and find different regions. `openTiles` and `onlySession` differ between their two copies.

## Possible product gaps

None. The audit expected the weaker tile copies to hide a gap. The only candidate was the 3×2
crowd test's title, "the first lines run under the bar without the clearance": with the
stronger body the heading clears the open bar in a 3×2 and a 2×2 tile too, so that title was out
of date (the compact host's 28 px padding, named in `END_GAP`'s comment, gives the clearance),
not a gap.
