package cli

import (
	"bytes"
	"context"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/clientauth"
)

const sessionEnv = "MUSTER_SESSION"

func runWithVersion(t *testing.T, version string, args ...string) result {
	t.Helper()
	var out, errb bytes.Buffer
	code := Run(context.Background(), args, Streams{In: strings.NewReader(""), Out: &out, Err: &errb, Version: version})
	return result{code: code, stdout: out.String(), stderr: errb.String()}
}

func TestDataDirResolution(t *testing.T) {
	t.Run("MUSTER_DATA_DIR is used when no flag is given", func(t *testing.T) {
		d := newFakeDaemon(t)
		t.Setenv(clientauth.DataDirEnvVar, d.dataDir)
		res := runBare(t, "", "session", "list")
		assert.Equal(t, ExitOK, res.code, res.stderr)
		assert.Len(t, d.requests(), 1)
	})
	t.Run("-data-dir wins over MUSTER_DATA_DIR", func(t *testing.T) {
		d := newFakeDaemon(t)
		t.Setenv(clientauth.DataDirEnvVar, t.TempDir())
		res := runBare(t, "", "session", "list", "-data-dir", d.dataDir)
		assert.Equal(t, ExitOK, res.code, res.stderr)
		assert.Len(t, d.requests(), 1)
	})
	t.Run("neither set uses the default under the home directory", func(t *testing.T) {
		d := newFakeDaemon(t)
		home := t.TempDir()
		def := filepath.Join(home, "Library", "Application Support", "Muster")
		require.NoError(t, os.MkdirAll(def, 0o700))
		b, err := os.ReadFile(filepath.Join(d.dataDir, clientauth.TokensFileName))
		require.NoError(t, err)
		require.NoError(t, os.WriteFile(filepath.Join(def, clientauth.TokensFileName), b, 0o600))
		t.Setenv("HOME", home)
		t.Setenv(clientauth.DataDirEnvVar, "")
		res := runBare(t, "", "session", "list")
		assert.Equal(t, ExitOK, res.code, res.stderr)
		assert.Len(t, d.requests(), 1)
	})
}

func TestThisResolvesToTheSessionEnv(t *testing.T) {
	rows := []struct {
		name string
		args []string
		want []wantReq
	}{
		{"single id", []string{"session", "resume", "this"}, []wantReq{{method: "POST", path: "/api/sessions/7/resume"}}},
		{"id list batch", []string{"session", "end", "this", "9"}, []wantReq{{method: "POST", path: "/api/sessions/end", body: `{"ids":[7,9]}`}}},
		{"group move ids", []string{"session", "group", "3", "this"}, []wantReq{{method: "PUT", path: "/api/sessions/group", body: `{"ids":[7],"groupId":3}`}}},
		{"order ids", []string{"session", "order", "9", "this", "-pinned", "0"}, []wantReq{{method: "PUT", path: "/api/sessions/order", body: `{"ids":[9,7],"pinnedCount":0}`}}},
		{"restart ids", []string{"session", "restart", "this"}, []wantReq{{method: "POST", path: "/api/sessions/restart", body: `{"ids":[7]}`}}},
		{"unread", []string{"session", "unread", "this", "off"}, []wantReq{{method: "PUT", path: "/api/sessions/7/unread", body: `{"unread":false}`}}},
		{"note text this is literal text", []string{"session", "note", "7", "this"}, []wantReq{{method: "PUT", path: "/api/sessions/7/note", body: `{"note":"this"}`}}},
	}
	for _, tc := range rows {
		t.Run(tc.name, func(t *testing.T) {
			t.Setenv(sessionEnv, "7")
			d := newFakeDaemon(t)
			res := runCLI(t, d.dataDir, "", tc.args...)
			assert.Equal(t, ExitOK, res.code, res.stderr)
			assertRequests(t, d, tc.want)
		})
	}
}

func TestThisOutsideASessionIsAUsageError(t *testing.T) {
	for name, env := range map[string]string{"unset": "", "not a number": "abc"} {
		t.Run(name, func(t *testing.T) {
			t.Setenv(sessionEnv, env)
			d := newFakeDaemon(t)
			res := runCLI(t, d.dataDir, "", "session", "resume", "this")
			assert.Equal(t, ExitUsage, res.code)
			assert.Empty(t, d.requests(), "nothing is sent")
			if env == "" {
				assert.Contains(t, res.stderr, "not running inside")
			}
		})
	}
	t.Run("batch with this among numbers", func(t *testing.T) {
		t.Setenv(sessionEnv, "")
		d := newFakeDaemon(t)
		res := runCLI(t, d.dataDir, "", "session", "end", "7", "this")
		assert.Equal(t, ExitUsage, res.code)
		assert.Empty(t, d.requests())
	})
}

func TestUnreadNotIdleIsRefusedAndOffStillClears(t *testing.T) {
	t.Run("on is exit 1 with the daemon's message", func(t *testing.T) {
		d := newFakeDaemon(t)
		d.reply("PUT", "/api/sessions/7/unread", http.StatusConflict, `{"error":{"code":"not_idle","message":"only an idle session can be marked unread"}}`)
		res := runCLI(t, d.dataDir, "", "session", "unread", "7", "on")
		assert.Equal(t, ExitRefused, res.code)
		assert.Equal(t, "only an idle session can be marked unread\n", res.stderr)
	})
	t.Run("off exits 0", func(t *testing.T) {
		d := newFakeDaemon(t)
		d.reply("PUT", "/api/sessions/7/unread", http.StatusNoContent, ``)
		res := runCLI(t, d.dataDir, "", "session", "unread", "7", "off")
		assert.Equal(t, ExitOK, res.code, res.stderr)
		assertRequests(t, d, []wantReq{{method: "PUT", path: "/api/sessions/7/unread", body: `{"unread":false}`}})
	})
}

