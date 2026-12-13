package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/rs/zerolog"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// defaultNotificationsJSON is prefs.notifications before any PUT touched it (kb:anchor/prefs.put).
const defaultNotificationsJSON = `{"enabled":true,"channel":"auto","sound":true,"fiveHourAt":80,"sevenDayAt":90,"events":{"permission":true,"turnFinished":false,"turnFailed":true,"sessionEnded":true,"fiveHour":true,"sevenDay":true,"limitReset":false,"claudeUpdated":true}}`

// putPrefsRequest issues PUT /api/prefs with the UI cookie attached (mirrors
// sessions_test.go's postSessionsRequest for the other write endpoint).
func putPrefsRequest(t *testing.T, srv *testServer, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodPut, "/api/prefs", strings.NewReader(body))
	req.AddCookie(&http.Cookie{Name: cookieBaseName, Value: testUIToken})
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)
	return rec
}

// wantPrefs is defaultPrefs with the JSON overlay's fields set over it; nested
// notification keys the overlay leaves out keep their defaults.
func wantPrefs(t *testing.T, overlay string) PrefsInfo {
	t.Helper()
	p := defaultPrefs()
	if overlay != "" {
		require.NoError(t, json.Unmarshal([]byte(overlay), &p))
	}
	return p
}

func mustJSON(t *testing.T, v any) string {
	t.Helper()
	b, err := json.Marshal(v)
	require.NoError(t, err)
	return string(b)
}

// TestLoadPrefs_DefaultsBeforeAnyPUT: before any PUT every field loads its default and is
// present in the prefs object, never omitted (kb:anchor/prefs.put).
func TestLoadPrefs_DefaultsBeforeAnyPUT(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	var got map[string]json.RawMessage
	require.NoError(t, json.Unmarshal([]byte(mustJSON(t, loadPrefs(context.Background(), srv.store))), &got))

	tests := []struct {
		key  string
		want string
	}{
		{"view", `"focus"`},
		{"density", `"2x2"`},
		{"usageModel", `"Fable"`},
		{"railSort", `"manual"`},
		{"theme", `"follow"`},
		{"updateCheck", `true`},
		{"railDensity", `"comfortable"`},
		{"railActivity", `"turn"`},
		{"hideEnded", `false`},
		{"notifications", defaultNotificationsJSON},
	}
	for _, tt := range tests {
		t.Run(tt.key, func(t *testing.T) {
			t.Parallel()

			require.Contains(t, got, tt.key, "always present, never omitted")
			assert.JSONEq(t, tt.want, string(got[tt.key]))
		})
	}
}

const msgPrefsNoField = "at least one of view, density, usageModel, railSort, theme, railDensity, railActivity, updateCheck, hideEnded or notifications is required"

