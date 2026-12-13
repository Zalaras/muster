package cli

import (
	"encoding/json"
	"errors"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/rs/zerolog"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/clientauth"
	"github.com/Zalaras/muster/internal/server"
	"github.com/Zalaras/muster/internal/store"
)

func TestRealAuthGuardAcceptsTheClientCookie(t *testing.T) {
	st, err := store.Open(t.Context(), filepath.Join(t.TempDir(), "muster.db"), zerolog.Nop())
	require.NoError(t, err)
	t.Cleanup(func() { _ = st.Close() })
	srv := server.New(server.Config{
		Store:         st,
		Logger:        zerolog.Nop(),
		UIToken:       testUIToken,
		IngestToken:   testIngestToken,
		WebDist:       t.TempDir(),
		DaemonVersion: "test-version",
	})
	ts := httptest.NewServer(srv.Handler())
	t.Cleanup(ts.Close)
	dir := writeTokens(t, ts.URL)

	state := runCLI(t, dir, "", "state")
	assert.Equal(t, 0, state.code, "stderr: %s", state.stderr)
	assert.Contains(t, state.stdout, `"sessions"`)

	list := runCLI(t, dir, "", "group", "list")
	assert.Equal(t, 0, list.code, "stderr: %s", list.stderr)
	assert.Equal(t, "0\tUngrouped\n", list.stdout)

	status := runCLI(t, dir, "", "status")
	assert.Equal(t, 0, status.code)
	assert.Equal(t, "musterd test-version at "+hostOf(t, ts.URL)+"\n", status.stdout)

	wrong := writeTokens(t, ts.URL)
	require.NoError(t, os.WriteFile(filepath.Join(wrong, clientauth.TokensFileName),
		[]byte(`{"dashboardUrl":"`+ts.URL+`/auth?token=x","uiToken":"not-the-token"}`), 0o600))
	refused := runCLI(t, wrong, "", "state")
	assert.Equal(t, ExitRefused, refused.code)
	assert.Contains(t, refused.stderr, "missing or invalid auth cookie")
}

func TestCookieNameFollowsThePort(t *testing.T) {
	assert.Equal(t, "muster_auth_8080", clientauth.CookieName("127.0.0.1:8080"))
	assert.Equal(t, "muster_auth_9", clientauth.CookieName("localhost:9"))
	assert.Equal(t, "muster_auth", clientauth.CookieName("localhost"))
}

func TestTwoDaemonsGetTheirOwnCookie(t *testing.T) {
	a, b := newFakeDaemon(t), newFakeDaemon(t)
	require.Equal(t, 0, runCLI(t, a.dataDir, "", "state").code)
	require.Equal(t, 0, runCLI(t, b.dataDir, "", "state").code)
	ra, rb := a.requests(), b.requests()
	require.Len(t, ra, 1)
	require.Len(t, rb, 1)
	assert.Equal(t, "muster_auth_"+portOf(hostOf(t, a.srv.URL))+"="+testUIToken, ra[0].Cookie)
	assert.Equal(t, "muster_auth_"+portOf(hostOf(t, b.srv.URL))+"="+testUIToken, rb[0].Cookie)
	assert.NotEqual(t, ra[0].Cookie, rb[0].Cookie)
}

func TestUnreachableDaemon(t *testing.T) {
	t.Run("no tokens file names the data dir", func(t *testing.T) {
		dir := t.TempDir()
		res := runCLI(t, dir, "", "state")
		assert.Equal(t, ExitUnreachable, res.code)
		assert.Contains(t, res.stderr, dir)
		assert.Contains(t, res.stderr, "has not run")
		assert.Empty(t, res.stdout)
	})
	t.Run("a stale tokens file says musterd is not running and names the address", func(t *testing.T) {
		ts := httptest.NewServer(http.NotFoundHandler())
		dir := writeTokens(t, ts.URL)
		host := hostOf(t, ts.URL)
		ts.Close()
		res := runCLI(t, dir, "", "state")
		assert.Equal(t, ExitUnreachable, res.code)
		assert.Contains(t, res.stderr, "musterd is not running at "+host)
		assert.NotContains(t, res.stderr, "has not run")
	})
	t.Run("an unreadable tokens file", func(t *testing.T) {
		for name, body := range map[string]string{
			"not json":   "nope",
			"no token":   `{"dashboardUrl":"http://127.0.0.1:1/auth?token=x"}`,
			"no address": `{"uiToken":"t"}`,
		} {
			dir := t.TempDir()
			require.NoError(t, os.WriteFile(filepath.Join(dir, clientauth.TokensFileName), []byte(body), 0o600))
			res := runCLI(t, dir, "", "state")
			assert.Equal(t, ExitUnreachable, res.code, name)
		}
	})
}

