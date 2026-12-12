package server

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/rs/zerolog"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type openCall struct {
	name string
	args []string
}

type openRecorder struct {
	calls []openCall
	err   error
}

func (r *openRecorder) run(_ context.Context, name string, args ...string) error {
	r.calls = append(r.calls, openCall{name, args})
	return r.err
}

func postOpenPath(t *testing.T, rec *openRecorder, cmd, body string) *httptest.ResponseRecorder {
	t.Helper()
	mux := http.NewServeMux()
	passthrough := func(h http.Handler) http.Handler { return h }
	newOpenPathFeature(cmd, rec.run, zerolog.Nop()).mount(mux, passthrough)
	req := httptest.NewRequest(http.MethodPost, "/api/open-path", strings.NewReader(body))
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, req)
	return w
}

func pathBody(p string) string {
	b, _ := json.Marshal(map[string]string{"path": p})
	return string(b)
}

func writeFileMode(t *testing.T, dir, name string, mode os.FileMode) string {
	t.Helper()
	p := filepath.Join(dir, name)
	require.NoError(t, os.WriteFile(p, []byte("x"), 0o600))
	require.NoError(t, os.Chmod(p, mode))
	return p
}

// TestHandleOpenPath_ClassifiesByTarget covers D3: what is opened and what is only
// revealed, across extensions (case-insensitively), execute bits, app-bundle
// directories, plain directories and symlinks judged by their target. The target is
// only ever an argument after the configured command.
func TestHandleOpenPath_ClassifiesByTarget(t *testing.T) {
	t.Parallel()

	dir := t.TempDir()
	appDir := filepath.Join(dir, "Thing.app")
	require.NoError(t, os.Mkdir(appDir, 0o755))
	plainDir := filepath.Join(dir, "folder")
	require.NoError(t, os.Mkdir(plainDir, 0o755))
	execFile := writeFileMode(t, dir, "run.sh", 0o755)
	linkToExec := filepath.Join(dir, "link-to-exec")
	require.NoError(t, os.Symlink(execFile, linkToExec))
	txt := writeFileMode(t, dir, "notes.md", 0o644)
	linkToTxt := filepath.Join(dir, "link-to-notes")
	require.NoError(t, os.Symlink(txt, linkToTxt))

	tests := []struct {
		name       string
		path       string
		wantAction string
	}{
		{"markdown file opens", txt, "opened"},
		{"plain directory opens", plainDir, "opened"},
		{"app bundle reveals", appDir, "revealed"},
		{"executable reveals", execFile, "revealed"},
		{"symlink to executable reveals", linkToExec, "revealed"},
		{"symlink to text opens", linkToTxt, "opened"},
		{"command extension reveals", writeFileMode(t, dir, "x.command", 0o644), "revealed"},
		{"upper-case extension reveals", writeFileMode(t, dir, "X.PKG", 0o644), "revealed"},
		{"tool extension reveals", writeFileMode(t, dir, "y.tool", 0o644), "revealed"},
		{"workflow extension reveals", writeFileMode(t, dir, "z.workflow", 0o644), "revealed"},
		{"jar extension reveals", writeFileMode(t, dir, "x.jar", 0o644), "revealed"},
		{"fileloc extension reveals", writeFileMode(t, dir, "x.fileloc", 0o644), "revealed"},
		{"inetloc extension reveals", writeFileMode(t, dir, "x.inetloc", 0o644), "revealed"},
		{"upper-case launcher extension reveals", writeFileMode(t, dir, "X.JAR", 0o644), "revealed"},
		{"mixed-case launcher extension reveals", writeFileMode(t, dir, "x.InetLoc", 0o644), "revealed"},
		{"launcher near-miss opens", writeFileMode(t, dir, "x.jars", 0o644), "opened"},
		{"extension near-miss opens", writeFileMode(t, dir, "a.apps", 0o644), "opened"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			rec := &openRecorder{}
			w := postOpenPath(t, rec, "/usr/bin/fakeopen", pathBody(tt.path))

			require.Equal(t, http.StatusOK, w.Code, w.Body.String())
			var body openPathResponse
			require.NoError(t, json.Unmarshal(w.Body.Bytes(), &body))
			assert.Equal(t, tt.wantAction, body.Action)
			require.Len(t, rec.calls, 1)
			assert.Equal(t, "/usr/bin/fakeopen", rec.calls[0].name)
			resolved := filepath.Clean(tt.path)
			if tt.wantAction == "revealed" {
				assert.Equal(t, []string{"-R", resolved}, rec.calls[0].args)
			} else {
				assert.Equal(t, []string{resolved}, rec.calls[0].args)
			}
		})
	}
}

