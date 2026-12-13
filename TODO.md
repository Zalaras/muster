# Muster backlog

This file tracks execution, not decisions — `SPEC.md` and the ADRs hold those.

**The entries here are filed by hand.** An agent or pipeline run may only tick a finished item and
move its block to `docs/history/todo-done.md`, or copy an entry a plan's approved `## Out of
scope` already names. Everything else it finds is proposed — in `plans/<plan>/proposed-backlog.md`
or in its report — and waits (`kb:adr/process-backlog-entries-are-the-users-to-file`,
`docs/conventions.md` § Backlog).

Issues filed from the dashboard's masthead `Issue` button land on
[`Zalaras/muster`](https://github.com/Zalaras/muster/issues) and are triaged into this file by
**`/triage`**, which files each one with a validated summary and applies its labels
(kb:adr/triage-labels-from-validated-names): a `bug` under § Bugs, every other kind under § Tweaks
until the developer moves it (kb:adr/triage-section-by-kind); the daemon itself creates issues and
does nothing else with them (kb:adr/issue-daemon-creates-issues-only). An issue counts as triaged
iff its `issues/N` link appears in this file or in `docs/history/todo-done.md` (ticked entries move
there), so **every entry in either file must keep its full markdown link** — a bare `#N` is a
cross-reference and does not mark an issue triaged. Closing happens when the fix lands: `/land`
puts `closes #N` in the squash subject (`docs/conventions.md` § Commits), and `/triage --audit`
reports any issue whose entry is ticked while the issue is still open.

Everything down to § v1 Release blocks v1 (the developer, 2026-09-12: no v1 until all of it is
in). Work items sit in one of four sections by how they are worked, each in **the developer's
priority order**, not issue-number or filing order — `/triage` appends at the end of its section,
and nothing else re-sorts a list:

- **Features** — new capability. Each is its own `/spec`, `/plan-work` and `/orchestrate`.
- **Enhancements** — a large change to an existing feature. Worked like a feature.
- **Bugs** — something that does not behave as it should. `/fix`.
- **Tweaks** — a small change to existing functionality. `/fix`.
- **Tooling and docs** — work that releases nothing: a plan and a commit.

A Bug or Tweak whose research shows it needs a protocol change, a new feature spec or a new UI
surface is not a `/fix`; `/fix` stops and says so, and the entry moves up a section.

## Features

- [ ] **Plan-mode flow** (`SPEC.md` §3.1, high interest) — auto-accept research prompts while
  a session's permission mode is `plan`, and approve or reject the plan from the dashboard. The
  surfacing half is shipped (a session's `docs` surface renders the plan it wrote); the approval
  controls are the follow-on. A `PermissionRequest` hook races the terminal prompt rather than
  blocking it (kb:fact/permission-request-races-terminal-prompt); the hook sequence is
  kb:fact/plan-mode-hook-sequence.

- [ ] **Worktree manager** (`SPEC.md` §3.2) — create, assign and remove worktrees per repo, with
  setup scripts (copy untracked `.env` files, run install steps) as a must-have. The first half is
  specced: `plans/worktree-lifecycle/spec.md` (2026-09-14, still Draft), resting on
  `kb:adr/worktree-muster-owned-sibling-path` and two measured facts. Both facts carry `guard:
  none` — `kb:fact/worktree-flag-defaults` and `kb:fact/worktree-create-hook-owns-path` want canary
  or unit coverage when the feature is built, and the second is the one to re-measure if a Claude
  Code bump touches worktrees. Read `docs/history/design/worktree-conflicts.md` (option analysis
  + external survey, 2026-09-01) before planning.

- [ ] **Start from PR / issue** (`SPEC.md` §3.3) — "PR #123 needs changes" → one click → a
  session on that branch in a worktree, with PR context, through the `gh` CLI
  (kb:adr/stack-git-and-gh-clis-not-go-git). Depends on the worktree manager.

- [ ] **Basic permissions UI** (`SPEC.md` §3.4) — user-level scope only; a deterministic JSON
  merge into settings with an atomic write, never an LLM editing settings
  (kb:adr/nongoal-permissions-ui-basic-user-level-only).

- [ ] **Monitor view** — filed by the developer 2026-12-01. A third view beside Focus and Tiles in
  the masthead's view switcher: a dashboard for monitoring every session at once, wanted for
  watching the sessions an agent starts (§ Post v1 "Let an agent drive Muster"; #125 is the first
  proof of concept of Claude interacting with Muster). What it shows is not settled. Wants a
  `/spec` pass.

## Enhancements

- [ ] **Attach to a session's or a terminal's live screen from the command line** — the two terminal
  sockets have no command. Held by the developer 2026-12-01. Expected: a command that makes the
  shell it runs in the session's terminal until detached. (plan `cli-wrapper` § Out of scope)

- [ ] **Launch a session on Claude Code's own defaults** — a launch must name a model and a starting
  mode, from the dashboard and from the command line alike (`-model` and `-mode` are required
  here; the developer, 2026-12-01). Expected: either may be left out, and Claude Code then decides
  it, as effort already works. (plan `cli-wrapper` § Out of scope)

- [ ] **Search the directory picker in the launch dialog** — filed by the developer 2026-10-22.
  The launch dialog's Finder-style picker (`docs/features/launch/spec.md`: a Recent sidebar, a
  breadcrumb and one child listing) only lets you descend one directory at a time. Typing in the
  picker should search the directory you are in, so a deep checkout is reached by name rather than
  by clicking down through each level.

