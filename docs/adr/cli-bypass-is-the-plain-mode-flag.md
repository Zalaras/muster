---
id: cli-bypass-is-the-plain-mode-flag
type: decision
status: accepted
date: 2026-12-01
summary: From the command line a bypass launch is the ordinary mode flag with the bypass value: no second flag and no warning, because typing it is the guardrail.
features: [cli, launch]
tags: [security, user-decision]
files: []
tests: []
refs: [plan:cli-wrapper, kb:adr/launch-bypass-offered-with-danger-guardrails]
supersedes: []
---
**Context.** The dashboard offers bypass only behind a danger segment, a warning line and a
separate danger button (kb:adr/launch-bypass-offered-with-danger-guardrails). The client's launch
command takes the starting mode as a flag.

**Options.** (A) Refuse bypass from the client. (B) Require a second explicit flag and print the
warning. (C) Send the bypass value like any other mode.

**Decision.** C, the developer's choice: someone who types the bypass mode out knows what they are
asking for.

**Consequences.** The dashboard's guardrails are unchanged. A bypass session launched from the
client still carries the bypass chip wherever it shows. When the client gains a use by an agent,
this is the decision to revisit, since an agent typing a flag is not a person choosing it.
