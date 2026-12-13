package server

// Cross-cutting checks every route shares, one table per behaviour: the cookie guard,
// the shared unknown-session 404 and the invalid-JSON 400. A new route is a new row here,
// not a new test beside its handler.

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// wantUnknownSessionBody is respond.go's unknown-session envelope, spelled out literally
// rather than built from writeUnknownSession's own constants, so a divergence at any call
// site shows.
const wantUnknownSessionBody = `{"error":{"code":"unknown_session","message":"unknown session id"}}`

// authedRequest fires one cookie-authed request at srv's mux and returns the recorded
// response.
func authedRequest(t *testing.T, srv *testServer, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	var req *http.Request
	if body == "" {
		req = httptest.NewRequest(method, path, nil)
	} else {
		req = httptest.NewRequest(method, path, strings.NewReader(body))
	}
	req.AddCookie(&http.Cookie{Name: cookieBaseName, Value: testUIToken})
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)
	return rec
}

// TestRoutes_RequireTheCookie: every guarded route answers a request without the UI
// cookie with the JSON 401 (the static fallback's 401 is HTML, so a route that is not
// mounted fails here), and an unauthenticated write stores nothing.
func TestRoutes_RequireTheCookie(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	id := seedSessionRow(t, srv, nil)
	s := func(rest string) string { return fmt.Sprintf("/api/sessions/%d%s", id, rest) }
	routes := []struct{ method, path, body string }{
		{http.MethodGet, "/api/state", ""},
		{http.MethodGet, "/ws", ""},
		{http.MethodGet, "/api/browse", ""},
		{http.MethodGet, "/api/repos", ""},
		{http.MethodGet, "/api/models?model=sonnet", ""},
		{http.MethodGet, "/api/past-sessions?directory=%2Ftmp", ""},
		{http.MethodPost, "/api/sessions", `{}`},
		{http.MethodPut, "/api/prefs", `{"view":"tiles"}`},
		{http.MethodPost, "/api/open-path", `{"path":"/"}`},
		{http.MethodPost, "/api/issue/captures", `{}`},
		{http.MethodPost, "/api/issues", `{}`},
		{http.MethodPost, "/api/global-shell", ""},
		{http.MethodGet, "/ws/global-shell", ""},
		{http.MethodPut, "/api/notify/presence", `{}`},
		{http.MethodPost, "/api/notify/test", `{}`},
		{http.MethodPost, "/api/update/check", ""},
		{http.MethodPost, "/api/update/apply", ""},
		{http.MethodGet, "/api/update/restart-impact", ""},
		{http.MethodPost, "/api/usage/refresh", ""},
		{http.MethodPost, pathGroups, `{"name":"x"}`},
		{http.MethodPut, groupPath(1), `{"collapsed":true}`},
		{http.MethodPut, pathGroupsOrder, `{"order":[0]}`},
		{http.MethodPut, pathGroupsCollapsed, `{"collapsed":true}`},
		{http.MethodDelete, groupPath(1), ``},
		{http.MethodPut, pathSessionsGroup, `{"ids":[],"groupId":null}`},
		{http.MethodPost, pathSessionsEnd, `{"ids":[1]}`},
		{http.MethodPost, pathSessionsRemove, `{"ids":[1]}`},
		{http.MethodPost, pathSessionsRestart, `{"ids":[1]}`},
		{http.MethodPut, "/api/sessions/order", `{"ids":[],"pinnedCount":0}`},
		{http.MethodGet, s("/pane"), ""},
		{http.MethodPost, s("/end"), ""},
		{http.MethodPost, s("/resume"), ""},
		{http.MethodDelete, s(""), ""},
		{http.MethodDelete, s("/effort-warning"), ""},
		{http.MethodPost, s("/locate"), ""},
		{http.MethodPut, s("/note"), `{"note":"x"}`},
		{http.MethodPut, s("/title"), `{"title":"x"}`},
		{http.MethodPut, s("/pin"), `{"pinned":true}`},
		{http.MethodPut, s("/unread"), `{"unread":true}`},
		{http.MethodGet, s("/reader"), ""},
		{http.MethodGet, s("/reader/file?path=/tmp/x.md"), ""},
		{http.MethodGet, s("/diff/summary"), ""},
		{http.MethodGet, s("/diff"), ""},
		{http.MethodGet, s("/diff/review"), ""},
		{http.MethodPut, s("/diff/comments/c1"), validComment},
		{http.MethodDelete, s("/diff/comments/c1"), ""},
		{http.MethodPost, s("/diff/ticks"), `{"add":["k"],"remove":[]}`},
		{http.MethodPost, s("/shell"), ""},
		{http.MethodPost, s("/shells"), ""},
		{http.MethodPut, s("/shells/1/name"), `{"name":"x"}`},
		{http.MethodDelete, s("/shells/1"), ""},
		{http.MethodGet, fmt.Sprintf("/ws/shell/%d/1", id), ""},
		{http.MethodGet, fmt.Sprintf("/ws/terminal/%d", id), ""},
	}
	// Checked once every row has run.
	t.Cleanup(func() {
		row, err := srv.store.GetSession(context.Background(), id)
		require.NoError(t, err)
		assert.Nil(t, row.Note, "an unauthenticated note write stores nothing")
		assert.False(t, row.Unread, "an unauthenticated unread write stores nothing")
		sess, ok := srv.manager.Get(id)
		require.True(t, ok)
		assert.Nil(t, sess.DiffReview, "an unauthenticated diff write stores nothing")
	})
	for _, rt := range routes {
		t.Run(rt.method+" "+rt.path, func(t *testing.T) {
			t.Parallel()

			req := httptest.NewRequest(rt.method, rt.path, strings.NewReader(rt.body))
			rec := httptest.NewRecorder()
			srv.Handler().ServeHTTP(rec, req)

			assert.Equal(t, http.StatusUnauthorized, rec.Code)
			assert.Equal(t, "application/json", rec.Header().Get("Content-Type"))
		})
	}
}

