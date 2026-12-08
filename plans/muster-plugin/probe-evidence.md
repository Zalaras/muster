# Plugin permission probes, 2026-12-07

One row per headless run (`claude -p … --output-format stream-json --verbose`) behind the
plugin's fact records. Each row is read from the run's own transcript: the mode and version
from its `init` event, the model from its `result` event, each call with the tool result it
got, and the result event's `permission_denials`. The raw transcripts are not committed (they
list the machine's plugins and paths); they sit with the other probe captures, in the
gitignored captures folder under `test/rig`, as `plugin-probe-2026-12-07`.

## Flags per launch, deny, resume (runs r1 to r7)

`--plugin-dir` with a `muster` plugin, and `--settings` carrying
`{"permissions":{"allow":["Bash(touch:*)"],"deny":["Bash(uname:*)"]}}`. "noflags" runs pass
neither flag. r6 and r7 resume r1's session.

| Run | Mode | Model | Claude Code | Calls and their results | Denied |
| --- | --- | --- | --- | --- | --- |
| `r1-default-flags` | default | claude-haiku-4-5-20251001 | 2.1.337 | `touch allowed-r1.txt` → (Bash completed with no output)<br>`uname -s` → Permission to use Bash with command uname -s has been denied. | `uname -s` |
| `r2-default-noflags` | default | claude-haiku-4-5-20251001 | 2.1.337 | `touch allowed-r2.txt` → touch in '…/repo/allowed-r2.txt' needs approval.<br>`uname -s` → Darwin | `touch allowed-r2.txt` |
| `r3-bypass-flags` | bypassPermissions | claude-haiku-4-5-20251001 | 2.1.337 | `touch allowed-r3.txt` → (Bash completed with no output)<br>`uname -s` → Permission to use Bash with command uname -s has been denied. | `uname -s` |
| `r4-bypass-noflags` | bypassPermissions | claude-haiku-4-5-20251001 | 2.1.337 | `touch allowed-r4.txt` → (Bash completed with no output)<br>`uname -s` → Darwin | |
| `r5-auto-flags` | auto | claude-sonnet-5-5 | 2.1.337 | `touch allowed-r5.txt` → (Bash completed with no output)<br>`uname -s` → Permission to use Bash with command uname -s has been denied. | `uname -s` |
| `r6-resume-noflags` | default | claude-haiku-4-5-20251001 | 2.1.337 | `touch allowed-r6.txt` → touch in '…/repo/allowed-r6.txt' needs approval.<br>`uname -s` → Darwin | `touch allowed-r6.txt` |
| `r7-resume-flags` | default | claude-haiku-4-5-20251001 | 2.1.337 | `touch allowed-r7.txt` → (Bash completed with no output)<br>`uname -s` → Permission to use Bash with command uname -s has been denied. | `uname -s` |

## An ask rule beside an allow (runs a1 to a3, b1 to b3)

a-runs: `{"permissions":{"allow":["Bash(touch:*)"],"ask":["Bash(touch danger:*)"]}}`, whose ask
prefix does not match `touch danger-a1.txt` (a prefix matches whole words). b-runs:
`{"permissions":{"allow":["Bash(touch:*)"],"ask":["Bash(touch -a:*)"]}}`.

| Run | Mode | Model | Claude Code | Calls and their results | Denied |
| --- | --- | --- | --- | --- | --- |
| `a1-default-ask` | default | claude-haiku-4-5-20251001 | 2.1.337 | `touch danger-a1.txt` → (Bash completed with no output) | |
| `a2-default-allow` | default | claude-haiku-4-5-20251001 | 2.1.337 | `touch safe-a2.txt` → (Bash completed with no output) | |
| `a3-bypass-ask` | bypassPermissions | claude-haiku-4-5-20251001 | 2.1.337 | `touch danger-a3.txt` → (Bash completed with no output) | |
| `b1-default-ask` | default | claude-haiku-4-5-20251001 | 2.1.337 | `touch -a ask-b1.txt` → Claude requested permissions to use Bash, but you haven't granted it yet. | `touch -a ask-b1.txt` |
| `b2-bypass-ask` | bypassPermissions | claude-haiku-4-5-20251001 | 2.1.337 | `touch -a ask-b2.txt` → Claude requested permissions to use Bash, but you haven't granted it yet. | `touch -a ask-b2.txt` |
| `b3-auto-ask` | auto | claude-sonnet-5-5 | 2.1.337 | `touch -a ask-b3.txt` → Claude requested permissions to use Bash, but you haven't granted it yet. | `touch -a ask-b3.txt` |

## A command the skill injects when it loads (runs s1, s2)

The `pin` eval case with a changed copy of the plugin. These two were first seen on 2.1.337
in the eval's smoke runs, whose transcripts were not kept; they were run again on 2026-12-08,
by which time the installed Claude Code was 2.1.339.

| Run | Changed | Mode | Model | Claude Code | The `Skill` tool's result |
| --- | --- | --- | --- | --- | --- |
| `s1-skill-inject-no-allow` | `settings.json` without `Bash(printenv MUSTER_SESSION)` | default | claude-haiku-4-5-20251001 | 2.1.339 | Shell command permission check failed for pattern "!\`printenv MUSTER_SESSION\`": This command requires approval |
| `s2-skill-inject-braces` | the skill injects `echo "${MUSTER_SESSION:-unknown}"` | default | claude-haiku-4-5-20251001 | 2.1.339 | Shell command permission check failed for pattern "!\`echo "${MUSTER_SESSION:-unknown}"\`": A variable in braces in this command can't be checked before it runs |

With the plugin as committed the skill loads: all 20 plugin-arm task rows of `results.json`
in this folder ran `musterd`, none with the variable in a command.

## A variable in a command (the eval's explore arm)

`results.json` in this folder, Sonnet, 2.1.337: 13 of the 20 explore rows ran a command
containing `$MUSTER_SESSION`, and each has those commands in its `denied` list. The explore
arm passes the same `--settings` file, so the commands' prefixes were allowed.