- [ ] **Resizable side panels** ([#37](https://github.com/Zalaras/muster/issues/37)) — the
  developer can drag to resize both the session rail on the left and the docs reader's file
  nav / outline panel on the right, and minimise the rail the way the docs nav already
  collapses. Each panel keeps its width across reloads.

- [ ] **I'd like to be able to add group level notes that persist with the group** ([#108](https://github.com/Zalaras/muster/issues/108)) — The
  author wants to add notes at the group level that persist with the group, which cannot be done
  today. Expected: A group should carry a persistent note that the author can add and that stays
  with the group.
  Filed 2026-10-21 from musterd 0.25.1 / Claude Code 2.1.306, focus view, session working.
  Labels: enhancement, rail.

- [ ] **Rail cards should carry a session summary, not a truncated last reply** ([#17](https://github.com/Zalaras/muster/issues/17))
  — "it would be nicer to have a summary of what's going on in the chat. Just a short sentence
  or two". Today the card shows Claude's last reply cut short, which reads as a
  mid-thought fragment rather than an overview. A summary means a model call Muster does not
  make today. Two things have to be settled before this
  can be planned: whether Muster may spend tokens summarizing (`kb:adr/nongoal-cost-tracking` rejects
  cost *tracking*, but spending is a new class of behaviour either way), and where a summary
  is cached and invalidated so it isn't recomputed every render. Wants a `/spec` pass.

- [ ] **Run the daemon as a background service** — filed by the developer 2026-12-03. Starting
  `musterd` ties it to the terminal it was typed in. Expected: a command registers the daemon as a
  macOS login service (launchd) that runs with no terminal and restarts itself if it crashes, with
  commands to start, stop and check it that return at once, and a choice of whether it starts at
  login. The Wails app (kb:adr/stack-wails-desktop-shell-deferred) would later sit on top of this,
  not replace it.

- [ ] **Zoom into note** ([#136](https://github.com/Zalaras/muster/issues/136)) — The note and docs
  views have no zoom control, so the author must use browser zoom, which also scales every other
  page. Expected: The note and docs renderer should support zooming in and out on its own without
  affecting other pages.
  Filed 2026-12-03 from musterd 0.35.2 / Claude Code 2.1.322, focus view, session idle.
  Labels: enhancement, documents, ux.

- [ ] **Look at resuming a session allowing restoring added dirs** ([#139](https://github.com/Zalaras/muster/issues/139)) — Resuming
  a session does not restore directories that were previously added to it. Expected: Resuming a
  session should re-add the previously added directories, or offer an option to do so.
  Filed 2026-12-10 from musterd 0.37.0 / Claude Code 2.1.322, focus view, session idle.
  Labels: enhancement, sessions, launch.

- [ ] **I'd like an export for the notes** ([#141](https://github.com/Zalaras/muster/issues/141)) — Notes
  cannot be exported; the author wants them saved as a real markdown file somewhere. Expected: Notes
  can be exported to a markdown file, and the CLI and the Claude plugin can do this export too.
  Filed 2026-12-11 from musterd 0.37.0 / Claude Code 2.1.322, focus view, session idle.
  Labels: enhancement, documents.

- [ ] **An unknown session gets two different error codes** — the terminal and shell routes
  answer an unknown session id with `not_found`; every other route answers `unknown_session`.
  Expected: one code for an unknown session everywhere, with `docs/protocol.md` saying so (a
  protocol change, so not a `/fix`). From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

## Bugs

- [ ] **Keyboard focus is lost after a drag** — in manual rail order, focus the rail-sort select
  and drag a rail card: the select is no longer focused. In the Tiles grid, focus a tile's header
  button (e.g. Maximise) and drag that tile onto another: the button is no longer focused. Expected:
  the focused control stays focused through a drag, as a focused rail card does. From
  `plans/sweep-2026-12-13-1/` and `plans/sweep-2026-12-13-3/`.

- [ ] **The model-week readout keeps its last value while the daemon is down** — with musterd
  unreachable, the masthead's model-week readout keeps showing its last value (e.g. "61%") with no
  stale mark. Expected: it reads as stale or unknown while the daemon is down, like the other
  readouts. From `plans/sweep-2026-12-13-2/`.

- [ ] **The Terminal pane's URL hover hint is gone after re-entering Terminal** — in the Terminal
  pane, hover a URL (the `⌘-click to open …` hint shows), move off it, switch to Focus and back to
  Terminal, then hover the same URL: no hint shows. Expected: the hint shows on every hover, however
  often Terminal was left and re-entered. Reproduced 2026-12-13. From `plans/_audit/test-audit-2026-12-12/`.

- [ ] **Update does nothing right after a failed Check now** — in Settings, with the release host
  unreachable, press Check now (the status line reads `update check failed: couldn't reach the
  release host …`), then press Update: the button is enabled, but the status line keeps the
  check failure and nothing else shows. Expected: Update reports its own result, as it does when
  pressed without the check first (`Update failed: couldn't download …`). Reproduced 2026-12-13.
  From `plans/_audit/test-audit-2026-12-12/`.

- [ ] **Review how menus behave while the daemon is down** — an open card right-click menu
  closes at each reconnect attempt (about 2 s, 4 s and 8 s) while musterd is unreachable; the
  other menus, popovers and dialogs may do the same. Decide how each should behave while the
  daemon is down and make them consistent — a decision for the developer before it can be fixed.
  From `plans/rail-card-organise/`.

- [ ] **A subdirectory's folder name differs between the Location row and the Added list** — a
  session launched in a subdirectory of a checkout shows that subdirectory's own name (`sub0`) in the
  location panel's Location row, while an added directory in a subdirectory shows its checkout's
  top-level name. Expected: one naming rule for both rows; the current split matches the protocol
  contract, so changing it needs a contract decision first. From `plans/see-added-dirs/`.

- [ ] **Added directories from status-line shapes nobody measured** — three shapes the
  added-directories list relies on were never captured from real Claude Code: a status post with no
  `added_dirs` key, a relative entry, and a wrongly typed list; today a wrongly typed list empties
  the session's list. Expected: each shape measured with `/interface-probe` and recorded as a fact,
  and the list behaves as measured. From `plans/see-added-dirs/`.

- [ ] **The diff viewer's change map draws blank and unreachable above about 530 changes** — in
  review view, a diff with more than about 530 changes shows an empty change map, and the marks for
  later changes sit below the map box, reachable only by wheel-scrolling a map with no visible
  scrollbar. Expected: one clickable mark per change, all inside the map box, at any change count.
  From `plans/diff-viewer/`.

- [ ] **The claude-version issue-capture spec sometimes sees status `unknown`** —
  `web/e2e/claude-version.spec.ts:57` expects the issue capture's `claudeCode.status` to be `below`
  and sometimes receives `unknown`; it went red once in a gate run and passed on re-run of the same
  tree. Expected: the spec passes every run. From `plans/cli-wrapper/`.

- [ ] **Focus from Tiles does nothing while the daemon is down** — with musterd unreachable,
  pressing the Focus view button from Tiles leaves Tiles showing; connected, it switches. Expected:
  the view switches either way, unless staying is decided as intended. From `plans/notifications/`.

- [ ] **Not showing all the added directories** ([#132](https://github.com/Zalaras/muster/issues/132)) — After
  many directories were added to a session, including one added later in the session, only one added
  directory is shown. Expected: All of the added directories should be shown for the session.
  Filed 2026-11-25 from musterd 0.32.3 / Claude Code 2.1.332, focus view, session idle; 1 image attached.
  Labels: bug, focus.

- [ ] **Global terminal restart on computer sleep** ([#135](https://github.com/Zalaras/muster/issues/135)) — The
  global terminal is silently reset when the computer goes to sleep, instead of persisting.
  Expected: The terminal should persist until muster or its tmux is quit, and not be silently reset
  on sleep.
  Filed 2026-12-03 from musterd 0.35.2 / Claude Code 2.1.335, focus view, session idle.
  Labels: bug, process, sessions.
  On hold 2026-12-03: not reproduced; the developer is waiting to see whether it recurs before
  going further. Research and open questions: `plans/global-terminal-loss/research/e1.md`.

- [ ] **Branch diff should show diff to base branch** ([#138](https://github.com/Zalaras/muster/issues/138)) — The
  branch diff view shows only uncommitted changes instead of the difference between the branch and
  its base branch. Expected: The branch diff should show the changes between the current branch and
  its base branch.
  Filed 2026-12-08 from musterd 0.36.1 / Claude Code 2.1.339, focus view, session working.
  Labels: bug, documents.

- [ ] **A client command during daemon startup can fail on the tokens file** — a `musterd`
  client command run while the daemon is starting can report "not a Muster tokens file" because it
  reads the file part-written. Expected: a client never sees a part-written tokens file, and the
  tokens file has one owner for its location, writing and reading. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **The restart confirm dialog stays open when the daemon goes away** — every other confirm
  dialog closes when the daemon's status changes; the restart-sessions confirm stays open.
  Expected: it closes like the others, with one shared rule for closing confirm dialogs on a status
  change. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **The Claude restart panel stays put on scroll and resize** — other anchored panels close
  or move with the page; the restart panel stays where it opened. Expected: it behaves like every
  other anchored panel, through the same popover owner. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **Restarting from the restart panel doesn't mark cards busy** — during a Stop, Resume or
  Remove the affected rail cards' menus show busy; during a restart from the restart panel they do
  not. Expected: a restart marks its cards busy like any other batch action, through one batch
  path. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

## Tweaks

- [ ] **Models and efforts are not always listed in the same order** — the launch dialog lists
  models as sonnet, opus, haiku, fable. Expected: models always appear in the order haiku, sonnet,
  opus, fable, and efforts in the order low, medium, high, xhigh, max (default first where offered),
  everywhere either list is shown. Filed 2026-12-06.

- [ ] **Native notifications through a Muster app** — notifications arrive under Muster's own name even with no dashboard tab open, and clicking one with no tab open opens the dashboard at that session.

- [ ] **Revisit the reader nav's scrolling** — the docs reader's nav scrolls as one column, so with
  a long file list the outline sits far below it and the files header and filter scroll out of
  view. Expected: revisit the layout, including VS Code-style panes (each open section keeps a
  minimum and scrolls inside itself, a closed section collapses to its header — mockup D in
  `plans/claude-tmp-files/mockups/nav-height.html`) and a filter that stays pinned at the top
  while the nav scrolls. Filed 2026-11-12 by the developer during `claude-tmp-files`.

- [ ] **Should select mode be disabled after an action?** ([#98](https://github.com/Zalaras/muster/issues/98)) — After
  selecting several sessions and removing them, it is unclear whether the dashboard should stay in
  select mode or leave it. Expected: Select mode should end after an action, or stay on depending on
  the action, as the author suggests. A question for the developer before it can be fixed.
  Filed 2026-10-15 from musterd 0.22.1 / Claude Code 2.1.301, focus view, session working.
  Labels: question, rail, ux.

- [ ] **Keep the current session's rail card on screen** — in a rail with more cards than fit,
  a launch and the number chords (⌥⌘5–9, ⌥⌘0) move the current marker to a card that can be
  scrolled out of view, so you can't see which session you're on; nothing in `web/src` calls
  `scrollIntoView`. Candidate: the single "bring a session forward" owner scrolls the card into
  view (`block: "nearest"`) on every path. Doing it supersedes
  `kb:adr/rail-launch-leaves-rail-scroll-untouched`, which left launch unscrolled to match the
  chords, so it carries a new ADR. From `plans/new-session-improvement/`.

- [ ] **Cache should maybe show the local time for the person** ([#100](https://github.com/Zalaras/muster/issues/100)) — The
  cache indicator shows only the time remaining until expiry, not the local clock time at which it
  expires. Expected: The cache should show the local time of expiry, either instead of the remaining
  duration or in brackets after it.
  Filed 2026-10-16 from musterd 0.22.2 / Claude Code 2.1.293, focus view, session working.
  Labels: enhancement, usage, ux.

- [ ] **Name a launched session's `model_not_found`** — a model the installed Claude Code knows
  but the account cannot run passes the launch pre-check and fails its first turn with
  `StopFailure.error = "model_not_found"` (kb:fact/unknown-model-fails-first-turn); the card
  shows only the generic failure. Candidate: say "model unavailable" on the card and offer
  Resume with another model. From `plans/new-session-improvement/` (its `## Out of scope`).

- [ ] **Permission-mode indicator per session** (`SPEC.md` §3.5) — a visible indicator of each
  session's permission mode; today only `bypass` shows a chip on the card. It can only ever be
  *last known*: cycling modes with Shift+Tab fires no hook and no status-line update
  (kb:fact/shift-tab-mode-cycle-fires-no-hook), so Muster seeds it from the launch flag and
  corrects it from the first hook carrying the field (kb:fact/permission-mode-presence-split).

- [ ] **A `code <worktree>` button** — open a session's checkout in the editor from the
  dashboard. The placeholder `kb:adr/nongoal-diff-review-placeholder-button` allows, and the
  stand-in until Code diff viewing above is built.

- [ ] **Decide the owner of the ingest route and `MUSTER_SESSION`** — both are Muster names,
  declared today in `internal/claudecode`. A refactor. From `plans/maintainability-cleanup/`.

- [ ] **Performance and energy consumption** ([#114](https://github.com/Zalaras/muster/issues/114)) — The
  author wants the daemon's performance and energy consumption reviewed, noting some usage comes
  from Claude and the browser, which are outside the project's control. Expected: The daemon and
  related components should have a minimal performance and energy footprint.
  Filed 2026-10-30.
  Labels: chore, process, perf.

- [ ] **Revisit what is collect for an issue** ([#117](https://github.com/Zalaras/muster/issues/117)) — The
  report asks to revisit what information is collected for an issue and to look into logging issues
  without using the gh CLI. Expected: Issue logging should collect the right information and work
  without depending on the gh CLI.
  Filed 2026-11-04 from musterd 0.28.0 / Claude Code 2.1.318, focus view, session idle.
  Labels: enhancement, process.

- [ ] **Session switching slows under a flood of updates** — filed by the developer 2026-11-19.
  Switching sessions is instantaneous in normal use, but when the dashboard receives a very high
  rate of session updates (around 500 a second, measured on a scratch daemon during #128's research)
  a switch takes 4–9 s while the daemon still answers in milliseconds. Expected: switching stays
  instantaneous however many updates arrive. From `plans/temp-blank-session/research/e1.md`.

- [ ] **Storage options** ([#129](https://github.com/Zalaras/muster/issues/129)) — Data for features
  like notes and the diff viewer is spread across Claude session storage in Muster and browser
  storage rather than one place. Expected: Muster should consider directory or branch based storage
  for its SQL database, and investigate whether it is worthwhile for notes and the diff viewer.
  Filed 2026-11-19 from musterd 0.30.3 / Claude Code 2.1.328, focus view, session working.
  Labels: enhancement, sessions.

- [ ] **A notification card showing before the tab was hidden clears at once on return** — a
  card already on screen when the tab goes to the background disappears a few milliseconds after the
  tab is visible again. Expected: it gets a fresh 8 s on return, as it does after a modal closes.
  From `plans/notifications/`.

- [ ] **A notification card that waited in a hidden tab shows no timestamp** — a card held while
  the tab was in the background appears with no time, so it can read as current long after its
  event. Expected: a card carries the time of its event. From `plans/notifications/`.

- [ ] **Send test notification reports "off" when the outbox is full** — the test button answers
  `reason: "off"` when the chosen socket's outbox is full, which the contract has no reason for.
  Expected: a full outbox is reported as its own reason. From `plans/notifications/`.

- [ ] **Use proper pin icon** ([#137](https://github.com/Zalaras/muster/issues/137)) — The rail card
  shows a pin icon that is not the standard pin icon. Expected: The rail card should use the
  standard pin icon.
  Filed 2026-12-03 from musterd 0.35.2 / Claude Code 2.1.322, focus view, session idle.
  Labels: enhancement, rail, ux.

- [ ] **Clicking on a note should take you to that location** ([#140](https://github.com/Zalaras/muster/issues/140)) — Opening
  a note for editing does not place the cursor where the note was clicked. Expected: Clicking a note
  to edit it should take the user to the clicked location within the note.
  Filed 2026-12-11 from musterd 0.37.0 / Claude Code 2.1.322, focus view, session idle.
  Labels: enhancement, documents, ux.

- [ ] **Notes and the docs reader render markdown separately** — a session note and a file in the
  docs reader each put their own markdown rendering together (body, frontmatter table, diagrams), so
  a change to how markdown renders has to be made twice, and the two already differ: a link in a
  note opens a new tab, a link in the reader does not. Expected: one markdown owner that both call,
  so the same markdown renders the same in both, with any difference (such as link targets) an
  explicit option of that owner (`docs/conventions.md` § Design, a second user gets its own owner).
  Filed 2026-12-13.

- [ ] **The rail timer tip behaves unlike other hover tips** — the rail card's timer tip keeps
  its own show, close and refresh rules, which already differ from the shared hover tip's. Expected:
  every hover tip, the timer tip included, comes from one owner and behaves the same. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **"musterd unreachable" reads differently in the reader and note window** — the docs reader
  and the note window show different unreachable texts, and the "connecting…" word is defined in
  more than one place. Expected: connection wording comes from one owner, so every surface says the
  same thing. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **The docs reader's layout exists twice** — the reader's page structure is written out in both
  the dashboard page and the pop-out docs page, so every reader layout change has to be made twice.
  Expected: one owner builds the reader's structure for both. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **The Muster session variable is named in two packages** — the `MUSTER_SESSION` environment variable name is defined separately by the tmux client and by the Claude Code adapter. Expected: one owner for the name, beside the data-dir variable, that both use. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **"Is this path inside that folder" is written four times** — the reader, self-update, plan lookup and session location each check whether a path sits under a folder in their own way (one by string prefix), and "resolve the path or clean it" is written several times too. Expected: one small path owner that every caller uses. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **The note route borrows ingest's request-size cap** — the note save route limits its request body with the hook ingest's 20 MiB cap, so changing ingest's cap changes the note route's. Expected: each route owns its own cap, sized for what it accepts. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **Two ways to run the open command** — the daemon runs the `-open-cmd` program once to open the dashboard at startup and again, separately, for terminal links, each with its own timeout, and the default `open` is spelled in two places. Expected: one opener with one default that both use. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **The test transcript helper copies Claude Code's folder naming** — the test helper that writes transcripts names their folder with its own copy of Claude Code's path encoding, which already lacks production's length limit. Expected: the test helper asks the adapter for the path, so tests and production can't disagree. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **A render fixture writes a raw Claude Code transcript line** — one render fixture scenario writes a Claude Code `init` transcript line by hand instead of through the adapter's test helpers, the one place Claude Code's format may live. Expected: the line comes from the adapter's test helpers like the scenario's other lines. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **Pop-out pages each repeat the dashboard's startup** — the docs and note pop-out pages each repeat the same startup steps (theme, update restart, clock, connection, socket), and their `?session=` links are built in two places. Expected: one pop-out owner that starts a page and builds its link, which both pages and their openers use. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **The note glyph's look is decided in two places** — the rail and the tiles each decide the note glyph's class from whether a session has a note, and its markup is in the page twice. Expected: one owner for the glyph that both use. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **Plurals are written six ways** — six places pluralise a count with their own wording rule. Expected: one plural helper every count uses. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **Shortcut labels are typed by hand** — buttons, tooltips and the page show chords such as ⌥⌘G, ⌥⌘N and ⌘↑ as hand-typed text, apart from the shortcuts table that binds them. Expected: every shown chord comes from the shortcuts table, so changing a binding changes its label. From the isolation audit (`plans/_audit/isolation-2026-12/report.md`). Filed 2026-12-13.

- [ ] **Go tests outside the adapter hand-write Claude Code hook payloads** — several session, server and daemon tests spell Claude Code hook bodies with real field names by hand instead of through the adapter's test helpers, the one place Claude Code's format may live. Expected: every Claude Code wire shape in a Go test comes from the adapter's test helpers. Found by sweep-2026-12-13-b research. Filed 2026-12-13.

- [ ] **The restarted-daemon variable is typed out three times** — the `MUSTER_RESTARTED` environment variable name is written as a literal in three places in the daemon's startup code. Expected: one named owner for it that all three use. Found by sweep-2026-12-13-b research. Filed 2026-12-13.

## Tooling and docs

- [ ] **Revisit plan size** — the 600-word plans finish in one review cycle and under an hour; the
  3,000–6,000-word ones take three cycles and 4–14 h (orchestration-state.json across every run,
  measured 2026-11-04). Splitting is often hard and means more parallel runs to get the same
  work done; the developer wants to discuss it another time, not now.

- [ ] **Revisit the kb pack budget** — reviewer packs run at 2–2.5× the 30,000-word budget
  (`review-work` on restart-latest-claude: 74,822 words) and the budget only warns. Whether to
  make it bite or cut what a reviewer pack carries is for a later discussion (2026-11-04).

- [ ] **Judge the first-pass changes** — after the next five feature runs, read the Pipeline card
  on `make runs` against the 2026-12-07 baseline (first pass 10% and 2.6 review cycles over the
  last ten runs, 1.5 plan amendments and 1.1 decisions per run) and check fixes after landing are
  no higher. Record: `plans/_audit/first-pass-improvements.md`.

- [ ] **Keep or remove the standing-cases table** — a trial: after two UI plans have run with
  it, keep it if it surfaced a decision before the run, otherwise remove it
  (kb:adr/process-plan-standing-cases-and-requirement-proof).

## v1 Release

The release itself: the Homebrew tap, then cutting v1.0.0 — last, once every section above is
empty.

- [ ] **A Homebrew tap** — **split out of the installer item on 2026-09-10** (the developer:
  "we'll skip brew for now"), then made a v1 blocker on 2026-09-12. Its original deferral
  reason is gone — that was the *private*-tap cost
  (`GitHubPrivateRepositoryReleaseDownloadStrategy` plus a permanent
  `HOMEBREW_GITHUB_API_TOKEN`, SPEC 2026-08-31), and the repo is public now.
  **Scoped 2026-09-10** (GoReleaser docs via context7, against this repo's
  `.goreleaser.yaml` and `release.yml`); this supersedes the "a `brews:` block and a tap repo,
  nothing more" reading, which was wrong on two counts:

  - **`homebrew_casks:`, not `brews:`.** `brews` is *fully deprecated* as of GoReleaser v2.16
    — prebuilt binaries are casks now. `release.yml` pins `version: "~> v2"`, which floats, so
    writing `brews:` earns a deprecation warning today and a hard failure whenever it goes.
  - **A publish token is still needed.** Going public removed the *download*-side cost the
    2026-08-31 entry named (the custom download strategy, and a `HOMEBREW_GITHUB_API_TOKEN` on
    every installing machine) — it did **not** remove the CI cost. `release.yml` passes
    `secrets.GITHUB_TOKEN`, which GitHub scopes to `Zalaras/muster` alone; writing a cask into
    a second repo fails with "resource not accessible by integration". Needs a fine-grained PAT
    with `contents: write` on the tap repo only, as a repo secret, referenced from the cask
    block's `repository.token` — *not* swapped in for `GITHUB_TOKEN` wholesale, which would
    widen what the PAT can reach to the release itself.

  By hand (the developer): create **`Zalaras/homebrew-muster`**, public, empty — the `homebrew-`
  prefix is what makes `brew install zalaras/muster/<name>` resolve; GoReleaser commits the
  cask file into it. And mint the PAT above.

  In-repo: a `homebrew_casks:` block (`repository` owner/name/token, `name`, `desc`,
  `homepage`, `license: MIT`, and `url.verified: github.com/Zalaras/muster` so `brew audit`
  tolerates homepage ≠ download domain), plus the workflow env var.

  **Gatekeeper is the one that bites.** `musterd` is unsigned and unnotarized (no signing
  anywhere in `.goreleaser.yaml`) and Homebrew *quarantines* cask artifacts, unlike a plain
  download — so without a post-install hook the binary is killed on first run:

  ```yaml
  hooks:
    post:
      install: |
        if OS.mac?
          system_command "/usr/bin/xattr", args: ["-dr", "com.apple.quarantine", "#{staged_path}/musterd"]
        end
  ```

  That is a workaround for not notarizing, not a fix.

  Open decision: the **cask name is what users type** — `brew install zalaras/muster/muster`
  vs `.../musterd`. Recommendation: cask `muster`, installing the `musterd` binary.

  Interaction to document, and a constraint on auto-update (shipped): `install.sh` puts
  `musterd` in `~/.local/bin`, a cask puts it in Homebrew's prefix. Someone who uses both ends
  up with two binaries and whichever leads `$PATH` wins — a stale one silently shadows a fresh
  one. Needs a README line, and **a self-replacing updater must not overwrite a brew-managed
  install**. Any README edit is guarded by `TestReadmeTmuxRemedyMatchesPreflight`.

  Verification ritual: `goreleaser release --snapshot --clean` locally to inspect the generated
  cask without publishing; then, after the first real release, `brew tap` → install →
  `musterd -version` → `brew audit --cask --strict --online`. Note the cask is only pushed on a
  tagged release, so the first true end-to-end test costs a version bump.

- [ ] **Cutting v1.0.0 is the act of removing `--v0`** (settled 2026-09-01, `docs/history/spec-changelog.md`):
  `release.yml` passes `svu next --v0`, so while the flag exists a 1.0.0 cannot be cut, by
  accident or otherwise. When every section above and the tap have all closed, v1 ships
  as one deliberate commit that deletes the flag and carries `feat!:` (`MUSTER_BREAKING=1`,
  human-set — the commit-msg hook gates it). Until then `!` on 0.x just bumps minor and records the breakage.

## Post v1

New post-v1 ideas go here; re-rank when reached.

- [ ] **Usage under API-key auth** ([#9](https://github.com/Zalaras/muster/issues/9)) — the ask
  is "support API usage billing as well". **Moved out of Pre-v1 on 2026-09-13** (the developer:
  park it post-v1) after a spike answered whether it's even possible. Findings, traps and the
  proposed shape are in `docs/history/design/api-key-usage.md` — **read it before planning**;
  the wire facts it rests on are `kb:fact/otel-usage-metrics-shape` and
  `kb:fact/status-line-cost-is-local-estimate`. The short version:

  - **The gauge cannot be repaired.** Under API-key auth `rate_limits` is absent because both
    windows come from subscription-only response headers, and an API key has per-minute
    throughput limits rather than a budget window — there is no quantity a bar could show.
    The fix is a different surface, not a fixed gauge.
  - **Tokens and dollars are both reachable**, from two sources that agree exactly: the status
    line's `cost.total_cost_usd` (already in every post Muster ingests, no auth gate, no new
    infrastructure) and Claude Code's OTel export (`claude_code.cost.usage` /
    `claude_code.token.usage` — the only source of *cumulative tokens*).
  - **The dollars are an estimate, not an invoice** — computed locally from a list-price
    table. The authoritative billed figure needs an Admin API key, which the docs say is
    "unavailable for individual accounts", i.e. out of reach for the reporter of #9.
  - Gate: `kb:adr/nongoal-cost-tracking` (rejected) still binds and needs a superseding ADR
    before this can be planned — not a plan. `docs/features/usage/spec.md` § Does not moves
    with it.

- [ ] **Remote access (mobile app / website)** — connect to Muster from outside the local
  network, not just the LAN dashboard. Needs a design pass: today sessions/tmux/hooks are
  all localhost-only (single-user, macOS, no auth beyond LAN trust per `CLAUDE.md`), so this
  implies at minimum an auth story and either a tunnel/relay or a public-facing listener —
  genuinely unsettled, wants a `/spec` pass before planning.

- [ ] **Archive** ([#39](https://github.com/Zalaras/muster/issues/39)) — archive ended sessions rather than only removing them: move them after X
  time or immediately, with a setting to disable it and one to auto-clear the archive.

- [ ] **Show rendered plan** ([#44](https://github.com/Zalaras/muster/issues/44)) — auto-open the document tab when Claude presents a plan. Likely
  only worth doing once the rendered view carries Accept/Reject and can swap back.

- [ ] **Explore offering Claude Code's dontAsk permission mode** ([#63](https://github.com/Zalaras/muster/issues/63)) —
  the launch dialog can't start a `dontAsk` session, though a resumed one can come back in that
  mode. Measure what `dontAsk` does on the pinned Claude Code version and decide whether Start
  in should offer it; kb:adr/launch-bypass-and-dontask-unoffered records why it was left out
  and would need superseding.

- [ ] **Let an agent drive Muster** — a Claude session whose job is to start up to N sessions in
  Muster for the developer to monitor, and to end, resume or group them. Filed by the developer
  2026-10-19. Leaning: a CLI over the existing HTTP API (`muster launch`, `muster list --json`,
  `muster wait <id> --until <state>`), with a skill teaching an agent to use it; an MCP server, if
  ever wanted, is a thin wrapper over the CLI, not the first surface. Design challenges to settle
  in a `/spec` pass:

  - **Auth.** Every `/api/*` route takes only the cookie the dashboard gets for the UI token. A
    CLI needs a bearer path — ideally its own token in the data dir, not the UI one — which
    changes `kb:adr/ingest-separate-token-in-url-path` and needs an ADR.
  - **Waiting on state.** Launch is asynchronous; an agent needs to wait for started, needs
    input, idle or failed without polling `list` — a `wait` command or a state stream.
  - **Guardrails.** Bypass permissions is offered only behind the dashboard's danger warning
    (`kb:adr/launch-bypass-offered-with-danger-guardrails`); a CLI must not be a quiet way around
    it, so leave bypass out at first. The "up to N" cap belongs in the daemon, so a runaway agent
    cannot burn the subscription.
  - **Who launched what.** A controlling session running in Muster carries `MUSTER_SESSION`; the
    daemon could tag the sessions it launches (e.g. into their own group) so the rail shows which
    came from the agent.
  - **The Terminal view's routes.** `POST /api/global-shell`, `GET /ws/global-shell` and
    `POST /api/open-path` have left-out reasons in `internal/cli/routes.go`, not commands; their
    commands come with this work. From `plans/sweep-2026-12-01-1/`.

## Notes, not work items

- Scaling note (m2 review cycle-2 Minor 3): `terminalRegistry.takeover` holds one global
  mutex across the PTY spawn — deliberate and correct for REQ-2's evict-before-attach
  ordering, imperceptible at 6 tiles, but it serializes attaches across *all* sessions.
  If tile counts ever grow past 3×2, move to a per-session lock (same ordering guarantee,
  no cross-session serialization). The rejected-alternative reasoning is in
  `internal/server/terminal.go`'s `takeover` doc comment.
- Staleness follow-up (m3 review Minor, honesty rule 8 "stale is labelled, not hidden"):
  `usage.sampledAt` is on the wire but rendered nowhere, and an idle session emits no
  status posts (measured without `refreshInterval`; the 2026-08-25 probe showed
  `refreshInterval: 5` *does* tick every 5 s while idle), so the masthead
  bars can be minutes stale with no cue. Deliberately scoped out of M3 (reference render
  shows no sample age either); if it ever matters, render a sample-age cue from
  `sampledAt` client-side.
- **Compiled hook helper** (m4-hook-lifetime, 2026-08-27): the `sh`+`curl` wrapper costs
  ~50 ms/event vs. ~25 ms for the old http hooks (measured, `spikes/FINDINGS.md`
  "command-hook latency probe" — curl startup dominates, ~48 ms of the 50). A small
  compiled helper binary doing the same envelope+POST was estimated at ~10 ms/event in
  that probe's micro-benchmark. Not built for m4-hook-lifetime (YAGNI — the shell version
  is measured-correct and ships one file, no build/distribution story); revisit if the
  per-event cost is ever felt on a tool-heavy turn.
- **Launch/worktree data-layer design** (`docs/design/ux-flows.md` § 2,
  `kb:adr/launch-hybrid-mru-directory-memory`) — an open question carried forward from
  `spikes/FINDINGS.md` "Still open"; genuinely unsettled, revisit with the worktree manager
  (SPEC §3.2). The open-question ADRs are `go tool kb ls --type adr --status proposed`.
