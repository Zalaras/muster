# Catch-point tags for every item in part-A..D

Item ids are prefixes of run names (DV diff-viewer, BT better-terminal, RC restart-latest-claude, PO popped-out-note-enhance, CT claude-tmp-files, GT global-terminal, NO notifications, GR grouped-tile-view, NS new-scratch-location-support, CW cli-wrapper, S1-S4 sweeps, ST stale-terminals-list, TE terminal-ended-rule, DS directory-squash). Non-blocking Minors are included only where the source tables listed them as forced rework.

## Check legend

SCRIPT checks: G1 agent-exit runs gate subset on touched files (lint, web-lint, check-kb, features-inventory, cli route guard, test-race); G2 every criterion ID appears in a test title; G3 plan-lint greps web/e2e + render specs for changed route/URL/wire key/pref shape/accessible name/selector and requires each hit in 'Existing tests this breaks'; G4 kb-named diagram for changed path/module/migration is modified and module counts match; G5 no deviation: line ends 'ADR: pending'; G6 every impl doc-delta: line appears in plan Doc Delta/staging; G7 import-boundary lint (render/ must not import features/); G8 exec.Command only in allow-listed packages; G9 token-clone detector (functions and long string literals) over changed files vs repo; G10 plan-lint: every fixture named in an R* criterion appears in the Render fixtures header; G11 every Features/Touches feature has a Doc Delta block or 'no spec change'; G12 gates run on branch merged with main, one auto-rerun of a failing test on identical tree, /land re-gates merged tree; G13 render fixtures regenerated twice are byte-identical; G14 new e2e specs pass --repeat-each; G15 no conditional expect in tests (playwright no-conditional-expect); G16 E2E scope forced to full when plan adds a migration/wire key; G17 every Affected Files/Doc Delta path or glob exists and (if not 'new') is in the diff; G18 plan says 'new X' (flag/file/route) -> X must not already exist in repo; G19 log_unrecorded (already exists).
STRUCTURE fields: F-Proof one assertion per REQ clause and per edge case (Proof table); F-Layers inventory of what else paints/lives in a region a surface gains; F-States view x {daemon down, empty, all-ended, modal open, emptied} matrix; F-Heights space budget at smallest host with a measured criterion; F-Measured every external-tool behaviour claim cites a measured fact or is 'untested' and blocks; F-Falsified quote each spec/ADR/protocol sentence the change makes false (drives supersedes); F-Retired list of removed terms/ids, grepped across docs; F-Home shared owner for any rule/shape two modules need.

## Table

