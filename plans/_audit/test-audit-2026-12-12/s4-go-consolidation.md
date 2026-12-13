# Step 4 (Go): consolidating repeated unit tests into tables

Branch `plan/s4-go`, worktree `../muster-s4-go`, 2026-12-12. Applies `docs/conventions.md`
§ "Writing tests (per language)" to the clusters `audit-go.md` lists. Only `*_test.go` files
changed. No production code, and no assertion was weakened or dropped. Where rows now assert
more than the old test did (for example the full prefs object instead of one field), the
stronger check passed against the current code.

## Counts (test functions / lines)

| Package | before | after | delta |
|---|---:|---:|---:|
| internal/server | 823 / 31,614 | 679 / 29,306 | −144 / −2,308 |
| internal/session | 453 / 21,920 | 445 / 21,680 | −8 / −240 |
| internal/claudecode | 210 / 6,397 | 207 / 6,318 | −3 / −79 |
| internal/tmux | 87 / 2,416 | 85 / 2,368 | −2 / −48 |
| **touched packages** | **1,573 / 62,347** | **1,416 / 59,672** | **−157 / −2,675** |

The prefs family (`prefs*_test.go` + `notifyprefs_test.go`) went from 1,712 to 611 lines and
from 69 to 10 Test functions.

Per file (Test funcs, lines; before → after):

| File | before | after |
|---|---|---|
| server/prefs_test.go | 40, 880 | 5, 399 |
| server/prefs_rail_test.go | 12, 261 | deleted |
| server/prefs_hideended_test.go | 7, 222 | deleted |
| server/notifyprefs_test.go | 8, 224 | 3, 87 |
| server/respond_unknown_session_test.go | 1, 104 | deleted (moved into respond_routes_test.go) |
| server/respond_routes_test.go | — | 4, 250 |
| server/shells_rail_test.go | 1, 56 | deleted |
| server/issue_test.go | 79, 1839 | 56, 1581 |
| server/launcherpast_test.go | 12, 509 | 6, 354 |
| server/locate_test.go | 11, 554 | 5, 454 |
| server/usagepoll_test.go | 9, 329 | 4, 293 |
| server/terminal_test.go | 19, 815 | 13, 710 |
| server/plainshell_test.go | 20, 685 | 16, 609 |
| server/actions_test.go | 20, 746 | 15, 670 |
| server/rail_test.go | 17, 475 | 12, 391 |
| server/reader_test.go | 23, 988 | 19, 942 |
| server/diff_test.go | 5, 342 | 3, 291 |
| server/effort_test.go | 12, 476 | 10, 436 |
| server/note_test.go | 8, 326 | 6, 293 |
| server/title_test.go | 8, 190 | 6, 164 |
| server/terminal_rail_test.go | 4, 129 | 3, 118 |
| server/auth, browse, groups_move, launchcreate, launchermodels, launcherpastlist, openpath, repos, restart, terminals, update, usage, ws | each −1 or −2 funcs | (cookie, 404 and JSON rows moved out) |
| server/servertest_test.go | 0, 221 | 0, 233 (`dialUISocket` helper) |
| session/manager_test.go | 108, 4181 | 103, 4071 |
| session/status_test.go | 6, 349 | 4, 256 |
| session/railorder_test.go | 21, 751 | 20, 714 |
| claudecode/effort_test.go | 5, 217 | 4, 166 |
| claudecode/launch_test.go | 7, 232 | 7, 263 |
| claudecode/settings_test.go | 34, 934 | 32, 875 |
| tmux/tmux_test.go | 40, 1194 | 38, 1154 |
| tmux/shellname_test.go | 8, 224 | 8, 216 |

## Tables made, and the old tests that are now rows

### 1. Prefs (`internal/server/prefs_test.go`), commit 7a623037

