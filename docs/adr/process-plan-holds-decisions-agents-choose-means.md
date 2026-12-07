---
id: process-plan-holds-decisions-agents-choose-means
type: decision
status: accepted
date: 2026-12-07
summary: A plan holds decisions; Affected Files is entry points, not a work list; a criterion states an outcome and the tester chooses the test.
features: []
tags: [pipeline, user-decision]
files: [.claude/skills/plan-work/SKILL.md, .claude/skills/orchestrate/scripts/plan-lint.sh]
tests: []
refs: [kb:adr/process-plan-fixes-boundaries-not-shape, kb:adr/process-plan-impact-report-computed, kb:adr/process-plan-standing-cases-and-requirement-proof, kb:adr/process-prototype-first-track, plan:first-pass]
supersedes: []
---
**Context.** kb:adr/process-plan-fixes-boundaries-not-shape left code shape to the implementer.
Plans still predicted and prescribed: which tests would break, every file the work would touch,
how an invariant's test should be built, and long Implementation Notes. Since 2026-11-04 a third
of the blocking findings traced to the plan, and several were predictions the code proved wrong
(diff-viewer's two harness instructions, three plans naming a wrong or missing home). Agents
follow a plan literally; a measured study found a poor plan worse than none (arXiv 2604.12147).

**Options.** (A) A fuller plan with more research. (B) A plan that holds only what must be decided
before parallel agents start, with the rest computed or discovered.

**Decision.** B, decided with the developer. The plan keeps what the developer sees in each state,
the protocol contract, the schema, Testable UI names, invariants and one outcome per requirement.
A script computes what can be computed: the impact report and the standing-case rows. Affected
Files is the entry points the planner read, not a work list; an implementer takes another file
when it needs one, within its file kind. A criterion states what is observably true, never how a
test shows it; the tester chooses the test and its seam. What cannot be decided unseen is
`/proto`'s. plan-lint notes, and never fails, an Implementation Notes section over 200 words.

**Consequences.** A plan is shorter and has less to be wrong about. A gap an agent meets is still
a `deviation:` line or a question, as before; the standing-cases table is what keeps the common
ones from arising.