func TestHelpShowsDiffShapes(t *testing.T) {
	t.Run("comment", func(t *testing.T) {
		res := runBare(t, "", "help", "diff", "comment")
		require.Equal(t, ExitOK, res.code, res.stderr)
		for _, want := range []string{"path", "start", "end", "quote", "body", "resolved", `"side"`, `"line"`, "Example:", "musterd diff comment 12 c-fix1 '{"} {
			assert.Contains(t, res.stdout, want)
		}
	})
	t.Run("tick", func(t *testing.T) {
		res := runBare(t, "", "help", "diff", "tick")
		require.Equal(t, ExitOK, res.code, res.stderr)
		assert.Contains(t, res.stdout, "A tick key marks one change of the diff as reviewed")
		assert.Contains(t, res.stdout, "Example:")
		assert.Contains(t, res.stdout, "musterd diff tick 12 -add")
	})
	t.Run("a command without details prints none", func(t *testing.T) {
		res := runBare(t, "", "help", "diff", "uncomment")
		assert.NotContains(t, res.stdout, "Example:")
	})
}

func TestVersionNeedsNoDaemon(t *testing.T) {
	t.Setenv(clientauth.DataDirEnvVar, t.TempDir())
	res := runWithVersion(t, "1.2.3", "version")
	assert.Equal(t, ExitOK, res.code, res.stderr)
	assert.Equal(t, "musterd 1.2.3\n", res.stdout)
}

func TestNoteAppend(t *testing.T) {
	state := func(note string) string { return `{"sessions":[{"id":7,"note":` + note + `}]}` }
	rows := []struct {
		name  string
		note  string
		args  []string
		stdin string
		body  string
	}{
		{"after a note ending without newline adds a blank line", `"old"`, []string{"-append", "new"}, "", `{"note":"old\n\nnew"}`},
		{"after a note ending in one newline adds one", `"old\n"`, []string{"-append", "new"}, "", `{"note":"old\n\nnew"}`},
		{"after a note ending in a blank line adds none", `"old\n\n"`, []string{"-append", "new"}, "", `{"note":"old\n\nnew"}`},
		{"no note sets the text alone", `null`, []string{"-append", "new"}, "", `{"note":"new"}`},
		{"empty note sets the text alone", `""`, []string{"-append", "new"}, "", `{"note":"new"}`},
		{"whitespace-only note sets the text alone", `"  \n"`, []string{"-append", "new"}, "", `{"note":"new"}`},
		{"text from standard input", `"old"`, []string{"-append", "-"}, "piped", `{"note":"old\n\npiped"}`},
	}
	for _, tc := range rows {
		t.Run(tc.name, func(t *testing.T) {
			d := newFakeDaemon(t)
			d.reply("GET", "/api/state", 200, state(tc.note))
			res := runCLI(t, d.dataDir, tc.stdin, append([]string{"session", "note", "7"}, tc.args...)...)
			assert.Equal(t, ExitOK, res.code, res.stderr)
			assertRequests(t, d, []wantReq{{method: "GET", path: "/api/state"}, {method: "PUT", path: "/api/sessions/7/note", body: tc.body}})
		})
	}
	t.Run("cannot combine with a text or -clear", func(t *testing.T) {
		for _, args := range [][]string{{"x", "-append", "y"}, {"-clear", "-append", "y"}} {
			d := newFakeDaemon(t)
			res := runCLI(t, d.dataDir, "", append([]string{"session", "note", "7"}, args...)...)
			assert.Equal(t, ExitUsage, res.code)
			assert.Empty(t, d.requests())
		}
	})
}

func TestSessionLaunchPlugin(t *testing.T) {
	rows := []row{
		{name: "new form", args: []string{"session", "launch", "/d", "-model", "opus", "-mode", "plan", "-plugin"},
			replies: map[string]string{"POST /api/sessions": `{"id":12}`},
			want:    []wantReq{{method: "POST", path: "/api/sessions", body: `{"directory":"/d","model":"opus","permissionMode":"plan","plugin":true}`}}, out: "12\n"},
		{name: "resume form", args: []string{"session", "launch", "/d", "-model", "opus", "-mode", "plan", "-resume", "abc-123", "-plugin"},
			replies: map[string]string{"POST /api/sessions": `{"id":13}`},
			want:    []wantReq{{method: "POST", path: "/api/sessions", body: `{"directory":"/d","model":"opus","permissionMode":"plan","resumeSessionId":"abc-123","plugin":true}`}}, out: "13\n"},
		{name: "absent when the flag is not given", args: []string{"session", "launch", "/d", "-model", "opus", "-mode", "plan"},
			replies: map[string]string{"POST /api/sessions": `{"id":14}`},
			want:    []wantReq{{method: "POST", path: "/api/sessions", body: `{"directory":"/d","model":"opus","permissionMode":"plan"}`}}, out: "14\n"},
	}
	for _, tc := range rows {
		t.Run(tc.name, func(t *testing.T) {
			d, res := runRow(t, tc)
			assert.Equal(t, 0, res.code, res.stderr)
			assert.Equal(t, tc.out, res.stdout)
			assertRequests(t, d, tc.want)
		})
	}
}
