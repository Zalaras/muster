---
id: canary-effort-run-launches-sonnet-and-sends-no-prompt
type: decision
status: accepted
date: 2026-12-08
summary: Canary run T launches one interactive session on the sonnet alias and never sends it a prompt, reading the effort key from the status line at zero tokens.
features: [canary, usage]
tags: [claude-code-format, testing, user-decision]
files: [test/canary/harness_effort_test.go, test/canary/effort_test.go, test/canary/static_test.go]
tests: [TestEffortKeyPresentOnEffortModel, TestInstalledBinaryCarriesInterfaceStrings]
refs: [kb:fact/status-line-effort-key, kb:fact/binary-carries-no-source-text-from-2-1-339, kb:adr/canary-static-tier-asserts-bundle-strings, kb:adr/canary-drives-installed-claude-through-production-chain]
supersedes: []
---
**Context.** The status line carries `effort.level` only on a model that supports effort
(kb:fact/status-line-effort-key). The canary runs Haiku only, which has none, so it asserted
the key's absence live and its presence through a fragment of the bundle's source,
`effort:{level:`, found in the binary. `make canary` went red on 2.1.339 because that binary
carries no source text (kb:fact/binary-carries-no-source-text-from-2-1-339); a probe showed the
key itself unchanged.

**Options.** (A) Look for the fragment only below 2.1.339 and leave the key's presence
unguarded from there on. (B) A, and read the key live from a session on an effort-capable
model.

**Decision.** B, the developer's choice on 2026-12-08. The static needle is asserted only when
the installed version is older than 2.1.339. Run T launches an interactive session through
`BuildArgv` with the model alias `sonnet`, waits for its status-line posts and kills the pane.
It never sends a prompt, so it costs no tokens; the test fails if the session posted a
`UserPromptSubmit` or a `Stop`. The alias follows whichever Sonnet is current.

**Consequences.** The Haiku-only rule keeps its purpose, sparing the subscription, with one
stated exception that spends nothing. The check now reads the wire, not source text, so it also
catches a renamed or dropped key. If `sonnet` ever stops supporting effort the run fails and
the alias is changed here.
