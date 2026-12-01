package cli

import (
	"net/url"
	"path/filepath"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type wantReq struct {
	method string
	path   string
	query  string
	body   string
	raw    bool
}

type row struct {
	name    string
	args    []string
	stdin   string
	replies map[string]string
	want    []wantReq
	out     string
	code    int
}

const stateReply = `{
  "sessions": [
    {"id": 7, "state": "working", "title": "fix login", "directory": "/work/a", "note": "line1\nline2"},
    {"id": 9, "state": "idle", "title": null, "directory": "/work/b", "note": null}
  ],
  "usage": {"fiveHour": {"pct": 12}},
  "prefs": {"theme": "dark"},
  "terminals": {"7": [{"n": 1, "name": "shell 1", "busy": false}, {"n": 2, "name": "", "busy": true}]},
  "groups": [{"id": 3, "name": "Alpha", "pos": 0}, {"id": 4, "name": "Beta", "pos": 2}],
  "ungrouped": {"pos": 1, "collapsed": false}
}`

const readerReply = `{
  "directory": "/work/a",
  "plan": {"path": "/plans/x/plan.md", "exists": true},
  "files": [{"path": "README.md"}, {"path": "docs/a.md"}],
  "scratch": {"dir": "/scratch", "files": [{"path": "n.md"}]}
}`

func TestCommandTable(t *testing.T) {
	abs, err := filepath.Abs("rel/dir")
	require.NoError(t, err)

	rows := []row{
		{name: "status", args: []string{"status"}, replies: map[string]string{"GET /healthz": `{"status":"ok","version":"1.2.3"}`},
			want: []wantReq{{method: "GET", path: "/healthz"}}, out: "musterd 1.2.3 at HOST\n"},
		{name: "state", args: []string{"state"}, replies: map[string]string{"GET /api/state": stateReply},
			want: []wantReq{{method: "GET", path: "/api/state"}}, out: stateReply},
		{name: "session list", args: []string{"session", "list"}, replies: map[string]string{"GET /api/state": stateReply},
			want: []wantReq{{method: "GET", path: "/api/state"}}, out: "7\tworking\tfix login\t/work/a\n9\tidle\t\t/work/b\n"},
		{name: "session launch", args: []string{"session", "launch", "/d", "-model", "opus", "-mode", "plan", "-title", "T", "-effort", "high", "-group", "3"},
			replies: map[string]string{"POST /api/sessions": `{"id":12}`},
			want:    []wantReq{{method: "POST", path: "/api/sessions", body: `{"directory":"/d","model":"opus","permissionMode":"plan","title":"T","effort":"high","groupId":3}`}},
			out:     "12\n"},
		{name: "session launch new group and bypass sent as typed", args: []string{"session", "launch", "/d", "-model", "opus", "-mode", "bypassPermissions", "-new-group", "G"},
			replies: map[string]string{"POST /api/sessions": `{"id":12}`},
			want:    []wantReq{{method: "POST", path: "/api/sessions", body: `{"directory":"/d","model":"opus","permissionMode":"bypassPermissions","newGroup":"G"}`}},
			out:     "12\n"},
		{name: "session launch resume", args: []string{"session", "launch", "/d", "-resume", "abc-123", "-group", "3"},
			replies: map[string]string{"POST /api/sessions": `{"id":13}`},
			want:    []wantReq{{method: "POST", path: "/api/sessions", body: `{"directory":"/d","resumeSessionId":"abc-123","groupId":3}`}},
			out:     "13\n"},
		{name: "session resume", args: []string{"session", "resume", "7"}, want: []wantReq{{method: "POST", path: "/api/sessions/7/resume"}}},
		{name: "session end one", args: []string{"session", "end", "7"}, want: []wantReq{{method: "POST", path: "/api/sessions/7/end"}}},
		{name: "session end many", args: []string{"session", "end", "7", "9"},
			replies: map[string]string{"POST /api/sessions/end": `{"done":[7,9],"skipped":[],"failed":[]}`},
			want:    []wantReq{{method: "POST", path: "/api/sessions/end", body: `{"ids":[7,9]}`}}, out: `{"done":[7,9],"skipped":[],"failed":[]}`},
		{name: "session remove one", args: []string{"session", "remove", "7"}, want: []wantReq{{method: "DELETE", path: "/api/sessions/7"}}},
		{name: "session remove many", args: []string{"session", "remove", "7", "9"},
			replies: map[string]string{"POST /api/sessions/remove": `{"done":[7,9],"skipped":[],"failed":[]}`},
			want:    []wantReq{{method: "POST", path: "/api/sessions/remove", body: `{"ids":[7,9]}`}}, out: `{"done":[7,9],"skipped":[],"failed":[]}`},
		{name: "session restart", args: []string{"session", "restart", "7"},
			replies: map[string]string{"POST /api/sessions/restart": `{"done":[7],"queued":[],"skipped":[],"failed":[]}`},
			want:    []wantReq{{method: "POST", path: "/api/sessions/restart", body: `{"ids":[7]}`}}, out: `{"done":[7],"queued":[],"skipped":[],"failed":[]}`},
		{name: "session title show", args: []string{"session", "title", "7"}, replies: map[string]string{"GET /api/state": stateReply},
			want: []wantReq{{method: "GET", path: "/api/state"}}, out: "fix login\n"},
		{name: "session title set", args: []string{"session", "title", "7", "new"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/7/title", body: `{"title":"new"}`}}},
		{name: "session title clear", args: []string{"session", "title", "7", "-clear"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/7/title", body: `{"title":null}`}}},
		{name: "session note show", args: []string{"session", "note", "7"}, replies: map[string]string{"GET /api/state": stateReply},
			want: []wantReq{{method: "GET", path: "/api/state"}}, out: "line1\nline2"},
		{name: "session note set", args: []string{"session", "note", "7", "hello"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/7/note", body: `{"note":"hello"}`}}},
		{name: "session note clear", args: []string{"session", "note", "7", "-clear"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/7/note", body: `{"note":null}`}}},
		{name: "session pin on", args: []string{"session", "pin", "7", "on"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/7/pin", body: `{"pinned":true}`}}},
		{name: "session pin off", args: []string{"session", "pin", "7", "off"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/7/pin", body: `{"pinned":false}`}}},
		{name: "session unread on", args: []string{"session", "unread", "7", "on"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/7/unread", body: `{"unread":true}`}}},
		{name: "session group to group", args: []string{"session", "group", "3", "7", "9"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/group", body: `{"ids":[7,9],"groupId":3}`}}},
		{name: "session group none", args: []string{"session", "group", "none", "7"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/group", body: `{"ids":[7],"groupId":null}`}}},
		{name: "session order", args: []string{"session", "order", "9", "7", "-pinned", "1"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/order", body: `{"ids":[9,7],"pinnedCount":1}`}}},
		{name: "session order group none", args: []string{"session", "order", "9", "-pinned", "0", "-group", "none"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/order", body: `{"ids":[9],"pinnedCount":0,"groupId":null}`}}},
		{name: "session pane", args: []string{"session", "pane", "7"}, replies: map[string]string{"GET /api/sessions/7/pane": `{"text":"screen\nrows"}`},
			want: []wantReq{{method: "GET", path: "/api/sessions/7/pane"}}, out: "screen\nrows"},
		{name: "session dismiss-effort-warning", args: []string{"session", "dismiss-effort-warning", "7"},
			want: []wantReq{{method: "DELETE", path: "/api/sessions/7/effort-warning"}}},
		{name: "past", args: []string{"past", "rel/dir"},
			replies: map[string]string{"GET /api/past-sessions": `{"sessions":[{"claudeSessionId":"c1","lastActiveAt":"2026-09-27T09:12:00Z","title":"t one"},{"claudeSessionId":"c2","lastActiveAt":"2026-09-26T09:12:00Z","title":null}]}`},
			want:    []wantReq{{method: "GET", path: "/api/past-sessions", query: "directory=" + url.QueryEscape(abs)}},
			out:     "c1\t2026-09-27T09:12:00Z\tt one\nc2\t2026-09-26T09:12:00Z\t\n"},
		{name: "group list", args: []string{"group", "list"}, replies: map[string]string{"GET /api/state": stateReply},
			want: []wantReq{{method: "GET", path: "/api/state"}}, out: "3\tAlpha\n0\tUngrouped\n4\tBeta\n"},
		{name: "group create", args: []string{"group", "create", "Gamma"}, replies: map[string]string{"POST /api/groups": `{"id":5}`},
			want: []wantReq{{method: "POST", path: "/api/groups", body: `{"name":"Gamma"}`}}, out: "5\n"},
		{name: "group create with sessions", args: []string{"group", "create", "Gamma", "7", "9"}, replies: map[string]string{"POST /api/groups": `{"id":5}`},
			want: []wantReq{{method: "POST", path: "/api/groups", body: `{"name":"Gamma","sessionIds":[7,9]}`}}, out: "5\n"},
		{name: "group rename", args: []string{"group", "rename", "3", "New"},
			want: []wantReq{{method: "PUT", path: "/api/groups/3", body: `{"name":"New"}`}}},
		{name: "group collapse one", args: []string{"group", "collapse", "3", "on"},
			want: []wantReq{{method: "PUT", path: "/api/groups/3", body: `{"collapsed":true}`}}},
		{name: "group collapse all", args: []string{"group", "collapse", "all", "off"},
			want: []wantReq{{method: "PUT", path: "/api/groups/collapsed", body: `{"collapsed":false}`}}},
		{name: "group order", args: []string{"group", "order", "4", "0", "3"},
			want: []wantReq{{method: "PUT", path: "/api/groups/order", body: `{"order":[4,0,3]}`}}},
		{name: "group delete", args: []string{"group", "delete", "3"},
			replies: map[string]string{"DELETE /api/groups/3": `{"sessions":{"done":[],"skipped":[],"failed":[]}}`},
			want:    []wantReq{{method: "DELETE", path: "/api/groups/3"}}, out: `{"sessions":{"done":[],"skipped":[],"failed":[]}}`},
		{name: "group delete move", args: []string{"group", "delete", "3", "-sessions", "move", "-to", "4"},
			replies: map[string]string{"DELETE /api/groups/3": `{"sessions":{"done":[7],"skipped":[],"failed":[]}}`},
			want:    []wantReq{{method: "DELETE", path: "/api/groups/3", body: `{"sessions":"move","to":4}`}}, out: `{"sessions":{"done":[7],"skipped":[],"failed":[]}}`},
		{name: "terminal list", args: []string{"terminal", "list", "7"}, replies: map[string]string{"GET /api/state": stateReply},
			want: []wantReq{{method: "GET", path: "/api/state"}}, out: "1\tshell 1\tfalse\n2\t\ttrue\n"},
		{name: "terminal list none", args: []string{"terminal", "list", "9"}, replies: map[string]string{"GET /api/state": stateReply},
			want: []wantReq{{method: "GET", path: "/api/state"}}},
		{name: "terminal open", args: []string{"terminal", "open", "7"}, replies: map[string]string{"POST /api/sessions/7/shell": `{"n":1}`},
			want: []wantReq{{method: "POST", path: "/api/sessions/7/shell"}}, out: "1\n"},
		{name: "terminal new", args: []string{"terminal", "new", "7"}, replies: map[string]string{"POST /api/sessions/7/shells": `{"n":3}`},
			want: []wantReq{{method: "POST", path: "/api/sessions/7/shells"}}, out: "3\n"},
		{name: "terminal new named", args: []string{"terminal", "new", "7", "-name", "build"}, replies: map[string]string{"POST /api/sessions/7/shells": `{"n":3}`},
			want: []wantReq{{method: "POST", path: "/api/sessions/7/shells"}, {method: "PUT", path: "/api/sessions/7/shells/3/name", body: `{"name":"build"}`}}, out: "3\n"},
		{name: "terminal name", args: []string{"terminal", "name", "7", "2", "build"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/7/shells/2/name", body: `{"name":"build"}`}}},
		{name: "terminal name clear", args: []string{"terminal", "name", "7", "2", "-clear"},
			want: []wantReq{{method: "PUT", path: "/api/sessions/7/shells/2/name", body: `{"name":""}`}}},
		{name: "terminal end", args: []string{"terminal", "end", "7", "2"},
			want: []wantReq{{method: "DELETE", path: "/api/sessions/7/shells/2"}}},
		{name: "docs list", args: []string{"docs", "list", "7"}, replies: map[string]string{"GET /api/sessions/7/reader": readerReply},
			want: []wantReq{{method: "GET", path: "/api/sessions/7/reader"}},
			out:  "/plans/x/plan.md\n/work/a/README.md\n/work/a/docs/a.md\n/scratch/n.md\n"},
		{name: "docs read", args: []string{"docs", "read", "7", "/work/a/README.md"}, replies: map[string]string{"GET /api/sessions/7/reader/file": "# hi\nbody"},
			want: []wantReq{{method: "GET", path: "/api/sessions/7/reader/file", query: "path=%2Fwork%2Fa%2FREADME.md"}}, out: "# hi\nbody"},
		{name: "diff summary", args: []string{"diff", "summary", "7"}, replies: map[string]string{"GET /api/sessions/7/diff/summary": `{"uncommitted":{"files":1}}`},
			want: []wantReq{{method: "GET", path: "/api/sessions/7/diff/summary"}}, out: `{"uncommitted":{"files":1}}`},
		{name: "diff show", args: []string{"diff", "show", "7"}, replies: map[string]string{"GET /api/sessions/7/diff": `{"files":[]}`},
			want: []wantReq{{method: "GET", path: "/api/sessions/7/diff"}}, out: `{"files":[]}`},
		{name: "diff show scope", args: []string{"diff", "show", "7", "-scope", "branch"}, replies: map[string]string{"GET /api/sessions/7/diff": `{"files":[]}`},
			want: []wantReq{{method: "GET", path: "/api/sessions/7/diff", query: "scope=branch"}}, out: `{"files":[]}`},
		{name: "diff review", args: []string{"diff", "review", "7"}, replies: map[string]string{"GET /api/sessions/7/diff/review": `{"comments":[],"ticks":[]}`},
			want: []wantReq{{method: "GET", path: "/api/sessions/7/diff/review"}}, out: `{"comments":[],"ticks":[]}`},
		{name: "diff comment", args: []string{"diff", "comment", "7", "c1", `{"body":"x"}`},
			want: []wantReq{{method: "PUT", path: "/api/sessions/7/diff/comments/c1", body: `{"body":"x"}`, raw: true}}},
		{name: "diff uncomment", args: []string{"diff", "uncomment", "7", "c1"},
			want: []wantReq{{method: "DELETE", path: "/api/sessions/7/diff/comments/c1"}}},
		{name: "diff tick", args: []string{"diff", "tick", "7", "-add", "a", "-add", "b", "-remove", "c"},
			want: []wantReq{{method: "POST", path: "/api/sessions/7/diff/ticks", body: `{"add":["a","b"],"remove":["c"]}`}}},
		{name: "diff tick empty lists are arrays", args: []string{"diff", "tick", "7"},
			want: []wantReq{{method: "POST", path: "/api/sessions/7/diff/ticks", body: `{"add":[],"remove":[]}`}}},
		{name: "usage", args: []string{"usage"}, replies: map[string]string{"GET /api/state": stateReply},
			want: []wantReq{{method: "GET", path: "/api/state"}}, out: "{\"fiveHour\": {\"pct\": 12}}\n"},
		{name: "usage refresh", args: []string{"usage", "refresh"}, want: []wantReq{{method: "POST", path: "/api/usage/refresh"}}},
		{name: "prefs", args: []string{"prefs"}, replies: map[string]string{"GET /api/state": stateReply},
			want: []wantReq{{method: "GET", path: "/api/state"}}, out: "{\"theme\": \"dark\"}\n"},
		{name: "prefs set", args: []string{"prefs", "set", "theme=light", "compact=true", "wide=false"},
			want: []wantReq{{method: "PUT", path: "/api/prefs", body: `{"theme":"light","compact":true,"wide":false}`}}},
		{name: "models", args: []string{"models", "sonnet", "fable"},
			replies: map[string]string{"GET /api/models": `{"models":[{"model":"sonnet","verdict":"recognized"},{"model":"fable","verdict":"unrecognized"}]}`},
			want:    []wantReq{{method: "GET", path: "/api/models", query: "model=sonnet&model=fable"}}, out: "sonnet\trecognized\nfable\tunrecognized\n"},
		{name: "repos", args: []string{"repos"},
			replies: map[string]string{"GET /api/repos": `[{"path":"/r/a","branch":"main","lastModel":"opus"},{"path":"/r/b","branch":null,"lastModel":null}]`},
			want:    []wantReq{{method: "GET", path: "/api/repos"}}, out: "/r/a\tmain\topus\n/r/b\t\t\n"},
		{name: "update check", args: []string{"update", "check"}, replies: map[string]string{"POST /api/update/check": `{"status":"upToDate"}`},
			want: []wantReq{{method: "POST", path: "/api/update/check"}}, out: `{"status":"upToDate"}`},
		{name: "update apply", args: []string{"update", "apply"},
			want: []wantReq{{method: "POST", path: "/api/update/apply", body: `{"restart":false}`}}},
		{name: "update apply restart", args: []string{"update", "apply", "-restart"},
			want: []wantReq{{method: "POST", path: "/api/update/apply", body: `{"restart":true}`}}},
		{name: "update impact", args: []string{"update", "impact"}, replies: map[string]string{"GET /api/update/restart-impact": `{"terminals":[]}`},
			want: []wantReq{{method: "GET", path: "/api/update/restart-impact"}}, out: `{"terminals":[]}`},
		{name: "issue capture", args: []string{"issue", "capture"},
			replies: map[string]string{"POST /api/issue/captures": `{"captureId":"9f3c","snapshotMarkdown":"## Snapshot\n\nrows"}`},
			want:    []wantReq{{method: "POST", path: "/api/issue/captures"}}, out: "9f3c\n## Snapshot\n\nrows"},
		{name: "issue capture session", args: []string{"issue", "capture", "-session", "7"},
			replies: map[string]string{"POST /api/issue/captures": `{"captureId":"9f3c","snapshotMarkdown":"md"}`},
			want:    []wantReq{{method: "POST", path: "/api/issue/captures", body: `{"sessionId":7}`}}, out: "9f3c\nmd"},
		{name: "issue file", args: []string{"issue", "file", "9f3c", "-title", "Broken", "-note", "it broke"},
			replies: map[string]string{"POST /api/issues": `{"url":"https://github.com/o/r/issues/1"}`},
			want:    []wantReq{{method: "POST", path: "/api/issues", body: `{"captureId":"9f3c","title":"Broken","note":"it broke"}`}}, out: "https://github.com/o/r/issues/1\n"},
	}

	for _, tc := range rows {
		t.Run(tc.name, func(t *testing.T) {
			d, res := runRow(t, tc)
			assert.Equal(t, tc.code, res.code, "stderr: %s", res.stderr)
			assert.Empty(t, res.stderr)
			assert.Equal(t, strings.ReplaceAll(tc.out, "HOST", hostOf(t, d.srv.URL)), res.stdout)
			assertRequests(t, d, tc.want)

			_, jres := runRow(t, tc, "-json")
			assert.Equal(t, tc.code, jres.code)
			first := tc.want[0]
			wantBody, ok := tc.replies[first.method+" "+first.path]
			if !ok {
				wantBody = `{}`
			}
			assert.Equal(t, wantBody, jres.stdout, "-json prints the daemon's body unchanged")
		})
	}
}

func runRow(t *testing.T, tc row, extra ...string) (*fakeDaemon, result) {
	t.Helper()
	d := newFakeDaemon(t)
	for k, v := range tc.replies {
		method, path, _ := strings.Cut(k, " ")
		d.reply(method, path, 200, v)
	}
	return d, runCLI(t, d.dataDir, tc.stdin, append(append([]string(nil), tc.args...), extra...)...)
}

func assertRequests(t *testing.T, d *fakeDaemon, want []wantReq) {
	t.Helper()
	got := d.requests()
	require.Len(t, got, len(want))
	for i, w := range want {
		assert.Equal(t, w.method, got[i].Method)
		assert.Equal(t, w.path, got[i].Path)
		assert.Equal(t, w.query, got[i].Query)
		switch {
		case w.body == "":
			assert.Empty(t, got[i].Body)
		case w.raw:
			assert.Equal(t, w.body, got[i].Body)
		default:
			assert.JSONEq(t, w.body, got[i].Body)
		}
		assert.Equal(t, "muster_auth_"+portOf(hostOf(t, d.srv.URL))+"="+testUIToken, got[i].Cookie)
	}
}

func portOf(host string) string {
	_, port, _ := strings.Cut(host, ":")
	return port
}
