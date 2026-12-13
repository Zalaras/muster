package server

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/tmux"
)

func postGlobalShell(t *testing.T, srv *testServer, withCookie bool) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodPost, "/api/global-shell", nil)
	if withCookie {
		req.AddCookie(&http.Cookie{Name: cookieBaseName, Value: testUIToken})
	}
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)
	return rec
}

func ensureGlobalCreated(t *testing.T, srv *testServer) bool {
	t.Helper()
	rec := postGlobalShell(t, srv, true)
	require.Equal(t, http.StatusOK, rec.Code, rec.Body.String())
	var body globalShellResponse
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &body))
	return body.Created
}

func dialGlobal(t *testing.T, httpSrv *httptest.Server) (*websocket.Conn, *http.Response, error) {
	t.Helper()
	wsURL := "ws" + httpSrv.URL[len("http"):] + "/ws/global-shell"
	header := http.Header{"Cookie": {authCookieHeader(t, httpSrv.URL)}}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	return websocket.Dial(ctx, wsURL, &websocket.DialOptions{HTTPHeader: header})
}

// TestHandleGlobalShellEnsure_SpawnsOnceThenIsIdempotent covers D1/REQ-1: the first call
// creates, a second leaves the running shell untouched, and the tmux session carries the
// global name, never a muster-<id> one.
func TestHandleGlobalShellEnsure_SpawnsOnceThenIsIdempotent(t *testing.T) {
	t.Parallel()

	srv, fake := newFakeTmuxTestServer(t)

	assert.True(t, ensureGlobalCreated(t, srv), "first call spawns")
	assert.False(t, ensureGlobalCreated(t, srv), "second call returns the running shell untouched")

	assert.Equal(t, 1, fake.newNamedSessionCalls)
	listed, err := fake.ListSessions(context.Background())
	require.NoError(t, err)
	assert.Equal(t, []string{tmux.GlobalShellSessionName}, listed)
}

// TestHandleGlobalShellEnsure_ConcurrentCallsSpawnOne covers D9: two windows POSTing at
// once produce one shell, exactly one of them reporting created.
func TestHandleGlobalShellEnsure_ConcurrentCallsSpawnOne(t *testing.T) {
	t.Parallel()

	srv, fake := newFakeTmuxTestServer(t)
	const n = 8
	var created int
	var mu sync.Mutex
	var wg sync.WaitGroup
	for range n {
		wg.Add(1)
		go func() {
			defer wg.Done()
			rec := postGlobalShell(t, srv, true)
			var body globalShellResponse
			if rec.Code == http.StatusOK && json.Unmarshal(rec.Body.Bytes(), &body) == nil && body.Created {
				mu.Lock()
				created++
				mu.Unlock()
			}
		}()
	}
	wg.Wait()

	assert.Equal(t, 1, created)
	assert.Equal(t, 1, fake.newNamedSessionCalls)
}

// TestHandleGlobalShellEnsure_ErrorTable covers the auth gate, a spawn failure with its
// fixed message (the tmux error never reaches the wire) and a missing home directory.
func TestHandleGlobalShellEnsure_ErrorTable(t *testing.T) {
	// Not parallel: it uses t.Setenv.
	tests := []struct {
		name       string
		cookie     bool
		spawnErr   error
		home       string
		wantStatus int
		wantCode   string
	}{
		{"no cookie", false, nil, "", http.StatusUnauthorized, "unauthorized"},
		{"spawn fails", true, errors.New("tmux: secret detail"), "", http.StatusInternalServerError, "shell_spawn_failed"},
		{"home missing", true, nil, "/nonexistent/muster-home", http.StatusConflict, "directory_missing"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			srv, fake := newFakeTmuxTestServer(t)
			fake.newNamedSessionErr = tt.spawnErr
			if tt.home != "" {
				t.Setenv("HOME", tt.home)
			}

			rec := postGlobalShell(t, srv, tt.cookie)

			require.Equal(t, tt.wantStatus, rec.Code)
			var body struct {
				Error struct{ Code, Message string } `json:"error"`
			}
			require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &body))
			assert.Equal(t, tt.wantCode, body.Error.Code)
			assert.NotContains(t, rec.Body.String(), "secret detail")
			listed, _ := fake.ListSessions(context.Background())
			assert.Empty(t, listed, "a refused ensure leaves no shell")
		})
	}
}

// TestHandleGlobalShellAttach_NeverSpawns covers D2: the socket is attach-only; with no
// shell it refuses with 409 no_shell and creates nothing.
func TestHandleGlobalShellAttach_NeverSpawns(t *testing.T) {
	t.Parallel()

	srv, fake := newFakeTmuxTestServer(t)
	httpSrv := httptest.NewServer(srv.Handler())
	t.Cleanup(httpSrv.Close)

	_, resp, err := dialGlobal(t, httpSrv)
	require.Error(t, err)
	require.NotNil(t, resp)
	defer func() { _ = resp.Body.Close() }()
	assert.Equal(t, http.StatusConflict, resp.StatusCode)
	assert.Equal(t, 0, fake.newNamedSessionCalls)
}

