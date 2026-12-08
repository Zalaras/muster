# Doc delta — muster-plugin-harness

Seeded from plan.md § Doc Delta; implementation-log `doc-delta:` lines folded in and marked.

**launch** — becomes true:
- The New tab has an `Include Muster Claude Plugin` switch under Start in, off for a folder with no remembered choice and otherwise the folder's last choice, sent as `plugin` (kb:adr/launch-claude-uses-muster-through-per-launch-plugin).
- A session launched with `plugin` true starts `claude` with `--plugin-dir` and `--settings` pointing into the data dir's `plugin/` folder, which the daemon rewrites from the binary on every start; resume and restart pass both again (kb:fact/resume-needs-plugin-and-settings-flags-again).
- The pane environment carries `MUSTER_DATA_DIR` beside `MUSTER_SESSION`.
- The dialog keeps one height across New and Resume; Resume's list fills it and scrolls.

**launch** — stops being true:
- nothing in the plan; folded: any sentence giving the Resume picker a 220 px height or the past-sessions list a 260 px cap (the picker keeps 300 px on Resume and the list takes the spare height). Source: web-implementation.md doc-delta line 2.

**launch** — frontmatter (folded from web-implementation.md doc-delta line 1; done by the orchestrator in 24b140d4):
- `web:` owns `web/src/features/launchplugin*.ts`.

**past-sessions** — becomes true:
- The Resume tab has the same switch under Group: a picked session that ran in Muster takes its earlier setting, with a hint saying so; otherwise the folder's last choice.
- Each listed entry carries `plugin`, from the most recent Muster row bound to it, or null.

**past-sessions** — stops being true:
- nothing.

**cli** — becomes true:
- With no `-data-dir`, the client uses `MUSTER_DATA_DIR` when set; the daemon itself never reads it.
- An `<id>` argument accepts `this`, the session the command runs in (`MUSTER_SESSION`); outside a Muster session it is a usage error.
- `musterd version` prints the binary's version without a daemon.
- `session note -append` adds the text to the note after a blank line, so each append renders as its own paragraph; read and written by the client (amended by plans/muster-plugin-harness/decisions/note-append-separator/decision.md).
- folded from daemon-implementation.md doc-delta line 1: `musterd help diff comment` and `musterd help diff tick` show each command's argument shape; `musterd session launch -plugin` launches with the plugin on, and without it the plugin is off.

**cli** — stops being true:
- nothing.

**settings** — becomes true:
- The dialog keeps the taller tab's height on both tabs.

**settings** — stops being true:
- nothing.

**rail** — (promoted to Features in review cycle 1; via protocol) `unread: true` on a non-idle session is refused with `409 not_idle`; the card menu treats it as no change.

**Diagrams** (from review cycle 1, maintainability Note 3):
- `kb:diagram/daemon-components` gains import edges it does not draw: `cli → claudecode` (`MusterSessionEnvVar`), `tmux → clientauth` (`DataDirEnvVar`), and `server → clientauth` for the env var (the drawn edge says only "names the auth cookie").

**launch / past-sessions** — wording the reviews confirmed (review cycle 1 correctness Note; cycle 2 fixes):
- `plugin: null` or absent on a launch request reads as false; a non-boolean is `400 invalid_request`; a missing plugin folder is `500 launch_failed`.
- The switch holds one value per tab: New's value is the user's New-tab choice, else the folder's `lastPlugin`; Resume's is the pick's value, or the user's change on Resume for the same pick; neither tab's value reaches the other.

**canary** (promoted to Features in review cycle 1):
- Runs Q–S take `--plugin-dir` and `--settings` from `BuildArgv` with the plugin on and write the plugin with `WritePlugin` (kb:adr/canary-plugin-runs-take-argv-from-buildargv); `test/CLAUDE.md` updated by the orchestrator.

**internal/claudecode/CLAUDE.md** (folded from daemon-implementation.md doc-delta line 2; done by daemon-impl in bed8d7d2):
- The plugin gotcha describes the embedded plugin written to `<data-dir>/plugin/` on start.
