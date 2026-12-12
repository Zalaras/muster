package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/coder/websocket"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestMergeNotificationPrefs_Strict(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name    string
		raw     string
		wantMsg string
		check   func(t *testing.T, p NotificationPrefs)
	}{
		{"partial: one key", `{"sound":false}`, "", func(t *testing.T, p NotificationPrefs) {
			want := defaultNotificationPrefs()
			want.Sound = false
			assert.Equal(t, want, p)
		}},
		{"partial: one event key leaves its siblings", `{"events":{"turnFinished":true}}`, "", func(t *testing.T, p NotificationPrefs) {
			want := defaultNotificationPrefs()
			want.Events.TurnFinished = true
			assert.Equal(t, want, p)
		}},
		{"thresholds and channel", `{"channel":"inpage","fiveHourAt":50,"sevenDayAt":100}`, "", func(t *testing.T, p NotificationPrefs) {
			assert.Equal(t, "inpage", p.Channel)
			assert.Equal(t, 50, p.FiveHourAt)
			assert.Equal(t, 100, p.SevenDayAt)
		}},
		{"empty object changes nothing", `{}`, "", func(t *testing.T, p NotificationPrefs) { assert.Equal(t, defaultNotificationPrefs(), p) }},
		{"unknown keys ignored", `{"bogus":1}`, "", func(t *testing.T, p NotificationPrefs) { assert.Equal(t, defaultNotificationPrefs(), p) }},
		{"not an object", `[]`, "notifications must be an object", nil},
		{"enabled not bool", `{"enabled":"yes"}`, "notifications.enabled must be a boolean", nil},
		{"enabled null", `{"enabled":null}`, "notifications.enabled must be a boolean", nil},
		{"sound not bool", `{"sound":1}`, "notifications.sound must be a boolean", nil},
		{"bad channel", `{"channel":"popup"}`, "notifications.channel must be one of auto, browser, inpage", nil},
		{"bad fiveHourAt", `{"fiveHourAt":85}`, "notifications.fiveHourAt must be one of 50, 75, 80, 90, 95, 100", nil},
		{"fiveHourAt string", `{"fiveHourAt":"80"}`, "notifications.fiveHourAt must be one of 50, 75, 80, 90, 95, 100", nil},
		{"bad sevenDayAt", `{"sevenDayAt":0}`, "notifications.sevenDayAt must be one of 50, 75, 80, 90, 95, 100", nil},
		{"bad event value", `{"events":{"limitReset":"on"}}`, "notifications.events.limitReset must be a boolean", nil},
		{"events not an object", `{"events":true}`, "notifications.events must be an object", nil},
		{"one bad value refuses the lot", `{"sound":false,"channel":"x"}`, "notifications.channel must be one of auto, browser, inpage", nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			got, msg := mergeNotificationPrefs(defaultNotificationPrefs(), json.RawMessage(tt.raw), true)
			assert.Equal(t, tt.wantMsg, msg)
			if tt.wantMsg != "" {
				assert.Equal(t, defaultNotificationPrefs(), got, "a refused merge returns the base untouched")
				return
			}
			tt.check(t, got)
		})
	}
}

// D3: the lenient path keeps every good key and loads the default for each bad one.
func TestMergeNotificationPrefs_LenientSkipsBadKeys(t *testing.T) {
	t.Parallel()

	raw := json.RawMessage(`{"sound":false,"channel":"x","fiveHourAt":7,"events":{"permission":false,"turnFailed":"no","limitReset":true}}`)

	got, msg := mergeNotificationPrefs(defaultNotificationPrefs(), raw, false)

	assert.Empty(t, msg)
	want := defaultNotificationPrefs()
	want.Sound = false
	want.Events.Permission = false
	want.Events.LimitReset = true
	assert.Equal(t, want, got)
}

func TestMergeNotificationPrefs_LenientToleratesGarbage(t *testing.T) {
	t.Parallel()

	for _, raw := range []string{``, `null`, `"x"`, `[1]`, `{"events":5}`} {
		got, msg := mergeNotificationPrefs(defaultNotificationPrefs(), json.RawMessage(raw), false)
		assert.Empty(t, msg, raw)
		assert.Equal(t, defaultNotificationPrefs(), got, raw)
	}
}

func TestLoadPrefs_NotificationsDefaultsAndPartialCorruption(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name   string
		stored string
		want   func(p *PrefsInfo)
	}{
		{"blob without notifications", `{"view":"tiles","density":"3x2"}`, func(*PrefsInfo) {}},
		{"bad keys load defaults, others stay", `{"view":"tiles","density":"3x2","notifications":{"channel":"zzz","sound":false,"fiveHourAt":"x"}}`,
			func(p *PrefsInfo) { p.Notifications.Sound = false }},
		{"notifications not an object", `{"view":"tiles","density":"3x2","notifications":7}`, func(*PrefsInfo) {}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			srv := newTestServer(t, ClaudeCodeInfo{})
			require.NoError(t, srv.store.KVSet(context.Background(), "prefs", tt.stored))

			got := loadPrefs(context.Background(), srv.store)

			want := defaultPrefs()
			want.View, want.Density = "tiles", "3x2"
			tt.want(&want)
			assert.Equal(t, want, got)
		})
	}
}

