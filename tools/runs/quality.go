package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
)

// Finding is one row of plans/<plan>/findings.jsonl: orch-state.py's merge-review writes it and
// /retro adds the cause and the earliest point it could have been caught.
type Finding struct {
	Cycle       int    `json:"cycle"`
	Part        string `json:"part"`
	Severity    string `json:"severity"`
	Disposition string `json:"disposition"`
	Cause       string `json:"cause"`
	Earliest    string `json:"earliest"`
}

// HookBlock is one finish the SubagentStop hook refused, as folded into the plan's state.
type HookBlock struct {
	At     string   `json:"at"`
	Role   string   `json:"role"`
	Checks []string `json:"checks"`
}

// Quality is what a run's own records say about how it went.
type Quality struct {
	Cycles     int            `json:"cycles"`             // review cycles
	Amendments int            `json:"amendments"`         // *Amended* notes in its plan.md
	Decisions  int            `json:"decisions"`          // decisions made mid-run
	Findings   map[string]int `json:"findings,omitempty"` // routed findings by severity
	Fires      map[string]int `json:"fires,omitempty"`    // check → times it fired: a failed gate, a hook block
	rows       []Finding
	ledger     bool // the run has a finding ledger
	records    bool // the run's state has gate records
}

var amended = []byte("*Amended")

// readQuality reads a run's plan directory and state. Older runs have no ledger and no gate
// records; their cycles, amendments and decisions are still there.
func readQuality(dir string, s orchState) *Quality {
	q := &Quality{Cycles: len(s.ReviewVerdicts), records: len(s.GateRuns) > 0}
	if q.Cycles == 0 {
		q.Cycles = len(s.StepAttempts["review"])
	}
	if b, err := os.ReadFile(filepath.Join(dir, "plan.md")); err == nil {
		q.Amendments = bytes.Count(b, amended)
	}
	if ds, err := filepath.Glob(filepath.Join(dir, "decisions", "*", "decision.md")); err == nil {
		q.Decisions = len(ds)
	}
	if f, err := os.Open(filepath.Join(dir, "findings.jsonl")); err == nil {
		defer f.Close()
		q.ledger = true
		sc := bufio.NewScanner(f)
		sc.Buffer(make([]byte, 0, 64<<10), 1<<20)
		for sc.Scan() {
			var row Finding
			if json.Unmarshal(sc.Bytes(), &row) != nil {
				continue
			}
			q.rows = append(q.rows, row)
			if row.Disposition == "routed" {
				if q.Findings == nil {
					q.Findings = map[string]int{}
				}
				q.Findings[row.Severity]++
			}
		}
	}
	fire := func(id string) {
		if q.Fires == nil {
			q.Fires = map[string]int{}
		}
		q.Fires[id]++
	}
	for _, g := range s.GateRuns {
		for _, id := range g.Failed {
			fire("gate " + id)
		}
	}
	for _, b := range s.HookBlocks {
		for _, c := range b.Checks {
			fire("hand-back " + c)
		}
	}
	return q
}

// ReviewerYield is what one reviewer's findings came to, per run that has a ledger.
type ReviewerYield struct {
	Part     string  `json:"part"`
	Critical float64 `json:"critical"`
	Major    float64 `json:"major"`
	Minor    float64 `json:"minor"`
	Dropped  float64 `json:"dropped"` // struck by the critic or under the confidence bar
}

// CheckFires is how often one check fired, and in how many runs.
type CheckFires struct {
	ID    string `json:"id"`
	Fires int    `json:"fires"`
	Runs  int    `json:"runs"`
}

// Pipeline is how the pipeline itself is doing, over finished feature runs. Each figure names the
// runs it could be measured on: every run has cycles, only newer ones have a ledger or gate records.
type Pipeline struct {
	Runs            int             `json:"runs"`
	FirstPass       float64         `json:"firstPass"` // share approved in their first review cycle
	Cycles          float64         `json:"cycles"`    // mean review cycles
	RecentRuns      int             `json:"recentRuns"`
	RecentFirstPass float64         `json:"recentFirstPass"`
	RecentCycles    float64         `json:"recentCycles"`
	Amendments      float64         `json:"amendments"` // mean per recent run
	Decisions       float64         `json:"decisions"`
	Asks            float64         `json:"asks"` // questions to the developer, mean per run with transcripts
	AsksRuns        int             `json:"asksRuns"`
	FixesAfter      float64         `json:"fixesAfter"` // mean per run whose thirty days are up
	FixesRuns       int             `json:"fixesRuns"`
	Time            *TimeSplit      `json:"time,omitempty"` // mean of the recent runs
	LedgerRuns      int             `json:"ledgerRuns"`
	Reviewers       []ReviewerYield `json:"reviewers,omitempty"`
	Causes          map[string]int  `json:"causes,omitempty"`
	Earliest        map[string]int  `json:"earliest,omitempty"`
	Unclassified    int             `json:"unclassified"`
	RecordRuns      int             `json:"recordRuns"`
	Checks          []CheckFires    `json:"checks,omitempty"`
}

// recentCount is how many of the newest finished runs the "recent" figures cover.
const recentCount = 10

