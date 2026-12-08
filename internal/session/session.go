// Package session holds the state machine (kb:anchor/state) and the in-memory
// session registry that feeds it. It operates purely on claudecode.StateInput values
// and its own neutral fields — no Claude Code payload key or event name appears here
// (CLAUDE.md hard rule).
package session

import (
	"slices"
	"time"
	"unicode/utf8"

	"github.com/Zalaras/muster/internal/claudecode"
)

// State is one of the six displayed states (kb:anchor/state.displayed).
type State string

const (
	StateStarted    State = "started"
	StatePlanning   State = "planning"
	StateWorking    State = "working"
	StateNeedsInput State = "needs_input"
	StateFailed     State = "failed"
	StateIdle       State = "idle"
)

// PermissionMode is the latched last-known permission mode (kb:anchor/state.tracked).
// The four values are Claude Code's own `--permission-mode` vocabulary
// (kb:fact/permission-mode-no-flag-follows-configured-default), owned by
// internal/claudecode (CLAUDE.md hard rule) — this package's constants derive from that
// owner rather than re-declaring the literals, since session already imports claudecode
// (for StateInput), so this direction never cycles.
type PermissionMode string

const (
	PermissionDefault     PermissionMode = PermissionMode(claudecode.PermissionDefault)
	PermissionPlan        PermissionMode = PermissionMode(claudecode.PermissionPlan)
	PermissionAcceptEdits PermissionMode = PermissionMode(claudecode.PermissionAcceptEdits)
	// PermissionAuto is Claude Code's distinct "auto" mode, measured 2026-09-03 against
	// 2.1.259 (docs/history/spikes/canary-fields.md § Hook payloads, "Permission-mode probe"): reports
	// permission_mode "auto" on hooks; model-gated (falls back to "default" on haiku).
	PermissionAuto PermissionMode = PermissionMode(claudecode.PermissionAuto)
	// PermissionBypass is Claude Code's danger mode (kb:adr/launch-bypass-offered-with-danger-guardrails):
	// reports permission_mode "bypassPermissions" verbatim (kb:fact/bypass-permission-mode-on-wire).
	PermissionBypass PermissionMode = PermissionMode(claudecode.PermissionBypass)
)

// ValidPermissionMode reports whether s is one of PermissionModes. Delegates to
// claudecode.ValidPermissionMode, the one owner of the underlying set (internal/server's
// launcher validates incoming requests against claudecode.PermissionModes directly) —
// one validation, not two.
func ValidPermissionMode(s string) bool {
	return claudecode.ValidPermissionMode(s)
}

const (
	attentionPermission = "permission"
	attentionIdle       = "idle"
)

// Attention is non-nil iff State == StateNeedsInput.
type Attention struct {
	Reason string // "permission" | "idle"
	Since  time.Time
}

// Failure is non-nil iff State == StateFailed.
type Failure struct {
	Error   string // raw token, displayed verbatim, never switched on
	Message string
}

// Model is the session's model readout (kb:anchor/ws.session value semantics); both
// fields start at the launch value verbatim, a bind naming a different id sets both to that
// id, and a routed status-line post refreshes both whenever its model object is present.
// DisplayName is never empty.
type Model struct {
	ID          string
	DisplayName string
}

// Context is the session's live context-window gauge (kb:anchor/ws.session value
// semantics): UsedPct/TotalInputTokens/WindowSize are always all present together — a nil
// *Context means unknown, never a zero value. Populated only by a routed status-line post
// whose payload carries a non-null used-percentage; reset to nil by `/clear`.
type Context struct {
	UsedPct          float64
	TotalInputTokens int64
	WindowSize       int64
}

type Cache struct {
	ExpiresAt         time.Time
	TTLSeconds        int64
	Requests          *int64
	ReportedExpiresAt time.Time
}

