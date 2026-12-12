package server

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"

	"github.com/Zalaras/muster/internal/session"
)

var allStates = []session.State{
	session.StateStarted, session.StatePlanning, session.StateWorking,
	session.StateNeedsInput, session.StateFailed, session.StateIdle,
}

// D4, D5, D6: every (prev, cur) pair of alive sessions, plus every liveness move, yields
// exactly the event the plan names and nothing else.
func TestEventBetween_EveryStatePairAndLivenessMove(t *testing.T) {
	t.Parallel()

	expectAlive := func(prev, cur session.State) string {
		switch {
		case prev == cur:
			return ""
		case cur == session.StateNeedsInput:
			return eventPermission
		case cur == session.StateFailed:
			return eventTurnFailed
		case cur == session.StateIdle && (prev == session.StateWorking || prev == session.StatePlanning || prev == session.StateNeedsInput):
			return eventTurnFinished
		}
		return ""
	}
	for _, prev := range allStates {
		for _, cur := range allStates {
			t.Run("alive/"+string(prev)+"_to_"+string(cur), func(t *testing.T) {
				t.Parallel()

				got := eventBetween(sessionSeen{prev, true}, sessionSeen{cur, true})
				assert.Equal(t, expectAlive(prev, cur), got)
			})
		}
	}
	for _, prev := range allStates {
		for _, cur := range allStates {
			t.Run("dying/"+string(prev)+"_to_"+string(cur), func(t *testing.T) {
				t.Parallel()

				assert.Equal(t, eventSessionEnded, eventBetween(sessionSeen{prev, true}, sessionSeen{cur, false}),
					"alive true to false is one sessionEnded whatever the state does")
			})
			t.Run("resume/"+string(prev)+"_to_"+string(cur), func(t *testing.T) {
				t.Parallel()

				assert.Empty(t, eventBetween(sessionSeen{prev, false}, sessionSeen{cur, true}),
					"a resume or bind from dead never notifies, even into idle, failed or needs_input")
			})
			t.Run("stays dead/"+string(prev)+"_to_"+string(cur), func(t *testing.T) {
				t.Parallel()

				assert.Empty(t, eventBetween(sessionSeen{prev, false}, sessionSeen{cur, false}))
			})
		}
	}
}

func TestEventOf_CurrentStateStandsForItsEvent(t *testing.T) {
	t.Parallel()

	tests := []struct {
		cur  sessionSeen
		want string
	}{
		{sessionSeen{session.StateNeedsInput, true}, eventPermission},
		{sessionSeen{session.StateFailed, true}, eventTurnFailed},
		{sessionSeen{session.StateIdle, true}, eventTurnFinished},
		{sessionSeen{session.StateWorking, true}, ""},
		{sessionSeen{session.StatePlanning, true}, ""},
		{sessionSeen{session.StateStarted, true}, ""},
		{sessionSeen{session.StateWorking, false}, eventSessionEnded},
		{sessionSeen{session.StateIdle, false}, eventSessionEnded},
	}
	for _, tt := range tests {
		t.Run(string(tt.cur.state), func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tt.want, eventOf(tt.cur))
		})
	}
}

func TestIsSessionEvent(t *testing.T) {
	t.Parallel()

	for _, e := range []string{eventPermission, eventTurnFinished, eventTurnFailed, eventSessionEnded} {
		assert.True(t, isSessionEvent(e), e)
	}
	for _, e := range []string{eventFiveHour, eventSevenDay, eventLimitReset, eventClaudeUpdated, eventTest} {
		assert.False(t, isSessionEvent(e), e)
	}
}

// D8, D9: judgeWindow folds readings in sequence; each step lists what it yields.
func TestJudgeWindow_Sequences(t *testing.T) {
	t.Parallel()

	r1 := time.Date(2026, 12, 1, 15, 0, 0, 0, time.UTC)
	r2 := r1.Add(5 * time.Hour)
	type step struct {
		pct    float64
		resets time.Time
		at     int
		want   []windowFire
	}
	tests := []struct {
		name  string
		steps []step
	}{
		{"below threshold is silent", []step{{50, r1, 80, nil}}},
		{"fires once per resetsAt", []step{
			{79.9, r1, 80, nil},
			{80, r1, 80, []windowFire{{threshold: 80}}},
			{85, r1, 80, nil},
			{99, r1, 80, nil},
		}},
		{"a raised threshold reached in the same window fires again", []step{
			{82, r1, 80, []windowFire{{threshold: 80}}},
			{92, r1, 90, []windowFire{{threshold: 90}}},
		}},
		{"a lowered threshold does not re-fire", []step{
			{92, r1, 90, []windowFire{{threshold: 90}}},
			{92, r1, 80, nil},
		}},
		{"a new resetsAt starts a fresh window and fires again", []step{
			{85, r1, 80, []windowFire{{threshold: 80}}},
			{85, r2, 80, []windowFire{{threshold: 80}}},
		}},
		{"limitReset only after reaching 100 then a new resetsAt", []step{
			{100, r1, 100, []windowFire{{threshold: 100}}},
			{3, r2, 80, []windowFire{{limitReset: true}}},
		}},
		{"limitReset fires alongside the new window's threshold", []step{
			{100, r1, 80, []windowFire{{threshold: 80}}},
			{85, r2, 80, []windowFire{{limitReset: true}, {threshold: 80}}},
		}},
		{"no limitReset when the window never reached 100", []step{
			{99, r1, 80, []windowFire{{threshold: 80}}},
			{1, r2, 80, nil},
		}},
		{"limitReset fires once", []step{
			{100, r1, 100, []windowFire{{threshold: 100}}},
			{1, r2, 80, []windowFire{{limitReset: true}}},
			{2, r2, 80, nil},
		}},
		{"a stale older resetsAt is ignored", []step{
			{85, r2, 80, []windowFire{{threshold: 80}}},
			{99, r1, 80, nil},
		}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			var mem windowMemory
			for i, s := range tt.steps {
				var fires []windowFire
				mem, fires = judgeWindow(mem, s.pct, s.resets, s.at)
				assert.Equal(t, s.want, fires, "step %d", i)
			}
		})
	}
}

// A restart's first fetch (memory loaded from kv) re-fires nothing already announced.
func TestJudgeWindow_RememberedWindowIsNotReannounced(t *testing.T) {
	t.Parallel()

	r1 := time.Date(2026, 12, 1, 15, 0, 0, 0, time.UTC)
	mem := windowMemory{ResetsAt: "2026-12-01T15:00:00Z", Threshold: 80}

	next, fires := judgeWindow(mem, 85, r1, 80)

	assert.Empty(t, fires)
	assert.Equal(t, mem, next)
}
