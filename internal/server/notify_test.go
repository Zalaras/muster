package server

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/rs/zerolog"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/session"
	"github.com/Zalaras/muster/internal/usage"
)

type fakeNotifySessions struct{ list []*session.Session }

func (s *fakeNotifySessions) List() []*session.Session { return s.list }

// notifyHarness is a notifyFeature on a real store with a controlled clock and one fake
// websocket outbox per tab.
type notifyHarness struct {
	t        *testing.T
	srv      *testServer
	f        *notifyFeature
	sessions *fakeNotifySessions
	clock    time.Time
	outbox   map[string]chan any
	conns    map[string]*websocket.Conn
}

func newNotifyHarness(t *testing.T) *notifyHarness {
	t.Helper()
	srv := newTestServer(t, ClaudeCodeInfo{})
	h := &notifyHarness{
		t: t, srv: srv, sessions: &fakeNotifySessions{},
		clock:  time.Date(2026, 12, 1, 12, 0, 0, 0, time.UTC),
		outbox: map[string]chan any{}, conns: map[string]*websocket.Conn{},
	}
	h.rebuild()
	return h
}

// rebuild makes a fresh feature on the same store, as a daemon restart does.
func (h *notifyHarness) rebuild() {
	h.f = newNotifyFeature(h.srv.store, newWSHub(zerolog.Nop()), h.sessions, zerolog.Nop())
	h.f.now = func() time.Time { return h.clock }
	h.f.browserOf = func(context.Context, string) *string { b := "Chrome"; return &b }
	h.outbox = map[string]chan any{}
	h.conns = map[string]*websocket.Conn{}
}

func (h *notifyHarness) advance(d time.Duration) { h.clock = h.clock.Add(d) }

func (h *notifyHarness) setPrefs(body string) {
	h.t.Helper()
	require.Equal(h.t, http.StatusNoContent, putPrefsRequest(h.t, h.srv, `{"notifications":`+body+`}`).Code)
}

// tab opens a socket named id and reports its presence.
func (h *notifyHarness) tab(id string, visible, focused bool, permission string) {
	h.t.Helper()
	conn := &websocket.Conn{}
	h.conns[id] = conn
	h.outbox[id] = h.f.hub.add(conn)
	h.f.attach(id, conn)
	h.presence(id, visible, focused, permission)
}

func (h *notifyHarness) presence(id string, visible, focused bool, permission string) {
	h.t.Helper()
	require.True(h.t, h.f.setPresence(context.Background(), id, tabPresence{visible: visible, focused: focused, permission: permission}))
}

func (h *notifyHarness) sent(id string) []notifyMessage {
	var out []notifyMessage
	for {
		select {
		case m := <-h.outbox[id]:
			msg, ok := m.(notifyMessage)
			require.True(h.t, ok, "only notify messages travel here: %T", m)
			out = append(out, msg)
		default:
			return out
		}
	}
}

// seed makes a session row (so memory rows can reference it) and returns its Session.
func (h *notifyHarness) seed(state session.State, alive bool) *session.Session {
	h.t.Helper()
	id := seedSessionRow(h.t, h.srv, nil)
	s := &session.Session{ID: id, State: state, Alive: alive}
	h.sessions.list = append(h.sessions.list, s)
	return s
}

func (h *notifyHarness) memory(id int64) (string, bool) {
	rows, err := h.srv.store.NotifySessions(context.Background())
	require.NoError(h.t, err)
	r, ok := rows[id]
	return r.Event, ok
}

func (h *notifyHarness) move(s *session.Session, state session.State, alive bool) {
	s.State, s.Alive = state, alive
	h.f.observe(s)
}

func TestNotify_TransitionsDeliverToOneTabWithTheWireFields(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	h.setPrefs(`{"events":{"turnFinished":true}}`)
	s := h.seed(session.StateWorking, true)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")

	h.move(s, session.StateIdle, true)

	got := h.sent("tab-aaaaaa")
	require.Len(t, got, 1)
	assert.Equal(t, "notify", got[0].Type)
	assert.Equal(t, "turnFinished", got[0].Event)
	assert.Equal(t, "browser", got[0].Channel)
	assert.True(t, got[0].Sound)
	require.NotNil(t, got[0].SessionID)
	assert.Equal(t, s.ID, *got[0].SessionID)
	assert.Nil(t, got[0].Error)
	assert.Nil(t, got[0].Usage)
	assert.Nil(t, got[0].ClaudeCode)
	assert.NotEmpty(t, got[0].ID)
}

