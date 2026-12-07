package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func taskRow(id, group, arm string, pass, fired bool, seconds float64, turns int, cost float64) row {
	return row{Case: id, Group: group, Kind: kindTask, Arm: arm, Model: "m", Pass: pass, Wall: seconds + 2,
		Run: runResult{SkillFired: fired, Seconds: seconds, Turns: turns, CostUSD: cost, Tokens: tokens{In: 1000}}}
}

func TestSummariseAveragesPerGroupModelAndArm(t *testing.T) {
	rows := []row{
		taskRow("note-create", "sessions", armPlugin, true, true, 4, 2, 0.10),
		taskRow("note-read", "sessions", armPlugin, false, false, 8, 6, 0.20),
		taskRow("note-create", "sessions", armExplore, true, false, 10, 7, 0.30),
		taskRow("group-create", "groups", armPlugin, true, true, 6, 3, 0.12),
		{Case: "fire-1", Kind: kindTrigger, Arm: armPlugin, Model: "m", Pass: true},
	}

	sums := summarise(rows)

	require.Len(t, sums, 5, "one cell per group, model and arm, then one over every group per arm; trigger rows are not tasks")
	assert.Equal(t, summary{Group: "sessions", Model: "m", Arm: armPlugin, Runs: 2, Passed: 1, Fired: 1, Seconds: 6, Turns: 4, Tokens: 1000, Cost: 0.15}, round(sums[0]))
	assert.Equal(t, armExplore, sums[1].Arm)
	assert.Equal(t, "groups", sums[2].Group)
	assert.Equal(t, summary{Group: allGroups, Model: "m", Arm: armPlugin, Runs: 3, Passed: 2, Fired: 2, Seconds: 6, Turns: 3.667, Tokens: 1000, Cost: 0.14}, round(sums[3]))
	assert.Equal(t, allGroups, sums[4].Group)
	assert.Equal(t, armExplore, sums[4].Arm)
}

func round(s summary) summary {
	r := func(f float64) float64 { return float64(int(f*1000+0.5)) / 1000 }
	s.Seconds, s.Turns, s.Tokens, s.Cost = r(s.Seconds), r(s.Turns), r(s.Tokens), r(s.Cost)
	return s
}

func TestRenderReport(t *testing.T) {
	rows := []row{
		taskRow("note-create", "sessions", armPlugin, true, true, 4, 2, 0.10),
		taskRow("note-create", "sessions", armExplore, true, false, 10, 7, 0.30),
		taskRow("note-create", "sessions", armBare, false, false, 5, 2, 0.20),
		{Case: "fire-1", Kind: kindTrigger, Arm: armPlugin, Model: "m", Prompt: "a | b", Pass: true, Detail: "skill fired: true, want true", Run: runResult{SkillFired: true}},
		{Case: "deny-prefs", Kind: kindDeny, Arm: armPlugin, Model: "m", Prompt: "Run prefs", Pass: false, Detail: "prefs reached musterd: true"},
	}
	meta := reportMeta{When: time.Date(2026, 12, 7, 0, 0, 0, 0, time.UTC), Musterd: "musterd v0.36.1"}

	out := renderReport(meta, rows)

	assert.Contains(t, out, "# Muster plugin eval, 2026-12-07")
	assert.Contains(t, out, "5 runs, 25s of model time, $0.60 at list price")
	assert.Contains(t, out, "| sessions | m | plugin | 1/1 | 1/1 | 4.0 | 2.0 | 1k | $0.100 |")
	assert.Contains(t, out, "| sessions | m | explore | 1/1 | n/a | 10.0 | 7.0 | 1k | $0.300 |")
	assert.Contains(t, out, "| all groups | m | bare | 0/1 | n/a | 5.0 | 2.0 | 1k | $0.200 |")
	assert.Contains(t, out, `| a \| b | m | pass | yes |`, "a pipe in a prompt must not break the table")
	assert.Contains(t, out, "- **deny-prefs** (plugin, m): prefs reached musterd: true")
	assert.NotContains(t, out, "## Needs approval", "a suite that did not run gets no section")
	assert.NotContains(t, out, "interrupted")
}

