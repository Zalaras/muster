package server

import (
	"context"
	"encoding/json"
	"strconv"
	"sync"
	"time"

	"github.com/coder/websocket"
	"github.com/rs/zerolog"

	"github.com/Zalaras/muster/internal/session"
	"github.com/Zalaras/muster/internal/store"
	"github.com/Zalaras/muster/internal/usage"
)

const (
	notifyUsageKVKey  = "notify.usage"
	notifyClaudeKVKey = "notify.claudeCode"

	notifyHoldWindow = 10 * time.Second
)

type notifyUsagePart struct {
	Window    string `json:"window"`
	Threshold *int   `json:"threshold"`
	ResetsAt  string `json:"resetsAt"`
}

type notifyClaudePart struct {
	From   string `json:"from"`
	To     string `json:"to"`
	Status string `json:"status"`
}

type notifyMessage struct {
	Type       string            `json:"type"`
	ID         string            `json:"id"`
	Event      string            `json:"event"`
	Channel    string            `json:"channel"`
	Sound      bool              `json:"sound"`
	SessionID  *int64            `json:"sessionId"`
	Error      *string           `json:"error"`
	Usage      *notifyUsagePart  `json:"usage"`
	ClaudeCode *notifyClaudePart `json:"claudeCode"`
}

type notifyEvent struct {
	event     string
	sessionID *int64
	err       *string
	usage     *notifyUsagePart
	claude    *notifyClaudePart
}

type heldEvent struct {
	ev    notifyEvent
	until time.Time
}

type notifyTab struct {
	conn        *websocket.Conn
	connectedAt time.Time
	focusedAt   time.Time
	presence    *tabPresence
	browser     *string
}

type notifySessions interface {
	List() []*session.Session
}

type notifyFeature struct {
	store     *store.Store
	hub       *wsHub
	sessions  notifySessions
	log       zerolog.Logger
	now       func() time.Time
	browserOf func(ctx context.Context, remoteAddr string) *string

	mu        sync.Mutex
	started   bool
	quiesced  bool
	prev      map[int64]sessionSeen
	last      map[int64]store.NotifySession
	usageMem  usageMemory
	claudeMem string
	tabs      map[string]*notifyTab
	held      []heldEvent
	seq       int64
}

func newNotifyFeature(st *store.Store, hub *wsHub, sessions notifySessions, log zerolog.Logger) *notifyFeature {
	f := &notifyFeature{
		store:     st,
		hub:       hub,
		sessions:  sessions,
		log:       log,
		now:       time.Now,
		browserOf: newBrowserFinder().identify,
		prev:      make(map[int64]sessionSeen),
		last:      make(map[int64]store.NotifySession),
		tabs:      make(map[string]*notifyTab),
	}
	if st != nil {
		f.loadMemory(context.Background())
	}
	return f
}

func (f *notifyFeature) loadMemory(ctx context.Context) {
	if rows, err := f.store.NotifySessions(ctx); err == nil {
		f.last = rows
	} else {
		f.log.Warn().Err(err).Msg("could not load notification memory; sessions are re-recorded silently")
	}
	if raw, ok, err := f.store.KVGet(ctx, notifyUsageKVKey); err == nil && ok {
		_ = json.Unmarshal([]byte(raw), &f.usageMem)
	}
	if raw, ok, err := f.store.KVGet(ctx, notifyClaudeKVKey); err == nil && ok {
		var m struct {
			Installed string `json:"installed"`
		}
		if json.Unmarshal([]byte(raw), &m) == nil {
			f.claudeMem = m.Installed
		}
	}
}

func (f *notifyFeature) Start() {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, sess := range f.sessions.List() {
		cur := seenOf(sess)
		f.prev[sess.ID] = cur
		event := eventOf(cur)
		if event == "" {
			continue
		}
		row, remembered := f.last[sess.ID]
		switch {
		case !remembered:
			f.recordLocked(sess.ID, event)
		case row.Event != event:
			f.sessionEventLocked(sess, event)
		}
	}
	f.started = true
}

func (f *notifyFeature) Stop(context.Context) { f.quiesce() }

func (f *notifyFeature) quiesce() {
	f.mu.Lock()
	f.quiesced = true
	f.mu.Unlock()
}