- **TestLoadPrefs_DefaultsBeforeAnyPUT** (one row per key; it now also checks that every key
  is present): old `TestLoadPrefs_DefaultsBeforeAnyPUT`, `_DefaultUsageModelIsFable`,
  `_DefaultRailSortIsManual`, `_DefaultThemeIsFollow`, `_DefaultRailDensityAndRailActivity`,
  `_DefaultHideEndedIsFalse`, `_DefaultNotifications`.
- **TestHandlePutPrefs_RejectedRequests** (36 rows). Every row starts from a non-default
  stored state and checks four things: the 400 status, the exact message, the stored blob
  byte for byte unchanged, and no `prefs` broadcast. Old tests now rows: `_ValidationErrors`,
  `_UsageModelValidationErrors`, `_RailSortValidationErrors`, `_ThemeValidationErrors`,
  `_RailDensityValidationErrors`, `_RailActivityValidationErrors`, `_NonBooleanHideEndedIs400`,
  `_NoFieldMessageListsHideEnded`, `_InvalidNotificationsIs400NamingTheField`,
  `_NullNotificationsAloneIsNotAField`, and `_RejectedRequestsNeverPersistOrBroadcast` (its
  claim is now checked on every row).
- **TestHandlePutPrefs_AcceptedRequests** (42 rows). Each row may run accepted PUTs first;
  each of those is checked as one broadcast of the stored object. The row then checks the
  204, the full object loaded, the full object persisted under the one `prefs` key, one
  broadcast of it to each of two sockets, and nothing further. Old tests now rows:
  `_UnknownFieldsAlongsideAKnownOneAreIgnored`, `_SetsViewOnlyLeavesDensityUntouched`,
  `_SetsDensityOnlyLeavesViewUntouched`, `_SetsBothFieldsInOneRequest`,
  `_PersistsToKVUnderOneJSONKey`, `_BroadcastsExactlyOnePrefsMessageToEveryConnectedUISocket`,
  `_TwoAcceptedPutsProduceTwoBroadcasts`, `_UsageModelExactly32CharsIsAccepted`,
  `_SetsUsageModelOnlyLeavesViewAndDensityUntouched`, `_UsageModelIsTrimmedBeforePersisting`,
  `_UsageModelPresentAloneSatisfiesAtLeastOneFieldRequired`,
  `_UsageModelPersistsToKVAlongsideViewAndDensity`, `_BroadcastsUsageModelInPrefsMessage`,
  `_RailSortAcceptsBothEnumValues`, `_RailSortPresentAlone…`, `_SetsRailSortOnly…`,
  `_BroadcastsRailSortInPrefsMessage`, `_ThemeAcceptsTheOpaquePattern`, `_ThemePersistsToKV`,
  `_ThemeFollowRoundTripsAfterAnOverride`, `_ThemePresentAlone…`, `_SetsThemeOnly…`,
  `_BroadcastsThemeInPrefsMessage`, `_RailDensityAcceptsAllThreeEnumValues`,
  `_RailActivityAcceptsAllFourEnumValues`, `_RailDensityAndRailActivityPresentAlone…`,
  `_SetsRailDensityOnly…`, `_SetsRailActivityOnly…`, `_PersistsRailDensityAndRailActivityToKV`,
  `_BroadcastsRailDensityAndRailActivityInPrefsMessage`, `_HideEndedStoresAndBroadcastsWholeObject`,
  `_HideEndedIsIndependentOfOtherFields`, `_PartialNotificationsMergeAndEchoToEverySocket`.
- **TestLoadPrefs_StoredBlob** (20 rows, full-object equality): `_CorruptKVValueFallsBackToDefaults`,
  `_InvalidEnumValuesInKVFallBackPerField`, `_InvalidUsageModelInKVFallsBackToFableIndependently`,
  `_InvalidRailSortInKVFallsBackToManualIndependently`, `_InvalidThemeInKVFallsBackToFollowIndependently`,
  `_InvalidRailDensityInKVFallsBackToComfortableIndependently`,
  `_InvalidRailActivityInKVFallsBackToTurnIndependently`, `_HideEndedAbsentOrNonBooleanLoadsFalse`,
  `_NotificationsDefaultsAndPartialCorruption`.