// TestHandlePutPrefs_RejectedRequests: a request with no known field, or any field
// outside its range, is a 400 invalid_request naming the field. From a state where
// every field is already off its default, a refused PUT leaves the stored blob
// byte-for-byte unchanged (a valid sibling field included) and broadcasts nothing.
func TestHandlePutPrefs_RejectedRequests(t *testing.T) {
	t.Parallel()

	const (
		msgView         = "view must be one of focus, tiles"
		msgDensity      = "density must be one of 2x2, 3x2"
		msgUsageModel   = "usageModel must be 1-32 characters after trim"
		msgRailSort     = "railSort must be one of manual, attention"
		msgTheme        = "theme must be 1-32 chars of a-z, 0-9 or -, starting with a letter"
		msgRailDensity  = "railDensity must be one of compact, comfortable, expanded"
		msgRailActivity = "railActivity must be one of turn, prompt, reply, both"
		msgHideEnded    = "hideEnded must be a boolean"
	)
	tests := []struct {
		name string
		body string
		msg  string
	}{
		{"empty object, no known field", `{}`, msgPrefsNoField},
		{"only unknown fields", `{"bogus":"whatever"}`, msgPrefsNoField},
		{"null hideEnded counts as absent", `{"hideEnded":null}`, msgPrefsNoField},
		{"null notifications alone is not a field", `{"notifications":null}`, msgPrefsNoField},
		{"invalid view enum", `{"view":"sideways"}`, msgView},
		{"empty string view", `{"view":""}`, msgView},
		{"invalid density enum", `{"density":"4x4"}`, msgDensity},
		{"empty string density", `{"density":""}`, msgDensity},
		{"usageModel empty string", `{"usageModel":""}`, msgUsageModel},
		{"usageModel whitespace-only trims to empty", `{"usageModel":"   "}`, msgUsageModel},
		{"usageModel 33 chars, one over the limit", `{"usageModel":"` + strings.Repeat("x", 33) + `"}`, msgUsageModel},
		{"railSort empty string", `{"railSort":""}`, msgRailSort},
		{"railSort unknown enum value", `{"railSort":"alphabetical"}`, msgRailSort},
		{"railSort case-sensitive mismatch", `{"railSort":"Manual"}`, msgRailSort},
		{"theme empty string", `{"theme":""}`, msgTheme},
		{"theme spaces and punctuation", `{"theme":"Dark Mode!"}`, msgTheme},
		{"theme uppercase", `{"theme":"Dark"}`, msgTheme},
		{"theme starts with a digit", `{"theme":"1dark"}`, msgTheme},
		{"theme contains a space", `{"theme":"dark mode"}`, msgTheme},
		{"theme 33 chars, one over the limit", `{"theme":"` + strings.Repeat("a", 33) + `"}`, msgTheme},
		{"railDensity empty string", `{"railDensity":""}`, msgRailDensity},
		{"railDensity unknown enum value", `{"railDensity":"cosy"}`, msgRailDensity},
		{"railDensity case-sensitive mismatch", `{"railDensity":"Compact"}`, msgRailDensity},
		{"railActivity empty string", `{"railActivity":""}`, msgRailActivity},
		{"railActivity unknown enum value", `{"railActivity":"summary"}`, msgRailActivity},
		{"railActivity case-sensitive mismatch", `{"railActivity":"Turn"}`, msgRailActivity},
		{"hideEnded string", `{"hideEnded":"true"}`, msgHideEnded},
		{"hideEnded number", `{"hideEnded":1}`, msgHideEnded},
		{"hideEnded object", `{"hideEnded":{}}`, msgHideEnded},
		{"hideEnded array", `{"hideEnded":[]}`, msgHideEnded},
		{"hideEnded non-boolean with a valid sibling", `{"view":"tiles","hideEnded":"yes"}`, msgHideEnded},
		{"notifications channel", `{"notifications":{"channel":"x"}}`, "notifications.channel must be one of auto, browser, inpage"},
		{"notifications fiveHourAt", `{"notifications":{"fiveHourAt":85}}`, "notifications.fiveHourAt must be one of 50, 75, 80, 90, 95, 100"},
		{"notifications event value", `{"notifications":{"events":{"sessionEnded":"y"}}}`, "notifications.events.sessionEnded must be a boolean"},
		{"notifications enabled", `{"notifications":{"enabled":1}}`, "notifications.enabled must be a boolean"},
		{"notifications not an object", `{"notifications":"on"}`, "notifications must be an object"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			srv := newTestServer(t, ClaudeCodeInfo{})
			require.Equal(t, http.StatusNoContent, putPrefsRequest(t, srv,
				`{"density":"3x2","usageModel":"Opus","railSort":"attention","theme":"dark","railDensity":"compact","railActivity":"both","hideEnded":true,"notifications":{"sound":false}}`).Code)
			before, _, err := srv.store.KVGet(context.Background(), "prefs")
			require.NoError(t, err)
			httpSrv := httptest.NewServer(srv.Handler())
			t.Cleanup(httpSrv.Close)
			c := dialUISocket(t, httpSrv)

			rec := putPrefsRequest(t, srv, tt.body)

			assert.Equal(t, http.StatusBadRequest, rec.Code)
			assert.Equal(t, "invalid_request", decodeErrorCode(t, rec))
			assert.Equal(t, tt.msg, decodeErrorMessage(t, rec))
			after, _, err := srv.store.KVGet(context.Background(), "prefs")
			require.NoError(t, err)
			assert.Equal(t, before, after, "a refused PUT must not touch the stored prefs")
			assertNoPrefsMessageArrives(t, c)
		})
	}
}