func TestLoadPrefs_DefaultNotifications(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	assert.JSONEq(t, defaultNotificationsJSON, mustJSON(t, loadPrefs(context.Background(), srv.store).Notifications))
}

func mustJSON(t *testing.T, v any) string {
	t.Helper()
	b, err := json.Marshal(v)
	require.NoError(t, err)
	return string(b)
}

// D1: a partial notifications PUT changes only the named keys, persists them and echoes
// the full object to every socket.
func TestHandlePutPrefs_PartialNotificationsMergeAndEchoToEverySocket(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	httpSrv := httptest.NewServer(srv.Handler())
	t.Cleanup(httpSrv.Close)
	wsURL := "ws" + httpSrv.URL[len("http"):] + "/ws"
	var socks []*websocket.Conn
	for range 2 {
		c, err := dialWS(t, wsURL, nil)
		require.NoError(t, err)
		defer func() { _ = c.CloseNow() }()
		_ = readJSON[helloWire](t, c)
		_ = readJSON[snapshotWire](t, c)
		socks = append(socks, c)
	}
	require.Equal(t, http.StatusNoContent, putPrefsRequest(t, srv, `{"railSort":"attention"}`).Code)
	for _, s := range socks {
		_ = readJSON[map[string]any](t, s)
	}

	require.Equal(t, http.StatusNoContent, putPrefsRequest(t, srv, `{"notifications":{"sound":false,"events":{"turnFinished":true}}}`).Code)
	require.Equal(t, http.StatusNoContent, putPrefsRequest(t, srv, `{"notifications":{"channel":"inpage"}}`).Code)

	got := loadPrefs(context.Background(), srv.store)
	want := defaultNotificationPrefs()
	want.Sound = false
	want.Events.TurnFinished = true
	want.Channel = "inpage"
	assert.Equal(t, want, got.Notifications, "keys from earlier PUTs survive a later partial PUT")
	assert.Equal(t, "attention", got.RailSort, "other prefs untouched")
	for i, s := range socks {
		first := readJSON[struct {
			Prefs PrefsInfo `json:"prefs"`
		}](t, s)
		second := readJSON[struct {
			Type  string    `json:"type"`
			Prefs PrefsInfo `json:"prefs"`
		}](t, s)
		assert.Equal(t, "prefs", second.Type, "socket %d", i)
		assert.Equal(t, want, second.Prefs.Notifications, "socket %d receives the full object", i)
		assert.Equal(t, "attention", second.Prefs.RailSort)
		assert.False(t, first.Prefs.Notifications.Sound)
	}
}

// D2: a refused value names its dotted field; nothing is persisted or broadcast.
func TestHandlePutPrefs_InvalidNotificationsIs400NamingTheField(t *testing.T) {
	t.Parallel()

	tests := []struct{ body, msg string }{
		{`{"notifications":{"channel":"x"}}`, "notifications.channel must be one of auto, browser, inpage"},
		{`{"notifications":{"fiveHourAt":85}}`, "notifications.fiveHourAt must be one of 50, 75, 80, 90, 95, 100"},
		{`{"notifications":{"events":{"sessionEnded":"y"}}}`, "notifications.events.sessionEnded must be a boolean"},
		{`{"notifications":{"enabled":1}}`, "notifications.enabled must be a boolean"},
		{`{"notifications":"on"}`, "notifications must be an object"},
	}
	for _, tt := range tests {
		t.Run(tt.msg, func(t *testing.T) {
			t.Parallel()

			srv := newTestServer(t, ClaudeCodeInfo{})

			rec := putPrefsRequest(t, srv, tt.body)

			assert.Equal(t, http.StatusBadRequest, rec.Code)
			assert.Equal(t, "invalid_request", decodeErrorCode(t, rec))
			assert.Equal(t, tt.msg, decodeErrorMessage(t, rec))
			_, ok, err := srv.store.KVGet(context.Background(), "prefs")
			require.NoError(t, err)
			assert.False(t, ok, "a refused PUT persists nothing")
		})
	}
}

func TestHandlePutPrefs_NullNotificationsAloneIsNotAField(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	rec := putPrefsRequest(t, srv, `{"notifications":null}`)

	assert.Equal(t, http.StatusBadRequest, rec.Code)
}