- **TestPrefs_PersistAcrossADaemonRestart**: gained the `TestPrefs_HideEndedSurvivesADaemonRestart` row.
  Every row now checks the full object.
- Kept: `TestMergeNotificationPrefs_*` (unit level, already tables) and
  `prefs_concurrency_test.go`, which now decodes into the wire type `prefsMessage`. The
  duplicate error decoder `errorMessage` was removed in favour of `decodeErrorMessage`.

### 2. Per-route checks (`internal/server/respond_routes_test.go`), commits 0bf755fc, 7923fede, 613193cc

- **TestRoutes_RequireTheCookie** covers every guarded route (54 rows). Each row checks the
  401 and `Content-Type: application/json`. The static fallback's 401 is HTML, so a route
  that is not mounted fails this table. After all rows have run, it checks that note, unread
  and diff writes stored nothing. Old tests now rows: `TestHandleBrowse_`,
  `TestHandleDismissEffortWarning_`, `TestHandleListPastSessions_`, `TestHandleModels_`,
  `TestHandleLocateFile_`, `TestHandleCreateShell_`, `TestHandleSetNote_`, `TestHandleOpenPath_`,
  `TestHandleListRepos_`, `TestHandleReaderList_`, `TestHandleReaderFile_`, `TestHandlePinSession_`,
  `TestHandleUnreadSession_`, `TestHandleCreateCapture_`, `TestHandleCreateIssue_`,
  `TestHandleCreateSession_`, `TestHandleSetTitle_`, `TestHandleTerminal_`, `TestHandleRestartImpact_`,
  `TestHandlePutPrefs_`, `TestHandleWS_`, `TestHandleUsageRefresh_` `…RequiresCookie`, plus
  `TestRestartSessions_RequiresTheCookie`, `TestDiffRoutes_RequireTheCookie`,
  `TestGroupEndpoints_RequireTheCookie`, `TestSessionActionHandlers_RequireCookie`,
  `TestSessionOrderAndPinHandlers_RequireCookie`, `TestRoutes_APIStateRequiresCookie` (its
  with-cookie 200 half is `TestHandleState_ReturnsSnapshotJSON`), and the auth half of
  `TestHandleRenameTerminal_UnknownSessionAndAuth`.
- **TestRoutes_UnknownSessionIs404WithTheSharedBody** runs 24 routes against three ids each
  (unknown, non-numeric, −1). Every row checks the exact envelope; the two terminal sockets
  check their `not_found` envelope. Old tests now rows:
  `TestUnknownSessionEnvelope_ByteIdenticalAcrossMigratedCallSites` (absorbed, including its
  issue-capture subtest), `TestHandleEndSession_`, `TestHandleResumeSession_`,
  `TestHandleRemoveSession_`, `TestHandlePaneSnapshot_…UnknownSession`,
  `TestHandleDismissEffortWarning_…WithTheSharedBody`, `TestHandleCreateShell_`,
  `TestHandleShellTerminal_`, `TestHandleReaderList_`, `TestHandleReaderFile_`,
  `TestHandlePinSession_`, `TestHandleUnreadSession_`, `TestHandleSetTitle_`,
  `TestHandleTerminal_` `…UnknownSessionIs404`, `TestHandleTerminal_NonNumericIDIs404`,
  `TestDiffRoutes_UnknownSession`, `TestHandleLocateFile_UnknownSession`,
  `TestHandleSetNote_404ForAnUnknownSession` (its bystander-note check kept),
  `TestHandleCreateCapture_UnknownSessionIdIs404`, and the 404 half of
  `TestHandleRenameTerminal_UnknownSessionAndAuth`.
- **TestRoutes_InvalidJSONBodyIs400** (8 rows): `TestHandlePutPrefs_`, `TestHandleCreateSession_`,
  `TestHandleCreateCapture_`, `TestHandleCreateIssue_` `…InvalidJSONBodyIs400`, plus the
  "not JSON" rows of the pin, order, unread and title validation tables.