func TestRefusedRequestPrintsTheDaemonsMessage(t *testing.T) {
	for _, status := range []int{400, 401, 404, 409} {
		t.Run(http.StatusText(status), func(t *testing.T) {
			d := newFakeDaemon(t)
			d.reply("POST", "/api/sessions/7/resume", status, `{"error":{"code":"some_code","message":"the daemon says no"}}`)
			res := runCLI(t, d.dataDir, "", "session", "resume", "7")
			assert.Equal(t, ExitRefused, res.code)
			assert.Equal(t, "the daemon says no\n", res.stderr)
			assert.Empty(t, res.stdout)
		})
	}
}

func TestNonEnvelopeAnswerGetsTheVersionHint(t *testing.T) {
	for name, body := range map[string]string{
		"html":           "<html>404 page not found</html>",
		"empty":          "",
		"json no error":  `{"hello":1}`,
		"empty message":  `{"error":{"code":"x","message":""}}`,
		"plain 404 text": "404 page not found\n",
	} {
		t.Run(name, func(t *testing.T) {
			d := newFakeDaemon(t)
			d.reply("POST", "/api/sessions/7/resume", 404, body)
			res := runCLI(t, d.dataDir, "", "session", "resume", "7")
			assert.Equal(t, ExitRefused, res.code)
			assert.Contains(t, res.stderr, "HTTP 404")
			assert.Contains(t, res.stderr, "different version")
		})
	}
}

func TestBatchFailedDecidesTheExitCode(t *testing.T) {
	cases := []struct {
		name  string
		args  []string
		path  string
		reply string
		code  int
	}{
		{"end failed", []string{"session", "end", "7", "9"}, "/api/sessions/end", `{"done":[7],"skipped":[],"failed":[9]}`, ExitRefused},
		{"end none failed", []string{"session", "end", "7", "9"}, "/api/sessions/end", `{"done":[7,9],"skipped":[],"failed":[]}`, ExitOK},
		{"end skipped only", []string{"session", "end", "7", "9"}, "/api/sessions/end", `{"done":[7],"skipped":[9],"failed":[]}`, ExitOK},
		{"remove failed", []string{"session", "remove", "7", "9"}, "/api/sessions/remove", `{"done":[],"skipped":[],"failed":[7,9]}`, ExitRefused},
		{"restart failed", []string{"session", "restart", "7"}, "/api/sessions/restart", `{"done":[],"queued":[],"skipped":[],"failed":[7]}`, ExitRefused},
		{"restart none failed", []string{"session", "restart", "7"}, "/api/sessions/restart", `{"done":[7],"queued":[],"skipped":[],"failed":[]}`, ExitOK},
		{"group delete nested failed", []string{"group", "delete", "3", "-sessions", "remove"}, "/api/groups/3", `{"sessions":{"done":[],"skipped":[],"failed":[7]}}`, ExitRefused},
		{"group delete nested none failed", []string{"group", "delete", "3"}, "/api/groups/3", `{"sessions":{"done":[7],"skipped":[],"failed":[]}}`, ExitOK},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			d := newFakeDaemon(t)
			method := http.MethodPost
			if tc.args[0] == "group" {
				method = http.MethodDelete
			}
			d.reply(method, tc.path, 200, tc.reply)
			res := runCLI(t, d.dataDir, "", tc.args...)
			assert.Equal(t, tc.code, res.code)
			assert.Equal(t, tc.reply, res.stdout, "the outcome is printed whatever the exit code")
		})
	}
}