func TestNotify_TurnFailedCarriesTheErrorTokenOnly(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	s := h.seed(session.StateWorking, true)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "denied")
	s.Failure = &session.Failure{Error: "rate_limit", Message: "secret prompt text"}

	h.move(s, session.StateFailed, true)

	got := h.sent("tab-aaaaaa")
	require.Len(t, got, 1)
	assert.Equal(t, "turnFailed", got[0].Event)
	assert.Equal(t, "inpage", got[0].Channel)
	require.NotNil(t, got[0].Error)
	assert.Equal(t, "rate_limit", *got[0].Error)
	raw, err := json.Marshal(got[0])
	require.NoError(t, err)
	assert.NotContains(t, string(raw), "secret prompt text", "REQ-20: no message text on the wire")
}

func TestNotify_IdsAreDistinct(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	s := h.seed(session.StateWorking, true)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")

	h.move(s, session.StateNeedsInput, true)
	h.advance(time.Minute)
	h.move(s, session.StateWorking, true)
	h.move(s, session.StateNeedsInput, true)

	got := h.sent("tab-aaaaaa")
	require.Len(t, got, 2)
	assert.NotEqual(t, got[0].ID, got[1].ID)
}

// D11 at the feature: exactly one socket of two receives it.
func TestNotify_TwoTabsExactlyOneReceives(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	s := h.seed(session.StateWorking, true)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "default")
	h.advance(time.Second)
	h.tab("tab-bbbbbb", false, false, "granted")

	h.move(s, session.StateNeedsInput, true)

	assert.Empty(t, h.sent("tab-aaaaaa"))
	got := h.sent("tab-bbbbbb")
	require.Len(t, got, 1)
	assert.Equal(t, "browser", got[0].Channel)
}

func TestNotify_BrowserChoiceWithNoGrantedTabDropsAndHoldsNothing(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	h.setPrefs(`{"channel":"browser"}`)
	s := h.seed(session.StateWorking, true)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "denied")

	h.move(s, session.StateNeedsInput, true)
	h.presence("tab-aaaaaa", false, false, "granted")

	assert.Empty(t, h.sent("tab-aaaaaa"), "dropped, not held, so a later grant sends nothing")
}

// D4/D5/D6 at the feature: only decisions from known, alive-to-alive or dying moves.
func TestNotify_NoEventBeforeStartAfterQuiesceOrForUnknownSession(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	s := h.seed(session.StateWorking, true)
	h.tab("tab-aaaaaa", false, false, "granted")

	h.move(s, session.StateNeedsInput, true)
	assert.Empty(t, h.sent("tab-aaaaaa"), "before Start nothing is judged")

	h.f.Start()
	h.move(s, session.StateWorking, true)
	stranger := &session.Session{ID: 424242, State: session.StateWorking, Alive: true}
	stranger.State = session.StateNeedsInput
	h.f.observe(stranger)
	assert.Empty(t, h.sent("tab-aaaaaa"), "a session first seen after Start has no previous state to compare")

	h.f.quiesce()
	h.move(s, session.StateNeedsInput, true)
	h.move(s, session.StateWorking, false)
	h.f.onUsage(usage.Snapshot{FiveHour: &usage.Bucket{UsedPct: 99, ResetsAt: h.clock.Add(time.Hour)}})
	h.f.onClaudeCode(ClaudeCodeInfo{Installed: ptr("2.1.1")})
	h.f.onClaudeCode(ClaudeCodeInfo{Installed: ptr("2.1.2")})
	assert.Empty(t, h.sent("tab-aaaaaa"), "D6: no event once shutdown has begun")
}

func TestNotify_SessionEndedOnceAndResumeIsSilent(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	s := h.seed(session.StateWorking, true)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")

	h.move(s, session.StateWorking, false)
	h.move(s, session.StateWorking, false)
	h.advance(time.Minute)
	h.move(s, session.StateIdle, true)
	h.move(s, session.StateWorking, true)

	got := h.sent("tab-aaaaaa")
	require.Len(t, got, 1)
	assert.Equal(t, "sessionEnded", got[0].Event)
}