// computePipeline derives the figures from every finished /orchestrate run, newest first.
func computePipeline(runs []Run) *Pipeline {
	var done []Run
	for _, r := range runs {
		if r.Kind == "orchestrate" && r.Group == "done" && r.Quality != nil && r.Quality.Cycles > 0 {
			done = append(done, r)
		}
	}
	if len(done) == 0 {
		return nil
	}
	sort.Slice(done, func(i, j int) bool { return done[i].UpdatedAt > done[j].UpdatedAt })
	p := &Pipeline{Runs: len(done)}
	p.FirstPass, p.Cycles = passAndCycles(done)
	recent := done[:min(len(done), recentCount)]
	p.RecentRuns = len(recent)
	p.RecentFirstPass, p.RecentCycles = passAndCycles(recent)
	for _, r := range recent {
		p.Amendments += float64(r.Quality.Amendments) / float64(len(recent))
		p.Decisions += float64(r.Quality.Decisions) / float64(len(recent))
	}
	p.times(recent)
	for _, r := range done {
		if r.After != nil && r.After.Days >= int(afterWindow.Hours()/24) {
			p.FixesRuns++
			p.FixesAfter += float64(r.After.N)
		}
	}
	if p.FixesRuns > 0 {
		p.FixesAfter /= float64(p.FixesRuns)
	}
	p.ledgers(done)
	p.checks(done)
	return p
}

// times averages the time split of the runs that have one; the developer's wait and the count of
// questions only over those whose transcripts still say.
func (p *Pipeline) times(recent []Run) {
	var split TimeSplit
	var timed int
	for _, r := range recent {
		if r.Time == nil {
			continue
		}
		timed++
		split.Wall, split.Agents = split.Wall+r.Time.Wall, split.Agents+r.Time.Agents
		split.Gates, split.LockWait = split.Gates+r.Time.Gates, split.LockWait+r.Time.LockWait
		if r.Time.AsksKnown {
			p.AsksRuns++
			p.Asks += float64(r.Time.Asks)
			split.Developer += r.Time.Developer
		}
	}
	if timed == 0 {
		return
	}
	n := float64(timed)
	p.Time = &TimeSplit{Wall: split.Wall / n, Agents: split.Agents / n, Gates: split.Gates / n, LockWait: split.LockWait / n, AsksKnown: p.AsksRuns > 0}
	if p.AsksRuns > 0 {
		p.Asks /= float64(p.AsksRuns)
		p.Time.Developer = split.Developer / float64(p.AsksRuns)
	}
}

func passAndCycles(runs []Run) (firstPass, cycles float64) {
	for _, r := range runs {
		cycles += float64(r.Quality.Cycles)
		if r.Quality.Cycles == 1 {
			firstPass++
		}
	}
	n := float64(len(runs))
	return firstPass / n, cycles / n
}

// ledgers sums the finding ledgers: each reviewer's yield per run, and what the retro said
// caused the routed findings and where each could first have been caught.
func (p *Pipeline) ledgers(done []Run) {
	by := map[string]*ReviewerYield{}
	for _, r := range done {
		if !r.Quality.ledger {
			continue
		}
		p.LedgerRuns++
		for _, f := range r.Quality.rows {
			if by[f.Part] == nil {
				by[f.Part] = &ReviewerYield{Part: f.Part}
			}
			by[f.Part].count(f)
			p.classify(f)
		}
	}
	for _, part := range []string{"code", "browser", "maintainability"} {
		if y := by[part]; y != nil {
			n := float64(p.LedgerRuns)
			p.Reviewers = append(p.Reviewers, ReviewerYield{Part: part, Critical: y.Critical / n, Major: y.Major / n, Minor: y.Minor / n, Dropped: y.Dropped / n})
		}
	}
}

// count adds one finding to its reviewer's yield.
func (y *ReviewerYield) count(f Finding) {
	switch {
	case f.Disposition == "struck" || f.Disposition == "below-threshold":
		y.Dropped++
	case f.Disposition != "routed":
	case f.Severity == "Critical":
		y.Critical++
	case f.Severity == "Major":
		y.Major++
	default:
		y.Minor++
	}
}

// classify counts a routed Critical or Major under the cause and catch point the retro gave it.
func (p *Pipeline) classify(f Finding) {
	if f.Disposition != "routed" || f.Severity == "Minor" {
		return
	}
	if f.Cause == "" {
		p.Unclassified++
		return
	}
	if p.Causes == nil {
		p.Causes, p.Earliest = map[string]int{}, map[string]int{}
	}
	p.Causes[f.Cause]++
	if f.Earliest != "" {
		p.Earliest[f.Earliest]++
	}
}

// checks totals how often each gate failed and each hand-back check blocked, most fired first.
func (p *Pipeline) checks(done []Run) {
	fires, in := map[string]int{}, map[string]int{}
	for _, r := range done {
		if !r.Quality.records {
			continue
		}
		p.RecordRuns++
		for id, n := range r.Quality.Fires {
			fires[id] += n
			in[id]++
		}
	}
	for id, n := range fires {
		p.Checks = append(p.Checks, CheckFires{ID: id, Fires: n, Runs: in[id]})
	}
	sort.Slice(p.Checks, func(i, j int) bool {
		if p.Checks[i].Fires != p.Checks[j].Fires {
			return p.Checks[i].Fires > p.Checks[j].Fires
		}
		return p.Checks[i].ID < p.Checks[j].ID
	})
}
