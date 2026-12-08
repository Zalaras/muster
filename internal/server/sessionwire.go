package server

import (
	"path/filepath"

	"github.com/Zalaras/muster/internal/session"
)

// sessionWire is the Session object's wire shape (kb:anchor/ws.session). It is
// server-package-local: the only Claude-Code-format-free translation from
// internal/session's domain type to what crosses the wire.
type sessionWire struct {
	ID            int64                 `json:"id"`
	Title         *string               `json:"title"`
	TitleOverride *string               `json:"titleOverride"`
	Note          *string               `json:"note"`
	State         string                `json:"state"`
	StateSince    string                `json:"stateSince"`
	Alive         bool                  `json:"alive"`
	EndedAt       *string               `json:"endedAt"`
	Attention     *sessionWireAttention `json:"attention"`
	Failure       *sessionWireFailure   `json:"failure"`
	Directory     string                `json:"directory"`
	Repo          *sessionWireRepo      `json:"repo"`
	// ClaudeLocation (kb:anchor/ws.session): where Claude is working when that is a
	// different checkout from Directory, null otherwise. Required key on every Session
	// object, so it carries no omitempty.
	ClaudeLocation  *sessionWireLocation      `json:"claudeLocation"`
	AddedDirs       []sessionWireLocation     `json:"addedDirs"`
	Model           *sessionWireModel         `json:"model"`
	PermissionMode  sessionWirePermissionMode `json:"permissionMode"`
	Context         sessionWireContext        `json:"context"`
	Cache           *sessionWireCache         `json:"cache"`
	LastActivity    *string                   `json:"lastActivity"`
	ClaudeSessionID *string                   `json:"claudeSessionId"`
	TmuxTarget      string                    `json:"tmuxTarget"`
	FirstLaunchHere bool                      `json:"firstLaunchHere"`
	Plugin          bool                      `json:"plugin"`
	CreatedAt       string                    `json:"createdAt"`
	Pinned          bool                      `json:"pinned"`
	RailPos         int64                     `json:"railPos"`
	// GroupID (kb:anchor/ws.session): the rail group the session belongs to, null = the
	// Ungrouped section. Required key on every Session object.
	GroupID *int64 `json:"groupId"`
	// Plan (kb:anchor/ws.session): the session's derived plan file, null until a
	// transcript has named a plan; once set, a planless scan keeps it
	// (kb:adr/reader-plan-sticky-once-named). Required key on every Session object.
	Plan          *sessionWirePlan `json:"plan"`
	ScratchpadDir *string          `json:"scratchpadDir"`
	// Unread/LastPrompt (kb:anchor/ws.session, kb:adr/rail-unread-inferred-from-live-terminal-client,
	// kb:adr/rail-activity-line-turn-aware-default-with-pref): required keys on every
	// Session object.
	Unread     bool    `json:"unread"`
	LastPrompt *string `json:"lastPrompt"`
	// BackgroundTasks (kb:anchor/ws.session, kb:adr/lifecycle-background-tasks-count-not-state):
	// the running background work the latest Stop reported; required key, 0 when none.
	BackgroundTasks int                       `json:"backgroundTasks"`
	Effort          *sessionWireEffort        `json:"effort"`
	EffortWarning   *sessionWireEffortWarning `json:"effortWarning"`
	ClaudeVersion   *sessionWireClaudeVersion `json:"claudeVersion"`
	RestartPending  bool                      `json:"restartPending"`
}

type sessionWireClaudeVersion struct {
	Running string `json:"running"`
	Behind  bool   `json:"behind"`
}

type sessionWireEffort struct {
	Level *string `json:"level"`
}

type sessionWireEffortWarning struct {
	Requested string  `json:"requested"`
	Actual    *string `json:"actual"`
	Model     *string `json:"model"`
}

type sessionWireAttention struct {
	Reason string `json:"reason"`
	Since  string `json:"since"`
}

type sessionWireFailure struct {
	Error   string `json:"error"`
	Message string `json:"message"`
}