- **TestIssueRoutes_DisabledWhenIssueAPIURLEmpty**: `TestHandleCreateCapture_` and
  `TestHandleCreateIssue_DisabledWhenIssueAPIURLEmpty`.

### 3. Other clusters

- **Launcher resume** (`launcherpast_test.go`, 7923fede). A `launchBoundSession` helper
  replaces the create, launch and bind preamble.
  - `TestLauncher_LaunchResume_SeedsFromTheListing` replaces `_SpawnsResumeArgvAndSeedsFromListing`,
    `_RecordedUnofferedModeReachesArgvVerbatim` and `_NoRecordedModeOrModeSeedsDefaultAndNilModel`.
  - `TestLauncher_LaunchResume_Refusals` replaces `_UnknownIDIs404AndWritesNothing`,
    `_AlreadyOpenIs409WithID`, `_AlreadyOpenIs409WhenTheOpenRowWasBoundByAResume` and
    `_RequestCombinationIsRejectedThroughLaunch`.
  - `TestLauncher_Resume_RefusesADeadSessionWhoseClaudeIDAnAliveSessionHolds` now has two rows,
    one per bind kind. It replaces itself and its `…AResumeBoundAliveSessionHolds` twin, and the
    resume-bind row now has the unrelated bystander too.
- **Create issue** (`issue_test.go`, 3dcab3ff).
  - `TestHandleCreateIssue_RequestValidation` replaces `_MissingCaptureIdIs400`,
    `_TitleValidation`, `_TitleExactly200CharsIsAccepted`, `_TitleExactly200MultibyteRunesIsAccepted`,
    `_TitleOver200MultibyteRunesIsRejected`, `_NoteOver8000CharsIs400`,
    `_NoteExactly8000MultibyteRunesIsAccepted`, `_UnknownCaptureIdIs409CaptureExpired` and
    `_CaptureExpired_MessageNamesTheRemedy`.
  - `TestHandleCreateIssue_FilingFailures` replaces `_AuthFailure_Returns502IssueAuthFailed`,
    `_AuthFailure_CaptureIsNotConsumed`, `_AuthFailure_WarnLogCarriesStageAndMessage`,
    `_PostFailure_403WithMessage_Returns502WithGitHubMessage`,
    `_PostFailure_WarnLogCarriesStageAndMessage`, `_PostFailure_404NamesConfiguredRepo`,
    `_PostFailure_2xxUnparseableBody_…`, `_PostFailure_2xxEmptyObjectBody_…` and
    `_TransportFailure_Returns502`. Every row also checks that the capture was not consumed.
- **Usage poller** (`usagepoll_test.go`, 0c067ed1). `TestUsagePoller_Tick` replaces
  `_Tick_SuccessRecordsWindows`, `_NoCredentialsSetsErrorKeepsListNil`,
  `_UnauthorizedKeepsLastGoodListAndAt`, `_5xxMapsToUnreachable`,
  `_ConnectionRefusedMapsToUnreachable` and `_EmptyLimitsIsARecordedEmptySuccess`.
- **Locate** (`locate_test.go`, 0c067ed1). `TestHandleLocateFile_BadBody` replaces
  `_MissingFilePart`, `_NotMultipartBody`, `_BadFilename`, `_TooLarge` and
  `_NilLocatorStillValidatesBodyFirst`. The test server has no Locator, so every row also
  proves that body validation runs first.