// TestRoutes_UnknownSessionIs404WithTheSharedBody: every route keyed on a session id
// answers an id that names no session, and one that is not a number, with 404 and the
// one shared unknown-session envelope (kb:adr/focus-effort-dismiss-404-uses-shared-body).
// Nothing a bystander session holds changes.
func TestRoutes_UnknownSessionIs404WithTheSharedBody(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	bystander := seedSessionRow(t, srv, withNote("kept"))
	// The terminal sockets refuse before the upgrade with the same message under not_found.
	const wantSocketNotFound = `{"error":{"code":"not_found","message":"unknown session id"}}`
	routes := []struct{ method, path, body, want string }{
		{http.MethodGet, "/api/sessions/%s/pane", "", wantUnknownSessionBody},
		{http.MethodPost, "/api/sessions/%s/end", "", wantUnknownSessionBody},
		{http.MethodPost, "/api/sessions/%s/resume", "", wantUnknownSessionBody},
		{http.MethodDelete, "/api/sessions/%s", "", wantUnknownSessionBody},
		{http.MethodDelete, "/api/sessions/%s/effort-warning", "", wantUnknownSessionBody},
		{http.MethodPost, "/api/sessions/%s/locate", "", wantUnknownSessionBody},
		{http.MethodPut, "/api/sessions/%s/note", `{"note":"x"}`, wantUnknownSessionBody},
		{http.MethodPut, "/api/sessions/%s/title", `{"title":"x"}`, wantUnknownSessionBody},
		{http.MethodPut, "/api/sessions/%s/pin", `{"pinned":true}`, wantUnknownSessionBody},
		{http.MethodPut, "/api/sessions/%s/unread", `{"unread":true}`, wantUnknownSessionBody},
		{http.MethodGet, "/api/sessions/%s/reader", "", wantUnknownSessionBody},
		{http.MethodGet, "/api/sessions/%s/reader/file?path=/tmp/x.md", "", wantUnknownSessionBody},
		{http.MethodGet, "/api/sessions/%s/diff/summary", "", wantUnknownSessionBody},
		{http.MethodGet, "/api/sessions/%s/diff", "", wantUnknownSessionBody},
		{http.MethodGet, "/api/sessions/%s/diff/review", "", wantUnknownSessionBody},
		{http.MethodPut, "/api/sessions/%s/diff/comments/c1", validComment, wantUnknownSessionBody},
		{http.MethodDelete, "/api/sessions/%s/diff/comments/c1", "", wantUnknownSessionBody},
		{http.MethodPost, "/api/sessions/%s/diff/ticks", `{"add":["k"],"remove":[]}`, wantUnknownSessionBody},
		{http.MethodPost, "/api/sessions/%s/shell", "", wantUnknownSessionBody},
		{http.MethodPost, "/api/sessions/%s/shells", "", wantUnknownSessionBody},
		{http.MethodPut, "/api/sessions/%s/shells/1/name", `{"name":"x"}`, wantUnknownSessionBody},
		{http.MethodDelete, "/api/sessions/%s/shells/1", "", wantUnknownSessionBody},
		{http.MethodGet, "/ws/terminal/%s", "", wantSocketNotFound},
		{http.MethodGet, "/ws/shell/%s/1", "", wantSocketNotFound},
	}
	t.Cleanup(func() { assert.Equal(t, p("kept"), storedNote(t, srv, bystander)) })
	for _, id := range []string{"999999", "not-a-number", "-1"} {
		for _, rt := range routes {
			path := fmt.Sprintf(rt.path, id)
			t.Run(rt.method+" "+path, func(t *testing.T) {
				t.Parallel()

				rec := authedRequest(t, srv, rt.method, path, rt.body)

				assert.Equal(t, http.StatusNotFound, rec.Code)
				assert.JSONEq(t, rt.want, rec.Body.String())
			})
		}
	}

	t.Run("POST /api/issue/captures names an unknown sessionId", func(t *testing.T) {
		t.Parallel()

		srv := newIssueTestServer(t, "http://example.invalid", "owner/repo", "tok")
		rec := postCaptureRequest(t, srv, `{"sessionId":999999}`)

		assert.Equal(t, http.StatusNotFound, rec.Code)
		assert.JSONEq(t, wantUnknownSessionBody, rec.Body.String())
	})
}

