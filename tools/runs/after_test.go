package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// repo is a scratch git repository whose commits carry the dates the test gives them.
type repo struct {
	t   *testing.T
	dir string
}

func newRepo(t *testing.T) repo {
	t.Helper()
	r := repo{t, t.TempDir()}
	r.git(t0, "init", "-q", "-b", "main")
	return r
}

func (r repo) git(at time.Time, args ...string) {
	r.t.Helper()
	cmd := exec.Command("git", append([]string{"-C", r.dir, "-c", "user.name=bob", "-c", "user.email=bob@example.com"}, args...)...)
	stamp := at.Format(time.RFC3339)
	cmd.Env = append(os.Environ(), "GIT_AUTHOR_DATE="+stamp, "GIT_COMMITTER_DATE="+stamp)
	out, err := cmd.CombinedOutput()
	require.NoError(r.t, err, string(out))
}

// commit writes the files and commits them with the subject, dated days after t0.
func (r repo) commit(days int, subject string, files ...string) {
	r.t.Helper()
	at := t0.Add(time.Duration(days) * 24 * time.Hour)
	for _, f := range files {
		p := filepath.Join(r.dir, f)
		require.NoError(r.t, os.MkdirAll(filepath.Dir(p), 0o755))
		require.NoError(r.t, os.WriteFile(p, []byte(subject+at.String()), 0o644))
	}
	r.git(at, "add", "-A")
	r.git(at, "commit", "-q", "-m", subject)
}

func TestFixesAfterCountsFixCommitsOnTheRunsShippedFilesInsideTheWindow(t *testing.T) {
	r := newRepo(t)
	r.commit(0, "feat(tiles): tab per group", "plans/p/orchestration-state.json", "internal/tiles/a.go", "internal/tiles/a_test.go", "web/src/tiles.ts", "docs/x.md", "internal/tiles/CLAUDE.md", versionRecord)
	r.commit(1, "fix(versions): record Claude Code 2.1.337 as verified by make canary", versionRecord) // a canary record, not a repair
	r.commit(2, "fix(tiles): a tab forgot its grid", "internal/tiles/a.go")
	r.commit(3, "feat(tiles): density", "internal/tiles/a.go")            // not a fix
	r.commit(4, "fix(rail): unrelated", "internal/rail/b.go")             // not this run's file
	r.commit(5, "fix(test): flaky assertion", "internal/tiles/a_test.go") // a test is not shipped code
	r.commit(6, "fix: the tab bar clips", "web/src/tiles.ts")
	r.commit(40, "fix(tiles): found much later", "internal/tiles/a.go") // outside the window

	l, ok := findLanding(r.dir, "p")
	require.True(t, ok)
	assert.Equal(t, []string{"internal/tiles/a.go", "web/src/tiles.ts"}, l.files)
	got := fixesAfter(r.dir, l, t0.Add(10*24*time.Hour))
	assert.Equal(t, 2, got.N)
	assert.Equal(t, []string{"fix: the tab bar clips", "fix(tiles): a tab forgot its grid"}, got.Subjects)
	assert.Equal(t, 10, got.Days)
	assert.Equal(t, 30, fixesAfter(r.dir, l, t0.Add(90*24*time.Hour)).Days, "the window is thirty days")
}

func TestAfterCacheAnswersARunThatNeverLandedWithNil(t *testing.T) {
	r := newRepo(t)
	r.commit(0, "docs: start", "README.md")
	c := newAfterCache(r.dir)
	look := c.lookup(t0)
	assert.Nil(t, look("p"))

	r.commit(1, "feat(p): land", "plans/p/orchestration-state.json", "cmd/x/main.go")
	assert.Nil(t, look("p"), "one scan sees one main")
	got := c.lookup(t0.Add(48 * time.Hour))("p")
	require.NotNil(t, got, "a moved main is looked at again")
	assert.Equal(t, 0, got.N)
	assert.Equal(t, 1, got.Days)
}