// Session is one row of the kb:anchor/state state machine, held in memory and persisted on every
// mutation. Guard fields (currentPromptID/closedPromptIDs) are in-memory only — a
// daemon restart resets them.
type Session struct {
	ID                   int64
	TmuxTarget           string
	TmuxPane             string
	ClaudeSessionID      string // "" until bound
	RepoID               int64
	Directory            string  // the launch directory, fixed for the row's lifetime
	Branch               *string // nil iff Directory isn't a git checkout or HEAD is detached; refreshed by the repo poll
	IsWorktree           bool    // refreshed with Branch
	Title                *string // Claude's last-known name (status-line session_name, or launch --name until then)
	State                State
	StateSince           time.Time
	PermissionMode       PermissionMode
	PermissionModeSource string // "seed" | "hook"
	Model                *Model
	Context              *Context
	Cache                *Cache
	Compactions          int
	Attention            *Attention
	Failure              *Failure
	LastActivity         *string
	Alive                bool
	EndedAt              *time.Time
	FirstLaunchHere      bool
	Plugin               bool
	CreatedAt            time.Time

	// LastSnapshot/LastSnapshotAt (kb:anchor/sessions.pane): the last capture-pane text
	// and when it was captured. "" / zero means "never captured yet" — display source
	// only, never read by the state machine, never logged (may hold prompt text).
	LastSnapshot   string
	LastSnapshotAt time.Time

	// Pinned/RailPos (kb:adr/rail-order-daemon-owned-per-session-fields): user-owned
	// rail order. Display-only — never read by the state machine; mutated only by
	// railorder.go's pure applyPin/applyOrder, via Manager.SetPinned/SetOrder.
	Pinned  bool
	RailPos int64

	// GroupID (kb:adr/rail-groups-daemon-rows-whole-list-broadcast): the rail group this
	// session belongs to, nil = the Ungrouped section. Display-only — never read by the state
	// machine or the status path, and untouched by /clear, resume, reconcile, rename and pin.
	// Written under Manager.mu by CreateSession and applyRailChangesLocked (the group
	// endpoints' rail writes); always replaced with a fresh pointer, never written through, so
	// restoreChangedFields can compare it by identity.
	GroupID *int64

	TitleOverride *string

	// Note (kb:adr/notes-muster-owned-session-field-whole-text): the developer's own text,
	// nil = no note, never an empty or whitespace-only string. Display-only — never read by
	// the state machine, the status path, rebinds, resume, reconcile or liveness. Written
	// only by Manager.SetNote under Manager.mu, always replaced with a fresh pointer, never
	// written through, so restoreChangedFields can compare it by identity.
	Note *string

	DiffReview *string

	titleDelivery titleDelivery

	// TranscriptPath/PlanPath/PlanExists (kb:spec/reader): the latest transcript path a
	// routed hook named, and the plan derived from it via claudecode.LocatePlanFile.
	// Display-only, never read by machine.go. PlanPath "" (the wire plan:null) means no
	// transcript has ever named a plan; once a plan has been named, a planless scan
	// keeps it rather than clearing it back to "" (kb:adr/reader-plan-sticky-once-named).
	// Mutated only by Manager.SetTranscript/SetPlan/ApplyPlanScan.
	TranscriptPath string
	PlanPath       string
	PlanExists     bool

	// Unread (kb:adr/rail-unread-inferred-from-live-terminal-client): true iff the turn
	// closed with no terminal client attached to this session, since cleared, or the
	// developer's own mark. Written by Manager.Apply (set after a turn_closed input per
	// the watcher's answer) and by Manager.SetUnread (the developer's request, set or
	// clear; MarkSeen, the attach on either surface, clears through it). The invariant
	// Unread implies State == idle is kept in two places: setState for a transition,
	// SetUnread for a request that causes none (it refuses to set the flag on a
	// non-idle session). Display-only, independent of Alive, survives a restart.
	Unread bool

	// LastPrompt (kb:adr/rail-activity-line-turn-aware-default-with-pref): the user's most
	// recent prompt, truncated to 200 chars, nil until a first prompt or after /clear.
	// Set by KindTurnActivity when the adapter supplied one; display-only, never read by
	// the state machine.
	LastPrompt *string

	// BackgroundTasks (kb:adr/lifecycle-background-tasks-count-not-state): the running
	// background work the latest Stop reported. Display-only, never read by the state
	// machine. Written by applyInput's KindTurnClosed arm (set) and applyBind (reset) —
	// both under Manager.mu.
	BackgroundTasks int

	// AttentionAgent (kb:adr/lifecycle-attention-owned-by-raising-agent) is who raised
	// Attention: "" for the main agent, else a subagent's opaque id. Non-empty only while
	// Attention is non-nil (clearAttention is the only place either is cleared). Persisted,
	// never on the wire. Written by applyInput under Manager.mu.
	AttentionAgent string

	// ClaudeDir (kb:adr/lifecycle-card-shows-launch-directory-marks-claude-elsewhere) is the
	// working directory Claude last reported, "" = none since the last launch or resume.
	// Display-only: nothing but the repo poll's derivation of ClaudeLocation reads it. Written
	// by Apply and ApplyStatus (adoptClaudeDir) and cleared by RecordLaunch/RecordResume, all
	// under Manager.mu.
	ClaudeDir string

	// ClaudeLocation is the derived, in-memory-only wire readout of ClaudeDir: non-nil only
	// while Claude works in a different checkout from Directory (Elsewhere). Written by
	// SetRepoState and cleared by markEnded, RecordLaunch and RecordResume, under
	// Manager.mu; always replaced with a fresh pointer, never mutated in place.
	ClaudeLocation *Location

	// AddedDirs (kb:adr/lifecycle-added-dirs-from-status-line-cleared-on-death) are the
	// directories the session works in beyond Directory, from the status line's full list:
	// normalised, launch directory removed, in reported order. Empty from launch and resume
	// until a status post carries the list, and on every dead session. Display-only. Written
	// by adoptAddedDirs (ApplyStatus), by SetRepoState (each entry's Repo) and cleared by
	// markEnded, RecordLaunch and RecordResume, all under Manager.mu; always replaced with a
	// fresh slice, never mutated in place.
	AddedDirs []Location

	ClaudeVersion  string
	ScratchpadDir  string
	ClaudeBehind   bool
	RestartPending bool

	restartHeld bool

	// repoEpoch counts this session's deaths (markEnded, under Manager.mu; the only writer),
	// so a repo-poll reading taken while it was alive (RepoTarget.Epoch) is recognisable as
	// older than the death, however soon a resume made the session alive again. Never
	// persisted, never on the wire; guarded by Manager.mu like every other field.
	repoEpoch uint64

	Effort          *Effort
	EffortWarning   *EffortWarning
	effortRequested string

	currentPromptID string
	closedPromptIDs []string // bounded ring, most recent last, capped at maxClosedPrompts

	compactionPromptID string

	// pendingResumeClaudeSessionID is the Claude session id a resume-from-list spawn was
	// launched to resume, until the enveloped SessionStart(source:"resume") lands and
	// applyBind clears it in favor of the now-authoritative ClaudeSessionID
	// (kb:adr/launch-resume-pending-hold-persisted). Set once, at CreateSession, from
	// CreateParams.ResumeClaudeSessionID; "" for an ordinary launch, which never held a
	// claim before its own first bind. Persisted (session.pending_resume_claude_session_id,
	// written by InsertSession and every whole-row persist) so a daemon restart before the
	// bind keeps the hold; markEnded clears it, since an ended row can never bind.
	pendingResumeClaudeSessionID string
}

