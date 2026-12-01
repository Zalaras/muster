# Doc delta: global-terminal

Seeded from the plan's `## Doc Delta` (the "Seed" section below, unchanged), then amended by the
orchestrator with every `doc-delta:` line from the implementation logs (fix waves included) and the
run's two user decisions. `plan.md` stays as approved; this file is doc-reconcile's input. Where an
amendment and the seed disagree, the amendment wins.

## Amendments from the run

1. **Frontmatter globs are already registered.** The orchestrator added them as the files
   appeared, so do not re-stage the seed's globs. Verify these values; don't rewrite them:
   - global-terminal: `go: [internal/server/globalterminal*.go, internal/session/globalshell*.go]`,
     `web: [web/src/features/globalterminal*.ts, web/e2e/helpers/global-terminal.ts, web/render/global-terminal.spec.ts, web/render/helpers/global-terminal.ts]`,
     `e2e: [web/e2e/global-terminal.spec.ts]`. The seed's `internal/server/globalshell*.go` has
     matched nothing since the cycle-1 rename to `globalterminal.go` (see the daemon log's
     doc-delta and code cycle-2 Major 1).
   - terminal-links: `go: [internal/server/openpath*.go]`,
     `web: [web/src/terminal/links*.ts, web/src/terminal/copy*.ts, web/e2e/helpers/terminal-links.ts]`,
     `e2e: [web/e2e/terminal-links.spec.ts]`.
   - views: `web` gained `web/src/features/viewstate*.ts`.
   - `web/src/api/globalshell.ts` and `web/src/api/openpath.ts` are owned by connection's existing
     `web/src/api/**` glob (`kb for` confirms). The seed's staged api globs are not needed.
2. **terminal-links, becomes true** (user decision, kb:adr/terminal-links-open-path-reveals-launchers):
   the reveal list also covers `.jar`, `.fileloc` and `.inetloc`. The spec should name jars and the
   location files among what is only shown in Finder. `docs/protocol.md` open-path already lists
   them. Add the ADR to the spec's `refs`.
3. **terminal-links, becomes true** (user decision, kb:adr/terminal-links-osc8-needs-tmux-3-4): an
   OSC 8 hyperlink is ⌘-clickable on tmux 3.4 or newer. On tmux 3.2 and 3.3 it shows as plain text;
   plain-text URLs and paths work on any version. Add the ADR to the spec's `refs`. The README
   already says this.
4. **terminal-links and protocol, already true: verify only** (from the daemon log's doc-delta):
   - open-path's 400 code is `bad_request`, as `docs/protocol.md` says;
   - `-open-cmd` is one flag shared by dashboard auto-open and open-path, default `open`
     (kb:adr/terminal-links-open-path-shares-open-cmd-flag). Add that ADR to the terminal-links
     spec's `refs` if the spec mentions the open command.
5. **shortcuts, becomes true** (shortcuts was promoted to Features; code cycle-1 Minor):
   - from the Terminal view, the toggle chord ⌘\ returns to the persisted view instead of toggling;
   - ⌥⌘G is inert while Terminal is shown.

   Verify each against `web/src/features/shortcuts.ts` and `web/src/features/viewstate.ts` before
   stating it.
6. **views, note only** (from the web log's doc-delta): `docs/design/design-system.md` §4's heading
   still reads "The two views". That file is not a feature spec; leave it, the orchestrator will
   raise it.

## Seed: the plan's Doc Delta

**global-terminal** — becomes true:
- `docs/features/global-terminal/spec.md` (new, authored at approval) states REQ-1 to REQ-10,
  REQ-15 and REQ-16 to REQ-17 as present-tense product truth:
  - the Terminal segment and view;
  - one global shell in the home directory with no session environment;
  - per-window and never persisted;
  - superseded, ended and disconnected behaviour;
  - the lifetime rules, and the restart confirm naming it.
  Its protocol list is `global-shell.ensure`, `global-shell.ws`.
- Frontmatter globs, staged for the orchestrator to add once the files exist (superseded by
  amendment 1):
  - `go: [internal/server/globalshell*.go]`
  - `web: [web/src/features/globalterminal*.ts, web/src/api/globalshell*.ts]`
  - `e2e: [web/e2e/global-terminal*.spec.ts]`

**global-terminal** — stops being true: nothing (new feature).

**terminal-links** — becomes true:
- `docs/features/terminal-links/spec.md` (new, authored at approval) states REQ-11 to REQ-15
  and REQ-18 as present-tense product truth:
  - ⌘-click URLs and absolute or `~/` paths in every terminal;
  - open versus reveal-in-Finder, and never running a target;
  - the hover hint;
  - copy on select;
  - ⌘K clearing a shell's screen and history through the `clear` frame.
  Its protocol list is `terminal.open-path`.
- Frontmatter globs, staged (superseded by amendment 1):
  - `go: [internal/server/openpath*.go]`
  - `web: [web/src/terminal/links*.ts, web/src/api/openpath*.ts]`
  - `e2e: [web/e2e/terminal-links*.spec.ts]`

**terminal-links** — stops being true: nothing (new feature).

**views** — becomes true:
- `docs/features/views/spec.md`: "The masthead view switcher has three segments: Focus, Tiles and
  Terminal (kb:spec/global-terminal)."
- `docs/features/views/spec.md`: "Terminal is per-window and never persisted; choosing Focus or
  Tiles from it sends a prefs change only when the choice differs from the persisted view, and
  the toggle chord from Terminal returns to the persisted view."

**views** — stops being true:
- "The dashboard has two peer views, Focus (kb:spec/focus) and Tiles (kb:spec/tiles), switched
  from a segmented control in the masthead or the toggle chord (kb:spec/shortcuts)". This is
  reworded to: the two persisted peer views, Focus and Tiles, plus the per-window Terminal view.

**surfaces** — becomes true:
- `docs/features/surfaces/spec.md`: "Every surface detects links and paths and copies on select
  (kb:spec/terminal-links)."
- `docs/features/surfaces/spec.md`: "A shell's lifetime rules also cover the global shell
  (kb:spec/global-terminal)."
- `docs/protocol.md` § `kb:anchor/terminal.shell-ws` documents the `clear` frame.

**surfaces** — stops being true: nothing. The body is at about 928 of 1000 words, and the two
pointers fit.

**update** — becomes true:
- `docs/features/update/spec.md`: "Shell surfaces do not survive, so the Update-and-restart
  confirm names them, the global shell as Terminal, from `kb:anchor/update.restart-impact`."

**update** — stops being true:
- "Shell surfaces do not survive, so the Update-and-restart confirm names them from
  `kb:anchor/update.restart-impact`." It is replaced by the sentence above.
