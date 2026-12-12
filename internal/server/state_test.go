package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/rs/zerolog"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestBuildSnapshot_M0Shape(t *testing.T) {
	t.Parallel()

	// The fixed snapshot — empty sessions, every usage field null except the two sources,
	// default prefs, terminals present as {} when none (kb:anchor/ws.shell-activity), groups
	// as [] and ungrouped at last place, expanded (kb:anchor/ws.groups). This
	// is the exact object kb:anchor/ws.snapshot pins, shared verbatim by GET /api/state and
	// the WS `snapshot` message.
	got, err := json.Marshal(buildSnapshot())
	require.NoError(t, err)

	assert.JSONEq(t, `{
		"sessions": [],
		"usage": {
			"fiveHour": null, "sevenDay": null, "sampledAt": null, "source": "subscription",
			"modelScoped": null, "modelScopedAt": null, "modelScopedError": null, "modelScopedSource": "subscription-api"
		},
		"prefs": {"view": "focus", "density": "2x2", "usageModel": "Fable", "railSort": "manual", "theme": "follow", "updateCheck": true, "railDensity": "comfortable", "railActivity": "turn", "hideEnded": false, "notifications": {"enabled": true, "channel": "auto", "sound": true, "fiveHourAt": 80, "sevenDayAt": 90, "events": {"permission": true, "turnFinished": false, "turnFailed": true, "sessionEnded": true, "fiveHour": true, "sevenDay": true, "limitReset": false, "claudeUpdated": true}}},
		"claudeTheme": {"family": "unknown"},
		"update": {
			"running": "", "install": "", "remedy": null, "canCheck": false, "available": null, "checkedAt": null, "installed": null,
			"apply": {"phase": "idle", "version": null, "error": null}
		},
		"terminals": {},
		"terminalsRev": 0,
		"groups": [],
		"ungrouped": {"pos": 0, "collapsed": false}
	}`, string(got))
}

func TestHandleState_ReturnsSnapshotJSON(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	req := httptest.NewRequest(http.MethodGet, "/api/state", nil)
	req.AddCookie(&http.Cookie{Name: cookieBaseName, Value: testUIToken})
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)

	require.Equal(t, http.StatusOK, rec.Code)
	assert.Equal(t, "application/json", rec.Header().Get("Content-Type"))

	var snap Snapshot
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &snap))
	assert.Empty(t, snap.Sessions)
	assert.Nil(t, snap.Usage.FiveHour)
	assert.Nil(t, snap.Usage.SevenDay)
	assert.Nil(t, snap.Usage.SampledAt)
	assert.Equal(t, "subscription", snap.Usage.Source)
	assert.Nil(t, snap.Usage.ModelScoped)
	assert.Nil(t, snap.Usage.ModelScopedAt)
	assert.Nil(t, snap.Usage.ModelScopedError)
	assert.Equal(t, "subscription-api", snap.Usage.ModelScopedSource)
	assert.Equal(t, "focus", snap.Prefs.View)
	assert.Equal(t, "2x2", snap.Prefs.Density)
	assert.Equal(t, "Fable", snap.Prefs.UsageModel)
	assert.Equal(t, "manual", snap.Prefs.RailSort)
	assert.Equal(t, "follow", snap.Prefs.Theme)
	assert.Equal(t, "unknown", snap.ClaudeTheme.Family)
}

// TestCurrentSnapshot_FreshDaemonHasFollowThemeAndUnknownFamily checks directly: a
// fresh daemon built with the zero-value (polling-disabled) Config has prefs.theme
// "follow" and claudeTheme.family "unknown" — the same assertion as
// TestHandleState_ReturnsSnapshotJSON's added lines, but against currentSnapshot
// directly rather than only through the HTTP handler.
func TestCurrentSnapshot_FreshDaemonHasFollowThemeAndUnknownFamily(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	snap := srv.currentSnapshot(context.Background())

	assert.Equal(t, "follow", snap.Prefs.Theme)
	assert.Equal(t, "unknown", snap.ClaudeTheme.Family)
}

// TestCurrentSnapshot_UsesThemePollerCurrentFamilyWhenPollingEnabled covers the
// wiring in currentSnapshot: once the theme poller has read a known family, a snapshot
// reflects it rather than the fixed "unknown" default buildSnapshot returns. tick() is
// called directly (not Start()) so the test has no goroutine-timing dependency.
func TestCurrentSnapshot_UsesThemePollerCurrentFamilyWhenPollingEnabled(t *testing.T) {
	t.Parallel()

	configPath := filepath.Join(t.TempDir(), "claude-config.json")
	require.NoError(t, os.WriteFile(configPath, []byte(`{"theme":"light"}`), 0o600))

	dbPath := filepath.Join(t.TempDir(), "muster.db")
	st, err := openCopiedStore(context.Background(), dbPath, zerolog.Nop())
	require.NoError(t, err)
	t.Cleanup(func() { _ = st.Close() })

	srv := New(Config{
		Store: st, Logger: zerolog.Nop(), UIToken: testUIToken, IngestToken: testIngestToken,
		WebDist: t.TempDir(), DaemonVersion: "test-version",
		Theme: ThemeConfig{Poll: time.Hour, ConfigFile: configPath},
	})
	require.NotNil(t, srv.theme.poller)
	srv.theme.poller.tick(context.Background())

	snap := srv.currentSnapshot(context.Background())

	assert.Equal(t, "light", snap.ClaudeTheme.Family)
}

// TestCurrentSnapshot_LoadsPersistedPrefsFromKV covers the currentSnapshot half of
// the persisted-prefs requirement directly (the daemon-restart half lives in prefs_test.go): once a prefs PUT
// has landed in kv, a later snapshot (GET /api/state or the WS `snapshot`) reflects it,
// not the fixed default buildSnapshot returns.
func TestCurrentSnapshot_LoadsPersistedPrefsFromKV(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	rec := putPrefsRequest(t, srv, `{"view":"tiles","density":"3x2"}`)
	require.Equal(t, http.StatusNoContent, rec.Code)

	req := httptest.NewRequest(http.MethodGet, "/api/state", nil)
	req.AddCookie(&http.Cookie{Name: cookieBaseName, Value: testUIToken})
	out := httptest.NewRecorder()
	srv.Handler().ServeHTTP(out, req)

	var snap Snapshot
	require.NoError(t, json.Unmarshal(out.Body.Bytes(), &snap))
	assert.Equal(t, "tiles", snap.Prefs.View)
	assert.Equal(t, "3x2", snap.Prefs.Density)
}
