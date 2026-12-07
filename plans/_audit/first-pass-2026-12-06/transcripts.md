# /orchestrate transcript investigation (sessions 2026-11-05 .. 2026-12-06)

Location key: P = ~/.claude/projects/. "#N" = jsonl line index in that session file (assistant/user text). Quotes are from the orchestrator's own text or in-session /retro unless noted.
Runs found (8). Runs from 2026-11-01..11-11 (restart-latest-claude, popped-out-note-enhance) have no /orchestrate transcript on disk (the only 11-06 sessions are /fix sweeps). Sweep/fix-batch sessions (stale-terminals-list, terminal-ended-rule, directory-squash, sweep-*) were not counted as /orchestrate runs.

| Run | Session | Date | Wall | Cycles | Plan-caused (firm / uncertain) |
|---|---|---|---|---|---|
| claude-tmp-files | P-muster-claude-tmp-files/1bec7557 | 11-12 | 250m | 3 | 5 / 2 |
| diff-viewer | P-muster/4130bdaf | 11-19/20 | 1078m | 3 | 2 / 1 |
| better-terminal | P-muster/e394ebe1 | 11-19/20 | 391m | 3 | 0 / 2 |
| cli-wrapper | P-muster-cli-wrapper/8fa78228 | 12-01 | 185m | 2 | 1 / 0 |
| global-terminal | P-muster/b46e9356 | 12-01 | 505m | 2 | 4 / 2 |
| notifications | P-muster/860134b1 | 12-01/02 | 497m | 3 | 4 / 2 |
| grouped-tile-view | P-muster/6a065b0a | 12-03/04 | 569m | 4 (1 over budget) | 3 / 2 |
| new-scratch-location | P-muster/e44aa24f | 12-03 | 38m + 80m Final Validation | 1 | 1 / 0 |