func TestNoCommandOutputHoldsEitherToken(t *testing.T) {
	invocations := [][]string{
		{"status"}, {"state"}, {"session", "list"}, {"group", "list"}, {"prefs"}, {"usage"},
		{"session", "end", "7", "9"}, {"terminal", "new", "7", "-name", "x"},
	}
	for _, status := range []int{200, 400, 401, 404, 409} {
		for _, args := range invocations {
			for _, asJSON := range []bool{false, true} {
				d := newFakeDaemon(t)
				d.deflt = canned{status: status, body: `{"error":{"code":"c","message":"refused"}}`}
				if status == 200 {
					d.deflt = canned{status: 200, body: `{"id":1,"n":1,"version":"v","sessions":[],"failed":[]}`}
				}
				full := args
				if asJSON {
					full = append(append([]string(nil), args...), "-json")
				}
				res := runCLI(t, d.dataDir, "", full...)
				for _, tok := range []string{testUIToken, testIngestToken} {
					assert.NotContains(t, res.stdout, tok, "%v status %d", full, status)
					assert.NotContains(t, res.stderr, tok, "%v status %d", full, status)
				}
			}
		}
	}
	t.Run("unreachable and missing tokens", func(t *testing.T) {
		ts := httptest.NewServer(http.NotFoundHandler())
		dir := writeTokens(t, ts.URL)
		ts.Close()
		for _, d := range []string{dir, t.TempDir()} {
			res := runCLI(t, d, "", "state", "-json")
			for _, tok := range []string{testUIToken, testIngestToken} {
				assert.NotContains(t, res.stdout+res.stderr, tok)
			}
		}
	})
}

func TestExitErrorKeepsItsCause(t *testing.T) {
	t.Run("missing tokens file", func(t *testing.T) {
		_, err := locate(t.TempDir())
		require.Error(t, err)
		require.ErrorIs(t, err, fs.ErrNotExist)
		var ee *exitError
		require.ErrorAs(t, err, &ee)
		assert.Equal(t, ExitUnreachable, ee.code)
		assert.Contains(t, err.Error(), "has not run")
		assert.Contains(t, err.Error(), "no such file")
	})
	t.Run("unreadable tokens file is not reported as never run", func(t *testing.T) {
		dir := t.TempDir()
		path := filepath.Join(dir, clientauth.TokensFileName)
		require.NoError(t, os.WriteFile(path, []byte(`{}`), 0o600))
		require.NoError(t, os.Chmod(path, 0))
		t.Cleanup(func() { _ = os.Chmod(path, 0o600) })
		if f, err := os.Open(path); err == nil {
			_ = f.Close()
			t.Skip("file readable despite mode 0 (running as root)")
		}
		_, err := locate(dir)
		require.ErrorIs(t, err, fs.ErrPermission)
		require.NotErrorIs(t, err, fs.ErrNotExist)
		res := runCLI(t, dir, "", "state")
		assert.Equal(t, ExitUnreachable, res.code)
		assert.Contains(t, res.stderr, "permission denied")
		assert.Contains(t, res.stderr, "cannot read "+clientauth.TokensFileName+" in "+dir)
		assert.NotContains(t, res.stderr, "has not run")
		assert.NotContains(t, err.Error(), "has not run")
	})
	t.Run("malformed tokens file carries the JSON error", func(t *testing.T) {
		dir := t.TempDir()
		require.NoError(t, os.WriteFile(filepath.Join(dir, clientauth.TokensFileName), []byte("nope"), 0o600))
		_, err := locate(dir)
		var syn *json.SyntaxError
		require.ErrorAs(t, err, &syn)
		assert.NotContains(t, err.Error(), "has not run")
		res := runCLI(t, dir, "", "state")
		assert.Equal(t, ExitUnreachable, res.code)
		assert.Contains(t, res.stderr, "not a Muster tokens file")
		assert.Contains(t, res.stderr, "invalid character")
	})
	t.Run("tokens file without uiToken says so", func(t *testing.T) {
		dir := t.TempDir()
		require.NoError(t, os.WriteFile(filepath.Join(dir, clientauth.TokensFileName), []byte(`{"ingestToken":"x"}`), 0o600))
		res := runCLI(t, dir, "", "state")
		assert.Equal(t, ExitUnreachable, res.code)
		assert.Contains(t, res.stderr, "is not a Muster tokens file: no uiToken")
	})
	t.Run("constructors keep code and wrapped cause", func(t *testing.T) {
		cause := errors.New("root cause")
		for name, tc := range map[string]struct {
			err  error
			code int
		}{
			"usage":       {usagef("bad: %w", cause), ExitUsage},
			"refused":     {refusedf("no: %w", cause), ExitRefused},
			"unreachable": {unreachablef("down: %w", cause), ExitUnreachable},
		} {
			require.ErrorIs(t, tc.err, cause, name)
			var sb strings.Builder
			assert.Equal(t, tc.code, exitCodeFor(tc.err, &sb), name)
			assert.Contains(t, sb.String(), "root cause", name)
		}
	})
	t.Run("a bare exitError prints nothing", func(t *testing.T) {
		var sb strings.Builder
		assert.Equal(t, ExitRefused, exitCodeFor(&exitError{code: ExitRefused}, &sb))
		assert.Empty(t, sb.String())
	})
}