// TestHandlePutPrefs_AcceptedRequests: any one known field alone satisfies "at least
// one field"; an accepted PUT changes only the fields it names (unknown fields are
// ignored, earlier PUTs' fields survive), persists the full object under the single
// "prefs" kv key, and broadcasts exactly one `prefs` message carrying the full object
// to every connected UI socket — once per accepted PUT, never coalesced.
func TestHandlePutPrefs_AcceptedRequests(t *testing.T) {
	t.Parallel()

	type row struct {
		name   string
		before []string // accepted PUTs applied first, each broadcasting the stored object
		body   string
		want   string // overlay on defaultPrefs
	}
	tests := []row{
		{name: "unknown fields alongside a known one are ignored", body: `{"view":"tiles","bogus":123}`, want: `{"view":"tiles"}`},
		{name: "view only leaves density untouched", before: []string{`{"density":"3x2"}`}, body: `{"view":"tiles"}`, want: `{"view":"tiles","density":"3x2"}`},
		{name: "density only leaves view untouched, a second PUT broadcasts again", before: []string{`{"view":"tiles"}`}, body: `{"density":"3x2"}`, want: `{"view":"tiles","density":"3x2"}`},
		{name: "view and density in one request", body: `{"view":"tiles","density":"3x2"}`, want: `{"view":"tiles","density":"3x2"}`},
		{name: "usageModel alone", body: `{"usageModel":"Opus"}`, want: `{"usageModel":"Opus"}`},
		{name: "usageModel exactly 32 chars", body: `{"usageModel":"` + strings.Repeat("x", 32) + `"}`, want: `{"usageModel":"` + strings.Repeat("x", 32) + `"}`},
		{name: "usageModel is trimmed before persisting", body: `{"usageModel":"  Opus  "}`, want: `{"usageModel":"Opus"}`},
		{name: "usageModel alongside view and density", body: `{"view":"tiles","density":"3x2","usageModel":"Opus"}`, want: `{"view":"tiles","density":"3x2","usageModel":"Opus"}`},
		{name: "usageModel only leaves view and density untouched", before: []string{`{"view":"tiles","density":"3x2"}`}, body: `{"usageModel":"Opus"}`, want: `{"view":"tiles","density":"3x2","usageModel":"Opus"}`},
		{name: "railSort only leaves other fields untouched", before: []string{`{"view":"tiles","density":"3x2","usageModel":"Opus"}`}, body: `{"railSort":"attention"}`, want: `{"view":"tiles","density":"3x2","usageModel":"Opus","railSort":"attention"}`},
		{name: "theme follow round-trips after an override", before: []string{`{"theme":"dark"}`}, body: `{"theme":"follow"}`, want: `{"theme":"follow"}`},
		{name: "theme only leaves other fields untouched", before: []string{`{"view":"tiles","density":"3x2","usageModel":"Opus","railSort":"attention"}`}, body: `{"theme":"dark"}`, want: `{"view":"tiles","density":"3x2","usageModel":"Opus","railSort":"attention","theme":"dark"}`},
		{name: "railDensity alone", body: `{"railDensity":"expanded"}`, want: `{"railDensity":"expanded"}`},
		{name: "railActivity alone", body: `{"railActivity":"both"}`, want: `{"railActivity":"both"}`},
		{name: "railDensity and railActivity in one request", body: `{"railDensity":"compact","railActivity":"both"}`, want: `{"railDensity":"compact","railActivity":"both"}`},
		{name: "railDensity and railActivity broadcast together", body: `{"railDensity":"expanded","railActivity":"reply"}`, want: `{"railDensity":"expanded","railActivity":"reply"}`},
		{name: "railDensity only leaves other fields untouched", before: []string{`{"view":"tiles","density":"3x2","railActivity":"prompt"}`}, body: `{"railDensity":"compact"}`, want: `{"view":"tiles","density":"3x2","railActivity":"prompt","railDensity":"compact"}`},
		{name: "railActivity only leaves other fields untouched", before: []string{`{"view":"tiles","railDensity":"expanded"}`}, body: `{"railActivity":"reply"}`, want: `{"view":"tiles","railDensity":"expanded","railActivity":"reply"}`},
		{name: "hideEnded on keeps every other field", before: []string{`{"view":"tiles","density":"3x2","theme":"dark","usageModel":"Opus","hideEnded":false}`}, body: `{"hideEnded":true}`, want: `{"view":"tiles","density":"3x2","theme":"dark","usageModel":"Opus","hideEnded":true}`},
		{name: "hideEnded off after on keeps every other field", before: []string{`{"view":"tiles","density":"3x2","theme":"dark","usageModel":"Opus","hideEnded":true}`}, body: `{"hideEnded":false}`, want: `{"view":"tiles","density":"3x2","theme":"dark","usageModel":"Opus","hideEnded":false}`},
		{name: "hideEnded off alongside density, earlier fields survive", before: []string{`{"hideEnded":true}`, `{"view":"tiles"}`}, body: `{"hideEnded":false,"density":"3x2"}`, want: `{"view":"tiles","density":"3x2"}`},
		{
			name:   "partial notifications merge, keys from earlier PUTs survive",
			before: []string{`{"railSort":"attention"}`, `{"notifications":{"sound":false,"events":{"turnFinished":true}}}`},
			body:   `{"notifications":{"channel":"inpage"}}`,
			want:   `{"railSort":"attention","notifications":{"sound":false,"channel":"inpage","events":{"turnFinished":true}}}`,
		},
	}
	for _, v := range []string{"manual", "attention"} {
		tests = append(tests, row{name: "railSort " + v, body: `{"railSort":"` + v + `"}`, want: `{"railSort":"` + v + `"}`})
	}
	// The daemon never interprets theme beyond its pattern; the client owns the registry.
	for _, v := range []string{"follow", "dark", "light", "instrument", "a", "dark-daltonized", strings.Repeat("a", 32)} {
		tests = append(tests, row{name: "theme accepts " + v, body: `{"theme":"` + v + `"}`, want: `{"theme":"` + v + `"}`})
	}
	for _, v := range []string{"compact", "comfortable", "expanded"} {
		tests = append(tests, row{name: "railDensity " + v, body: `{"railDensity":"` + v + `"}`, want: `{"railDensity":"` + v + `"}`})
	}
	for _, v := range []string{"turn", "prompt", "reply", "both"} {
		tests = append(tests, row{name: "railActivity " + v, body: `{"railActivity":"` + v + `"}`, want: `{"railActivity":"` + v + `"}`})
	}
	// A PUT of any other field leaves a stored hideEnded alone.
	for _, body := range []string{`{"view":"tiles"}`, `{"theme":"dark"}`, `{"railDensity":"compact"}`, `{"updateCheck":false}`} {
		tests = append(tests, row{
			name: "hideEnded survives " + body, before: []string{`{"hideEnded":true}`}, body: body,
			want: strings.TrimSuffix(body, "}") + `,"hideEnded":true}`,
		})
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			srv := newTestServer(t, ClaudeCodeInfo{})
			httpSrv := httptest.NewServer(srv.Handler())
			t.Cleanup(httpSrv.Close)
			socks := []*websocket.Conn{dialUISocket(t, httpSrv), dialUISocket(t, httpSrv)}
			for _, body := range tt.before {
				require.Equal(t, http.StatusNoContent, putPrefsRequest(t, srv, body).Code, body)
				stored := loadPrefs(context.Background(), srv.store)
				for i, c := range socks {
					assert.Equal(t, prefsMessage{Type: "prefs", Prefs: stored}, readJSON[prefsMessage](t, c), "socket %d after %s", i, body)
				}
			}

			rec := putPrefsRequest(t, srv, tt.body)

			require.Equal(t, http.StatusNoContent, rec.Code)
			want := wantPrefs(t, tt.want)
			assert.Equal(t, want, loadPrefs(context.Background(), srv.store))
			raw, ok, err := srv.store.KVGet(context.Background(), "prefs")
			require.NoError(t, err)
			require.True(t, ok)
			assert.JSONEq(t, mustJSON(t, want), raw, "the full object persists under the one prefs key")
			for i, c := range socks {
				assert.Equal(t, prefsMessage{Type: "prefs", Prefs: want}, readJSON[prefsMessage](t, c), "socket %d", i)
			}
			for _, c := range socks {
				assertNoPrefsMessageArrives(t, c)
			}
		})
	}
}