type sessionWireRepo struct {
	Name       string  `json:"name"`
	Branch     *string `json:"branch"`
	IsWorktree bool    `json:"isWorktree"`
}

type sessionWireLocation struct {
	Directory string           `json:"directory"`
	Repo      *sessionWireRepo `json:"repo"`
}

type sessionWireModel struct {
	ID          string `json:"id"`
	DisplayName string `json:"displayName"`
}

type sessionWirePermissionMode struct {
	Value  string `json:"value"`
	Source string `json:"source"`
}

// sessionWireContext is the kb:anchor/ws.session context gauge: the three numeric fields are
// always all-null (unknown) or all-non-null, populated only once a routed status-line post
// has carried a non-null used-percentage; compactions is always live.
type sessionWireContext struct {
	UsedPct          *float64 `json:"usedPct"`
	TotalInputTokens *int64   `json:"totalInputTokens"`
	WindowSize       *int64   `json:"windowSize"`
	Compactions      int      `json:"compactions"`
}

type sessionWireCache struct {
	ExpiresAt  string `json:"expiresAt"`
	TTLSeconds int64  `json:"ttlSeconds"`
}

// sessionUpsertMessage is the WS `sessionUpsert` envelope (kb:anchor/ws.session-upsert).
type sessionUpsertMessage struct {
	Type    string      `json:"type"`
	Session sessionWire `json:"session"`
}

// sessionRemovedMessage is the WS `sessionRemoved` envelope (kb:anchor/ws.session-removed)
// — sent once per DELETE /api/sessions/{id}.
type sessionRemovedMessage struct {
	Type string `json:"type"`
	ID   int64  `json:"id"`
}

// sessionUpsertWire and sessionRemovedWire build the two envelopes session.Manager's
// OnUpsert/OnRemoved callbacks broadcast (New wires them, server.go) — the wire mapping
// lives here, beside the types it builds, not in the composition root.
func sessionUpsertWire(sess *session.Session) sessionUpsertMessage {
	return sessionUpsertMessage{Type: "sessionUpsert", Session: toWireSession(sess)}
}

func sessionRemovedWire(id int64) sessionRemovedMessage {
	return sessionRemovedMessage{Type: "sessionRemoved", ID: id}
}

// paneSnapshotWire is GET /api/sessions/{id}/pane's response shape (kb:anchor/sessions.pane).
type paneSnapshotWire struct {
	Text       string `json:"text"`
	CapturedAt string `json:"capturedAt"`
}