const maxClosedPrompts = 8

// Clone returns a value copy safe to hand outside the manager's lock (Attention,
// Failure and Model are pointers to otherwise-immutable snapshots — callers must treat
// them as read-only). Cache is shared too: outside the lock read only its ExpiresAt and
// TTLSeconds, since a keep-alive post rewrites Requests and ReportedExpiresAt in place.
func (s *Session) Clone() *Session {
	c := *s
	return &c
}

// DisplayTitle returns the wire "title" (kb:adr/rename-muster-owned-title-override-wins):
// TitleOverride when non-nil, else Claude's last-known name (Title), else nil. The daemon
// owns this precedence; no client computes it (kb:anchor/ws.session).
func (s *Session) DisplayTitle() *string {
	if s.TitleOverride != nil {
		return s.TitleOverride
	}
	return s.Title
}

// clearAttention drops the permission/idle wait and its owner together, so AttentionAgent
// can never outlive Attention.
func (s *Session) clearAttention() {
	s.Attention = nil
	s.AttentionAgent = ""
}

func (s *Session) permissionWaitOwnedByOther(agent string) bool {
	return s.State == StateNeedsInput && s.Attention != nil && s.Attention.Reason == attentionPermission && agent != s.AttentionAgent
}

func (s *Session) idleWait() bool {
	return s.State == StateNeedsInput && s.Attention != nil && s.Attention.Reason == attentionIdle
}