// TestLoadPrefs_StoredBlob: a bad kv row never fails a snapshot. Corrupt JSON loads
// every default; a well-formed row (hand-edited, or from a version with a since-removed
// value) falls back per field, so each invalid field loads its own default and every
// other stored field survives.
func TestLoadPrefs_StoredBlob(t *testing.T) {
	t.Parallel()

	type row struct {
		name   string
		stored string
		want   string // overlay on defaultPrefs
	}
	tests := []row{
		{"corrupt JSON loads every default", `{not valid json`, ``},
		{"invalid view falls back, density survives", `{"view":"sideways","density":"3x2"}`, `{"density":"3x2"}`},
		{"invalid usageModel falls back to Fable", `{"view":"tiles","density":"3x2","usageModel":""}`, `{"view":"tiles","density":"3x2"}`},
		{"invalid railSort falls back to manual", `{"view":"tiles","density":"3x2","usageModel":"Opus","railSort":"bogus"}`, `{"view":"tiles","density":"3x2","usageModel":"Opus"}`},
		{
			"invalid theme falls back to follow",
			`{"view":"tiles","density":"3x2","usageModel":"Opus","railSort":"attention","theme":"BAD VALUE"}`,
			`{"view":"tiles","density":"3x2","usageModel":"Opus","railSort":"attention"}`,
		},
		{"invalid railDensity falls back to comfortable", `{"view":"tiles","railDensity":"cosy","railActivity":"prompt"}`, `{"view":"tiles","railActivity":"prompt"}`},
		{"invalid railActivity falls back to turn", `{"view":"tiles","railDensity":"expanded","railActivity":"summary"}`, `{"view":"tiles","railDensity":"expanded"}`},
		{"blob without notifications", `{"view":"tiles","density":"3x2"}`, `{"view":"tiles","density":"3x2"}`},
		{
			"bad notification keys load defaults, others stay",
			`{"view":"tiles","density":"3x2","notifications":{"channel":"zzz","sound":false,"fiveHourAt":"x"}}`,
			`{"view":"tiles","density":"3x2","notifications":{"sound":false}}`,
		},
		{"notifications not an object", `{"view":"tiles","density":"3x2","notifications":7}`, `{"view":"tiles","density":"3x2"}`},
	}
	// A missing or non-boolean hideEnded loads false and keeps every other stored field,
	// including a false updateCheck, whose *bool would fail a bad blob.
	const hideBase = `{"view":"tiles","density":"3x2","theme":"dark","updateCheck":false,"railDensity":"compact"`
	for _, h := range []struct{ name, stored, want string }{
		{"absent", ``, `false`},
		{"string", `,"hideEnded":"true"`, `false`},
		{"number", `,"hideEnded":1`, `false`},
		{"null", `,"hideEnded":null`, `false`},
		{"object", `,"hideEnded":{}`, `false`},
		{"array", `,"hideEnded":[true]`, `false`},
		{"true", `,"hideEnded":true`, `true`},
	} {
		tests = append(tests, row{"hideEnded " + h.name, hideBase + h.stored + `}`, hideBase + `,"hideEnded":` + h.want + `}`})
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			srv := newTestServer(t, ClaudeCodeInfo{})
			require.NoError(t, srv.store.KVSet(context.Background(), "prefs", tt.stored))

			assert.Equal(t, wantPrefs(t, tt.want), loadPrefs(context.Background(), srv.store))
		})
	}
}