func TestNotify_SwitchedOffEventsAreRecordedButNotSent(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name  string
		prefs string
	}{
		{"master switch off", `{"enabled":false}`},
		{"event switch off", `{"events":{"permission":false}}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			h := newNotifyHarness(t)
			h.setPrefs(tt.prefs)
			s := h.seed(session.StateWorking, true)
			h.f.Start()
			h.tab("tab-aaaaaa", false, false, "granted")

			h.move(s, session.StateNeedsInput, true)

			assert.Empty(t, h.sent("tab-aaaaaa"))
			event, ok := h.memory(s.ID)
			assert.True(t, ok)
			assert.Equal(t, "permission", event, "memory is recorded per transition, sent or not")
		})
	}
}

// D7.
func TestNotify_FlapRuleSuppressesTheSameEventWithinFiveSeconds(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name string
		gap  time.Duration
		want int
	}{
		{"1s later", time.Second, 1},
		{"just under 5s", 5*time.Second - time.Millisecond, 1},
		{"exactly 5s", 5 * time.Second, 2},
		{"6s later", 6 * time.Second, 2},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			h := newNotifyHarness(t)
			s := h.seed(session.StateWorking, true)
			h.f.Start()
			h.tab("tab-aaaaaa", false, false, "granted")

			h.move(s, session.StateNeedsInput, true)
			h.move(s, session.StateWorking, true)
			h.advance(tt.gap)
			h.move(s, session.StateNeedsInput, true)

			assert.Len(t, h.sent("tab-aaaaaa"), tt.want)
		})
	}
}

func TestNotify_FlapRuleIsPerSessionAndPerEvent(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	a := h.seed(session.StateWorking, true)
	b := h.seed(session.StateWorking, true)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")

	h.move(a, session.StateNeedsInput, true)
	h.move(b, session.StateNeedsInput, true)
	h.move(a, session.StateFailed, true)

	assert.Len(t, h.sent("tab-aaaaaa"), 3, "another session or another event is not a flap")
}

// D12.
func TestNotify_QuietWhileAnyTabIsLooking(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name            string
		visible, focus  bool
		wantSessionSent bool
	}{
		{"visible and focused is quiet", true, true, false},
		{"visible only notifies", true, false, true},
		{"focused only notifies", false, true, true},
		{"hidden notifies", false, false, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			h := newNotifyHarness(t)
			s := h.seed(session.StateWorking, true)
			h.f.Start()
			h.tab("tab-aaaaaa", tt.visible, tt.focus, "granted")
			h.tab("tab-bbbbbb", false, false, "granted")

			h.move(s, session.StateNeedsInput, true)
			h.f.onUsage(usage.Snapshot{FiveHour: &usage.Bucket{UsedPct: 85, ResetsAt: h.clock.Add(time.Hour)}})
			h.f.onClaudeCode(ClaudeCodeInfo{Installed: ptr("2.1.1")})
			h.f.onClaudeCode(ClaudeCodeInfo{Installed: ptr("2.1.2")})

			var events []string
			for _, id := range []string{"tab-aaaaaa", "tab-bbbbbb"} {
				for _, m := range h.sent(id) {
					events = append(events, m.Event)
				}
			}
			assert.Contains(t, events, "fiveHour", "usage events are never quiet")
			assert.Contains(t, events, "claudeUpdated", "Claude Code events are never quiet")
			assert.Equal(t, tt.wantSessionSent, contains(events, "permission"))
		})
	}
}

func contains(xs []string, s string) bool {
	for _, x := range xs {
		if x == s {
			return true
		}
	}
	return false
}

func TestNotify_QuietEventIsStillRecordedForTheFlapRule(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	s := h.seed(session.StateWorking, true)
	h.f.Start()
	h.tab("tab-aaaaaa", true, true, "granted")

	h.move(s, session.StateNeedsInput, true)

	event, ok := h.memory(s.ID)
	assert.True(t, ok)
	assert.Equal(t, "permission", event)
}

// D13.
func TestNotify_HeldEventIsDeliveredWhenATabAppearsWithinTenSeconds(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name string
		wait time.Duration
		want int
	}{
		{"after 9s", 9 * time.Second, 1},
		{"after 10s", 10 * time.Second, 0},
		{"after 11s", 11 * time.Second, 0},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			h := newNotifyHarness(t)
			s := h.seed(session.StateWorking, true)
			h.f.Start()

			h.move(s, session.StateNeedsInput, true)
			h.advance(tt.wait)
			h.tab("tab-aaaaaa", false, false, "granted")

			assert.Len(t, h.sent("tab-aaaaaa"), tt.want)
		})
	}
}

func TestNotify_HeldEventGoesToExactlyOneTabAndOnlyOnce(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	s := h.seed(session.StateWorking, true)
	h.f.Start()
	h.move(s, session.StateNeedsInput, true)

	h.tab("tab-aaaaaa", false, false, "granted")
	h.tab("tab-bbbbbb", false, false, "granted")
	h.presence("tab-bbbbbb", false, false, "granted")

	total := len(h.sent("tab-aaaaaa")) + len(h.sent("tab-bbbbbb"))
	assert.Equal(t, 1, total)
}

func TestNotify_HeldSessionEventStaysQuietIfTheTabIsLooking(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	s := h.seed(session.StateWorking, true)
	h.f.Start()
	h.move(s, session.StateNeedsInput, true)

	h.tab("tab-aaaaaa", true, true, "granted")

	assert.Empty(t, h.sent("tab-aaaaaa"))
}

// D14.
func TestNotify_RestartScan(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name     string
		state    session.State
		alive    bool
		row      string // "" means no memory row
		wantSent []string
		wantMem  string
	}{
		{"unchanged needs_input", session.StateNeedsInput, true, "permission", nil, "permission"},
		{"pane died while down", session.StateWorking, false, "permission", []string{"sessionEnded"}, "sessionEnded"},
		{"turn finished while down", session.StateIdle, true, "permission", []string{"turnFinished"}, "turnFinished"},
		{"first start: needs_input recorded silently", session.StateNeedsInput, true, "", nil, "permission"},
		{"first start: dead recorded silently", session.StateIdle, false, "", nil, "sessionEnded"},
		{"working has no event", session.StateWorking, true, "permission", nil, "permission"},
		{"working, no row, nothing recorded", session.StateWorking, true, "", nil, ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			h := newNotifyHarness(t)
			h.setPrefs(`{"events":{"turnFinished":true}}`)
			s := h.seed(tt.state, tt.alive)
			if tt.row != "" {
				require.NoError(t, h.srv.store.SetNotifySession(context.Background(), s.ID, tt.row, h.clock.Add(-time.Hour)))
			}
			h.rebuild()
			h.tab("tab-aaaaaa", false, false, "granted")

			h.f.Start()

			var events []string
			for _, m := range h.sent("tab-aaaaaa") {
				events = append(events, m.Event)
			}
			assert.Equal(t, tt.wantSent, events)
			mem, _ := h.memory(s.ID)
			assert.Equal(t, tt.wantMem, mem)
		})
	}
}

func TestNotify_RestartWithEverythingUnchangedSendsNothingAcrossManySessions(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	h.setPrefs(`{"events":{"turnFinished":true}}`)
	a := h.seed(session.StateNeedsInput, true)
	b := h.seed(session.StateIdle, true)
	c := h.seed(session.StateFailed, true)
	d := h.seed(session.StateWorking, false)
	for _, s := range []*session.Session{a, b, c, d} {
		require.NoError(t, h.srv.store.SetNotifySession(context.Background(), s.ID, eventOf(seenOf(s)), h.clock))
	}
	h.rebuild()
	h.tab("tab-aaaaaa", false, false, "granted")

	h.f.Start()

	assert.Empty(t, h.sent("tab-aaaaaa"))
}

// D15 at the feature: a removal forgets that session only.
func TestNotify_RemovedForgetsOnlyThatSession(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	a := h.seed(session.StateWorking, true)
	b := h.seed(session.StateWorking, true)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")
	h.move(a, session.StateNeedsInput, true)
	h.move(b, session.StateNeedsInput, true)
	_ = h.sent("tab-aaaaaa")

	h.f.removed(a.ID)

	h.f.mu.Lock()
	defer h.f.mu.Unlock()
	assert.NotContains(t, h.f.last, a.ID)
	assert.NotContains(t, h.f.prev, a.ID)
	assert.Contains(t, h.f.last, b.ID, "recording or removing one session leaves the others")
	assert.Contains(t, h.f.prev, b.ID)
}

// D8/D9 at the feature.
func TestNotify_UsageThresholdFiresOncePerWindowAndSurvivesRestart(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")
	resets := h.clock.Add(2 * time.Hour)
	snap := func(pct float64) usage.Snapshot {
		return usage.Snapshot{FiveHour: &usage.Bucket{UsedPct: pct, ResetsAt: resets}}
	}

	h.f.onUsage(snap(70))
	h.f.onUsage(snap(81))
	h.f.onUsage(snap(95))

	got := h.sent("tab-aaaaaa")
	require.Len(t, got, 1)
	assert.Equal(t, "fiveHour", got[0].Event)
	assert.Nil(t, got[0].SessionID)
	require.NotNil(t, got[0].Usage)
	assert.Equal(t, "fiveHour", got[0].Usage.Window)
	require.NotNil(t, got[0].Usage.Threshold)
	assert.Equal(t, 80, *got[0].Usage.Threshold)
	assert.Equal(t, wireTime(resets), got[0].Usage.ResetsAt)

	h.rebuild()
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")
	h.f.onUsage(snap(95))
	assert.Empty(t, h.sent("tab-aaaaaa"), "a restart's first fetch re-fires nothing remembered")
}

func TestNotify_SevenDayUsesItsOwnThresholdAndSwitch(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	h.setPrefs(`{"sevenDayAt":50,"events":{"fiveHour":false}}`)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")
	resets := h.clock.Add(24 * time.Hour)

	h.f.onUsage(usage.Snapshot{
		FiveHour: &usage.Bucket{UsedPct: 99, ResetsAt: resets},
		SevenDay: &usage.Bucket{UsedPct: 55, ResetsAt: resets},
	})

	got := h.sent("tab-aaaaaa")
	require.Len(t, got, 1)
	assert.Equal(t, "sevenDay", got[0].Event)
	assert.Equal(t, 50, *got[0].Usage.Threshold)
}

func TestNotify_LimitResetOnlyAfterReaching100(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	h.setPrefs(`{"events":{"limitReset":true,"fiveHour":false}}`)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")
	r1 := h.clock.Add(time.Hour)
	r2 := r1.Add(5 * time.Hour)
	r3 := r2.Add(5 * time.Hour)

	h.f.onUsage(usage.Snapshot{FiveHour: &usage.Bucket{UsedPct: 100, ResetsAt: r1}})
	assert.Empty(t, h.sent("tab-aaaaaa"))
	h.f.onUsage(usage.Snapshot{FiveHour: &usage.Bucket{UsedPct: 4, ResetsAt: r2}})
	got := h.sent("tab-aaaaaa")
	require.Len(t, got, 1)
	assert.Equal(t, "limitReset", got[0].Event)
	require.NotNil(t, got[0].Usage)
	assert.Nil(t, got[0].Usage.Threshold)
	h.f.onUsage(usage.Snapshot{FiveHour: &usage.Bucket{UsedPct: 4, ResetsAt: r3}})
	assert.Empty(t, h.sent("tab-aaaaaa"), "window r2 never reached 100")
}

func TestNotify_UsageWithNilBucketsIsIgnored(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")

	h.f.onUsage(usage.Snapshot{})

	assert.Empty(t, h.sent("tab-aaaaaa"))
}

// D10.
func TestNotify_ClaudeUpdatedFiresOncePerChangeBetweenKnownVersions(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")

	h.f.onClaudeCode(ClaudeCodeInfo{Installed: nil, Status: "unknown"})
	h.f.onClaudeCode(ClaudeCodeInfo{Installed: ptr("2.1.1"), Status: "ok"})
	assert.Empty(t, h.sent("tab-aaaaaa"), "the first known version is recorded without firing")
	h.f.onClaudeCode(ClaudeCodeInfo{Installed: ptr("2.1.1"), Status: "ok"})
	h.f.onClaudeCode(ClaudeCodeInfo{Installed: nil, Status: "unknown"})
	h.f.onClaudeCode(ClaudeCodeInfo{Installed: ptr("2.1.1"), Status: "ok"})
	assert.Empty(t, h.sent("tab-aaaaaa"), "an unknown check leaves memory untouched, no phantom change")
	h.f.onClaudeCode(ClaudeCodeInfo{Installed: ptr("2.1.2"), Status: "newer"})

	got := h.sent("tab-aaaaaa")
	require.Len(t, got, 1)
	assert.Equal(t, "claudeUpdated", got[0].Event)
	require.NotNil(t, got[0].ClaudeCode)
	assert.Equal(t, notifyClaudePart{From: "2.1.1", To: "2.1.2", Status: "newer"}, *got[0].ClaudeCode)
}

func TestNotify_ClaudeVersionMemorySurvivesRestartAndFirstStartIsSilent(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")
	h.f.onClaudeCode(ClaudeCodeInfo{Installed: ptr("2.1.1")})

	h.rebuild()
	h.f.Start()
	h.tab("tab-aaaaaa", false, false, "granted")
	h.f.onClaudeCode(ClaudeCodeInfo{Installed: ptr("2.1.1")})
	assert.Empty(t, h.sent("tab-aaaaaa"), "same version after a restart")
	h.f.onClaudeCode(ClaudeCodeInfo{Installed: ptr("2.1.3")})
	assert.Len(t, h.sent("tab-aaaaaa"), 1, "a change made while down is announced")
}

// D16: Send test notification.
func TestNotify_TestNotificationResolution(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name       string
		prefs      string
		permission string
		wantChan   string
		wantReason string
	}{
		{"auto granted", `{}`, "granted", "browser", ""},
		{"auto denied", `{}`, "denied", "inpage", ""},
		{"auto default", `{}`, "default", "inpage", ""},
		{"auto unsupported", `{}`, "unsupported", "inpage", ""},
		{"browser granted", `{"channel":"browser"}`, "granted", "browser", ""},
		{"browser denied", `{"channel":"browser"}`, "denied", "", "browser-not-allowed"},
		{"browser default", `{"channel":"browser"}`, "default", "", "browser-not-allowed"},
		{"browser unsupported", `{"channel":"browser"}`, "unsupported", "", "browser-not-allowed"},
		{"inpage denied", `{"channel":"inpage"}`, "denied", "inpage", ""},
		{"disabled", `{"enabled":false}`, "granted", "", "off"},
		{"disabled beats browser-not-allowed", `{"enabled":false,"channel":"browser"}`, "denied", "", "off"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			h := newNotifyHarness(t)
			h.setPrefs(tt.prefs)
			h.tab("tab-aaaaaa", true, true, tt.permission)

			rec := h.post("/api/notify/test", `{"tab":"tab-aaaaaa"}`)

			require.Equal(t, http.StatusOK, rec.Code)
			var resp struct{ Channel, Reason *string }
			require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &resp))
			sent := h.sent("tab-aaaaaa")
			if tt.wantChan != "" {
				require.NotNil(t, resp.Channel)
				assert.Equal(t, tt.wantChan, *resp.Channel)
				assert.Nil(t, resp.Reason)
				require.Len(t, sent, 1)
				assert.Equal(t, "test", sent[0].Event)
				assert.Equal(t, tt.wantChan, sent[0].Channel)
				assert.Nil(t, sent[0].SessionID)
				return
			}
			assert.Nil(t, resp.Channel)
			require.NotNil(t, resp.Reason)
			assert.Equal(t, tt.wantReason, *resp.Reason)
			assert.Empty(t, sent)
		})
	}
}

func TestNotify_TestNotificationIgnoresQuietRuleAndOtherTabs(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	h.tab("tab-aaaaaa", true, true, "granted")
	h.tab("tab-bbbbbb", false, false, "granted")

	rec := h.post("/api/notify/test", `{"tab":"tab-aaaaaa"}`)

	require.Equal(t, http.StatusOK, rec.Code)
	assert.Len(t, h.sent("tab-aaaaaa"), 1, "the asking tab receives it even while looking")
	assert.Empty(t, h.sent("tab-bbbbbb"))
}

func TestNotify_TestNotificationErrors(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name, body string
		status     int
		code       string
	}{
		{"missing tab", `{}`, 400, "invalid_request"},
		{"bad json", `x`, 400, "invalid_request"},
		{"unknown tab", `{"tab":"nope-nope"}`, 404, "unknown_tab"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			h := newNotifyHarness(t)

			rec := h.post("/api/notify/test", tt.body)

			assert.Equal(t, tt.status, rec.Code)
			assert.Equal(t, tt.code, decodeErrorCode(t, rec))
		})
	}
}

func TestNotify_TestNotificationBeforeAnyPresenceIsUnknownTab(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	conn := &websocket.Conn{}
	h.f.hub.add(conn)
	h.f.attach("tab-aaaaaa", conn)

	rec := h.post("/api/notify/test", `{"tab":"tab-aaaaaa"}`)

	assert.Equal(t, http.StatusNotFound, rec.Code)
}

func (h *notifyHarness) post(path, body string) *httptest.ResponseRecorder {
	return h.request(http.MethodPost, path, body)
}

func (h *notifyHarness) request(method, path, body string) *httptest.ResponseRecorder {
	mux := http.NewServeMux()
	h.f.mount(mux, func(next http.Handler) http.Handler { return next })
	rec := httptest.NewRecorder()
	mux.ServeHTTP(rec, httptest.NewRequest(method, path, strings.NewReader(body)))
	return rec
}

// D17.
func TestNotify_PresenceHandler(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name   string
		body   string
		status int
		msg    string
	}{
		{"ok", `{"tab":"tab-aaaaaa","visible":true,"focused":false,"permission":"granted"}`, 200, ""},
		{"unknown tab", `{"tab":"tab-zzzzzz","visible":true,"focused":false,"permission":"granted"}`, 404, "unknown_tab"},
		{"missing tab", `{"visible":true,"focused":false,"permission":"granted"}`, 400, "tab is required"},
		{"missing visible", `{"tab":"tab-aaaaaa","focused":false,"permission":"granted"}`, 400, "visible is required"},
		{"missing focused", `{"tab":"tab-aaaaaa","visible":true,"permission":"granted"}`, 400, "focused is required"},
		{"missing permission", `{"tab":"tab-aaaaaa","visible":true,"focused":false}`, 400, "permission must be one of granted, denied, default, unsupported"},
		{"bad permission", `{"tab":"tab-aaaaaa","visible":true,"focused":false,"permission":"yes"}`, 400, "permission must be one of granted, denied, default, unsupported"},
		{"visible wrong type", `{"tab":"tab-aaaaaa","visible":"y","focused":false,"permission":"granted"}`, 400, "visible must be a bool"},
		{"not json", `nope`, 400, "invalid JSON body"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			h := newNotifyHarness(t)
			conn := &websocket.Conn{}
			h.f.hub.add(conn)
			h.f.attach("tab-aaaaaa", conn)

			rec := h.request(http.MethodPut, "/api/notify/presence", tt.body)

			assert.Equal(t, tt.status, rec.Code)
			switch tt.status {
			case 200:
				assert.JSONEq(t, `{"browser":"Chrome"}`, rec.Body.String())
			case 404:
				assert.Equal(t, "unknown_tab", decodeErrorCode(t, rec))
			default:
				assert.Equal(t, "invalid_request", decodeErrorCode(t, rec))
				assert.Equal(t, tt.msg, decodeErrorMessage(t, rec))
			}
		})
	}
}

func TestNotify_PresenceReportsNullBrowserWhenUnidentifiedAndCachesIt(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	calls := 0
	h.f.browserOf = func(context.Context, string) *string { calls++; return nil }
	conn := &websocket.Conn{}
	h.f.hub.add(conn)
	h.f.attach("tab-aaaaaa", conn)
	body := `{"tab":"tab-aaaaaa","visible":true,"focused":true,"permission":"default"}`

	rec := h.request(http.MethodPut, "/api/notify/presence", body)

	assert.JSONEq(t, `{"browser":null}`, rec.Body.String())
	h.f.setBrowserName("tab-aaaaaa", ptr("Arc"))
	rec = h.request(http.MethodPut, "/api/notify/presence", body)
	assert.JSONEq(t, `{"browser":"Arc"}`, rec.Body.String())
	assert.Equal(t, 1, calls, "an identified browser is not looked up again")
}

func TestNotify_DetachForgetsPresenceAndALaterSocketReplacesAnEarlier(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	h.tab("tab-aaaaaa", false, false, "granted")
	old := h.conns["tab-aaaaaa"]

	newer := &websocket.Conn{}
	newOutbox := h.f.hub.add(newer)
	h.f.attach("tab-aaaaaa", newer)
	h.f.detach("tab-aaaaaa", old)

	assert.False(t, h.f.setPresence(context.Background(), "nope-nope", tabPresence{}))
	assert.True(t, h.f.setPresence(context.Background(), "tab-aaaaaa", tabPresence{permission: "granted"}),
		"the old socket closing must not forget the newer one")
	h.f.detach("tab-aaaaaa", newer)
	assert.False(t, h.f.setPresence(context.Background(), "tab-aaaaaa", tabPresence{}), "closed socket: presence forgotten")
	_ = newOutbox
}

func TestNotify_ClosedTabIsNoLongerACandidate(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	s := h.seed(session.StateWorking, true)
	h.f.Start()
	h.tab("tab-aaaaaa", true, true, "granted")
	h.f.detach("tab-aaaaaa", h.conns["tab-aaaaaa"])
	h.tab("tab-bbbbbb", false, false, "granted")

	h.move(s, session.StateNeedsInput, true)

	assert.Empty(t, h.sent("tab-aaaaaa"))
	assert.Len(t, h.sent("tab-bbbbbb"), 1, "a closed looking tab no longer silences session events")
}

// D17 over the real seam: /ws?tab= attaches, closing the socket forgets the tab.
func TestNotify_WSTabParamAttachesAndCloseForgets(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	httpSrv := httptest.NewServer(srv.Handler())
	t.Cleanup(httpSrv.Close)
	wsURL := "ws" + httpSrv.URL[len("http"):] + "/ws"
	put := func(tab string) int {
		req, err := http.NewRequest(http.MethodPut, httpSrv.URL+"/api/notify/presence",
			strings.NewReader(`{"tab":"`+tab+`","visible":true,"focused":false,"permission":"default"}`))
		require.NoError(t, err)
		req.Header.Set("Cookie", authCookieHeader(t, wsURL))
		resp, err := http.DefaultClient.Do(req)
		require.NoError(t, err)
		_ = resp.Body.Close()
		return resp.StatusCode
	}

	assert.Equal(t, http.StatusNotFound, put("tab-wwwwww"), "presence racing the socket")
	c, err := dialWS(t, wsURL+"?tab=tab-wwwwww", nil)
	require.NoError(t, err)
	_ = readJSON[helloWire](t, c)
	_ = readJSON[snapshotWire](t, c)
	plain, err := dialWS(t, wsURL, nil)
	require.NoError(t, err)
	defer func() { _ = plain.CloseNow() }()
	bad, err := dialWS(t, wsURL+"?tab=short", nil)
	require.NoError(t, err)
	defer func() { _ = bad.CloseNow() }()

	assert.Equal(t, http.StatusOK, put("tab-wwwwww"))
	assert.Equal(t, http.StatusNotFound, put("short"), "an id outside the pattern never attaches")

	require.NoError(t, c.Close(websocket.StatusNormalClosure, ""))
	require.Eventually(t, func() bool { return put("tab-wwwwww") == http.StatusNotFound }, 5*time.Second, 20*time.Millisecond)
}

// Both doors into a restart: a change the daemon saw (observe) must leave memory equal to the
// current event, or the next Start scan re-announces it; a change with no event leaves the old
// row alone so a later real change still fires.
func TestNotify_RestartAfterObservedChangesAgreesWithMemory(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name     string
		state    session.State
		alive    bool
		row      string
		quiesce  bool // observe after quiesce (shutdown window) instead of while live
		moveTo   session.State
		moveLive bool
		resting  session.State // state at the second Start
		restLive bool
		wantSent []string
	}{
		{"permission row, session dies in the shutdown window", session.StateNeedsInput, true, "permission", true, session.StateNeedsInput, false, session.StateNeedsInput, false, nil},
		{"turnFinished row, session dies in the shutdown window", session.StateIdle, true, "turnFinished", true, session.StateIdle, false, session.StateIdle, false, nil},
		{"sessionEnded row, resumes to idle while live", session.StateWorking, false, "sessionEnded", false, session.StateIdle, true, session.StateIdle, true, nil},
		{"sessionEnded row, resumes to working then idles while down", session.StateWorking, false, "sessionEnded", false, session.StateWorking, true, session.StateIdle, true, []string{"turnFinished"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			h := newNotifyHarness(t)
			h.setPrefs(`{"events":{"turnFinished":true}}`)
			s := h.seed(tt.state, tt.alive)
			require.NoError(t, h.srv.store.SetNotifySession(context.Background(), s.ID, tt.row, h.clock.Add(-time.Hour)))
			h.rebuild()
			h.tab("tab-aaaaaa", false, false, "granted")
			h.f.Start()
			require.Empty(t, h.sent("tab-aaaaaa"), "the first scan sees no change")
			if tt.quiesce {
				h.f.quiesce()
			}

			h.move(s, tt.moveTo, tt.moveLive)
			h.sent("tab-aaaaaa")
			h.rebuild()
			h.tab("tab-bbbbbb", false, false, "granted")
			s.State, s.Alive = tt.resting, tt.restLive
			h.f.Start()

			var events []string
			for _, m := range h.sent("tab-bbbbbb") {
				events = append(events, m.Event)
			}
			assert.Equal(t, tt.wantSent, events)
		})
	}
}

func TestNotify_BrowserForLooksUpOncePerTabRetriesNilAndSkipsVanishedTabs(t *testing.T) {
	t.Parallel()

	h := newNotifyHarness(t)
	var answers []*string
	calls := 0
	h.f.browserOf = func(context.Context, string) *string {
		calls++
		a := answers[0]
		answers = answers[1:]
		return a
	}
	conn := &websocket.Conn{}
	h.f.hub.add(conn)
	h.f.attach("tab-aaaaaa", conn)
	ctx := context.Background()

	answers = []*string{nil, ptr("Arc")}
	assert.Nil(t, h.f.browserFor(ctx, "tab-aaaaaa", "127.0.0.1:1"))
	assert.Equal(t, 1, calls)
	assert.Equal(t, "Arc", *h.f.browserFor(ctx, "tab-aaaaaa", "127.0.0.1:1"), "a nil result is looked up again")
	assert.Equal(t, 2, calls)
	assert.Equal(t, "Arc", *h.f.browserFor(ctx, "tab-aaaaaa", "127.0.0.1:1"))
	assert.Equal(t, 2, calls, "a found name is cached")

	answers = []*string{ptr("Safari")}
	assert.Equal(t, "Safari", *h.f.browserFor(ctx, "tab-vanished", "127.0.0.1:2"))
	h.f.mu.Lock()
	_, cached := h.f.tabs["tab-vanished"]
	h.f.mu.Unlock()
	assert.False(t, cached, "a tab that is not registered is not created by the lookup")
	assert.Nil(t, h.f.browserName("tab-vanished"))
}
