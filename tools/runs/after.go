package main

import (
	"strings"
	"sync"
	"time"
)

// afterWindow is how long after a run lands a fix to its code counts against it.
const afterWindow = 30 * 24 * time.Hour

// FixesAfter is the `fix` commits on main that touched a landed run's shipped code within
// afterWindow of its landing: the one figure that says whether a run that cost less review also
// shipped more defects.
type FixesAfter struct {
	Landed   string   `json:"landed"`             // when the run's squash reached main
	SHA      string   `json:"sha"`                // that commit
	Days     int      `json:"days"`               // how much of the window has passed, in days
	N        int      `json:"n"`                  // fix commits in the window
	Subjects []string `json:"subjects,omitempty"` // their subjects, newest first, at most five
}

// landing is the commit that brought a plan's state file to main, and the shipped files it changed.
type landing struct {
	sha   string
	at    time.Time
	files []string
}

// versionRecord is appended by every green canary under a `fix(versions)` subject: a record of
// what was verified, not a repair, so a run that touched it is not charged for later canaries.
const versionRecord = "internal/claudecode/observed_versions.txt"

// shipped reports whether a path is part of the binary or the dashboard, tests aside.
func shipped(path string) bool {
	if strings.HasSuffix(path, "_test.go") || strings.HasSuffix(path, ".test.ts") || strings.HasSuffix(path, ".md") || path == versionRecord {
		return false
	}
	return strings.HasPrefix(path, "cmd/") || strings.HasPrefix(path, "internal/") ||
		strings.HasPrefix(path, "web/src/") || path == "web/index.html"
}

// findLanding looks the run up in main's history; ok is false for a run that never landed.
func findLanding(root, name string) (landing, bool) {
	out, err := output("git", "-C", root, "log", "main", "--diff-filter=A", "--format=%H%x09%cI", "-1",
		"--", "plans/"+name+"/orchestration-state.json")
	f := strings.Split(strings.TrimSpace(string(out)), "\t")
	if err != nil || len(f) != 2 {
		return landing{}, false
	}
	at, err := time.Parse(time.RFC3339, f[1])
	if err != nil {
		return landing{}, false
	}
	l := landing{sha: f[0], at: at}
	names, _ := output("git", "-C", root, "show", "--name-only", "--format=", l.sha)
	for _, p := range strings.Split(string(names), "\n") {
		if shipped(p) {
			l.files = append(l.files, p)
		}
	}
	return l, true
}

// fixesAfter counts the fix commits that followed a landing and touched its files.
func fixesAfter(root string, l landing, now time.Time) *FixesAfter {
	a := &FixesAfter{Landed: stamp(l.at), SHA: l.sha}
	a.Days = min(int(now.Sub(l.at).Hours()/24), int(afterWindow.Hours()/24))
	if len(l.files) == 0 {
		return a
	}
	args := []string{"-C", root, "log", l.sha + "..main", "--format=%s",
		"--until=" + l.at.Add(afterWindow).Format(time.RFC3339), "--"}
	out, err := output("git", append(args, l.files...)...)
	if err != nil {
		return a
	}
	for _, subject := range strings.Split(string(out), "\n") {
		if strings.HasPrefix(subject, "fix(") || strings.HasPrefix(subject, "fix:") {
			a.N++
			if len(a.Subjects) < 5 {
				a.Subjects = append(a.Subjects, subject)
			}
		}
	}
	return a
}

// afterCache answers for every finished run without asking git on each poll: a landing never
// changes, and the fixes that follow it change only when main moves.
type afterCache struct {
	root string
	mu   sync.Mutex
	head string
	land map[string]*landing // nil entry: looked up, never landed
	got  map[string]*FixesAfter
}

func newAfterCache(root string) *afterCache {
	return &afterCache{root: root, land: map[string]*landing{}, got: map[string]*FixesAfter{}}
}

// lookup returns the function one scan uses; it checks main once and drops the answers of an
// older main (and the "never landed" entries, since a run may have landed since).
func (c *afterCache) lookup(now time.Time) func(name string) *FixesAfter {
	head, _ := output("git", "-C", c.root, "rev-parse", "main")
	c.mu.Lock()
	if h := strings.TrimSpace(string(head)); h != c.head {
		c.head, c.got = h, map[string]*FixesAfter{}
		for name, l := range c.land {
			if l == nil {
				delete(c.land, name)
			}
		}
	}
	c.mu.Unlock()
	return func(name string) *FixesAfter {
		c.mu.Lock()
		defer c.mu.Unlock()
		if a, ok := c.got[name]; ok {
			return a
		}
		l, seen := c.land[name]
		if !seen {
			if found, ok := findLanding(c.root, name); ok {
				l = &found
			}
			c.land[name] = l
		}
		var a *FixesAfter
		if l != nil {
			a = fixesAfter(c.root, *l, now)
		}
		c.got[name] = a
		return a
	}
}