// toWireSession converts a session.Session to its wire shape. repo is null "when
// directory isn't a git checkout" (kb:anchor/ws.session) — session.Branch is authoritatively
// nil in exactly that case, so that's the single source of truth here; no separate is-git
// flag is needed.
func toWireSession(s *session.Session) sessionWire {
	w := sessionWire{
		ID:              s.ID,
		Title:           s.DisplayTitle(), // kb:adr/rename-muster-owned-title-override-wins: the display title, not the raw Title column
		TitleOverride:   s.TitleOverride,
		Note:            s.Note,
		State:           string(s.State),
		StateSince:      wireTime(s.StateSince),
		Alive:           s.Alive,
		Directory:       s.Directory,
		PermissionMode:  sessionWirePermissionMode{Value: string(s.PermissionMode), Source: s.PermissionModeSource},
		Context:         sessionWireContext{Compactions: s.Compactions},
		LastActivity:    s.LastActivity,
		TmuxTarget:      s.TmuxTarget,
		FirstLaunchHere: s.FirstLaunchHere,
		Plugin:          s.Plugin,
		CreatedAt:       wireTime(s.CreatedAt),
		Pinned:          s.Pinned,
		RailPos:         s.RailPos,
		GroupID:         s.GroupID,
		Plan:            toWireSessionPlan(s),
		ScratchpadDir:   wireScratchpadDir(s),
		Unread:          s.Unread,
		LastPrompt:      s.LastPrompt,
		BackgroundTasks: s.BackgroundTasks,
		EndedAt:         wireTimePtr(s.EndedAt),
		AddedDirs:       toWireAddedDirs(s.AddedDirs),
		RestartPending:  s.RestartPending,
	}
	if s.ClaudeVersion != "" {
		w.ClaudeVersion = &sessionWireClaudeVersion{Running: s.ClaudeVersion, Behind: s.ClaudeBehind}
	}

	if s.Attention != nil {
		w.Attention = &sessionWireAttention{Reason: s.Attention.Reason, Since: wireTime(s.Attention.Since)}
	}
	if s.Failure != nil {
		w.Failure = &sessionWireFailure{Error: s.Failure.Error, Message: s.Failure.Message}
	}
	if s.Branch != nil {
		w.Repo = &sessionWireRepo{Name: filepath.Base(s.Directory), Branch: s.Branch, IsWorktree: s.IsWorktree}
	}
	if s.ClaudeLocation != nil {
		w.ClaudeLocation = toWireLocation(s.ClaudeLocation)
	}
	if s.Model != nil {
		w.Model = &sessionWireModel{ID: s.Model.ID, DisplayName: s.Model.DisplayName}
	}
	if s.Context != nil {
		usedPct := s.Context.UsedPct
		totalInputTokens := s.Context.TotalInputTokens
		windowSize := s.Context.WindowSize
		w.Context.UsedPct = &usedPct
		w.Context.TotalInputTokens = &totalInputTokens
		w.Context.WindowSize = &windowSize
	}
	if s.Cache != nil {
		w.Cache = &sessionWireCache{ExpiresAt: wireTime(s.Cache.ExpiresAt), TTLSeconds: s.Cache.TTLSeconds}
	}
	if s.Effort != nil {
		w.Effort = &sessionWireEffort{Level: s.Effort.Level}
	}
	if s.EffortWarning != nil {
		w.EffortWarning = &sessionWireEffortWarning{Requested: s.EffortWarning.Requested, Actual: s.EffortWarning.Actual, Model: s.EffortWarning.Model}
	}
	if s.ClaudeSessionID != "" {
		v := s.ClaudeSessionID
		w.ClaudeSessionID = &v
	}
	return w
}

func toWireAddedDirs(dirs []session.Location) []sessionWireLocation {
	out := make([]sessionWireLocation, len(dirs))
	for i := range dirs {
		out[i] = *toWireLocation(&dirs[i])
	}
	return out
}

func toWireLocation(l *session.Location) *sessionWireLocation {
	w := &sessionWireLocation{Directory: l.Directory}
	if l.Repo != nil {
		branch := l.Repo.Branch
		w.Repo = &sessionWireRepo{Name: l.Repo.Name, Branch: &branch, IsWorktree: l.Repo.IsWorktree}
	}
	return w
}

// batchWire is the done / skipped / failed report of every batch endpoint
// (kb:anchor/sessions.end-many, kb:anchor/sessions.remove-many, kb:anchor/groups.delete),
// each list always an array, never null.
type batchWire struct {
	Done    []int64 `json:"done"`
	Skipped []int64 `json:"skipped"`
	Failed  []int64 `json:"failed"`
}

func toWireBatch(r session.BatchResult) batchWire {
	return batchWire{Done: nonNil(r.Done), Skipped: nonNil(r.Skipped), Failed: nonNil(r.Failed)}
}

// restartBatchWire is the restart endpoint's report (kb:anchor/sessions.restart-many): the
// batch shape plus the queued list.
type restartBatchWire struct {
	batchWire
	Queued []int64 `json:"queued"`
}

func toWireRestartBatch(r session.BatchResult) restartBatchWire {
	return restartBatchWire{batchWire: toWireBatch(r), Queued: nonNil(r.Queued)}
}

func nonNil(ids []int64) []int64 {
	if ids == nil {
		return []int64{}
	}
	return ids
}
