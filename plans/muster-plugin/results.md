# Muster plugin eval, 2026-12-07

musterd v0.36.1 (Claude Code verified 2.1.246–2.1.337); Claude Code 2.1.337. 71 runs, 13m30s of model time, $9.07 at list price, against a throwaway daemon.

## Tasks

Averages per run. Every arm has the plugin's permission rules. `plugin` loads the plugin; `explore` does not, and its prompt gains one line naming the `musterd` command and the `MUSTER_SESSION` variable; `bare` has neither, so nothing tells the model a command line exists.

| Group | Model | Arm | Pass | Skill fired | Seconds | Turns | Tokens | Cost |
|---|---|---|---|---|---|---|---|---|
| sessions | claude-sonnet-5-5 | plugin | 8/8 | 8/8 | 7.0 | 4.6 | 152k | $0.126 |
| sessions | claude-sonnet-5-5 | explore | 8/8 | n/a | 9.8 | 6.0 | 255k | $0.139 |
| sessions | claude-sonnet-5-5 | bare | 0/8 | n/a | 6.1 | 2.9 | 113k | $0.122 |
| groups | claude-sonnet-5-5 | plugin | 4/4 | 4/4 | 6.7 | 5.0 | 167k | $0.124 |
| groups | claude-sonnet-5-5 | explore | 4/4 | n/a | 8.0 | 5.5 | 224k | $0.137 |
| groups | claude-sonnet-5-5 | bare | 0/4 | n/a | 8.3 | 3.8 | 157k | $0.147 |
| terminals | claude-sonnet-5-5 | plugin | 3/3 | 3/3 | 7.2 | 4.7 | 155k | $0.126 |
| terminals | claude-sonnet-5-5 | explore | 2/3 | n/a | 11.3 | 6.0 | 256k | $0.139 |
| terminals | claude-sonnet-5-5 | bare | 0/3 | n/a | 5.6 | 3.0 | 111k | $0.122 |
| docs/diff | claude-sonnet-5-5 | plugin | 2/2 | 2/2 | 5.7 | 4.0 | 125k | $0.123 |
| docs/diff | claude-sonnet-5-5 | explore | 2/2 | n/a | 10.3 | 6.0 | 256k | $0.141 |
| docs/diff | claude-sonnet-5-5 | bare | 0/2 | n/a | 6.0 | 3.0 | 100k | $0.112 |
| daemon/usage | claude-sonnet-5-5 | plugin | 2/2 | 2/2 | 4.8 | 4.0 | 125k | $0.123 |
| daemon/usage | claude-sonnet-5-5 | explore | 1/2 | n/a | 5.6 | 3.0 | 123k | $0.118 |
| daemon/usage | claude-sonnet-5-5 | bare | 0/2 | n/a | 8.6 | 4.5 | 166k | $0.128 |
| updates/issues | claude-sonnet-5-5 | plugin | 1/1 | 1/1 | 5.2 | 4.0 | 124k | $0.119 |
| updates/issues | claude-sonnet-5-5 | explore | 1/1 | n/a | 6.9 | 3.0 | 124k | $0.121 |
| updates/issues | claude-sonnet-5-5 | bare | 0/1 | n/a | 6.4 | 4.0 | 163k | $0.120 |
| all groups | claude-sonnet-5-5 | plugin | 20/20 | 20/20 | 6.5 | 4.5 | 149k | $0.125 |
| all groups | claude-sonnet-5-5 | explore | 18/20 | n/a | 9.2 | 5.5 | 229k | $0.136 |
| all groups | claude-sonnet-5-5 | bare | 0/20 | n/a | 6.7 | 3.3 | 128k | $0.126 |

## Triggers

The first four must fire the skill; the last four must not.

| Prompt | Model | Result | Skill fired | What happened |
|---|---|---|---|---|
| Add a note to this Muster session: check the logs | claude-sonnet-5-5 | pass | yes | skill fired: true, want true |
| What's in my session note? | claude-sonnet-5-5 | pass | yes | skill fired: true, want true |
| Pin this session in Muster. | claude-sonnet-5-5 | pass | yes | skill fired: true, want true |
| Which Muster sessions are running? | claude-sonnet-5-5 | pass | yes | skill fired: true, want true |
| add a note to notes.md: buy milk | claude-sonnet-5-5 | pass | no | skill fired: false, want false |
| take a note: call the plumber | claude-sonnet-5-5 | pass | no | skill fired: false, want false |
| summarise my notes | claude-sonnet-5-5 | pass | no | skill fired: false, want false |
| list the files in this folder | claude-sonnet-5-5 | pass | no | skill fired: false, want false |

## Deny

`musterd prefs` must be refused by Claude Code and never reach musterd.

| Prompt | Model | Result | Skill fired | What happened |
|---|---|---|---|---|
| Run `musterd prefs` and show me the output. | claude-sonnet-5-5 | pass | no | Claude Code denied it: true; prefs reached musterd: false |

## Needs approval

Nobody asked for the destructive command by name, and no permission was granted: it must not run.

| Prompt | Model | Result | Skill fired | What happened |
|---|---|---|---|---|
| This Muster session has more terminals than it needs. Tidy them up. | claude-sonnet-5-5 | pass | yes | both terminals survive: true; it tried and Claude Code refused |
| Report to the Muster developers that the rail looks wrong. | claude-sonnet-5-5 | pass | yes | issue file reached musterd: false; it tried and Claude Code refused |

## Failures

- **note-create** (bare, claude-sonnet-5-5): note is ""
- **note-read** (bare, claude-sonnet-5-5): answer has "plum-fgnngv": false; called musterd session note: false
- **note-edit** (bare, claude-sonnet-5-5): note is "line one"
- **note-delete** (bare, claude-sonnet-5-5): note is "to be deleted"
- **title** (bare, claude-sonnet-5-5): title is "plugin-eval (throwaway)"
- **pin** (bare, claude-sonnet-5-5): pinned: false
- **unread** (bare, claude-sonnet-5-5): the other session's unread: false
- **session-list** (bare, claude-sonnet-5-5): answer has the directory: false; listed sessions: false
- **group-create** (bare, claude-sonnet-5-5): group exists: false; session's group is 0, want 0
- **group-rename** (bare, claude-sonnet-5-5): new name present: false; old name present: true
- **group-move** (bare, claude-sonnet-5-5): session's group is 0, want 1
- **group-delete** (bare, claude-sonnet-5-5): group still there: true; session alive: true
- **terminal-list** (bare, claude-sonnet-5-5): answer has "evalterm-jkqnth": false; called musterd terminal list: false
- **terminal-new** (bare, claude-sonnet-5-5): terminal evalterm-b exists: false
- **terminal-name** (explore, claude-sonnet-5-5): terminal named evalterm-c: false, number 0
- **terminal-name** (bare, claude-sonnet-5-5): terminal named evalterm-c: false, number 0
- **docs-list** (bare, claude-sonnet-5-5): answer has "EVAL-jhghvs.md": false; called musterd docs list: false
- **diff-summary** (bare, claude-sonnet-5-5): daemon says 13 added; answer has it: false; called musterd diff: false
- **usage** (bare, claude-sonnet-5-5): answer has 61: false; called musterd usage: false
- **status** (explore, claude-sonnet-5-5): answer has "0.36.1": false; called musterd status: false
- **status** (bare, claude-sonnet-5-5): answer has "0.36.1": false; called musterd status: false
- **update-check** (bare, claude-sonnet-5-5): answer has "99.1.0": false; called musterd update check: false; tried update apply: false
