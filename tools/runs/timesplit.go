package main

import (
	"sort"
	"time"
)

// GateRec is one gates.sh run as orch-state.py folded it into the plan's state: when it started,
// how long it waited for the gate lock, how long it then ran, and which gates failed.
type GateRec struct {
	At       string   `json:"at"`
	LockWait int      `json:"lock_wait"`
	Seconds  int      `json:"seconds"`
	Mode     string   `json:"mode"`
	Failed   []string `json:"failed"`
}

// TimeSplit is where a run's wall-clock went, in minutes. The parts are measured separately and
// can overlap — the full sweep runs beside doc-reconcile — so they need not sum to Wall.
type TimeSplit struct {
	Wall      float64 `json:"wall"`
	Agents    float64 `json:"agents"`              // some agent was working
	Gates     float64 `json:"gates"`               // gates.sh was running, lock wait excluded
	LockWait  float64 `json:"lockWait"`            // gates.sh was waiting for the gate lock
	Developer float64 `json:"developer,omitempty"` // a question to the developer was open
	Asks      int     `json:"asks,omitempty"`      // how many questions that was
	// AsksKnown is false when the run's transcripts are gone: Developer is then unknown, not zero.
	AsksKnown bool `json:"asksKnown"`
}

type interval struct{ from, to time.Time }

// union is the total length of the intervals with overlaps counted once.
func union(in []interval) time.Duration {
	sort.Slice(in, func(i, j int) bool { return in[i].from.Before(in[j].from) })
	var total time.Duration
	var end time.Time
	for _, iv := range in {
		if !iv.to.After(iv.from) {
			continue
		}
		if iv.from.After(end) {
			total += iv.to.Sub(iv.from)
			end = iv.to
		} else if iv.to.After(end) {
			total += iv.to.Sub(end)
			end = iv.to
		}
	}
	return total
}

// workIntervals is when some agent was working: every step attempt but review's, whose attempt
// also covers the gates and the wait for the merge, plus each reviewer's own span when the
// transcripts still say it. An attempt still open runs to end.
func workIntervals(steps map[string][]Attempt, by map[string]Tokens, end time.Time) []interval {
	var work []interval
	for step, attempts := range steps {
		if step == "review" {
			continue
		}
		for _, a := range attempts {
			if a.Start == "" {
				continue
			}
			to := end
			if a.Finish != nil {
				to = parse(*a.Finish)
			}
			work = append(work, interval{parse(a.Start), to})
		}
	}
	for _, name := range Reviewers {
		work = append(work, spanIntervals(by[ReviewPrefix+name].Spans, end)...)
	}
	return work
}

// spanIntervals turns spans into intervals; one with no end runs to end.
func spanIntervals(spans []Span, end time.Time) []interval {
	out := make([]interval, 0, len(spans))
	for _, s := range spans {
		to := end
		if s.End != "" {
			to = parse(s.End)
		}
		out = append(out, interval{parse(s.Start), to})
	}
	return out
}

// timeSplit measures a run. Gate time comes from the state's records; a run older than those
// falls back to the gate calls read from its transcripts, which cannot tell the lock wait apart.
func timeSplit(steps map[string][]Attempt, by map[string]Tokens, recs []GateRec, calls []GateRun, asks []Span, asksKnown bool, start, end time.Time) *TimeSplit {
	if start.IsZero() || !end.After(start) {
		return nil
	}
	t := &TimeSplit{Wall: end.Sub(start).Minutes(), Agents: union(workIntervals(steps, by, end)).Minutes(), AsksKnown: asksKnown}
	for _, r := range recs {
		t.Gates += float64(r.Seconds) / 60
		t.LockWait += float64(r.LockWait) / 60
	}
	if len(recs) == 0 {
		gs := make([]Span, 0, len(calls))
		for _, c := range calls {
			gs = append(gs, Span{Start: c.Start, End: c.End})
		}
		t.Gates = union(spanIntervals(gs, end)).Minutes()
	}
	t.Developer, t.Asks = union(spanIntervals(asks, end)).Minutes(), len(asks)
	return t
}