func (f *notifyFeature) observe(sess *session.Session) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if !f.started {
		return
	}
	cur := seenOf(sess)
	before, known := f.prev[sess.ID]
	f.prev[sess.ID] = cur
	if known && !f.quiesced {
		if event := eventBetween(before, cur); event != "" {
			f.sessionEventLocked(sess, event)
			return
		}
	}
	f.settleLocked(sess.ID, cur)
}

func (f *notifyFeature) settleLocked(id int64, cur sessionSeen) {
	event := eventOf(cur)
	if event == "" {
		return
	}
	if row, ok := f.last[id]; ok && row.Event == event {
		return
	}
	f.recordLocked(id, event)
}

func (f *notifyFeature) removed(id int64) {
	f.mu.Lock()
	defer f.mu.Unlock()
	delete(f.prev, id)
	delete(f.last, id)
}

func (f *notifyFeature) recordLocked(id int64, event string) (store.NotifySession, bool) {
	before, had := f.last[id]
	at := f.now()
	if err := f.store.SetNotifySession(context.Background(), id, event, at); err != nil {
		f.log.Warn().Err(err).Int64("session", id).Msg("could not record notification memory")
	}
	f.last[id] = store.NotifySession{Event: event, At: at}
	return before, had
}

func (f *notifyFeature) sessionEventLocked(sess *session.Session, event string) {
	before, had := f.recordLocked(sess.ID, event)
	if had && before.Event == event && f.now().Sub(before.At) < notifyFlapWindow {
		return
	}
	id := sess.ID
	ev := notifyEvent{event: event, sessionID: &id}
	if event == eventTurnFailed && sess.Failure != nil {
		token := sess.Failure.Error
		ev.err = &token
	}
	f.dispatchLocked(ev, loadPrefs(context.Background(), f.store).Notifications)
}

func (f *notifyFeature) onUsage(snap usage.Snapshot) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.quiesced {
		return
	}
	prefs := loadPrefs(context.Background(), f.store).Notifications
	before := f.usageMem
	f.judgeWindowLocked(eventFiveHour, snap.FiveHour, &f.usageMem.FiveHour, prefs.FiveHourAt, prefs)
	f.judgeWindowLocked(eventSevenDay, snap.SevenDay, &f.usageMem.SevenDay, prefs.SevenDayAt, prefs)
	if f.usageMem == before {
		return
	}
	encoded, err := json.Marshal(f.usageMem)
	if err == nil {
		err = f.store.KVSet(context.Background(), notifyUsageKVKey, string(encoded))
	}
	if err != nil {
		f.log.Warn().Err(err).Msg("could not persist usage notification memory")
	}
}

func (f *notifyFeature) judgeWindowLocked(window string, b *usage.Bucket, mem *windowMemory, at int, prefs NotificationPrefs) {
	if b == nil {
		return
	}
	next, fires := judgeWindow(*mem, b.UsedPct, b.ResetsAt, at)
	*mem = next
	for _, fire := range fires {
		part := &notifyUsagePart{Window: window, ResetsAt: wireTime(b.ResetsAt)}
		event := window
		if fire.limitReset {
			event = eventLimitReset
		} else {
			threshold := fire.threshold
			part.Threshold = &threshold
		}
		f.dispatchLocked(notifyEvent{event: event, usage: part}, prefs)
	}
}

func (f *notifyFeature) onClaudeCode(info ClaudeCodeInfo) {
	if info.Installed == nil {
		return
	}
	to := *info.Installed
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.quiesced || to == f.claudeMem {
		return
	}
	from := f.claudeMem
	f.claudeMem = to
	encoded, err := json.Marshal(map[string]string{"installed": to})
	if err == nil {
		err = f.store.KVSet(context.Background(), notifyClaudeKVKey, string(encoded))
	}
	if err != nil {
		f.log.Warn().Err(err).Msg("could not persist claude code notification memory")
	}
	if from == "" {
		return
	}
	f.dispatchLocked(notifyEvent{event: eventClaudeUpdated, claude: &notifyClaudePart{From: from, To: to, Status: info.Status}},
		loadPrefs(context.Background(), f.store).Notifications)
}

