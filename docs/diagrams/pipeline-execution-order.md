---
id: pipeline-execution-order
type: diagram
status: active
date: 2026-09-15
kind: flow
summary: The whole feature pipeline — spec, plan-work, orchestrate's stages and their retry loops, retro and land — and the gate each step refuses at.
features: []
tags: [pipeline]
files: [.claude/skills/spec/SKILL.md, .claude/skills/plan-work/SKILL.md, .claude/skills/orchestrate/SKILL.md, .claude/skills/retro/SKILL.md, .claude/skills/land/SKILL.md, .claude/agents/*.md]
tests: []
refs: [kb:adr/process-doc-reconcile-after-review, kb:adr/process-comment-pass-owns-code-comments, kb:adr/process-e2e-full-sweep-once-after-approval, plans/_audit/diagrams-from-code.md]
---
One feature, end to end. Each arrow into a skill is a gate that refuses rather than warns:
`/plan-work` refuses a spec whose `Status` is not `Approved`; `/orchestrate` refuses a `draft`
plan or any `plan-lint` FAIL and spawns nobody; `/land` refuses a review verdict that is not
`approved`, a dirty tree, or a `proposed` ADR still carrying this plan's name, and puts every open
proposal to the user before merging (kb:adr/process-land-decides-proposed-backlog).

Inside `/orchestrate`, a full-stack plan runs both tracks; a `daemon` or `web` plan drops the
other track's boxes, and an E2E Scope of `none` drops both E2E stages. E2E Specs authors
against a feature that does not exist yet, so it gates on collection, never on a pass. Each
tester starts when its track is green; the web track has two, unit and render
(kb:adr/process-test-levels-journey-property-logic). Before the gates the comment pass strips every added
comment, a Sonnet judge with the plan withheld returns the load-bearing few, and reviewers file no
finding on a comment (kb:adr/process-comment-pass-owns-code-comments). The orchestrator runs the
gates once and then spawns three Opus reviewers in parallel —
correctness against the plan, the browser matrix (UI plans only), a maintainability read with the
plan withheld — and merges their parts into one `review.md` whose verdict is computed, never
opined (kb:adr/process-review-split-three-reviewers-computed-verdict). Doc Reconcile (specs,
protocol, diagrams) is reached only by an `approved` merged review, and only its `reconciled` verdict reaches
Completion (kb:adr/process-doc-reconcile-after-review), whose Final Validation reuses the full E2E
sweep started at approval; cycle gates ran E2E scoped
(kb:adr/process-e2e-full-sweep-once-after-approval). Retry budgets and wave ordering
live in the orchestrate skill's tables.

`/retro` runs in the session that ran `/orchestrate`, while the stumbles are in context, and
commits on the plan branch to ride `/land`'s squash.

```mermaid
%%{init: {"layout": "dagre", "flowchart": {"curve": "stepAfter"}}}%%
flowchart TD
    SPEC["/spec — interview, requirements as observable consequence"] -->|Status: Approved| PW["/plan-work — protocol delta, Testable UI, Doc Delta, checks block"]
    SPEC -.->|Status: Draft — refused| SPEC
    PW -->|user approves, plan-lint green, proposed ADRs written| ORCH

    subgraph ORCH["/orchestrate — branch plan/&lt;name&gt;"]
        direction TB
        S[E2E Specs — authoring only] --> DI[Daemon Impl]
        S --> WI[Web Impl]
        DI --> DT[Daemon Tests]
        WI --> WT[Web Tests]
        WI --> RT[Render Tests — generated fixtures, no daemon]
        DT -->|implementation-bug| DI
        WT -->|implementation-bug| WI
        RT -->|implementation-bug| WI
        DT --> V[E2E Validate and Repair]
        WT --> V
        RT --> V
        V -->|implementation-bug| DI
        V -->|implementation-bug| WI
        V --> CP[Comment pass — strip, Sonnet judge, reconstruct] --> G[Gates — orchestrator, once; E2E scoped]
        G --> RC[Review: correctness]
        G --> RB[Review: browser — UI plans]
        G --> RM[Review: maintainability]
        RC --> M[Merge — one computed verdict]
        RB --> M
        RM --> M
        M -->|needs-changes, in waves| DI
        M -->|needs-changes, in waves| WI
        M -->|approved| DR[Doc Reconcile — specs, protocol, diagrams; the one full E2E sweep runs beside it]
        DR -->|contradiction| CP
        DR -->|reconciled| C[Completion — Final Validation reuses that sweep; accept ADRs, record closes]
        C -->|full sweep red| DI
        C -->|full sweep red| WI
    end

    ORCH --> RETRO["/retro — one lesson or nothing, commits on the plan branch"]
    RETRO --> LAND["/land — decide proposals, squash to main, closes #N, push, delete branch"]
    ORCH -.->|blocked verdict — never completed| USER([Back to the user])
    LAND -.->|verdict not approved, or a proposed ADR remains| USER
```

Doc work skips this; the pipeline is for anything with acceptance criteria.
