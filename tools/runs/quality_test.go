package main

import (
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const ledger = `{"cycle":1,"part":"code","severity":"Critical","disposition":"routed","cause":"plan","earliest":"plan-stop"}
{"cycle":1,"part":"code","severity":"Major","disposition":"routed","cause":null,"earliest":null}
{"cycle":1,"part":"browser","severity":"Major","disposition":"struck","cause":null,"earliest":null}
{"cycle":1,"part":"browser","severity":"Minor","disposition":"routed","cause":null,"earliest":null}
{"cycle":2,"part":"code","severity":"Major","disposition":"routed","cause":"impl","earliest":"agent-exit"}
not json
`

func TestReadQualityReadsThePlanDirectoryAndTheStatesRecords(t *testing.T) {
	tree := t.TempDir()
	write(t, tree, "p", "plan.md", "- REQ-2: x *Amended (review cycle 1)*\n- REQ-9: y *Amended (decision)*\n")
	write(t, tree, "p", "findings.jsonl", ledger)
	write(t, tree, "p/decisions/empty-grid", "decision.md", "**Outcome**: B")
	s := state("completed", 60, map[string][]Attempt{"review": {{Start: ts(0)}, {Start: ts(30)}, {Start: ts(50)}}})
	s.ReviewVerdicts = map[string]string{"1": "needs-changes", "2": "approved"}
	s.GateRuns = []GateRec{{Failed: []string{"kb-check", "doc-checks"}}, {Failed: []string{"kb-check"}}}
	s.HookBlocks = []HookBlock{{Role: "daemon-tests", Checks: []string{"criteria", "log"}}}

	q := readQuality(filepath.Join(tree, "plans", "p"), s)
	assert.Equal(t, 2, q.Cycles, "the verdicts, not the attempts: an attempt can be a re-spawn")
	assert.Equal(t, 2, q.Amendments)
	assert.Equal(t, 1, q.Decisions)
	assert.Equal(t, map[string]int{"Critical": 1, "Major": 2, "Minor": 1}, q.Findings)
	assert.Equal(t, map[string]int{"gate kb-check": 2, "gate doc-checks": 1, "hand-back criteria": 1, "hand-back log": 1}, q.Fires)
	assert.Len(t, q.rows, 5)
}

func TestReadQualityOfAnOlderRunHasCyclesOnly(t *testing.T) {
	q := readQuality(t.TempDir(), state("completed", 60, map[string][]Attempt{"review": {{Start: ts(0)}, {Start: ts(30)}}}))
	assert.Equal(t, 2, q.Cycles)
	assert.False(t, q.ledger)
	assert.Nil(t, q.Findings)
	assert.Nil(t, q.Fires)
}

func TestComputePipeline(t *testing.T) {
	run := func(updated, cycles int, q Quality, after *FixesAfter, tm *TimeSplit) Run {
		q.Cycles = cycles
		return Run{Kind: "orchestrate", Group: "done", UpdatedAt: ts(updated), Quality: &q, After: after, Time: tm}
	}
	withLedger := Quality{Amendments: 2, Decisions: 1, ledger: true, records: true,
		Fires: map[string]int{"gate kb-check": 2, "hand-back log": 1},
		rows: []Finding{
			{Part: "code", Severity: "Critical", Disposition: "routed", Cause: "plan", Earliest: "plan-stop"},
			{Part: "code", Severity: "Major", Disposition: "routed"},
			{Part: "browser", Severity: "Major", Disposition: "struck"},
			{Part: "browser", Severity: "Minor", Disposition: "routed"},
		}}
	runs := []Run{
		run(30, 3, withLedger, &FixesAfter{N: 2, Days: 30}, &TimeSplit{Wall: 600, Agents: 300, Gates: 120, LockWait: 60, Developer: 40, Asks: 2, AsksKnown: true}),
		run(20, 1, Quality{records: true, Fires: map[string]int{"gate kb-check": 1}}, &FixesAfter{N: 5, Days: 3}, &TimeSplit{Wall: 200, Agents: 100, Gates: 40}),
		run(10, 2, Quality{}, &FixesAfter{N: 0, Days: 30}, nil),
		{Kind: "sweep", Group: "done"},
		{Kind: "orchestrate", Group: "active", Quality: &Quality{Cycles: 4}},
	}
	p := computePipeline(runs)
	require.NotNil(t, p)
	assert.Equal(t, 3, p.Runs)
	assert.InDelta(t, 1.0/3, p.FirstPass, 0.001)
	assert.InDelta(t, 2, p.Cycles, 0.001)
	assert.InDelta(t, 2.0/3, p.Amendments, 0.001)
	assert.Equal(t, 2, p.FixesRuns, "only a run whose thirty days are up")
	assert.InDelta(t, 1, p.FixesAfter, 0.001)
	assert.Equal(t, 1, p.AsksRuns)
	assert.InDelta(t, 2, p.Asks, 0.001)
	require.NotNil(t, p.Time)
	assert.InDelta(t, 400, p.Time.Wall, 0.001)
	assert.InDelta(t, 40, p.Time.Developer, 0.001, "over the runs whose questions are known")
	assert.Equal(t, 1, p.LedgerRuns)
	assert.Equal(t, []ReviewerYield{{Part: "code", Critical: 1, Major: 1}, {Part: "browser", Minor: 1, Dropped: 1}}, p.Reviewers)
	assert.Equal(t, map[string]int{"plan": 1}, p.Causes)
	assert.Equal(t, map[string]int{"plan-stop": 1}, p.Earliest)
	assert.Equal(t, 1, p.Unclassified)
	assert.Equal(t, 2, p.RecordRuns)
	assert.Equal(t, []CheckFires{{ID: "gate kb-check", Fires: 3, Runs: 2}, {ID: "hand-back log", Fires: 1, Runs: 1}}, p.Checks)

	assert.Nil(t, computePipeline(runs[3:]))
}
