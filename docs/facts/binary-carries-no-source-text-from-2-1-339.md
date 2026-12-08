---
id: binary-carries-no-source-text-from-2-1-339
type: fact
status: active
date: 2026-12-08
summary: From 2.1.339 the claude binary holds no JavaScript source text, so a source fragment cannot be found in it; single names and messages still can.
features: [canary]
tags: [claude-code-format]
files: [test/canary/static_test.go]
tests: [TestInstalledBinaryCarriesInterfaceStrings, TestEffortKeyPresentOnEffortModel]
refs: [kb:fact/status-line-effort-key, kb:adr/canary-static-tier-asserts-bundle-strings, kb:adr/canary-effort-run-launches-sonnet-and-sends-no-prompt]
verified: 2.1.339..2.1.339
guard: TestInstalledBinaryCarriesInterfaceStrings
---
The static canary tier scans the installed binary for strings. Measured on the two versions
installed side by side on 2026-12-08:

| | 2.1.337 | 2.1.339 |
| --- | --- | --- |
| Binary size | 427 MB | 289 MB |
| `effort:{level:` (a fragment of the status-line builder's source) | 1 | 0 |
| `exceeds_200k_tokens:` and `fast_mode:` (object keys with their colon) | present | 0 |
| `exceeds_200k_tokens` (the bare name) | 2 | 1 |

In 2.1.337 the name sits inside minified source:
`…exceeds_200k_tokens:z,...pBo(),fast_mode:de,...RC(bo)&&{effort:{level:Nue(bo,Vt)}}…`. In
2.1.339 it sits in a run of names with nothing between them:
`…originalBranchexceeds_200k_tokenstoolsAdded…`. So property names, flag names and message
texts are still there as whole strings, and anything that spans more than one token of source
is not.

Of the static tier's needles only `effort:{level:` was such a fragment; every other one was
found in 2.1.339. The behaviour it stood for is unchanged: a zero-token probe on 2.1.339 (one
interactive Sonnet session, no prompt) showed `effort: {"level":"medium"}` on 6 of 6
status-line posts.

2.1.338 was never installed on the measuring machine, so the change is at 2.1.338 or 2.1.339.
Evidence: binary scan and probe 2026-12-08 (`capture-3.jsonl`, the six posts of 2026-12-08).