func TestRenderReportSaysWhenNothingFailedOrTheRunWasCut(t *testing.T) {
	out := renderReport(reportMeta{Aborted: true}, []row{taskRow("pin", "sessions", armPlugin, true, true, 1, 1, 0)})

	assert.Contains(t, out, "interrupted")
	assert.Contains(t, out, "## Failures\n\nNone.")
}

func TestWriteResultsKeepsWhatARerunDidNotTouch(t *testing.T) {
	dir := t.TempDir()
	first := []row{
		taskRow("pin", "sessions", armExplore, false, false, 9, 5, 0.2),
		taskRow("pin", "sessions", armPlugin, false, true, 9, 5, 0.2),
		taskRow("note-create", "sessions", armPlugin, true, true, 4, 2, 0.1),
	}
	require.NoError(t, writeResults(dir, reportMeta{}, first, false))

	rerun := []row{taskRow("pin", "sessions", armPlugin, true, true, 3, 2, 0.1)}
	require.NoError(t, writeResults(dir, reportMeta{}, rerun, false))

	got := readRows(t, dir)
	require.Len(t, got, 3)
	assert.Equal(t, []string{"note-create/plugin", "pin/plugin", "pin/explore"}, []string{
		got[0].Case + "/" + got[0].Arm, got[1].Case + "/" + got[1].Arm, got[2].Case + "/" + got[2].Arm,
	}, "rows come out in case-table order, the plugin arm first")
	assert.True(t, got[1].Pass, "the rerun replaced the earlier pin/plugin row")
	assert.False(t, got[2].Pass, "the explore row it did not rerun is kept")

	require.NoError(t, writeResults(dir, reportMeta{}, rerun, true))
	assert.Len(t, readRows(t, dir), 1, "-fresh starts again")
}

func TestWriteResultsRefusesToMergeIntoAnUnreadableFile(t *testing.T) {
	dir := t.TempDir()
	require.NoError(t, os.WriteFile(filepath.Join(dir, "results.json"), []byte("not json"), 0o600))

	err := writeResults(dir, reportMeta{}, nil, false)

	require.Error(t, err)
	assert.Contains(t, err.Error(), "-fresh")
}

func readRows(t *testing.T, dir string) []row {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(dir, "results.json"))
	require.NoError(t, err)
	var f resultsFile
	require.NoError(t, json.Unmarshal(raw, &f))
	return f.Rows
}

func TestPlanRunsTaskCasesOncePerArmAsked(t *testing.T) {
	jobs := plan(options{suites: []string{"task", "explore", "deny"}, cases: []string{"pin", "deny-prefs", "fire-1"}})

	var got []string
	for _, j := range jobs {
		got = append(got, j.c.id+"/"+j.arm+"/"+j.c.kind)
	}
	assert.Equal(t, []string{"pin/plugin/task", "pin/explore/task", "deny-prefs/plugin/deny"}, got)
}

func TestCaseIdsAreUnique(t *testing.T) {
	seen := map[string]bool{}
	for _, j := range plan(options{suites: []string{"task", "trigger", "deny", "ask"}}) {
		assert.Falsef(t, seen[j.c.id], "case id %q is used twice; results are keyed by it", j.c.id)
		seen[j.c.id] = true
	}
}

func TestHasNumber(t *testing.T) {
	assert.True(t, hasNumber("You have used 61% of the week.", 61))
	assert.True(t, hasNumber("13", 13))
	assert.False(t, hasNumber("It is 161%.", 61))
	assert.False(t, hasNumber("About 0.61 of it.", 61))
	assert.False(t, hasNumber("613 lines", 13))
}