// TestHandleGlobalShellAttach_FramesReachTheGlobalTarget covers scroll and clear frames on
// the global socket: both address the global session, and a clear drops the copy-mode
// bookkeeping so the next keystroke does not send a spurious cancel.
func TestHandleGlobalShellAttach_FramesReachTheGlobalTarget(t *testing.T) {
	t.Parallel()

	srv, fake, scroller := newFakeTmuxTestServerWithScroll(t)
	require.True(t, ensureGlobalCreated(t, srv))
	httpSrv := httptest.NewServer(srv.Handler())
	t.Cleanup(httpSrv.Close)
	c, _, err := dialGlobal(t, httpSrv) //nolint:bodyclose // success path
	require.NoError(t, err)
	t.Cleanup(func() { _ = c.CloseNow() })
	ctx := context.Background()

	require.NoError(t, c.Write(ctx, websocket.MessageText, []byte(`{"type":"scroll","lines":5}`)))
	require.Eventually(t, func() bool { return len(scroller.calls()) == 1 }, 3*time.Second, 20*time.Millisecond)
	assert.Equal(t, tmux.GlobalShellSessionName, scroller.calls()[0].target)

	require.NoError(t, c.Write(ctx, websocket.MessageText, []byte(`{"type":"clear"}`)))
	require.Eventually(t, func() bool { return len(scroller.clears()) == 1 }, 3*time.Second, 20*time.Millisecond)
	assert.Equal(t, []string{tmux.GlobalShellSessionName}, scroller.clears())

	require.NoError(t, c.Write(ctx, websocket.MessageBinary, []byte("x")))
	require.Eventually(t, func() bool {
		conn := fake.lastPaneConn()
		return conn != nil && conn.writeCount() > 0
	}, 3*time.Second, 20*time.Millisecond)
	assert.Equal(t, 0, scroller.cancelCount(), "clear leaves copy-mode, so typing sends no cancel")
}

// TestHandleGlobalShellAttach_TakeoverSupersedesOnlyItself covers the multi-instance case
// on the shared registry: a second global client supersedes the first, and a session
// terminal socket open alongside is untouched.
func TestHandleGlobalShellAttach_TakeoverSupersedesOnlyItself(t *testing.T) {
	t.Parallel()

	srv, fake := newFakeTmuxTestServer(t)
	fake.panesSurviveBridgeClose = true
	sess, httpSrv := spawnFakeShell(t, srv)
	require.True(t, ensureGlobalCreated(t, srv))

	sessionSock := dialShellOK(t, httpSrv, sess.ID)
	t.Cleanup(func() { _ = sessionSock.CloseNow() })
	first, _, err := dialGlobal(t, httpSrv) //nolint:bodyclose // success path
	require.NoError(t, err)
	t.Cleanup(func() { _ = first.CloseNow() })
	second, _, err := dialGlobal(t, httpSrv) //nolint:bodyclose // success path
	require.NoError(t, err)
	t.Cleanup(func() { _ = second.CloseNow() })

	rctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	_, _, rerr := first.Read(rctx)
	var ce websocket.CloseError
	require.ErrorAs(t, rerr, &ce)
	assert.Equal(t, closeSuperseded, ce.Code, "the first global client is superseded")

	for name, c := range map[string]*websocket.Conn{"session terminal": sessionSock, "second global": second} {
		sctx, scancel := context.WithTimeout(context.Background(), 300*time.Millisecond)
		_, _, serr := c.Read(sctx)
		scancel()
		assert.ErrorIs(t, serr, context.DeadlineExceeded, "%s socket stays open", name)
	}
}

// TestHandleShellTerminal_ClearFrameCallsClearPane covers D4 on a session terminal: the
// `clear` frame reaches ClearPane for that terminal's own session name, and an erroring
// clear is logged, never fatal.
func TestHandleShellTerminal_ClearFrameCallsClearPane(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name     string
		clearErr error
	}{
		{"clear succeeds", nil},
		{"clear fails and the socket survives", errors.New("boom")},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			srv, fake, scroller := newFakeTmuxTestServerWithScroll(t)
			scroller.clearErr = tt.clearErr
			sess, httpSrv := spawnFakeShell(t, srv)
			c := dialShellOK(t, httpSrv, sess.ID)
			defer func() { _ = c.CloseNow() }()

			require.NoError(t, c.Write(context.Background(), websocket.MessageText, []byte(`{"type":"clear"}`)))
			require.NoError(t, c.Write(context.Background(), websocket.MessageBinary, []byte("STILL_ALIVE")))

			require.Eventually(t, func() bool { return len(scroller.clears()) == 1 }, 3*time.Second, 20*time.Millisecond)
			assert.Equal(t, []string{tmux.ShellSessionName(sess.ID)}, scroller.clears())
			require.Eventually(t, func() bool {
				conn := fake.lastPaneConn()
				return conn != nil && conn.writeCount() > 0
			}, 3*time.Second, 20*time.Millisecond, "input still flows after a clear")
		})
	}
}
