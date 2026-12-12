package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strconv"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type prefsWireWithHideEnded struct {
	Type  string `json:"type"`
	Prefs struct {
		View       string `json:"view"`
		Density    string `json:"density"`
		Theme      string `json:"theme"`
		UsageModel string `json:"usageModel"`
		HideEnded  *bool  `json:"hideEnded"`
	} `json:"prefs"`
}

func errorMessage(t *testing.T, rec *httptest.ResponseRecorder) string {
	t.Helper()
	var envelope struct {
		Error struct {
			Message string `json:"message"`
		} `json:"error"`
	}
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &envelope))
	return envelope.Error.Message
}

// D4: the defaults before any PUT carry hideEnded false.
func TestLoadPrefs_DefaultHideEndedIsFalse(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	got := loadPrefs(context.Background(), srv.store)
	assert.False(t, got.HideEnded)

	raw, err := json.Marshal(got)
	require.NoError(t, err)
	assert.Contains(t, string(raw), `"hideEnded":false`, "always present in the echo, never omitted")
}

// D1: PUT hideEnded stores it and broadcasts the whole prefs object with every other
// field unchanged, from a non-default starting state and in both directions.
func TestHandlePutPrefs_HideEndedStoresAndBroadcastsWholeObject(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name string
		body string
		want bool
	}{
		{"on", `{"hideEnded":true}`, true},
		{"off after on", `{"hideEnded":false}`, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			srv := newTestServer(t, ClaudeCodeInfo{})
			require.Equal(t, http.StatusNoContent, putPrefsRequest(t, srv,
				`{"view":"tiles","density":"3x2","theme":"dark","usageModel":"Opus","hideEnded":`+strconv.FormatBool(!tt.want)+`}`).Code)

			httpSrv := httptest.NewServer(srv.Handler())
			t.Cleanup(httpSrv.Close)
			c, err := dialWS(t, "ws"+httpSrv.URL[len("http"):]+"/ws", nil)
			require.NoError(t, err)
			defer func() { _ = c.CloseNow() }()
			_ = readJSON[helloWire](t, c)
			_ = readJSON[snapshotWire](t, c)

			require.Equal(t, http.StatusNoContent, putPrefsRequest(t, srv, tt.body).Code)

			msg := readJSON[prefsWireWithHideEnded](t, c)
			assert.Equal(t, "prefs", msg.Type)
			require.NotNil(t, msg.Prefs.HideEnded)
			assert.Equal(t, tt.want, *msg.Prefs.HideEnded)
			assert.Equal(t, "tiles", msg.Prefs.View)
			assert.Equal(t, "3x2", msg.Prefs.Density)
			assert.Equal(t, "dark", msg.Prefs.Theme)
			assert.Equal(t, "Opus", msg.Prefs.UsageModel)
			assertNoPrefsMessageArrives(t, c)

			raw, ok, err := srv.store.KVGet(context.Background(), "prefs")
			require.NoError(t, err)
			require.True(t, ok)
			assert.Contains(t, raw, `"hideEnded":`+strconv.FormatBool(tt.want))
		})
	}
}

// A PUT of any other field leaves a stored hideEnded alone, and hideEnded is accepted
// alongside another field in one request.
func TestHandlePutPrefs_HideEndedIsIndependentOfOtherFields(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	require.Equal(t, http.StatusNoContent, putPrefsRequest(t, srv, `{"hideEnded":true}`).Code)

	for _, body := range []string{`{"view":"tiles"}`, `{"theme":"dark"}`, `{"railDensity":"compact"}`, `{"updateCheck":false}`} {
		require.Equal(t, http.StatusNoContent, putPrefsRequest(t, srv, body).Code, body)
		assert.True(t, loadPrefs(context.Background(), srv.store).HideEnded, "after %s", body)
	}

	require.Equal(t, http.StatusNoContent, putPrefsRequest(t, srv, `{"hideEnded":false,"density":"3x2"}`).Code)
	got := loadPrefs(context.Background(), srv.store)
	assert.False(t, got.HideEnded)
	assert.Equal(t, "3x2", got.Density)
	assert.Equal(t, "tiles", got.View, "earlier fields survive")
}

