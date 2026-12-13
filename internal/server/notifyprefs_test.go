package server

import (
	"encoding/json"
	"testing"

	"github.com/stretchr/testify/assert"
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
