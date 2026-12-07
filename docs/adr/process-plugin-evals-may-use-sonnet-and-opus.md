---
id: process-plugin-evals-may-use-sonnet-and-opus
type: decision
status: accepted
date: 2026-12-07
summary: The Muster plugin's evals may launch real Claude on Sonnet and Opus, as a developer-run tool under tools/, never in make check or the pipeline gates.
features: [cli]
tags: [pipeline]
files: []
tests: []
refs: [kb:adr/launch-claude-uses-muster-through-per-launch-plugin]
supersedes: []
---
**Context.** The hard rule is that any test or spike launching a real `claude` passes
`--model claude-haiku-4-5-20251001`, to spare the developer's subscription. The plugin's evals
measure how well the models people actually run use the skill: pass rate per command group,
whether the skill fires on Muster prompts and stays quiet on others, turns, time and tokens.
Haiku's results would not predict Sonnet's or Opus's, and auto mode is unavailable on Haiku.

**Options.** (A) Evals on Haiku only. (B) Evals on Sonnet and Opus, run by hand.

**Decision.** B. The eval harness lives under `tools/`, is run only by the developer, and never
by `make check`, a gate, an agent or `/fix-batch`. Each run is a fresh `claude -p` with trivial
prompts on throwaway sessions, which are removed afterwards. Everything else that launches a
real `claude` keeps the Haiku rule.

**Consequences.** An eval run costs real usage, roughly $0.10 to $0.30 per task at list price
(2026-12-07), so a change to the plugin's text is evaluated once, not on every commit.