// D2: a stored blob without hideEnded, or with a non-boolean one, loads false and keeps
// every other stored field (including a false updateCheck, whose *bool would fail a bad blob).
func TestLoadPrefs_HideEndedAbsentOrNonBooleanLoadsFalse(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name   string
		hide   string
		wantOn bool
	}{
		{"absent", ``, false},
		{"string", `,"hideEnded":"true"`, false},
		{"number", `,"hideEnded":1`, false},
		{"null", `,"hideEnded":null`, false},
		{"object", `,"hideEnded":{}`, false},
		{"array", `,"hideEnded":[true]`, false},
		{"true", `,"hideEnded":true`, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			srv := newTestServer(t, ClaudeCodeInfo{})
			require.NoError(t, srv.store.KVSet(context.Background(), "prefs",
				`{"view":"tiles","density":"3x2","theme":"dark","updateCheck":false,"railDensity":"compact"`+tt.hide+`}`))

			got := loadPrefs(context.Background(), srv.store)

			assert.Equal(t, tt.wantOn, got.HideEnded)
			assert.Equal(t, "tiles", got.View)
			assert.Equal(t, "3x2", got.Density)
			assert.Equal(t, "dark", got.Theme)
			assert.Equal(t, "compact", got.RailDensity)
			assert.False(t, got.UpdateCheck, "a bad hideEnded must not fail the whole blob")
		})
	}
}

// D3: a non-boolean hideEnded is a 400 with the contract's message, from a state where
// hideEnded is on, and nothing (including a valid sibling field) persists or broadcasts.
func TestHandlePutPrefs_NonBooleanHideEndedIs400(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name string
		body string
	}{
		{"string", `{"hideEnded":"true"}`},
		{"number", `{"hideEnded":1}`},
		{"object", `{"hideEnded":{}}`},
		{"array", `{"hideEnded":[]}`},
		{"with a valid sibling", `{"view":"tiles","hideEnded":"yes"}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			srv := newTestServer(t, ClaudeCodeInfo{})
			require.Equal(t, http.StatusNoContent, putPrefsRequest(t, srv, `{"hideEnded":true}`).Code)

			httpSrv := httptest.NewServer(srv.Handler())
			t.Cleanup(httpSrv.Close)
			c, err := dialWS(t, "ws"+httpSrv.URL[len("http"):]+"/ws", nil)
			require.NoError(t, err)
			defer func() { _ = c.CloseNow() }()
			_ = readJSON[helloWire](t, c)
			_ = readJSON[snapshotWire](t, c)

			rec := putPrefsRequest(t, srv, tt.body)

			assert.Equal(t, http.StatusBadRequest, rec.Code)
			assert.Equal(t, "invalid_request", decodeErrorCode(t, rec))
			assert.Equal(t, "hideEnded must be a boolean", errorMessage(t, rec))
			got := loadPrefs(context.Background(), srv.store)
			assert.True(t, got.HideEnded)
			assert.Equal(t, "focus", got.View, "the valid sibling must not apply")
			assertNoPrefsMessageArrives(t, c)
		})
	}
}

// The no-known-field message lists hideEnded; a JSON null hideEnded counts as absent.
func TestHandlePutPrefs_NoFieldMessageListsHideEnded(t *testing.T) {
	t.Parallel()

	for _, body := range []string{`{}`, `{"hideEnded":null}`} {
		srv := newTestServer(t, ClaudeCodeInfo{})

		rec := putPrefsRequest(t, srv, body)

		assert.Equal(t, http.StatusBadRequest, rec.Code, body)
		assert.Equal(t, "at least one of view, density, usageModel, railSort, theme, railDensity, railActivity, updateCheck, hideEnded or notifications is required", errorMessage(t, rec))
	}
}

func TestPrefs_HideEndedSurvivesADaemonRestart(t *testing.T) {
	t.Parallel()

	got := restartAndReloadPrefs(t, `{"hideEnded":true,"density":"3x2"}`)

	assert.True(t, got.HideEnded)
	assert.Equal(t, "3x2", got.Density)
}