func (s *Session) compactionOpen(id string) bool {
	return id != "" && id == s.compactionPromptID && id == s.currentPromptID && !s.promptClosed(id)
}

// inOpenTurn reports whether a turn is in progress in a state the interrupt sweep
// watches: working, planning or needs_input.
func (s *Session) inOpenTurn() bool {
	return s.State == StateWorking || s.State == StatePlanning || s.State == StateNeedsInput
}

func (s *Session) promptClosed(id string) bool {
	for _, closed := range s.closedPromptIDs {
		if closed == id {
			return true
		}
	}
	return false
}

func (s *Session) reopenPrompt(id string) {
	s.closedPromptIDs = slices.DeleteFunc(s.closedPromptIDs, func(closed string) bool { return closed == id })
	s.currentPromptID = id
}

func (s *Session) closePrompt(id string) {
	if s.promptClosed(id) {
		return
	}
	s.closedPromptIDs = append(s.closedPromptIDs, id)
	if len(s.closedPromptIDs) > maxClosedPrompts {
		s.closedPromptIDs = s.closedPromptIDs[len(s.closedPromptIDs)-maxClosedPrompts:]
	}
	if s.currentPromptID == id {
		s.currentPromptID = ""
	}
	if s.compactionPromptID == id {
		s.compactionPromptID = ""
	}
}

// setState transitions to next, updating stateSince only when the state actually
// changes: reapplying an event to the same state is a no-op transition.
// Every transition to a non-idle state clears Unread (kb:anchor/state.tracked's Unread ⇒
// idle invariant) — enforced here, the one place every applyInput arm routes through, so
// no arm can strand it. Manager.Apply is the only place that ever sets Unread true, after
// applyInput returns.
func (s *Session) setState(next State, now time.Time) {
	if next != StateIdle {
		s.Unread = false
	}
	if s.State == next {
		return
	}
	s.State = next
	s.StateSince = now
}

// activeState is "planning" if the permission-mode latch reads "plan", else "working"
// (kb:anchor/state.transitions's ACTIVE definition).
func (s *Session) activeState() State {
	if s.PermissionMode == PermissionPlan {
		return StatePlanning
	}
	return StateWorking
}

// stringPtrEqual reports whether two nullable strings hold the same value — nil equals
// only nil (SetTitle/applyStatusUpdate's "did the wire title change" checks).
func stringPtrEqual(a, b *string) bool {
	if a == nil || b == nil {
		return a == nil && b == nil
	}
	return *a == *b
}

// truncate cuts s to at most n bytes without splitting a multi-byte UTF-8 rune:
// LastPrompt/LastActivity are hook-supplied text, and a byte-count cut that lands mid-rune
// would persist and broadcast invalid UTF-8.
func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	for n > 0 && !utf8.RuneStart(s[n]) {
		n--
	}
	return s[:n]
}