func TestNoTokenInNonEnvelopeAnswers(t *testing.T) {
	for name, body := range map[string]string{
		"html":          "<html>404 page not found</html>",
		"echoes tokens": "404 " + testUIToken + " " + testIngestToken,
		"json no error": `{"hello":1}`,
		"empty message": `{"error":{"code":"x","message":""}}`,
	} {
		for _, args := range [][]string{{"state"}, {"session", "resume", "7"}} {
			for _, asJSON := range []bool{false, true} {
				d := newFakeDaemon(t)
				d.deflt = canned{status: 404, body: body}
				full := args
				if asJSON {
					full = append(append([]string(nil), args...), "-json")
				}
				res := runCLI(t, d.dataDir, "", full...)
				assert.Equal(t, ExitRefused, res.code, name)
				assert.Contains(t, res.stderr, "different version", name)
				for _, tok := range []string{testUIToken, testIngestToken} {
					assert.NotContains(t, res.stdout+res.stderr, tok, "%s %v", name, full)
				}
			}
		}
	}
}

func TestNoTokenInMalformedTokensFiles(t *testing.T) {
	for name, body := range map[string]string{
		"url carries the token, no host": `{"dashboardUrl":"/auth?token=` + testUIToken + `","uiToken":"` + testUIToken + `","ingestToken":"` + testIngestToken + `"}`,
		"url without scheme":             `{"dashboardUrl":"127.0.0.1/auth?token=` + testUIToken + `","uiToken":"` + testUIToken + `"}`,
		"unparseable url":                `{"dashboardUrl":"http://[bad/auth?token=` + testUIToken + `","uiToken":"` + testUIToken + `","ingestToken":"` + testIngestToken + `"}`,
		"no uiToken":                     `{"dashboardUrl":"http://127.0.0.1:1/auth?token=` + testUIToken + `","ingestToken":"` + testIngestToken + `"}`,
		"not json holding both":          testUIToken + " " + testIngestToken,
		"truncated json":                 `{"dashboardUrl":"http://127.0.0.1:1/auth?token=` + testUIToken + `","ingestToken":"` + testIngestToken,
	} {
		for _, asJSON := range []bool{false, true} {
			dir := t.TempDir()
			require.NoError(t, os.WriteFile(filepath.Join(dir, clientauth.TokensFileName), []byte(body), 0o600))
			args := []string{"state"}
			if asJSON {
				args = append(args, "-json")
			}
			res := runCLI(t, dir, "", args...)
			assert.Equal(t, ExitUnreachable, res.code, name)
			for _, tok := range []string{testUIToken, testIngestToken} {
				assert.NotContains(t, res.stdout+res.stderr, tok, name)
			}
		}
	}
}
