# Web-impl retries — why the web implementer is re-spawned most

Written 2026-12-08. The developer's question: web-impl needs more retries than any other agent;
is the cause the plan, the agent, the documentation it pulls in, the codebase or something else?
The first run after the first-pass changes (muster-plugin-harness) was on web-impl's fourth
attempt when the question was asked. This file records what was measured, what was decided in
discussion and what changed. The tables behind it are in `plans/_audit/web-impl-retries-2026-12-08/`.

## How the numbers were made

- `attempts.md` — every `orchestration-state.json` that keeps `step_attempts`: spawns per step
  per run.
- `findings.md` — every per-reviewer file under `plans/`: findings tagged for web-impl or
  daemon-impl, by reviewer and severity; then the 29 distinct Critical and Major findings of
  the seven runs whose transcripts survive, each classed by whether the pack would have helped.
- `pack-reads.md` — subagent transcripts: how much of each role's `kb pack` entered its context.
- `hook-blocks.md` — the run's `hook_blocks` against each agent's transcript, and the probe.
- `costs.md` — per-step cost and minutes from the runs page.

The classes in `findings.md` are one model's judgement, made once. Transcripts before
2026-11-05 are gone, so the pack and hook figures cover five weeks.

## Findings

**The gap is real but not large in spawns.** Mean spawns per run: web-impl 2.87, render-tests
2.94, daemon-impl 2.35. Over the last eight feature runs web-impl is 4.3 against daemon-impl's
3.4, and costs $6.53 a run against $2.65.

**Where its re-spawns come from.** In the ten feature runs to 2026-12-08, 31 re-spawns: about
19 from review cycles, 7 from render or E2E tests that ran after it handed off, 3 from the
features-inventory gate, 2 other.

**It draws a reviewer the daemon does not.** Findings routed to web-impl against daemon-impl:
correctness 41 and 36, maintainability 112 and 92, browser 62 and 4. Of the browser reviewer's
Critical and Major findings, about two thirds are a state or size the agent never loaded: the
daemon down, a narrow tile, a long list, an error showing.

**The plan was not the cause in the run that prompted this.** Its plan named every state the
one-height rule had to hold in (an invariant and the standing-cases table). The agent measured
the default state at two window sizes; render tests, E2E validation and review each then found
one of the others, three re-spawns for one requirement.

**Nothing in its own loop checks rendered behaviour.** Render tests are written after it; it is
not told to run the existing render suite, which would have caught that run's first defect
(four existing specs broke); and its E2E smoke runs beside daemon-impl, so on a protocol plan it
fails for the daemon's reasons (15 of 19 in that run).

**Agents barely read their packs.** Every role read between none and a quarter of its pack: the
pack is 200 to 400KB, and the Bash tool keeps about 30KB of one command's output. Web-impl read
none of it in that run. Reading it all would not have fixed much: of the 29 findings, the pack
states the answer for 2, prompts a check for 6, repeats a rule the agent's own definition
already carries for 10, and has nothing on 11. Runs where web-impl read 30KB or more did no
better than runs where it read almost nothing. The useful part, the lessons, is 3,400 words at
the very end.

**Hand-back blocks were being lost.** A SubagentStop exit 2 never reaches an agent that finished
by calling `SubagentHandback`: 19 of 22 blocks in that run. So the comment, run-log, hand-back,
criterion and decision checks mostly did not take effect, and the features-inventory check added
on 2026-12-07 could not stop the gate failure it was built for
(kb:fact/subagent-stop-block-lost-after-handback).

**Stale diagram counts were a recurring Major.** Four of the 29, in three of six runs, were the
module counts in the web components diagram. Nothing reads them.

## What was decided in discussion

- Making agents read the whole pack is not worth about 100k tokens per agent for 2 of 29
  findings. The flag that writes a pack to a file was added to kb anyway and is not used here yet.
- Render tests before web-impl: dropped.
- One fix wave for render and E2E failures, with the smoke run after both implementers: back
  burner. It must not add time to the pipeline.
- Web and daemon implementers stay separate agents, as do the two unit testers: one agent would
  carry both contexts, and most findings sit inside one side.
- Opus or higher effort for web-impl: declined. The estimate offered: a review cycle costs about
  $7.30 in reviewers and 70 minutes, more than all of web-impl; Opus at high effort on its first
  attempt adds about $7 to $9 a run and pays for itself at about 0.6 fewer cycles a run. No run
  has tested it.

## Items and status

| # | Item | Status |
|---|---|---|
| 1 | Hand-back checks refuse the `SubagentHandback` call itself | done 2026-12-08, `c0323362` (kb:adr/process-handback-blocks-at-the-tool-call). Not measured: that a deny on this tool keeps the agent running. The first run after this date shows it: a `hook_blocks` row with the reason in that agent's transcript |
| 2 | Features inventory checked at hand-back | existed since 2026-12-07; takes effect with item 1 |
| 3 | Module counts out of the web components diagram | done 2026-12-08, `2eb8cfc6` |
| 4 | `kb pack --out FILE [--inline section,...]` | released in kb v0.4.0 and bumped here 2026-12-08, `d1904d95`; no agent file uses it. With `--inline lessons` web-impl's stdout is 23KB |
| 5 | Probes and the canary move from Haiku 4.5 to Haiku 5.5 | handed to another session; open. That session should re-run the hand-back probe, which a Haiku 4.5 main session could not reproduce |
| 6 | A copy detector for the web code and a `render/` never imports `features/` rule, at hand-back | proposed, not decided. About 5 or 6 of the 29 findings; seconds to run |
| 7 | Web-impl runs the render specs of the features it touches before handing off | proposed, not decided. The full suite takes 3 to 6 minutes; a scoped run was not timed |
| 8 | Hand-back refuses a web-impl log with no observation for each standing case of its surfaces | proposed, not decided. Aims at the largest group (8 findings and the 7 pre-review re-spawns); unproven, and adds time to the first attempt |
| 9 | Trim the touched-feature contracts from the implementers' packs | proposed, not decided: 21,390 of web-impl's 53,638 words in that run |
| 10 | Render tests authored before web-impl | dropped by the developer |
| 11 | One fix wave for render and E2E failures | back burner |
| 12 | Opus or higher effort for web-impl | declined by the developer |
| 13 | Merge the implementers, and the unit testers, into one agent each | not pursued |

## What to read next time

After the next feature run: whether item 1's deny reached an agent, how often each hand-back
check fired, and web-impl's spawn count against the 4.3 of the last eight runs.