// TestHandleOpenPath_ExpandsTilde covers `~` and `~/…` under the daemon user's home.
func TestHandleOpenPath_ExpandsTilde(t *testing.T) {
	// Not parallel: it uses t.Setenv.
	home := t.TempDir()
	t.Setenv("HOME", home)
	require.NoError(t, os.WriteFile(filepath.Join(home, "n.txt"), []byte("x"), 0o600))

	tests := []struct {
		name, path, want string
	}{
		{"bare tilde", "~", home},
		{"tilde slash file", "~/n.txt", filepath.Join(home, "n.txt")},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			rec := &openRecorder{}
			w := postOpenPath(t, rec, "", pathBody(tt.path))

			require.Equal(t, http.StatusOK, w.Code, w.Body.String())
			require.Len(t, rec.calls, 1)
			assert.Equal(t, "open", rec.calls[0].name, "an empty command defaults to open")
			assert.Equal(t, []string{tt.want}, rec.calls[0].args)
		})
	}
}

// TestHandleOpenPath_ErrorTable covers every refusal: nothing is ever run for a 4xx, and
// an open-command failure maps to a fixed 500 phrase that never leaks the error.
func TestHandleOpenPath_ErrorTable(t *testing.T) {
	t.Parallel()

	existing := writeFileMode(t, t.TempDir(), "f.txt", 0o644)
	tests := []struct {
		name       string
		body       string
		runErr     error
		wantStatus int
		wantCode   string
		wantRuns   int
	}{
		{"unparseable body", `not json`, nil, 400, "bad_request", 0},
		{"missing path", `{}`, nil, 400, "bad_request", 0},
		{"empty path", `{"path":""}`, nil, 400, "bad_request", 0},
		{"relative path", `{"path":"relative/x"}`, nil, 400, "bad_request", 0},
		{"other user's home", `{"path":"~root/x"}`, nil, 400, "bad_request", 0},
		{"nothing at path", `{"path":"/nonexistent/muster/path"}`, nil, 404, "not_found", 0},
		{"open command fails", pathBody(existing), errors.New("secret-detail"), 500, "open_failed", 1},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			rec := &openRecorder{err: tt.runErr}
			w := postOpenPath(t, rec, "open", tt.body)

			require.Equal(t, tt.wantStatus, w.Code)
			var body struct {
				Error struct{ Code string } `json:"error"`
			}
			require.NoError(t, json.Unmarshal(w.Body.Bytes(), &body))
			assert.Equal(t, tt.wantCode, body.Error.Code)
			assert.NotContains(t, w.Body.String(), "secret-detail")
			assert.Len(t, rec.calls, tt.wantRuns)
		})
	}
}

// TestHandleOpenPath_RequiresCookie covers the real mount: the route sits behind the UI
// cookie guard and Config.OpenCmd is accepted.
func TestHandleOpenPath_RequiresCookie(t *testing.T) {
	t.Parallel()

	srv, _ := newFakeTmuxTestServer(t)
	req := httptest.NewRequest(http.MethodPost, "/api/open-path", strings.NewReader(`{"path":"/"}`))
	w := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w, req)
	assert.Equal(t, http.StatusUnauthorized, w.Code)
}