// TestRoutes_InvalidJSONBodyIs400: a JSON route given a body that is not JSON answers
// 400 invalid_request.
func TestRoutes_InvalidJSONBodyIs400(t *testing.T) {
	t.Parallel()

	plain := func(t *testing.T) *testServer {
		t.Helper()
		return newTestServer(t, ClaudeCodeInfo{})
	}
	issues := func(t *testing.T) *testServer {
		t.Helper()
		return newIssueTestServer(t, newFakeGitHubAPI(http.StatusCreated, `{}`).server(t).URL, "acme/widgets", issueTestToken)
	}
	routes := []struct {
		method, path string // %d is a seeded session's id
		srv          func(t *testing.T) *testServer
	}{
		{http.MethodPut, "/api/prefs", plain},
		{http.MethodPost, "/api/sessions", plain},
		{http.MethodPut, "/api/sessions/order", plain},
		{http.MethodPut, "/api/sessions/%d/pin", plain},
		{http.MethodPut, "/api/sessions/%d/unread", plain},
		{http.MethodPut, "/api/sessions/%d/title", plain},
		{http.MethodPost, "/api/issue/captures", issues},
		{http.MethodPost, "/api/issues", issues},
	}
	for _, rt := range routes {
		t.Run(rt.method+" "+rt.path, func(t *testing.T) {
			t.Parallel()

			srv := rt.srv(t)
			path := rt.path
			if strings.Contains(path, "%d") {
				path = fmt.Sprintf(path, seedSessionRow(t, srv, nil))
			}

			rec := authedRequest(t, srv, rt.method, path, `not valid json`)

			assert.Equal(t, http.StatusBadRequest, rec.Code)
			assert.Equal(t, "invalid_request", decodeErrorCode(t, rec))
		})
	}
}

// TestIssueRoutes_DisabledWhenIssueAPIURLEmpty: the default newTestServer leaves
// IssueAPIURL at its zero value, so both issue routes answer 404 not_found.
func TestIssueRoutes_DisabledWhenIssueAPIURLEmpty(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	for _, rt := range []struct{ path, body string }{
		{"/api/issue/captures", `{}`},
		{"/api/issues", `{"captureId":"x","title":"t"}`},
	} {
		t.Run(rt.path, func(t *testing.T) {
			t.Parallel()

			rec := authedRequest(t, srv, http.MethodPost, rt.path, rt.body)

			assert.Equal(t, http.StatusNotFound, rec.Code)
			assert.Equal(t, "not_found", decodeErrorCode(t, rec))
		})
	}
}