| ID | Run | Item | Earliest catch | By what | Check / field |
|---|---|---|---|---|---|
| DV1 | diff-viewer | git no-optional-locks hint false (Critical) | PLAN-STOP | STRUCTURE | F-Measured |
| DV2 | diff-viewer | D3 never-writes test catches defect 1 in 6 | AGENT-EXIT | JUDGEMENT | - |
| DV3 | diff-viewer | D7 second half, D10 no test | AGENT-EXIT | SCRIPT | G2 (D10 whole; D7 half would slip) |
| DV4 | diff-viewer | W4 hidden-page pause untested | AGENT-EXIT | SCRIPT | G2 |
| DV5 | diff-viewer | 3 diagrams stale | GATE | SCRIPT | G4 |
| DV6 | diff-viewer | deviation lines ADR pending | GATE | SCRIPT | G5 |
| DV7 | diff-viewer | Split view picks up global .split rule (Critical) | REVIEW | JUDGEMENT | - |
| DV8 | diff-viewer | change map clips marks >105 | REVIEW | JUDGEMENT | - |
| DV9 | diff-viewer | ticked change never folds via j/k/map | REVIEW | JUDGEMENT | - |
| DV10 | diff-viewer | R9/R25 cannot fail for squashed Split | AGENT-EXIT | JUDGEMENT | - |
| DV11 | diff-viewer | gitdiff second git runner | AGENT-EXIT | SCRIPT | G8 |
| DV12 | diff-viewer | writeText byte copy of setText | AGENT-EXIT | SCRIPT | G9 |
| DV13 | diff-viewer | render/ imports features/ | AGENT-EXIT | SCRIPT | G7 |
| DV14 | diff-viewer | gate D5 rig flake, branch lacked main fix (Critical) | GATE | SCRIPT | G12 |
| DV15 | diff-viewer | change map blank >530 (below threshold) | REVIEW | JUDGEMENT | - |
| DV16 | diff-viewer | impl deviation: fixtures diff opt-in (plan instr. wrong) | PLAN-STOP | JUDGEMENT | - |
| DV17 | diff-viewer | impl deviation: harness default 404 (plan instr. wrong) | PLAN-STOP | JUDGEMENT | - |
| DV18 | diff-viewer | render-tests retry: size-row 31 vs 26px, harness missing recording | AGENT-EXIT | JUDGEMENT | - |
| DV19 | diff-viewer | EnterWorktree guard blocked Write-less reviewers ~6h | EMERGENT | JUDGEMENT | - |
| BT1 | better-terminal | E8 types before attach, e2e race (Critical) | GATE | SCRIPT | G14 |
| BT2 | better-terminal | kb-check red: render tests unowned (Critical) | AGENT-EXIT | SCRIPT | G1 |
| BT3 | better-terminal | R5 highlight conditional never runs | AGENT-EXIT | SCRIPT | G15 |
| BT4 | better-terminal | terminals-two-tiles recorded 2x2 not 3x2 | AGENT-EXIT | JUDGEMENT | - |
| BT5 | better-terminal | D3 partly covered (3 halves) | AGENT-EXIT | JUDGEMENT | - |
| BT6 | better-terminal | web-components counts stale | GATE | SCRIPT | G4 |
| BT7 | better-terminal | design-system.md never edited (assigned file untouched) | GATE | SCRIPT | G17 |
| BT8 | better-terminal | position() re-implements reconcileKeyedOrder | REVIEW | JUDGEMENT | - |
| BT9 | better-terminal | renderfix_tmux.go lost go:build tag in split | GATE | SCRIPT-ONEOFF | renderfix_*.go carries go:build renderfix |
| BT10 | better-terminal | repoTick render-rig flake pre-existing on main | EMERGENT | JUDGEMENT | - |
| BT11 | better-terminal | package CLAUDE.md inventory unregistered (pre-review) | AGENT-EXIT | SCRIPT | G1 |
| BT12 | better-terminal | render-tests needs-scenario for 3x2 fixture | PLAN-STOP | SCRIPT | G10 |
| RC1 | restart-latest-claude | make test-race 10m timeout (Critical) | AGENT-EXIT | SCRIPT | G1 |
| RC2 | restart-latest-claude | cache-warmth.spec 7 upserts vs 6 (Critical) | GATE | SCRIPT | G16 |
| RC3 | restart-latest-claude | store-schema diagram lacks 0019 | GATE | SCRIPT | G4 |
| RC4 | restart-latest-claude | impl doc-delta not in plan Doc Delta | GATE | SCRIPT | G6 |
| RC5 | restart-latest-claude | contract behind rule vs REQ-6/D10 (decision) | PLAN-STOP | JUDGEMENT | - |
| RC6 | restart-latest-claude | restart batch second runner beside runBatch | REVIEW | JUDGEMENT | - |
| RC7 | restart-latest-claude | restartpanel private setText copy | AGENT-EXIT | SCRIPT | G9 |
| RC8 | restart-latest-claude | backgroundTaskReason re-spells card wording | AGENT-EXIT | SCRIPT | G9 |
| RC9 | restart-latest-claude | R3 scroll unsatisfiable in 7-session fixture | PLAN-STOP | JUDGEMENT | - |
| RC10 | restart-latest-claude | first failed version check never told manager | AGENT-EXIT | JUDGEMENT | - |
| RC11 | restart-latest-claude | e2e-validate 6/9 red spec-helper defects | GATE | JUDGEMENT | - |
| RC12 | restart-latest-claude | refused commit/3 gate reruns on unregistered files | AGENT-EXIT | SCRIPT | G1 |
| PO1 | popped-out-note | R4 never resizes to 400x300 | AGENT-EXIT | JUDGEMENT | - |
| PO2 | popped-out-note | edge case 3/INV-2 reload clamp untested | PLAN-STOP | STRUCTURE | F-Proof |
| PO3 | popped-out-note | daemon-down silent note window (Critical) | PLAN-STOP | STRUCTURE | F-States |
| PO4 | popped-out-note | popped panel covers card menu (z-index) | PLAN-STOP | STRUCTURE | F-Layers |
| PO5 | popped-out-note | drag cut short by close writes places | REVIEW | JUDGEMENT | - |
| PO6 | popped-out-note | second ?session= parse | REVIEW | JUDGEMENT | - |
| PO7 | popped-out-note | web-components diagram reader/ 11 to 12 | GATE | SCRIPT | G4 |
| PO8 | popped-out-note | popped panel hides daemon-down banner (c2) | PLAN-STOP | STRUCTURE | F-Layers |
| PO9 | popped-out-note | liveGesture not cleared on pop-in | REVIEW | JUDGEMENT | - |
| PO10 | popped-out-note | features-inventory gate fail | AGENT-EXIT | SCRIPT | G1 |
| PO11 | popped-out-note | saver stuck unsaved when other host acks first | EMERGENT | JUDGEMENT | - |
| PO12 | popped-out-note | edge case 9 impossible (musterd serves note.html) | PLAN-STOP | JUDGEMENT | - |
| PO13 | popped-out-note | e2e E6 abort missed keepalive PUTs | GATE | JUDGEMENT | - |
| PO14 | popped-out-note | Testable UI status row missed in amendment | PLAN-STOP | JUDGEMENT | - |
| CT1 | claude-tmp-files | web-lint red (Critical) | AGENT-EXIT | SCRIPT | G1 |
| CT2 | claude-tmp-files | testifylint (critic struck: false positive) | REVIEW | JUDGEMENT | - |
| CT3 | claude-tmp-files | D2/D3 untested | AGENT-EXIT | SCRIPT | G2 |
| CT4 | claude-tmp-files | store-schema diagram not applied (plan listed it) | GATE | SCRIPT | G4/G17 |
| CT5 | claude-tmp-files | web-components diagram stale | GATE | SCRIPT | G4 |
| CT6 | claude-tmp-files | reader/CLAUDE.md says two paths | AGENT-EXIT | JUDGEMENT | - |
| CT7 | claude-tmp-files | web doc-delta not carried | GATE | SCRIPT | G6 |
| CT8 | claude-tmp-files | 4 deviation lines ADR pending | GATE | SCRIPT | G5 |
| CT9 | claude-tmp-files | claude section starves nav to 0px | PLAN-STOP | STRUCTURE | F-Heights |
| CT10 | claude-tmp-files | features/ count 51 to 52 (critic struck) | REVIEW | JUDGEMENT | - |
| CT11 | claude-tmp-files | empty .scratch-rows 22px strip (fix regression) | REVIEW | JUDGEMENT | - |
| CT12 | claude-tmp-files | 600px tile nav 8px (decision) | PLAN-STOP | STRUCTURE | F-Heights |
| CT13 | claude-tmp-files | 3 needs-scenario rounds, no tiles fixture in header | PLAN-STOP | SCRIPT | G10 |
| CT14 | claude-tmp-files | two web-impl waves on nav height | PLAN-STOP | STRUCTURE | F-Heights |
| CT15 | claude-tmp-files | row-age text REQ-9 vs Testable UI | PLAN-STOP | JUDGEMENT | - |
| CT16 | claude-tmp-files | teal badge breaks design-system | PLAN-STOP | JUDGEMENT | - |
| CT17 | claude-tmp-files | chips when unfolded: mockup vs INV-3 | PLAN-STOP | JUDGEMENT | - |
| CT18 | claude-tmp-files | modifiedAt missing from fixture time normaliser, flake | AGENT-EXIT | SCRIPT | G13 |
| CT19 | claude-tmp-files | shared makeSession fixture lacked scratchpadDir | AGENT-EXIT | JUDGEMENT | - |
| CT20 | claude-tmp-files | Doc Delta over-broad; ingest under Touches (Minors) | PLAN-STOP | JUDGEMENT | - |
| GT1 | global-terminal | OSC 8 dropped by tmux (Critical) | PLAN-STOP | STRUCTURE | F-Measured |
| GT2 | global-terminal | take-back click shows daemon down | PLAN-STOP | JUDGEMENT | - |
| GT3 | global-terminal | diagrams stale | GATE | SCRIPT | G4 |
| GT4 | global-terminal | deviation ADR pending | GATE | SCRIPT | G5 |
| GT5 | global-terminal | doc-delta line not reflected (reviewer false positive) | GATE | SCRIPT | G6 |
| GT6 | global-terminal | Doc Delta stale glob after rename | GATE | SCRIPT | G17 |
| GT7 | global-terminal | e2e-validate 15 timeouts, hover helper | GATE | JUDGEMENT | - |
| GT8 | global-terminal | pretool-guard refused repair (cwd path) | EMERGENT | JUDGEMENT | - |
| GT9 | global-terminal | masthead overflow 1280px after 3rd segment | EMERGENT | JUDGEMENT | - |
| GT10 | global-terminal | -open-cmd flag already existed | PLAN-STOP | SCRIPT | G18 |
| GT11 | global-terminal | REQ-13 reveal list omitted .jar/.fileloc | PLAN-STOP | JUDGEMENT | - |
| GT12 | global-terminal | shortcuts under Touches, no Doc Delta line (Minor) | PLAN-STOP | SCRIPT | G11 |
| GT13 | global-terminal | agent fix-attempt logs never reached files (Minors) | GATE | SCRIPT | G19 (log_unrecorded, exists) |
| NO1 | notifications | 9 e2e tests route **/ws (Critical) | PLAN-STOP | SCRIPT | G3 |
| NO2 | notifications | shell/views whole-prefs pins (Critical) | PLAN-STOP | SCRIPT | G3 |
| NO3 | notifications | features-inventory red (Critical) | AGENT-EXIT | SCRIPT | G1 |
| NO4 | notifications | restart scan notifies, memory row not updated | PLAN-STOP | JUDGEMENT | - |
| NO5 | notifications | containers/context diagrams omit lsof/ps | PLAN-STOP | JUDGEMENT | - |
| NO6 | notifications | card covers daemon-down banner | PLAN-STOP | STRUCTURE | F-Layers |
| NO7 | notifications | notifyprefs field copy of parsePrefsField | AGENT-EXIT | SCRIPT | G9 |
| NO8 | notifications | 3 render/ builders import features/ | AGENT-EXIT | SCRIPT | G7 |
| NO9 | notifications | notifybrowser lsof/ps no run seam | AGENT-EXIT | SCRIPT | G8 |
| NO10 | notifications | card covers Focus header/Tiles toolbar (decision) | PLAN-STOP | STRUCTURE | F-Layers |
| NO11 | notifications | card under open modal expires (decision) | PLAN-STOP | STRUCTURE | F-States |
| NO12 | notifications | showing card removed at modal close (c2) | REVIEW | JUDGEMENT | - |
| NO13 | notifications | notify.test.ts asserts the defect | AGENT-EXIT | JUDGEMENT | - |
| NO14 | notifications | same defect, browser part | REVIEW | JUDGEMENT | - |
| NO15 | notifications | routes missing from cli/routes.go (guard red) | AGENT-EXIT | SCRIPT | G1 |
| NO16 | notifications | render specs break on **/ws route | PLAN-STOP | SCRIPT | G3 |
| NO17 | notifications | R2 760px vs 800px contradiction | PLAN-STOP | JUDGEMENT | - |
| NO18 | notifications | R2 container-query bug | AGENT-EXIT | JUDGEMENT | - |
| NO19 | notifications | web-impl smoke helper miscount (4 fails) | GATE | JUDGEMENT | - |
| NO20 | notifications | Touches widened by 5 features after fixture repairs | PLAN-STOP | SCRIPT | G3 |
| GR1 | grouped-tile-view | glyph close leaves focus on glyph | REVIEW | JUDGEMENT | - |
| GR2 | grouped-tile-view | glyph-close focus return not asserted (E7 names only Escape) | PLAN-STOP | STRUCTURE | F-Proof |
| GR3 | grouped-tile-view | web-components diagram stale | GATE | SCRIPT | G4 |
| GR4 | grouped-tile-view | "strip card" left in settings hint, render/CLAUDE.md | GATE | STRUCTURE | F-Retired |
| GR5 | grouped-tile-view | e2e/CLAUDE.md still describes strip | GATE | STRUCTURE | F-Retired |
| GR6 | grouped-tile-view | Doc Delta misses notifications/launch/card-location/tiles specs | PLAN-STOP | SCRIPT | G11 |
| GR7 | grouped-tile-view | tile title squeezed to 2rem | REVIEW | JUDGEMENT | - |
| GR8 | grouped-tile-view | chords count old strip order | PLAN-STOP | JUDGEMENT | - |
| GR9 | grouped-tile-view | tile model/effort writer copy of Focus header | REVIEW | JUDGEMENT | - |
| GR10 | grouped-tile-view | diff.ts polledIds re-derives visibleIds | REVIEW | JUDGEMENT | - |
| GR11 | grouped-tile-view | two tab-chosen implementations | REVIEW | JUDGEMENT | - |
| GR12 | grouped-tile-view | hidden-ended rule in seven places | REVIEW | JUDGEMENT | - |
| GR13 | grouped-tile-view | .tdot second state-dot palette | REVIEW | JUDGEMENT | - |
| GR14 | grouped-tile-view | emptied grid refills (decision) | PLAN-STOP | STRUCTURE | F-States |
| GR15 | grouped-tile-view | all-ended group tab blank (decision) | PLAN-STOP | STRUCTURE | F-States |
| GR16 | grouped-tile-view | emptied grid no chips dropped (c2) | REVIEW | JUDGEMENT | - |
| GR17 | grouped-tile-view | amended REQ-2 no-chip case untested | AGENT-EXIT | JUDGEMENT | - |
| GR18 | grouped-tile-view | 2 deviation lines ADR pending | GATE | SCRIPT | G5 |
| GR19 | grouped-tile-view | doc-delta.md lacks web log line | GATE | SCRIPT | G6 |
| GR20 | grouped-tile-view | diagram 58 to 59 after fix wave | GATE | SCRIPT | G4 |
| GR21 | grouped-tile-view | first-visit of empty tab (decision, c3) | PLAN-STOP | STRUCTURE | F-States |
| GR22 | grouped-tile-view | render fixtures header missing (3 needs-scenario) | PLAN-STOP | SCRIPT | G10 |
| GR23 | grouped-tile-view | tile header overflow 3x2/1100 (REQ-24) | AGENT-EXIT | JUDGEMENT | - |
| GR24 | grouped-tile-view | fixture bug charlie-added null/map-order flap | AGENT-EXIT | SCRIPT | G13 |
| GR25 | grouped-tile-view | "Tiles actions" name collides with 53 locator sites | PLAN-STOP | SCRIPT | G3 |
| GR26 | grouped-tile-view | stale tile-header expectations in 3 specs unlisted | PLAN-STOP | JUDGEMENT | - |
| GR27 | grouped-tile-view | two e2e races | GATE | JUDGEMENT | - |
| GR28 | grouped-tile-view | 4th scenario for REQ-28 amendment | PLAN-STOP | STRUCTURE | F-States |
| NS1 | new-scratch-location | canary/fact record V2/V3 not done | GATE | SCRIPT-ONEOFF | fact record for claimed version exists |
| NS2 | new-scratch-location | Doc Delta misses protocol.md scratchpadDir comment | PLAN-STOP | STRUCTURE | F-Falsified |
| NS3 | new-scratch-location | accepted ADR left false; supersedes empty | PLAN-STOP | STRUCTURE | F-Falsified |
| CW1 | cli-wrapper | README backticked flags: check-kb red | AGENT-EXIT | SCRIPT | G1 |
| CW2 | cli-wrapper | claude-version.spec flake | GATE | SCRIPT | G12 |
| CW3 | cli-wrapper | cookie name rule copied (import ban, no shared home) | PLAN-STOP | STRUCTURE | F-Home |
| CW4 | cli-wrapper | tokens.json shape declared twice | REVIEW | JUDGEMENT | - |
| S2a | sweep-11-03-2 | REQ-2 caret colour clause untested | PLAN-STOP | STRUCTURE | F-Proof |
| S2b | sweep-11-03-2 | rail.spec :522/:634 break, unlisted | PLAN-STOP | SCRIPT | G3 |
| S2c | sweep-11-03-2 | gatelock busy 4m x3 | EMERGENT | JUDGEMENT | - |
| S1a | sweep-11-03-1 | actions/notes specs: no Doc Delta block | PLAN-STOP | SCRIPT | G11 |
| S1b | sweep-11-03-1 | accepted notes ADR left false; supersedes | PLAN-STOP | STRUCTURE | F-Falsified |
| S1c | sweep-11-03-1 | impl doc-delta line not in Doc Delta | GATE | SCRIPT | G6 |
| ST1 | stale-terminals-list | unlisted e2e assertions break | PLAN-STOP | SCRIPT | G3 |
| ST2 | stale-terminals-list | load flakes in untouched files, gatelock | GATE | SCRIPT | G12 |
| ST3 | stale-terminals-list | parseTerminalsMessage accepts rev 0 | AGENT-EXIT | JUDGEMENT | - |
| ST4 | stale-terminals-list | tests pin rev 0 valid | AGENT-EXIT | JUDGEMENT | - |
| TE1 | terminal-ended-rule | REQ-1 snapshot basis untested | PLAN-STOP | STRUCTURE | F-Proof |
| TE2 | terminal-ended-rule | REQ-3 empty-list clause untested | PLAN-STOP | STRUCTURE | F-Proof |
| TE3 | terminal-ended-rule | protocol.md false; Doc Delta says no change | PLAN-STOP | STRUCTURE | F-Falsified |
| S3a | sweep-11-12-1 | interrupt-closed prompt reopen/close (decision) | PLAN-STOP | JUDGEMENT | - |
| S3b | sweep-11-12-1 | awaited/unawaited claim contradicts fact | PLAN-STOP | JUDGEMENT | - |
| S3c | sweep-11-12-1 | blocked: bool checker seam in amendment | PLAN-STOP | JUDGEMENT | - |
| S3d | sweep-11-12-1 | REQ-6 test never sweeps while closed (Minor) | AGENT-EXIT | JUDGEMENT | - |
| S4a | sweep-12-01-1 | Final Validation red from main's unowned routes | GATE | SCRIPT | G12 |
| S4b | sweep-12-01-1 | resume fix wave REQ-6 routes.go reasons | GATE | SCRIPT | G12 |
| S4c | sweep-12-01-1 | concurrent land: INDEX.md conflict + inventory red | GATE | SCRIPT | G12 |
| DS1 | directory-squash | "breaks none" but 1px blankProblems red in 14 sweeps | PLAN-STOP | JUDGEMENT | - |

## Grid (166 items)

| catch point | SCRIPT | SCRIPT-ONEOFF | STRUCTURE | JUDGEMENT | total |
|---|---|---|---|---|---|
| PLAN-STOP | 14 | 0 | 25 | 21 | 60 |
| AGENT-EXIT | 23 | 0 | 0 | 16 | 39 |
| GATE | 29 | 2 | 2 | 5 | 38 |
| REVIEW | 0 | 0 | 0 | 23 | 23 |
| EMERGENT | 0 | 0 | 0 | 6 | 6 |
