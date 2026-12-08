# Doc Reconcile: muster-plugin-harness

**Verdict**: reconciled
**Pack**: kb: pack 33395 words (budget 30000)
**Features derived**: launch, cli, past-sessions, settings, rail, canary (plan header: launch, cli, past-sessions, settings, rail, canary; Touches: actions, connection, lifecycle, surfaces, ingest)

## Claims

| Feature | Claim | Verified against | Action |
|---------|-------|------------------|--------|
| launch | Include Muster Claude Plugin switch, off / folder's last, sent as `plugin` | `web/index.html:250`, `web/src/features/launchrestore.ts` (`lastPlugin ?? false`) | added |
| launch | `plugin` true -> `--plugin-dir`/`--settings`; plugin rewritten each start; missing -> launch_failed; pane has MUSTER_DATA_DIR | `claudecode/launch.go:90`, `cmd/musterd/main.go:445`, `server/launcherrors.go:pluginMissing`, `server/launcher.go:235` | added |
| launch | one dialog height across New/Resume | `web/src/style.css:3619` | added (no 220/260 px sentence existed) |
| past-sessions | Resume switch, pick keeps earlier setting with hint; entries carry `plugin` | `launchpluginchoice.ts:pluginForPick/pluginHint`, `server/launcherpastlist.go:31,119` | added |
| cli | MUSTER_DATA_DIR default, `this`, `version` without daemon, `-append` blank-line | `cli/call.go:50,171`, `cmd_misc.go:17`, `cmd_session.go:80,291` | added |
| settings | taller tab's height on both tabs | `style.css:6187` | added |
| rail | unread on non-idle -> 409 not_idle; menu treats as no change | `server/rail.go:90`, `web/src/features/actionsunread.test.ts` | added |
| canary | runs Q-S use BuildArgv + WritePlugin | `test/canary/harness_plugin_test.go` | added |

## Diagrams

| Diagram | Depicts (changed files) | Action |
|---------|-------------------------|--------|
| kb:diagram/store-schema | `0023_plugin.sql` | added `session.plugin`, `repo.last_plugin` |
| kb:diagram/daemon-components | many | added edges cli->claudecode, tmux->clientauth; amended server->clientauth, cli->clientauth labels |
| kb:diagram/one-launch-end-to-end | `launcher.go`, `launch.go` | plugin in validation, BuildArgv, pane env |
| kb:diagram/web-components | `launchplugin*.ts` | 73 modules, 10 sub-controllers, 35 helpers |
| kb:diagram/containers | `main.go`, `server.go` | plugin folder in data dir, data dir in pane env |

## Contradictions
None

## For the orchestrator
None. Protocol (`docs/protocol.md`) was already promoted by the implementers and matches code; touched features (actions, connection, lifecycle, surfaces, ingest) got no body edits.

## Checks
`make gen-kb && make check-kb`: kb: 824 records, 34 features, 0 problem(s); all checks pass. doc-checks prints no `kb:diagram/` line.
