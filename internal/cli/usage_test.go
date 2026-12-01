package cli

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestUsageErrorsExit2WithOneLineAndNoRequest(t *testing.T) {
	cases := []struct {
		name string
		args []string
	}{
		{"no command", nil},
		{"unknown word", []string{"frobnicate"}},
		{"unknown subcommand", []string{"session", "frobnicate"}},
		{"non numeric session id", []string{"session", "end", "abc"}},
		{"negative id", []string{"session", "resume", "-1"}},
		{"non numeric group id", []string{"group", "rename", "x", "N"}},
		{"on off wrong", []string{"session", "pin", "7", "yes"}},
		{"missing argument", []string{"session", "resume"}},
		{"surplus argument", []string{"session", "resume", "7", "8"}},
		{"launch without model", []string{"session", "launch", "/d", "-mode", "plan"}},
		{"launch without mode", []string{"session", "launch", "/d", "-model", "opus"}},
		{"order without pinned", []string{"session", "order", "7"}},
		{"issue file without title", []string{"issue", "file", "abc"}},
		{"clear with text", []string{"session", "note", "7", "x", "-clear"}},
		{"terminal clear with name", []string{"terminal", "name", "7", "1", "x", "-clear"}},
		{"terminal name missing", []string{"terminal", "name", "7", "1"}},
		{"prefs not key value", []string{"prefs", "set", "novalue"}},
		{"flag without value", []string{"session", "launch", "/d", "-model"}},
		{"file and argument", []string{"session", "note", "7", "x", "-file", "/nonexistent"}},
		{"diff comment without json", []string{"diff", "comment", "7", "c1"}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			d := newFakeDaemon(t)
			res := runCLI(t, d.dataDir, "", tc.args...)
			assert.Equal(t, ExitUsage, res.code, "stderr: %s", res.stderr)
			assert.Empty(t, res.stdout)
			assert.Regexp(t, `^musterd: [^\n]+\n$`, res.stderr)
			assert.Empty(t, d.requests(), "a usage error sends nothing")
		})
	}
}

func TestClientValidatesNothingTheDaemonValidates(t *testing.T) {
	d := newFakeDaemon(t)
	res := runCLI(t, d.dataDir, "", "session", "launch", "/d", "-model", "not-a-model", "-mode", "madeUp", "-effort", "bogus", "-title", "")
	require.Equal(t, 0, res.code, res.stderr)
	reqs := d.requests()
	require.Len(t, reqs, 1)
	assert.JSONEq(t, `{"directory":"/d","model":"not-a-model","permissionMode":"madeUp","effort":"bogus","title":""}`, reqs[0].Body)

	d2 := newFakeDaemon(t)
	require.Equal(t, 0, runCLI(t, d2.dataDir, "", "group", "delete", "3", "-sessions", "whatever").code)
	assert.JSONEq(t, `{"sessions":"whatever"}`, d2.requests()[0].Body)

	d3 := newFakeDaemon(t)
	require.Equal(t, 0, runCLI(t, d3.dataDir, "", "diff", "show", "7", "-scope", "elsewhere").code)
	assert.Equal(t, "scope=elsewhere", d3.requests()[0].Query)
}

func TestUnknownSessionIDForTitleAndNoteIsRefused(t *testing.T) {
	for _, word := range []string{"title", "note"} {
		d := newFakeDaemon(t)
		d.reply("GET", "/api/state", 200, stateReply)
		res := runCLI(t, d.dataDir, "", "session", word, "99")
		assert.Equal(t, ExitRefused, res.code)
		assert.Equal(t, "unknown session id\n", res.stderr)
	}
}

func TestRelativeLaunchDirectoryIsSentAbsolute(t *testing.T) {
	want, err := filepath.Abs("some/rel")
	require.NoError(t, err)
	d := newFakeDaemon(t)
	d.reply("POST", "/api/sessions", 200, `{"id":1}`)
	require.Equal(t, 0, runCLI(t, d.dataDir, "", "session", "launch", "some/rel", "-model", "m", "-mode", "plan").code)
	assert.JSONEq(t, `{"directory":`+quote(want)+`,"model":"m","permissionMode":"plan"}`, d.requests()[0].Body)

	d2 := newFakeDaemon(t)
	d2.reply("POST", "/api/sessions", 200, `{"id":1}`)
	require.Equal(t, 0, runCLI(t, d2.dataDir, "", "session", "launch", "/already/abs", "-resume", "c1").code)
	assert.JSONEq(t, `{"directory":"/already/abs","resumeSessionId":"c1"}`, d2.requests()[0].Body)
}

