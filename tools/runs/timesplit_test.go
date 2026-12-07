package main

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestUnionCountsAnOverlapOnce(t *testing.T) {
	in := []interval{{parse(ts(0)), parse(ts(30))}, {parse(ts(20)), parse(ts(50))}, {parse(ts(60)), parse(ts(70))}, {parse(ts(80)), parse(ts(80))}}
	assert.InDelta(t, 60, union(in).Minutes(), 0.001)
}

func TestTimeSplitSeparatesAgentsGatesLockAndTheDeveloper(t *testing.T) {
	steps := map[string][]Attempt{
		"daemon-impl": {{Start: ts(0), Finish: sp(ts(40))}},
		"web-impl":    {{Start: ts(10), Finish: sp(ts(60))}},  // overlaps daemon-impl: 60 min of work so far
		"review":      {{Start: ts(60), Finish: sp(ts(200))}}, // never counted whole
		"web-tests":   {{Start: ts(200)}},                     // still open: runs to the end
	}
	by := map[string]Tokens{ReviewPrefix + "correctness": {Spans: []Span{{Start: ts(90), End: ts(120)}}}}
	recs := []GateRec{{At: ts(60), LockWait: 600, Seconds: 1200, Mode: "cycle"}, {At: ts(210), LockWait: 0, Seconds: 300, Mode: "wave2", Failed: []string{"lint"}}}
	asks := []Span{{Start: ts(130), End: ts(170)}}

	got := timeSplit(steps, by, recs, nil, asks, true, parse(ts(0)), parse(ts(240)))
	require.NotNil(t, got)
	assert.InDelta(t, 240, got.Wall, 0.001)
	assert.InDelta(t, 60+30+40, got.Agents, 0.001)
	assert.InDelta(t, 25, got.Gates, 0.001)
	assert.InDelta(t, 10, got.LockWait, 0.001)
	assert.InDelta(t, 40, got.Developer, 0.001)
	assert.True(t, got.AsksKnown)
}

func TestTimeSplitFallsBackToTheGateCallsOfAnOlderRun(t *testing.T) {
	calls := []GateRun{{Start: ts(10), End: ts(25)}, {Start: ts(40)}}
	got := timeSplit(nil, nil, nil, calls, nil, false, parse(ts(0)), parse(ts(60)))
	require.NotNil(t, got)
	assert.InDelta(t, 35, got.Gates, 0.001)
	assert.Zero(t, got.LockWait)
	assert.False(t, got.AsksKnown)
}

func TestTimeSplitNeedsAStartedRun(t *testing.T) {
	assert.Nil(t, timeSplit(nil, nil, nil, nil, nil, false, parse(""), parse(ts(5))))
}