- **Terminal sockets** (234aff89). These became journeys with serial `t.Run` steps on one real
  session, because the steps share a socket.
  - `TestHandleTerminal_StreamsAndIgnoresStrayTextFrames` replaces `_StreamsPTYOutputAndAcceptsInput`,
    `_UnparseableResizeFrameIsIgnoredNotFatal`, `_ScrollFrameIsIgnoredNotFatalAndNeverParsedAsAResize`,
    `_ClearFrameIsIgnoredNotFatalAndNeverClearsClaudeHistory` and `_SuccessfulAttachMarksSessionSeen`.
  - `TestHandleShellTerminal_AttachStreamsInTheSessionsDirectoryAndMarksSeen` replaces
    `_StreamsPTYOutputAndAcceptsInput`, `_RunsInTheSessionsOwnDirectory` and
    `_SuccessfulAttachMarksSessionSeen`.
  - New helpers `markUnread` and `assertSeen`. Five fewer real tmux launches.
- **Session** (1c2a6e94).
  - `TestLiveness_PaneAnswer` replaces `TestCheckLiveness_FlipsAliveFalseOnMissingPaneAndBroadcasts`,
    `_LeavesAliveSessionsUntouchedWhenPaneExists`, `_LeavesAliveUntouchedWhenPaneCheckErrors`,
    `TestNudge_FlipsAliveFalseImmediately…`, `_PaneStillAliveDoesNotBroadcast` and
    `_AnAlreadyDeadSessionIsANoOp`. Every row checks alive, EndedAt, state, the broadcast
    count and the stored row. The poll flip's broadcast is now asserted; before, only the
    test's name claimed it.
  - `TestApplyStatusUpdate_FieldAdoptedOnlyWhenPresentAndDifferent` replaces
    `_TitleOnlyAdopted…`, `_ModelOnlyAdopted…` and `_ContextOnlyAdopted…`.
  - `TestApplyPin_NoOpWhenFlagAlreadyMatchesBroadcastsNothing` absorbed
    `_NoOpWithPreExistingGapsStillBroadcastsNothing` (audit §2.3 item 7).
- **claudecode** (85d759e1).
  - `TestBuildArgv_Effort`'s six rows moved into `TestBuildArgv`.
  - `TestMergeSettings_ForeignHookEntrySurvives` replaces `_ForeignCommandHookOnAMusterOwnedEventSurvives`,
    `_ForeignHTTPEntryOnNonLoopbackHostWithMusterPathShapeSurvives` and
    `_ForeignCommandHookOnSessionStartSurvives`. The remote http row now also checks that a
    re-merge is a no-op.
- **tmux** (847308af).
  - `TestNewSession_PaneTakesTheExtraEnvironmentAndStartsInTheGivenDirectory` replaces
    `_SetsExtraEnvironmentInThePane` and `_SpawnsInTheGivenDirectory`.
  - `TestNewSession_PaneNeverInheritsMusterVariablesFromTheClientEnvironment` replaces
    `_PaneNeverInheritsMusterSessionFromTheClientEnvironment` and
    `_PaneNeverInheritsDataDirFromTheClientEnvironmentButTakesTheLaunchEnv`.
  - The new `paneOutput` helper replaces four copies of the wait-then-read code.

## Not merged, and why

- **Session state machine, rail and group invariant tables, multi-instance destructive-path
  tests, and measured-shape claudecode ingest tests.** Out of scope per the brief. This
  includes the `TestEnd_*` bystander triad (`StillMarksEndedAfterStop`,
  `OnATwoSessionManagerFlipsOnlyTheTargetsAlive`, `MarksEndedWhenPostKillPaneCheckErrors`):
  they are multi-instance destructive-path tests.
- **Per-endpoint validation tables** (create session, pin, order, unread, title, reader file
  path). Each one is already a table and is its endpoint's own spec. Merging them across
  endpoints would only trade locality for lines. Only their shared "not JSON" row moved, to the
  route table.
- **`TestNotify_*` quartet.** They share a harness, not a behaviour: wire fields, distinct
  ids, one-of-two tabs, and ended-once. They are already about 20 lines each.
- **Supersede tests** (`TestHandleTerminal_SupersedesMidTyping`, `_SupersedesOnRefocus`, and
  the shell/Claude pair in `plainshell_test.go`). Each one sets up a different reachable
  state, which is the point of the lesson they cite.