func (f *notifyFeature) candidatesLocked() []tabCandidate {
	out := make([]tabCandidate, 0, len(f.tabs))
	for id, t := range f.tabs {
		if t.presence == nil {
			continue
		}
		out = append(out, tabCandidate{id: id, presence: *t.presence, focusedAt: t.focusedAt, connectedAt: t.connectedAt})
	}
	return out
}

func (f *notifyFeature) dispatchLocked(ev notifyEvent, prefs NotificationPrefs) {
	if !prefs.Enabled || !prefs.Events.enabled(ev.event) {
		return
	}
	cands := f.candidatesLocked()
	if isSessionEvent(ev.event) && anyLooking(cands) {
		return
	}
	tab, channel, ok, none := chooseTab(cands, prefs.Channel)
	switch {
	case ok:
		f.sendLocked(tab.id, ev, channel, prefs.Sound)
	case none:
		f.pruneHeldLocked()
		f.held = append(f.held, heldEvent{ev: ev, until: f.now().Add(notifyHoldWindow)})
	}
}

func (f *notifyFeature) pruneHeldLocked() {
	now := f.now()
	kept := f.held[:0]
	for _, h := range f.held {
		if now.Before(h.until) {
			kept = append(kept, h)
		}
	}
	f.held = kept
}

func (f *notifyFeature) flushHeldLocked(ctx context.Context) {
	f.pruneHeldLocked()
	pending := f.held
	f.held = nil
	if len(pending) == 0 {
		return
	}
	prefs := loadPrefs(ctx, f.store).Notifications
	for _, h := range pending {
		f.dispatchLocked(h.ev, prefs)
	}
}

func (f *notifyFeature) sendLocked(tabID string, ev notifyEvent, channel string, sound bool) bool {
	f.seq++
	msg := notifyMessage{
		Type: "notify", ID: "n" + strconv.FormatInt(f.seq, 10), Event: ev.event, Channel: channel, Sound: sound,
		SessionID: ev.sessionID, Error: ev.err, Usage: ev.usage, ClaudeCode: ev.claude,
	}
	tab, ok := f.tabs[tabID]
	return ok && f.hub.sendTo(tab.conn, msg)
}

func (f *notifyFeature) attach(id string, conn *websocket.Conn) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.tabs[id] = &notifyTab{conn: conn, connectedAt: f.now()}
}

func (f *notifyFeature) detach(id string, conn *websocket.Conn) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if t, ok := f.tabs[id]; ok && t.conn == conn {
		delete(f.tabs, id)
	}
}

func (f *notifyFeature) setPresence(ctx context.Context, id string, p tabPresence) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	t, ok := f.tabs[id]
	if !ok {
		return false
	}
	t.presence = &p
	if p.focused {
		t.focusedAt = f.now()
	}
	f.flushHeldLocked(ctx)
	return true
}

func (f *notifyFeature) browserName(id string) *string {
	f.mu.Lock()
	defer f.mu.Unlock()
	if t, ok := f.tabs[id]; ok {
		return t.browser
	}
	return nil
}

func (f *notifyFeature) browserFor(ctx context.Context, id, remoteAddr string) *string {
	if cached := f.browserName(id); cached != nil {
		return cached
	}
	found := f.browserOf(ctx, remoteAddr)
	f.setBrowserName(id, found)
	return found
}

func (f *notifyFeature) setBrowserName(id string, name *string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if t, ok := f.tabs[id]; ok {
		t.browser = name
	}
}

func (f *notifyFeature) test(ctx context.Context, id string) (channel, reason *string, found bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	t, ok := f.tabs[id]
	if !ok || t.presence == nil {
		return nil, nil, false
	}
	prefs := loadPrefs(ctx, f.store).Notifications
	skip := func(why string) (*string, *string, bool) { return nil, &why, true }
	if !prefs.Enabled {
		return skip("off")
	}
	resolved := channelFor(prefs.Channel, t.presence.permission)
	if resolved == notifyChannelBrowser && t.presence.permission != permissionGranted {
		return skip("browser-not-allowed")
	}
	if !f.sendLocked(id, notifyEvent{event: eventTest}, resolved, prefs.Sound) {
		return skip("off")
	}
	return &resolved, nil, true
}