// restartAndReloadPrefs: it PUTs body against a Server backed by a
// fresh on-disk store, closes that store (simulating a daemon restart, since
// tmux/PTY state is irrelevant to prefs), reopens a second Server against the
// same path, and returns what that second Server loads.
func restartAndReloadPrefs(t *testing.T, body string) PrefsInfo {
	t.Helper()
	dbPath := filepath.Join(t.TempDir(), "muster.db")
	st1, err := openCopiedStore(context.Background(), dbPath, zerolog.Nop())
	require.NoError(t, err)

	srv1 := New(Config{
		Store: st1, Logger: zerolog.Nop(), UIToken: testUIToken, IngestToken: testIngestToken,
		WebDist: t.TempDir(), DaemonVersion: "test-version",
	})
	rec := putPrefsRequest(t, &testServer{Server: srv1}, body)
	require.Equal(t, http.StatusNoContent, rec.Code)
	require.NoError(t, st1.Close())

	st2, err := openCopiedStore(context.Background(), dbPath, zerolog.Nop())
	require.NoError(t, err)
	t.Cleanup(func() { _ = st2.Close() })
	srv2 := New(Config{
		Store: st2, Logger: zerolog.Nop(), UIToken: testUIToken, IngestToken: testIngestToken,
		WebDist: t.TempDir(), DaemonVersion: "test-version",
	})

	return loadPrefs(context.Background(), srv2.store)
}

// TestPrefs_PersistAcrossADaemonRestart: each pref field PUT against a fresh on-disk
// store is what a second Server opened against the same path loads (D10).
func TestPrefs_PersistAcrossADaemonRestart(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name string
		body string
	}{
		{"view and density", `{"view":"tiles","density":"3x2"}`},
		{"usageModel", `{"usageModel":"Opus"}`},
		{"railSort", `{"railSort":"attention"}`},
		{"theme", `{"theme":"dark"}`},
		{"railDensity and railActivity", `{"railDensity":"compact","railActivity":"both"}`},
		{"hideEnded and density", `{"hideEnded":true,"density":"3x2"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, wantPrefs(t, tt.body), restartAndReloadPrefs(t, tt.body))
		})
	}
}

// assertNoPrefsMessageArrives reads with a short deadline and requires that either the
// read times out (nothing arrived) or, if something did arrive, it never has type
// "prefs" — used to prove a rejected PUT broadcasts nothing, and that exactly one
// broadcast (not two) follows an accepted one.
func assertNoPrefsMessageArrives(t *testing.T, c *websocket.Conn) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 300*time.Millisecond)
	defer cancel()
	_, data, err := c.Read(ctx)
	if err != nil {
		return // timeout: nothing arrived, as expected
	}
	var msg struct {
		Type string `json:"type"`
	}
	require.NoError(t, json.Unmarshal(data, &msg))
	assert.NotEqual(t, "prefs", msg.Type, "no further prefs broadcast was expected")
}
