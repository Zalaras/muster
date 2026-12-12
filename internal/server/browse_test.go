package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"github.com/rs/zerolog"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func getBrowseRequest(t *testing.T, srv *testServer, query string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, "/api/browse"+query, nil)
	req.AddCookie(&http.Cookie{Name: cookieBaseName, Value: testUIToken})
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)
	return rec
}

func TestHandleBrowse_RequiresCookie(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	req := httptest.NewRequest(http.MethodGet, "/api/browse", nil)
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)

	assert.Equal(t, http.StatusUnauthorized, rec.Code)
}

// TestHandleBrowse_ListsSubdirectoriesSortedByNameExcludingDotfilesAndFiles covers
// the response contract.
func TestHandleBrowse_ListsSubdirectoriesSortedByNameExcludingDotfilesAndFiles(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	dir := t.TempDir()
	require.NoError(t, os.Mkdir(filepath.Join(dir, "zeta"), 0o755))
	require.NoError(t, os.Mkdir(filepath.Join(dir, "alpha"), 0o755))
	require.NoError(t, os.Mkdir(filepath.Join(dir, ".hidden"), 0o755))
	require.NoError(t, os.WriteFile(filepath.Join(dir, "a-file.txt"), []byte("x"), 0o644))

	rec := getBrowseRequest(t, srv, "?path="+dir)
	require.Equal(t, http.StatusOK, rec.Code)

	var out browseResponse
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &out))

	names := make([]string, len(out.Dirs))
	for i, d := range out.Dirs {
		names[i] = d.Name
	}
	assert.Equal(t, []string{"alpha", "zeta"}, names, "dotfiles/files excluded; sorted by name")
	assert.Equal(t, filepath.Clean(dir), out.Path)
	require.NotNil(t, out.Parent)
	assert.Equal(t, filepath.Dir(dir), *out.Parent)
}

func TestHandleBrowse_MarksGitCheckoutsAmongSubdirectories(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	dir := t.TempDir()
	gitDir := filepath.Join(dir, "gitrepo")
	require.NoError(t, os.Mkdir(gitDir, 0o755))
	runGit(t, gitDir, "init", "-q")
	plainDir := filepath.Join(dir, "plaindir")
	require.NoError(t, os.Mkdir(plainDir, 0o755))

	rec := getBrowseRequest(t, srv, "?path="+dir)
	require.Equal(t, http.StatusOK, rec.Code)

	var out browseResponse
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &out))

	byName := map[string]browseDirWire{}
	for _, d := range out.Dirs {
		byName[d.Name] = d
	}
	assert.True(t, byName["gitrepo"].IsGit)
	assert.False(t, byName["plaindir"].IsGit)
}

func TestHandleBrowse_NoPathDefaultsToHomeDirectory(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	rec := getBrowseRequest(t, srv, "")
	require.Equal(t, http.StatusOK, rec.Code)

	home, err := os.UserHomeDir()
	require.NoError(t, err)

	var out browseResponse
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &out))
	assert.Equal(t, filepath.Clean(home), out.Path)
}

func TestHandleBrowse_RelativePathIs400(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	rec := getBrowseRequest(t, srv, "?path=relative/dir")

	assert.Equal(t, http.StatusBadRequest, rec.Code)
	var envelope struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &envelope))
	assert.Equal(t, "invalid_request", envelope.Error.Code)
}

func TestHandleBrowse_NonExistentPathIs404(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	rec := getBrowseRequest(t, srv, "?path=/this/path/does/not/exist/anywhere")

	assert.Equal(t, http.StatusNotFound, rec.Code)
	var envelope struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &envelope))
	assert.Equal(t, "not_found", envelope.Error.Code)
}

func TestHandleBrowse_APathThatIsAFileIs404(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	dir := t.TempDir()
	file := filepath.Join(dir, "not-a-dir.txt")
	require.NoError(t, os.WriteFile(file, []byte("x"), 0o644))

	rec := getBrowseRequest(t, srv, "?path="+file)

	assert.Equal(t, http.StatusNotFound, rec.Code)
}

// newBrowseRootTestServer builds a test server whose folder browser is rooted at a
// temp dir (the -browse-root seam the E2E harness uses to stay off the real $HOME).
func newBrowseRootTestServer(t *testing.T) (*testServer, string) {
	t.Helper()
	root := t.TempDir()
	dbPath := filepath.Join(t.TempDir(), "muster.db")
	st, err := openCopiedStore(context.Background(), dbPath, zerolog.Nop())
	require.NoError(t, err)
	t.Cleanup(func() { _ = st.Close() })
	logBuf := &syncBuffer{}
	srv := New(Config{
		Store: st, Logger: zerolog.New(logBuf), UIToken: testUIToken,
		IngestToken: testIngestToken, WebDist: t.TempDir(), DaemonVersion: "test-version",
		Launch: LaunchConfig{BrowseRoot: root},
	})
	return &testServer{Server: srv, dbPath: dbPath, logs: logBuf, store: st}, root
}

func TestHandleBrowse_NoPathDefaultsToConfiguredBrowseRoot(t *testing.T) {
	t.Parallel()

	srv, root := newBrowseRootTestServer(t)
	require.NoError(t, os.Mkdir(filepath.Join(root, "inside"), 0o755))

	rec := getBrowseRequest(t, srv, "")
	require.Equal(t, http.StatusOK, rec.Code)

	var out browseResponse
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &out))
	assert.Equal(t, filepath.Clean(root), out.Path)
	assert.Nil(t, out.Parent, "the browse root is the Up ceiling")
	require.Len(t, out.Dirs, 1)
	assert.Equal(t, "inside", out.Dirs[0].Name)
}

func TestHandleBrowse_ConfiguredBrowseRootIsTheUpCeilingButExplicitPathsElsewhereStillWork(t *testing.T) {
	t.Parallel()

	srv, root := newBrowseRootTestServer(t)
	inside := filepath.Join(root, "inside")
	require.NoError(t, os.Mkdir(inside, 0o755))
	elsewhere := t.TempDir()

	rec := getBrowseRequest(t, srv, "?path="+inside)
	require.Equal(t, http.StatusOK, rec.Code)
	var out browseResponse
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &out))
	require.NotNil(t, out.Parent, "a directory under the root has a parent")
	assert.Equal(t, filepath.Clean(root), *out.Parent)

	rec = getBrowseRequest(t, srv, "?path="+filepath.Clean(root))
	require.Equal(t, http.StatusOK, rec.Code)
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &out))
	assert.Nil(t, out.Parent, "Up stops at the browse root")

	rec = getBrowseRequest(t, srv, "?path="+elsewhere)
	require.Equal(t, http.StatusOK, rec.Code)
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &out))
	require.NotNil(t, out.Parent, "explicit absolute paths outside the root stay browsable")
}

func TestHandleBrowse_RootHasNilParent(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	rec := getBrowseRequest(t, srv, "?path=/")
	require.Equal(t, http.StatusOK, rec.Code)

	var out browseResponse
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &out))
	assert.Nil(t, out.Parent)
}