func TestTextSources(t *testing.T) {
	const tricky = "- starts with a dash\nsecond line\n\ttabbed\n"
	file := filepath.Join(t.TempDir(), "note.txt")
	require.NoError(t, os.WriteFile(file, []byte(tricky), 0o600))

	for _, field := range []string{"note", "title"} {
		cases := []struct {
			name  string
			args  []string
			stdin string
		}{
			{"argument", []string{"session", field, "7", tricky}, ""},
			{"file", []string{"session", field, "7", "-file", file}, ""},
			{"stdin", []string{"session", field, "7", "-"}, tricky},
		}
		for _, tc := range cases {
			t.Run(field+" "+tc.name, func(t *testing.T) {
				d := newFakeDaemon(t)
				res := runCLI(t, d.dataDir, tc.stdin, tc.args...)
				require.Equal(t, 0, res.code, res.stderr)
				reqs := d.requests()
				require.Len(t, reqs, 1)
				assert.Equal(t, "PUT", reqs[0].Method)
				assert.JSONEq(t, `{`+quote(field)+`:`+quote(tricky)+`}`, reqs[0].Body)
			})
		}
	}

	t.Run("diff comment json from file and stdin is byte for byte", func(t *testing.T) {
		body := "{\"body\":\"a\\nb\",\n \"line\": 3}\n"
		sent := body
		jf := filepath.Join(t.TempDir(), "c.json")
		require.NoError(t, os.WriteFile(jf, []byte(body), 0o600))
		for name, args := range map[string][]string{"file": {"-file", jf}, "stdin": {"-"}} {
			d := newFakeDaemon(t)
			stdin := ""
			if name == "stdin" {
				stdin = body
			}
			res := runCLI(t, d.dataDir, stdin, append([]string{"diff", "comment", "7", "c1"}, args...)...)
			require.Equal(t, 0, res.code, res.stderr)
			assert.Equal(t, sent, d.requests()[0].Body, name)
		}
	})

	t.Run("issue note from stdin and note-file", func(t *testing.T) {
		d := newFakeDaemon(t)
		d.reply("POST", "/api/issues", 200, `{"url":"u"}`)
		require.Equal(t, 0, runCLI(t, d.dataDir, tricky, "issue", "file", "cap", "-title", "T", "-note", "-").code)
		assert.JSONEq(t, `{"captureId":"cap","title":"T","note":`+quote(tricky)+`}`, d.requests()[0].Body)

		d2 := newFakeDaemon(t)
		d2.reply("POST", "/api/issues", 200, `{"url":"u"}`)
		require.Equal(t, 0, runCLI(t, d2.dataDir, "", "issue", "file", "cap", "-title", "T", "-note-file", file).code)
		assert.JSONEq(t, `{"captureId":"cap","title":"T","note":`+quote(tricky)+`}`, d2.requests()[0].Body)
	})
}

func TestTerminalNewWithRefusedName(t *testing.T) {
	d := newFakeDaemon(t)
	d.reply("POST", "/api/sessions/7/shells", 201, `{"n":3}`)
	d.reply("PUT", "/api/sessions/7/shells/3/name", 400, `{"error":{"code":"invalid_request","message":"name too long"}}`)
	res := runCLI(t, d.dataDir, "", "terminal", "new", "7", "-name", "toolong")
	assert.Equal(t, ExitRefused, res.code)
	assert.Equal(t, "3\n", res.stdout)
	assert.Equal(t, "name too long\n", res.stderr)
	reqs := d.requests()
	require.Len(t, reqs, 2)
	assert.Equal(t, "/api/sessions/7/shells", reqs[0].Path)
	assert.Equal(t, "/api/sessions/7/shells/3/name", reqs[1].Path)
}

func TestSpawnRefusedSendsNoNameRequest(t *testing.T) {
	d := newFakeDaemon(t)
	d.reply("POST", "/api/sessions/7/shells", 409, `{"error":{"code":"x","message":"session not live"}}`)
	res := runCLI(t, d.dataDir, "", "terminal", "new", "7", "-name", "n")
	assert.Equal(t, ExitRefused, res.code)
	assert.Empty(t, res.stdout)
	assert.Len(t, d.requests(), 1)
}

func TestParseArgs(t *testing.T) {
	defs := append([]flagDef{
		{name: "model", kind: kindString},
		{name: "add", kind: kindList},
	}, commonFlags...)
	cases := []struct {
		name    string
		args    []string
		pos     []string
		vals    map[string][]string
		help    bool
		wantErr bool
	}{
		{name: "flags after positionals", args: []string{"7", "-model", "m"}, pos: []string{"7"}, vals: map[string][]string{"model": {"m"}}},
		{name: "double dash and equals", args: []string{"--model=x", "7"}, pos: []string{"7"}, vals: map[string][]string{"model": {"x"}}},
		{name: "unknown dash token is positional", args: []string{"-text", "-1"}, pos: []string{"-text", "-1"}, vals: map[string][]string{}},
		{name: "terminator ends flags", args: []string{"--", "-model", "m"}, pos: []string{"-model", "m"}, vals: map[string][]string{}},
		{name: "repeatable", args: []string{"-add", "a", "-add", "b"}, vals: map[string][]string{"add": {"a", "b"}}},
		{name: "bool flag takes no value", args: []string{"-json", "7"}, pos: []string{"7"}, vals: map[string][]string{"json": {"true"}}},
		{name: "help anywhere", args: []string{"7", "-h"}, pos: []string{"7"}, vals: map[string][]string{}, help: true},
		{name: "value flag last", args: []string{"-model"}, wantErr: true},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			p, err := parseArgs(tc.args, defs)
			if tc.wantErr {
				require.Error(t, err)
				return
			}
			require.NoError(t, err)
			assert.Equal(t, tc.pos, p.pos)
			assert.Equal(t, tc.vals, p.vals)
			assert.Equal(t, tc.help, p.help)
		})
	}
}

func TestIsCommandWord(t *testing.T) {
	assert.True(t, IsCommandWord("state"))
	assert.True(t, IsCommandWord("foo"))
	assert.False(t, IsCommandWord(""))
	assert.False(t, IsCommandWord("-port"))
	assert.False(t, IsCommandWord("--version"))
}
