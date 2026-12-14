package pathutil

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// scratchDir is a fresh directory with symlinks resolved (macOS t.TempDir() sits under /var,
// which resolves to /private/var).
func scratchDir(t *testing.T) string {
	t.Helper()
	dir, err := filepath.EvalSymlinks(t.TempDir())
	require.NoError(t, err)
	return dir
}

func TestUnder(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name      string
		dir, path string
		want      bool
	}{
		{"the directory itself", "/a/b", "/a/b", true},
		{"a child", "/a/b", "/a/b/c", true},
		{"a deep descendant", "/a/b", "/a/b/c/d/e", true},
		{"a sibling sharing a name prefix", "/a/b", "/a/bc", false},
		{"a dot-dot escape", "/a/b", "/a/b/../c", false},
		{"a dot-dot that returns inside", "/a/b", "/a/b/../b/c", true},
		{"the parent", "/a/b", "/a", false},
		{"root as the directory", "/", "/x/y", true},
		{"a trailing slash on the directory", "/a/b/", "/a/b/c", true},
		{"a relative path against an absolute directory", "/a/b", "c/d", false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tc.want, Under(tc.dir, tc.path))
		})
	}
}

// TestResolve: a path that exists resolves through symlinks, one that does not is only
// cleaned (an unresolvable path keeps its spelling).
func TestResolve(t *testing.T) {
	t.Parallel()

	root := scratchDir(t)
	realDir := filepath.Join(root, "real")
	require.NoError(t, os.Mkdir(realDir, 0o700))
	link := filepath.Join(root, "link")
	require.NoError(t, os.Symlink(realDir, link))

	cases := []struct{ name, in, want string }{
		{"symlink resolves to its target", link, realDir},
		{"trailing slash is cleaned", realDir + "/", realDir},
		{"an existing real path is unchanged", realDir, realDir},
		{"a nonexistent path is only cleaned", root + "/gone/./x/../y", root + "/gone/y"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tc.want, Resolve(tc.in))
		})
	}
}

func TestResolveFrom(t *testing.T) {
	t.Parallel()

	root := scratchDir(t)
	realDir := filepath.Join(root, "real")
	require.NoError(t, os.MkdirAll(filepath.Join(realDir, "sub"), 0o700))
	link := filepath.Join(root, "link")
	require.NoError(t, os.Symlink(realDir, link))
	other := scratchDir(t)

	cases := []struct{ name, dir, path, want string }{
		{"a relative path joins the directory", realDir, "sub", filepath.Join(realDir, "sub")},
		{"a relative path joins a symlinked directory and resolves", link, "sub", filepath.Join(realDir, "sub")},
		{"an absolute path ignores the directory", other, filepath.Join(realDir, "sub"), filepath.Join(realDir, "sub")},
		{"an absolute symlink path resolves", other, link, realDir},
		{"a relative path that does not exist is joined and cleaned", realDir, "gone/./x/../y", filepath.Join(realDir, "gone", "y")},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tc.want, ResolveFrom(tc.dir, tc.path))
		})
	}
}