## claude-tmp-files (1bec7557)
Plan edited mid-run 4-5 times (#285, #1155/1156, #1445, #1866) - all amendments. Developer asked 2 questions (nav height).
1. FIRM. Docbar line: plan said teal `tmp` badge; design system reserves teal for Working. web-impl deviated; orchestrator added "Amended" note + ADR. Cost: deviation ADR, cheap. Quote: "The design system reserves teal for the Working state ... web-impl made the badge neutral" (#305).
2. FIRM. Plan element table vs mockup disagree on chips when section open (stay on summary row). Cheap, deviation ADR (#305).
3. FIRM. Element table/mockup say age `2m`, REQ-9 says `2m ago`. Review decision item -> debate (consensus A), plan edited (#1155), part of fix wave 1. Quote: "should a scratch row's age read `2m`, as the element table and mockup show, or `2m ago`, as REQ-9" (#767).
4. FIRM. Plan R5 (only layout check) measured width; nav squeezed Files tree/Outline to 0 px in every view. Browser review Critical, 3 more web-impl rounds, 2 developer questions (leave out 3x2 tile; then "do C" global scroll), plan amended 2x more, supersedes an ADR, render-tests reruns. Retro: ~120 min total. Quote: "The plan's only layout check (R5) measured width" (retro, final text).
5. FIRM. R5 named fixture `reader-docs-scratch` "at tiles 3x2" but fixture records Focus; render harness cannot switch view. Render fixtures requested 3 times -> 3 daemon-impl + 3 render-tests rounds, ~40 min (retro item 2).
6. UNCERTAIN. Plan check D3 (`make lint`) red on a pre-existing testifylint line from main (test/canary/resume_test.go:240); became a review Critical (#767/#769).
7. UNCERTAIN. New `readerscratch.ts` had no feature owner (#581); plan lists no owner for new files.
Non-plan: web-tests blocked on `testfixtures.ts` (gates.sh counts it test-side, guard counts it impl; handoff mislabelled) +8 min; make test timeout under load; compound-command refusals in worktree.

## diff-viewer (4130bdaf)
No plan.md edits (status stamps only). Developer asked "Why is this taking so long?" (#918).
1. FIRM. Plan pins `region` named `Diff`; name match is substring so it hit docs reader region `Reader: diff-e5-docs`. E2E validate repaired (`exact: true`). Cheap, inside validate attempt 1 (#939).
2. FIRM. "The plan never says an API launch moves focus" (REQ-27); test rewritten in validate (#939). Cheap.
3. UNCERTAIN. Doc-delta had to be amended for main's Terminals menu (focus.ts/style.css conflicts) - staleness against main, not clearly plan text (#2298, #1463).
Non-plan (dominant): reviewer Write blocked by worktree guard -> review attempt 1 = 514 min, ~6 h idle waiting on developer, reviewers re-run +25 min (#1367/#1432, retro); e2e validate 97 min under load 50-250; retry counter bumped by mistake (needed developer approval); impl defects drove 3 cycles (git index rewritten by porcelain `git diff` Critical, Split view `.split` class clash, change map clipping); gate red from missing registration + word budget (~18 min orchestrator); render-test fix 21 min.

## better-terminal (e394ebe1)
No plan.md edits. No developer questions about plan.
1. UNCERTAIN. Critic: "I couldn't test the `plan.md` Touches finding" - a cycle-1 finding on plan Touches header (#1027). Cheap.
2. UNCERTAIN. render-tests test titles cited wrong REQ ids vs plan R1-R6 mapping (R3 cited REQ-2, plan says REQ-18) -> cycle-2 Minor, fixed in wave, part of reason cycle 3 had a fix (#1695, #810-826). Probably agent error, not plan.
Non-plan: cycle 3 existed only because a file split dropped `//go:build renderfix` (~45 min); comment pass deleted 44 moved doc-comment lines (restore commit + re-restore cycle 2); E2E typing race (wave 3 fix 21 min); flaky moved-to-worktree render fixtures (pre-existing on main); doc-delta write refused.

## cli-wrapper (8fa78228)
In-session retro. 185 min, 2 cycles.
1. FIRM. Plan hints point client at `authCookieNameForHost` in internal/server/auth.go while check D19 bans importing internal/server and no shared home named -> implementer copied cookie rule and tokens.json shape; cycle-1 maintainability Majors 1+2; fix wave + 2nd gates + cycle 2 = ~60 of 185 min. Quote: "Cycle 1's two Majors were set up by the plan" (#1024). Section: Affected Files / Decisions / Automated Checks D19.
Non-plan: gate runs red on load (load avg 56), orchestrator improvised past a red gate; lock-mode bug fixed after; kb flag-check issue.

## global-terminal (b46e9356)
Retro in session: 505 min, 2 cycles, 3 fix waves + 1 pre-review fix, 2 validate attempts.
1. FIRM. Plan asked for new `-open-cmd` flag; one existed (auto-open) -> daemon agent reused; deviation ADR (#168 region). Cheap. Section: Protocol/Affected Files stale vs code.
2. FIRM-ish. New Terminal segment pushed masthead off-screen at 1280 px (usage.spec E7 failed); render-tests returned implementation-bug; web-impl pre-review fix + render rerun (~1 round). Plan did not anticipate. Quote: "the new Terminal segment pushes the masthead off-screen at 1280 px" (#229).
3. FIRM. Review decision item: reveal `.jar/.fileloc/.inetloc` in Finder vs open. List is in protocol contract (docs/protocol.md:1281) so only developer could decide (not debatable); developer chose B; contract + ADR + daemon-impl fix + daemon-tests wave (#1007, #519-615).
4. FIRM. Cycle 2: OSC 8 links need tmux 3.4 but Muster accepts 3.2+; question for developer ("tmux 3.4 note") (#1012, #868).
5. UNCERTAIN. e2e validate attempt: "The plan pins no locator for terminal link rows" (#319) - helper defect; attempt actually blocked by cwd guard.
6. FIRM, cheap. Plan's doc changes still named old `globalshell*.go` glob (#795).
Non-plan: pretool-guard resolved paths relative to a shell `cd web` -> validate attempt 1 blocked (7 min + one of 2 attempts); fix-wave agents reported log entries never written; gate lock waits; plan-state; 3rd retro item was a non-finding.

## notifications (860134b1)
Retro: 8h17m, 3 cycles, 7 fix waves. plan.md edited mid-run (#628, #633 amendments from decisions).
1. FIRM. Plan's two-column breakpoint 760 px vs plan's own render check requiring one column at 800 px dialog 768 -> web-impl used 800 (#107). Cheap.
2. FIRM. Affected Files named prefs.go, not `web/e2e/shell.spec.ts`/`views.spec.ts` that assert whole prefs object -> cycle-1 Criticals; e2e fix wave 41 min. Quote: "plan-lint check 17 only fires when Affected Files names `state.go`; this plan named `prefs.go`" (retro item 2).
3. FIRM. Protocol Contract changes WS URL to `/ws?tab=<id>`; 9 existing tests intercepting `**/ws` broke (+ render harness first run; render-tests attempt 1 68 min partly lock wait) (#508, retro).
4. FIRM-ish. Two `[orchestrator:decision]` items from cycle-1 review (card-stack placement; cards under modals): 4 debater spawns, plan amended 2x, ADRs, wave 1 delayed (#518-651). Plan left both open.
5. UNCERTAIN. New routes missing from CLI route table -> daemon-tests implementation-bug, daemon-impl fix attempt 1 (#190).
6. UNCERTAIN. Touches header grew: gate added `cli`, `notes` (#453); review-work pack 69,841 words vs 30,000 budget.
Non-plan: orchestrator paraphrased the settled "(or is showing)" clause to testers -> wrong behaviour pinned -> all of cycle 2+3 (~105 min review + waves); MUSTER_GATELOCK_WAIT slip (2 x 2.5 min); fix agent claimed log never written; doc-reconcile overreach; e2e agent blocked editing product code (proof swap).

## grouped-tile-view (6a065b0a)
Retro: 569 min, 4 cycles (1 over budget granted by developer), 9 fix waves. Plan amended mid-run (REQ-2/REQ-28, #1335).
1. FIRM. Cycle-1 two decision items (refill; all-ended) -> 4 debaters, plan REQ-2/REQ-28 amended, 2 ADRs, web fix wave (#1004, #1335). Plan silent on both.
2. FIRM-ish. Plan header's six render scenarios insufficient: `hide-ended-all-ended-shown` missing and `tiles-ended-in-grid` cannot be a fixture (per-window client state) -> extra daemon-impl fold-back + render-tests spawn (#1734; "tiles-ended-in-grid is not built").
3. FIRM, cheap. kb-check blocked daemon-impl's docs commit because scenario file names `web/render/tiles-groups.spec.ts` not yet existing (#114) - ordering of plan-assigned files.
4. UNCERTAIN. Decision 1 "emptied grid stays empty" took 3 cycles (chips-only, no-chip case, never-populated tab ~2 h; third was a decision item beyond debate budget -> developer asked, #2130). Retro: "nobody listed every way a session can arrive" - decision outcome, not plan text.
5. UNCERTAIN. Render 3x2 header defect (implementation-bug, pre-review fix #157) - impl, probably not plan.
Non-plan (dominant): doc/diagram findings routed as agent-tagged Majors (cycle 3 needs-changes solely for "58 -> 59 modules" diagram -> blocked run, developer question; ~30 min + stop); shell-scroll load flake 12-min gate rerun; debate cost not measurable; web-impl unwritten log.

## new-scratch-location (e44aa24f)
1. FIRM, cheap. Plan's Doc Delta missed docs/protocol.md `scratchpadDir` line and the superseded ADR; review-work raised as `[orchestrator]` Majors, fixed with no extra cycle (retro "Not proposing").
Non-plan: Final Validation red 3x under unexplained machine load (18-21 load on 12 threads; sweeps 19-25 min vs 9.5 quiet) ~80 min; orchestrator misdiagnosed; versions bump needs gen-kb.

## Cross-run patterns (plan-caused)
A. Behaviour the plan left unspecified surfaced as mid-run decisions/debates/developer questions + plan amendments: claude-tmp-files (4 items, 2 dev Qs), notifications (2 debates), grouped-tile-view (2 debates + 1 dev Q), global-terminal (2 dev Qs), diff-viewer (REQ-27, cheap). 5 runs.
B. Plan omits existing tests/fixtures/files/features the change touches (Affected Files, Touches, Doc Delta, render fixtures, shared home): notifications (e2e specs, `/ws?tab`, CLI routes, Touches), claude-tmp-files (R5 fixture, owner), grouped-tile-view (scenarios), new-scratch (Doc Delta), global-terminal (doc glob, open-cmd), cli-wrapper (shared home), better-terminal (Touches, uncertain). 7 runs; largest costs notifications (~41 min wave + 68 min render attempt) and claude-tmp-files (~40 min).
C. Render/UI checks too weak or unrealisable as written: claude-tmp-files (R5 width-only, fixture Focus-only; ~120+40 min), global-terminal (masthead overflow), grouped-tile-view (unrecordable scenario). 3 runs.
D. Internal contradictions (plan vs mockup/design system/own checks/existing code): claude-tmp-files (3), notifications (760 vs 800), global-terminal (-open-cmd), diff-viewer (region name). 4 runs, each cheap (deviation + ADR).

## Not determined
- /orchestrate transcripts for restart-latest-claude and popped-out-note-enhance (early Nov) are not on disk.
- Whether plan.md amendments in global-terminal/grouped-tile-view happened via Edit (my extractor only flags Edit/Write of plan.md; those runs may have used Bash/other).
- Timing cost for most cheap deviations; per-moment minutes only where a retro gave them.
- Messages truncated at 1500 chars in my extraction; some reviewer detail unseen.
