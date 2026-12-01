package cli

import (
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

var (
	mountedRoute = regexp.MustCompile(`mux\.Handle(?:Func)?\(\s*"([A-Z]+ /[^"]*)"`)
	anyMount     = regexp.MustCompile(`mux\.Handle(?:Func)?\(\s*[^\n]*`)
	staticMount  = regexp.MustCompile(`mux\.Handle(?:Func)?\(\s*"/",`)
)

func mountedRoutes(t *testing.T) []string {
	t.Helper()
	routes, unreadable := scanMounts(t)
	assert.Empty(t, unreadable, "a mux.Handle pattern the scan cannot read would get no command and no failing test; make it a literal")
	return routes
}

// scanMounts returns the literal routes and every mount whose pattern is not a
// literal; the "/" static mount and the ingest file's mounts are the named exceptions.
func scanMounts(t *testing.T) (routes, unreadable []string) {
	t.Helper()
	files, err := filepath.Glob(filepath.Join("..", "server", "*.go"))
	require.NoError(t, err)
	for _, f := range files {
		if strings.HasSuffix(f, "_test.go") {
			continue
		}
		src, err := os.ReadFile(f)
		require.NoError(t, err)
		for _, m := range mountedRoute.FindAllStringSubmatch(string(src), -1) {
			routes = append(routes, m[1])
		}
		for _, line := range anyMount.FindAllString(string(src), -1) {
			if mountedRoute.MatchString(line) || staticMount.MatchString(line) || filepath.Base(f) == "ingest.go" {
				continue
			}
			unreadable = append(unreadable, filepath.Base(f)+": "+line)
		}
	}
	slices.Sort(routes)
	return slices.Compact(routes), unreadable
}

func routesWithoutOwner(mounted []string) []string {
	covered := map[string]bool{}
	for _, r := range CoveredRoutes() {
		covered[r] = true
	}
	left := LeftOutRoutes()
	var missing []string
	for _, r := range mounted {
		_, isLeft := left[r]
		if !covered[r] && !isLeft && !strings.Contains(r, " /ingest/") {
			missing = append(missing, r)
		}
	}
	return missing
}

func TestEveryMountedRouteHasACommandOrAReason(t *testing.T) {
	mounted := mountedRoutes(t)
	require.Greater(t, len(mounted), 40, "the source scan found the daemon's routes")
	assert.Empty(t, routesWithoutOwner(mounted))
}

func TestScanFlagsAMountItCannotRead(t *testing.T) {
	_, unreadable := scanMounts(t)
	assert.Empty(t, unreadable)
	for _, line := range []string{
		`mux.Handle("GET "+base+"/x", h)`,
		`mux.HandleFunc(pattern, h)`,
	} {
		assert.False(t, mountedRoute.MatchString(line), line)
		assert.False(t, staticMount.MatchString(line), line)
		assert.True(t, anyMount.MatchString(line), line)
	}
}

func TestCoverageGuardFailsOnAnUnownedRoute(t *testing.T) {
	mounted := append(mountedRoutes(t), "POST /api/brand/new/{id}", "GET /api/another")
	assert.ElementsMatch(t, []string{"POST /api/brand/new/{id}", "GET /api/another"}, routesWithoutOwner(mounted))
}

func TestNoStaleRouteInTheTableOrTheLeftOutList(t *testing.T) {
	mounted := mountedRoutes(t)
	for _, r := range CoveredRoutes() {
		assert.Contains(t, mounted, r, "a command names a route the daemon does not mount")
	}
	for r, reason := range LeftOutRoutes() {
		assert.Contains(t, mounted, r, "left-out route is not mounted")
		assert.NotEmpty(t, reason)
		assert.NotContains(t, CoveredRoutes(), r, "a route is either covered or left out")
	}
}

type fileState struct {
	size int64
	mod  time.Time
	mode os.FileMode
}

func listing(t *testing.T, dir string) map[string]fileState {
	t.Helper()
	out := map[string]fileState{}
	require.NoError(t, filepath.WalkDir(dir, func(p string, d os.DirEntry, err error) error {
		require.NoError(t, err)
		info, err := d.Info()
		require.NoError(t, err)
		out[p] = fileState{info.Size(), info.ModTime(), info.Mode()}
		return nil
	}))
	return out
}

func TestACommandLeavesTheDataDirUntouched(t *testing.T) {
	invocations := [][]string{
		{"state"}, {"status"}, {"session", "list"}, {"session", "note", "7", "x"},
		{"session", "end", "7", "9"}, {"help"}, {"session", "launch", "/d"}, {"session", "end", "zz"},
		{"update", "apply", "-restart"},
	}
	for _, args := range invocations {
		t.Run(strings.Join(args, " "), func(t *testing.T) {
			d := newFakeDaemon(t)
			before := listing(t, d.dataDir)
			runCLI(t, d.dataDir, "", args...)
			assert.Equal(t, before, listing(t, d.dataDir))
		})
	}
	t.Run("a missing data dir is not created", func(t *testing.T) {
		dir := filepath.Join(t.TempDir(), "never-made")
		res := runCLI(t, dir, "", "state")
		assert.Equal(t, ExitUnreachable, res.code)
		_, err := os.Stat(dir)
		assert.True(t, os.IsNotExist(err))
	})
	t.Run("an empty data dir stays empty", func(t *testing.T) {
		dir := t.TempDir()
		runCLI(t, dir, "", "state")
		entries, err := os.ReadDir(dir)
		require.NoError(t, err)
		assert.Empty(t, entries)
	})
}