- **Update manager and apply pairs, store round-trip and repo clusters, tmux
  unknown-target and unreachable-socket pairs.** The bodies look alike, but each asserts a
  different method's contract. Not worth a table with per-row closures.
- **`credentials_test.go:161` ≡ `ghissue_test.go:186`.** The duplicate crosses packages, and a
  shared helper package would be new production-adjacent code. Left as is.

## Gate results

- `make test`: green 3 of 4 runs (about 2 min 25 s wall). The first run printed `FAIL`, but I
  only kept the tail of its output, so the failing package is unknown. It was not one of the
  later runs. Then I stress-ran the new tables: `-count=8 -parallel 8` for the server,
  session and claudecode tables, and `-count=5` for tmux. All green, so I could not
  reproduce the failure in the new tests.
- `go test -race -count=1 -parallel 1`: server 213 s, session 154 s, claudecode 10 s, tmux
  14 s. All ok.
- `golangci-lint run` on every touched package: 0 issues. `make hooks-test`: OK.
- `make test`, re-run after the wrappers: 4 of 4 green, full logs in the session
  scratchpad (`s4go-make-test-1..4.log`). The earlier single failure did not reproduce, so
  its package is still unknown and nothing was changed for it.
- `make check`: green (exit 0; `kb: all checks pass`, lint 0 issues, hooks-test OK).

### ADR-guarded names (resolved 2026-12-13: ADR `tests:` entries repointed to the tables, wrappers and rowFilter removed)

Thirteen ADR `tests:` entries cite test names that are now table rows. Each name is kept
as a wrapper `func` that runs its rows through the table's runner (`run…(t, rows...)`,
filtered by `rowFilter`, which fails if a named row never ran). The tables themselves stay.

| ADR | kept name | runs |
|---|---|---|
| connection-commands-http-ws-push-only | TestHandleWS_RequiresCookie | runRequireTheCookie "GET /ws" |
| stack-http-stdlib-net-http | TestRoutes_APIStateRequiresCookie | runRequireTheCookie "GET /api/state" |
| issue-auth-gh-token-at-time-of-use | TestHandleCreateIssue_AuthFailure_Returns502IssueAuthFailed | runFilingFailures, both token rows |
| lifecycle-liveness-from-pane-existence | TestCheckLiveness_FlipsAliveFalseOnMissingPaneAndBroadcasts | runLivenessPaneAnswer "poll, missing pane" |
| rail-user-owned-manual-order-default | TestLoadPrefs_DefaultRailSortIsManual | runPrefsDefaults "railSort" |
| theme-pref-enum-follow-not-nullable, theme-pref-follows-claude-until-picked | TestLoadPrefs_DefaultThemeIsFollow | runPrefsDefaults "theme" |
| theme-pref-enum-follow-not-nullable | TestHandlePutPrefs_ThemeAcceptsTheOpaquePattern | runPrefsAccepted "theme accepts *" |
| theme-pref-enum-follow-not-nullable | TestLoadPrefs_InvalidThemeInKVFallsBackToFollowIndependently | runPrefsStoredBlob "invalid theme falls back to follow" |
| theme-pref-follows-claude-until-picked | TestHandlePutPrefs_ThemeFollowRoundTripsAfterAnOverride | runPrefsAccepted "theme follow round-trips after an override" |
| usage-masthead-one-selectable-model-window | TestLoadPrefs_DefaultUsageModelIsFable | runPrefsDefaults "usageModel" |
| usage-model-window-polled-from-oauth-api | TestUsagePoller_Tick_SuccessRecordsWindows | runUsageTick "success records windows" |
| views-focus-and-tiles-peers | TestHandlePutPrefs_SetsViewOnlyLeavesDensityUntouched | runPrefsAccepted "view only leaves density untouched" |

Once the developer repoints each ADR entry to the table name, these wrappers can be deleted.

  The new route-table file was named `respond_routes_test.go`, so the connection feature's
  existing `internal/server/respond*.go` glob owns it and no spec glob changed.
