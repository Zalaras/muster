package server

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestTokensEqual(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name string
		a, b string
		want bool
	}{
		{"equal non-empty tokens", "abc123", "abc123", true},
		{"different tokens, same length", "abc123", "xyz789", false},
		{"different length tokens", "short", "much-longer-token", false},
		{"both empty", "", "", true},
		{"one empty", "", "abc123", false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tt.want, tokensEqual(tt.a, tt.b))
		})
	}
}

func TestRequireCookie(t *testing.T) { //nolint:tparallel // Subtests serial: the subtests share the test's next.
	t.Parallel()

	const validToken = "the-valid-token"

	next := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte("reached next handler"))
	})

	tests := []struct {
		name           string
		cookie         *http.Cookie
		wantNextCalled bool
	}{
		{
			name:           "valid cookie passes through to next",
			cookie:         &http.Cookie{Name: cookieBaseName, Value: validToken},
			wantNextCalled: true,
		},
		{
			name:           "missing cookie is rejected",
			cookie:         nil,
			wantNextCalled: false,
		},
		{
			name:           "wrong cookie value is rejected",
			cookie:         &http.Cookie{Name: cookieBaseName, Value: "wrong-token"},
			wantNextCalled: false,
		},
		{
			name:           "empty cookie value is rejected",
			cookie:         &http.Cookie{Name: cookieBaseName, Value: ""},
			wantNextCalled: false,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			unauthorizedCalled := false
			onUnauthorized := func(w http.ResponseWriter, _ *http.Request) {
				unauthorizedCalled = true
				w.WriteHeader(http.StatusUnauthorized)
			}

			handler := requireCookie(validToken, onUnauthorized, next)

			req := httptest.NewRequest(http.MethodGet, "/protected", nil)
			if tt.cookie != nil {
				req.AddCookie(tt.cookie)
			}
			rec := httptest.NewRecorder()

			handler.ServeHTTP(rec, req)

			assert.Equal(t, tt.wantNextCalled, !unauthorizedCalled)
			if tt.wantNextCalled {
				assert.Equal(t, http.StatusOK, rec.Code)
				assert.Equal(t, "reached next handler", rec.Body.String())
			} else {
				assert.Equal(t, http.StatusUnauthorized, rec.Code)
			}
		})
	}
}

func TestWriteJSONUnauthorized(t *testing.T) {
	t.Parallel()

	rec := httptest.NewRecorder()
	writeJSONUnauthorized(rec, httptest.NewRequest(http.MethodGet, "/api/state", nil))

	assert.Equal(t, http.StatusUnauthorized, rec.Code)
	assert.Equal(t, "application/json", rec.Header().Get("Content-Type"))

	var resp errorResponse
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &resp))
	assert.Equal(t, "unauthorized", resp.Error.Code)
	assert.NotEmpty(t, resp.Error.Message)
}

func TestWriteHTMLUnauthorized(t *testing.T) {
	t.Parallel()

	rec := httptest.NewRecorder()
	writeHTMLUnauthorized(rec, httptest.NewRequest(http.MethodGet, "/", nil))

	assert.Equal(t, http.StatusUnauthorized, rec.Code)
	assert.Contains(t, rec.Header().Get("Content-Type"), "text/html")
	assert.Regexp(t, `(?i)relaunch`, rec.Body.String())
}

func TestHandleHealthz(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)

	assert.Equal(t, http.StatusOK, rec.Code)

	var body map[string]string
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &body))
	assert.Equal(t, "ok", body["status"])
	assert.Equal(t, "test-version", body["version"])
}

func TestHandleHealthz_NoCookieRequired(t *testing.T) {
	t.Parallel()

	// /healthz responds with no auth at all, unlike every other route.
	srv := newTestServer(t, ClaudeCodeInfo{})

	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)

	assert.Equal(t, http.StatusOK, rec.Code)
}

func TestHandleAuth_ValidTokenSetsCookieAndRedirects(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	req := httptest.NewRequest(http.MethodGet, "http://127.0.0.1:28820/auth?token="+testUIToken, nil)
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)

	require.Equal(t, http.StatusSeeOther, rec.Code)
	assert.Equal(t, "/", rec.Header().Get("Location"))

	cookies := rec.Result().Cookies()
	require.Len(t, cookies, 1)
	c := cookies[0]
	assert.Equal(t, "muster_auth_28820", c.Name)
	assert.Equal(t, testUIToken, c.Value)
	assert.True(t, c.HttpOnly)
	assert.Equal(t, http.SameSiteStrictMode, c.SameSite)
	assert.Equal(t, "/", c.Path)
	assert.Equal(t, 30*24*60*60, c.MaxAge)
}

func TestHandleAuth_BadTokenGetsRelaunchPage(t *testing.T) { //nolint:tparallel // Subtests serial: the subtests share the test's srv.
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	tests := []struct {
		name string
		url  string
	}{
		{"wrong token", "/auth?token=totally-wrong"},
		{"missing token", "/auth"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, tt.url, nil)
			rec := httptest.NewRecorder()
			srv.Handler().ServeHTTP(rec, req)

			assert.Equal(t, http.StatusUnauthorized, rec.Code)
			assert.Regexp(t, `(?i)relaunch`, rec.Body.String())
			assert.Empty(t, rec.Result().Cookies())
		})
	}
}

func TestRoutes_APIStateRequiresCookie(t *testing.T) { //nolint:tparallel // Subtests serial: the subtests share the test's srv.
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	t.Run("without cookie: 401 JSON", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/api/state", nil)
		rec := httptest.NewRecorder()
		srv.Handler().ServeHTTP(rec, req)

		assert.Equal(t, http.StatusUnauthorized, rec.Code)
		assert.Equal(t, "application/json", rec.Header().Get("Content-Type"))
	})

	t.Run("with valid cookie: 200 snapshot", func(t *testing.T) {
		req := httptest.NewRequest(http.MethodGet, "/api/state", nil)
		req.AddCookie(&http.Cookie{Name: cookieBaseName, Value: testUIToken})
		rec := httptest.NewRecorder()
		srv.Handler().ServeHTTP(rec, req)

		assert.Equal(t, http.StatusOK, rec.Code)
	})
}

func TestRoutes_StaticRequiresCookie(t *testing.T) { //nolint:tparallel // Subtests serial: the subtests share the test's srv.
	t.Parallel()

	// Unauthenticated (or stale/garbage-cookie) static requests get
	// the HTML relaunch page, never the SPA — for any path under "/", not just "/".
	srv := newTestServer(t, ClaudeCodeInfo{})

	tests := []struct {
		name   string
		path   string
		cookie *http.Cookie
	}{
		{"root, no cookie", "/", nil},
		{"nonexistent asset path, no cookie", "/assets/app.js", nil},
		{"root, stale/garbage cookie", "/", &http.Cookie{Name: cookieBaseName, Value: "garbage-not-a-real-token"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, tt.path, nil)
			if tt.cookie != nil {
				req.AddCookie(tt.cookie)
			}
			rec := httptest.NewRecorder()
			srv.Handler().ServeHTTP(rec, req)

			assert.Equal(t, http.StatusUnauthorized, rec.Code)
			assert.Contains(t, rec.Header().Get("Content-Type"), "text/html")
			assert.Regexp(t, `(?i)relaunch`, rec.Body.String())
		})
	}
}

// Two daemons on one host share the browser's cookie jar, which ignores the port: each
// names its cookie by the port the browser addressed, so one /auth never logs the other
// out (kb:adr/connection-auth-cookie-named-by-port).
func TestAuthCookie_NamedByPort(t *testing.T) { //nolint:tparallel // Subtests serial: the subtests share the test's srv.
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	for host, want := range map[string]string{
		"127.0.0.1:28820":         "muster_auth_28820",
		"diff-viewer.localhost:9": "muster_auth_9",
		"[::1]:7070":              "muster_auth_7070",
		"localhost":               "muster_auth",
		"[::1]":                   "muster_auth",
	} {
		assert.Equal(t, want, authCookieNameForHost(host), host)
	}

	tests := []struct {
		name       string
		cookies    []*http.Cookie
		wantCode   int
		wantSetFor string
	}{
		{"own port's cookie beside another daemon's", []*http.Cookie{
			{Name: "muster_auth_7070", Value: testUIToken},
			{Name: "muster_auth_28820", Value: "the-other-daemons-token"},
			{Name: "muster_auth", Value: "the-other-daemons-token"},
		}, http.StatusOK, ""},
		{"only another port's cookie", []*http.Cookie{
			{Name: "muster_auth_28820", Value: testUIToken},
		}, http.StatusUnauthorized, ""},
		{"bare legacy cookie is accepted and renamed", []*http.Cookie{
			{Name: "muster_auth", Value: testUIToken},
		}, http.StatusOK, "muster_auth_7070"},
		{"bare legacy cookie with a wrong token", []*http.Cookie{
			{Name: "muster_auth", Value: "wrong-token"},
		}, http.StatusUnauthorized, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "http://127.0.0.1:7070/api/state", nil)
			for _, c := range tt.cookies {
				req.AddCookie(c)
			}
			rec := httptest.NewRecorder()
			srv.Handler().ServeHTTP(rec, req)

			assert.Equal(t, tt.wantCode, rec.Code)
			set := rec.Result().Cookies()
			if tt.wantSetFor == "" {
				assert.Empty(t, set)
				return
			}
			require.Len(t, set, 1)
			assert.Equal(t, tt.wantSetFor, set[0].Name)
			assert.Equal(t, testUIToken, set[0].Value)
			assert.True(t, set[0].HttpOnly)
			assert.Equal(t, http.SameSiteStrictMode, set[0].SameSite)
			assert.Equal(t, "/", set[0].Path)
			assert.Equal(t, cookieMaxAge, set[0].MaxAge)
		})
	}
}
