package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"strconv"
	"time"
)

// sessionIDWatermarkKey is the kv-table key that persists the highest session id ever
// allocated, so a later delete (rollback, Remove) can never let that id
// come back — the id doubles as the tmux session name and the ingest bearer credential
// MUSTER_SESSION, so reuse is a correctness bug
// (kb:adr/lifecycle-session-ids-monotonic-never-reused).
const sessionIDWatermarkKey = "session.id_watermark"

// readIDWatermark returns the persisted session id watermark via q (either *Store.db or
// an open *sql.Tx) — 0 when the key has never been set. The one reader InsertSession and
// BumpIDWatermark both call, so the kv value's parsing lives in one place.
func readIDWatermark(ctx context.Context, q dbTx) (int64, error) {
	str, ok, err := kvGet(ctx, q, sessionIDWatermarkKey)
	if err != nil {
		return 0, fmt.Errorf("reading session id watermark: %w", err)
	}
	if !ok {
		return 0, nil
	}
	watermark, err := strconv.ParseInt(str, 10, 64)
	if err != nil {
		return 0, fmt.Errorf("parsing session id watermark %q: %w", str, err)
	}
	return watermark, nil
}

// SessionRow is the persisted shape of a session (kb:ref/data-model). It is
// the storage-level twin of internal/session.Session; internal/server converts between
// the two so this package stays free of the kb:anchor/state state machine's own vocabulary.
type SessionRow struct {
	ID                           int64
	TmuxTarget                   string
	TmuxPane                     *string
	ClaudeSessionID              *string
	PendingResumeClaudeSessionID *string
	RepoID                       int64
	Directory                    string
	Branch                       *string
	IsWorktree                   bool
	Title                        *string
	State                        string
	StateSince                   time.Time
	PermissionMode               string
	PermissionModeSource         string
	Model                        *string
	ModelDisplayName             *string // NULL = derive the display name from Model (the raw id)
	Compactions                  int
	AttentionReason              *string
	AttentionSince               *time.Time
	FailureError                 *string
	FailureMessage               *string
	LastActivity                 *string
	Alive                        bool
	EndedAt                      *time.Time
	FirstLaunchHere              bool
	Plugin                       bool
	CreatedAt                    time.Time

	// Context gauge (kb:adr/usage-context-gauge-shows-tokens-and-compactions): always
	// all-nil or all-non-nil. NULL = unknown — a session that hasn't yet received a
	// post-first-response status post.
	ContextUsedPct          *float64
	ContextTotalInputTokens *int64
	ContextWindowSize       *int64

	CacheExpiresAt         *time.Time
	CacheTTLSeconds        *int64
	CacheRequests          *int64
	CacheReportedExpiresAt *time.Time

	// LastSnapshot/LastSnapshotAt (kb:anchor/sessions.pane): the last capture-pane text
	// and when it was captured — always both-nil or both-non-nil. Display source only,
	// never read by the state machine; never logged (may hold prompt text).
	LastSnapshot   *string
	LastSnapshotAt *time.Time

	// Pinned/RailPos (kb:adr/rail-order-daemon-owned-per-session-fields): user-owned
	// rail order. Display-only — never read by the state machine or the status path.
	Pinned  bool
	RailPos int64

	// TitleOverride (kb:adr/rename-muster-owned-title-override-wins): the user's rename
	// via PUT .../title. Display-only, nullable, never touched by the status path —
	// wins over Title in the wire "title" (internal/session.Session.DisplayTitle()).
	TitleOverride *string

	Note *string

	DiffReview *string

	// TranscriptPath/PlanPath/PlanExists (docs/features/reader/spec.md): the latest
	// transcript path a routed hook named, and the plan derived from it. Display-only,
	// never read by the state machine. TranscriptPath is NULL until a hook sets it.
	// PlanPath is NULL until a transcript has named a plan; once set, a planless scan
	// keeps it rather than nulling it back out (kb:adr/reader-plan-sticky-once-named).
	// PlanExists defaults to 0.
	TranscriptPath *string
	PlanPath       *string
	PlanExists     bool

	// Unread (kb:adr/rail-unread-inferred-from-live-terminal-client) is true iff the
	// session's turn closed with no terminal client attached, since cleared by a
	// non-idle transition or an attach. LastPrompt
	// (kb:adr/rail-activity-line-turn-aware-default-with-pref) is the user's most recent
	// prompt, truncated to 200 chars, NULL until a first prompt or after /clear. Both
	// display-only, never read by the state machine.
	Unread     bool
	LastPrompt *string

	// BackgroundTasks (kb:adr/lifecycle-background-tasks-count-not-state) is the running
	// background work the latest Stop reported; AttentionAgent is the subagent id that
	// raised the current wait, NULL for the main agent or no wait. Neither is read by
	// anything but the state machine's own persistence round trip and the wire.
	BackgroundTasks int
	AttentionAgent  *string

	// ClaudeDir (kb:adr/lifecycle-card-shows-launch-directory-marks-claude-elsewhere) is the
	// working directory Claude last reported; NULL = nothing reported since the last launch
	// or resume. Display-only, never read by the state machine.
	ClaudeDir *string

	AddedDirs []string

	ClaudeVersion  *string
	ScratchpadDir  *string
	RestartPending bool

	// GroupID (kb:spec/rail) is the rail group the session belongs to, nil = the Ungrouped
	// section. Display-only, never read by the state machine or the status path.
	GroupID *int64

	EffortKnown            bool
	EffortLevel            *string
	EffortRequested        *string
	EffortWarningRequested *string
	EffortWarningActual    *string
	EffortWarningModel     *string
}

// InsertSessionParams seeds a new session row: state "started", the permission-mode
// latch seeded with source "seed", alive, created now. TmuxTarget is a placeholder ("")
// until the caller records the real tmux window via UpdateSession — the row must exist
// (and get an id) before the tmux spawn that needs that id in the pane environment.
type InsertSessionParams struct {
	RepoID          int64
	Directory       string
	Branch          *string
	IsWorktree      bool
	Title           *string
	PermissionMode  string
	Model           *string
	FirstLaunchHere bool
	Plugin          bool

	// PendingResumeClaudeSessionID is the Claude session id a resume-from-list spawn was
	// launched to resume; nil for an ordinary launch.
	PendingResumeClaudeSessionID *string

	// RailPos is the manual rail position for the new session
	// (kb:adr/rail-order-daemon-owned-per-session-fields): the caller
	// (internal/session.Manager, under its lock) hands in its own monotonic nextRailPos
	// counter so the newest session lands at the bottom of the unpinned block. Pinned
	// always starts false.
	RailPos int64

	// GroupID is the rail group the new session joins; nil = Ungrouped. The group row must
	// already exist (the session.group_id foreign key).
	GroupID *int64

	// MinID floors the allocated id above this value (0 = no floor) — the launcher
	// passes its MaxSessionID probe of the tmux socket here, so a new row never lands on
	// an id an orphaned "muster-<N>" tmux session already owns
	// (kb:adr/lifecycle-session-ids-monotonic-never-reused).
	MinID int64

	EffortRequested *string
	EffortSeed      *string
}

// InsertSession allocates the new row's id as
// max(COALESCE(MAX(id) from session, 0), the persisted watermark, p.MinID) + 1, inserted
// with that id explicit, and persists the new watermark — all in one transaction
// (kb:adr/lifecycle-session-ids-monotonic-never-reused). This is what makes an id
// un-reissuable: SQLite's ROWID (no AUTOINCREMENT on this table) would otherwise reuse
// max(rowid)+1 the moment the highest row is deleted (launch rollback, Remove), and that id doubles as both the tmux session name and the ingest
// bearer credential MUSTER_SESSION=<id>.
func (s *Store) InsertSession(ctx context.Context, p InsertSessionParams) (SessionRow, error) {
	now := encodeTime(time.Now())

	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return SessionRow{}, fmt.Errorf("beginning session insert transaction for %q: %w", p.Directory, err)
	}
	defer func() { _ = tx.Rollback() }() // no-op once Commit has succeeded

	var maxExisting sql.NullInt64
	if scanErr := tx.QueryRowContext(ctx, `SELECT MAX(id) FROM session`).Scan(&maxExisting); scanErr != nil {
		return SessionRow{}, fmt.Errorf("reading max session id: %w", scanErr)
	}

	watermark, err := readIDWatermark(ctx, tx)
	if err != nil {
		return SessionRow{}, err
	}

	id := maxExisting.Int64
	if watermark > id {
		id = watermark
	}
	if p.MinID > id {
		id = p.MinID
	}
	id++

	if _, err := tx.ExecContext(ctx, `
		INSERT INTO session (
			id, tmux_target, tmux_pane, claude_session_id, repo_id, directory, branch, is_worktree,
			title, state, state_since, permission_mode, permission_mode_source, model,
			compactions, attention_reason, attention_since, failure_error, failure_message,
			last_activity, alive, ended_at, first_launch_here, created_at, pinned, rail_pos,
			unread, last_prompt, pending_resume_claude_session_id, group_id,
			effort_known, effort_level, effort_requested, plugin
		) VALUES (
			?, '', NULL, NULL, ?, ?, ?, ?,
			?, 'started', ?, ?, 'seed', ?,
			0, NULL, NULL, NULL, NULL,
			NULL, 1, NULL, ?, ?, 0, ?,
			0, NULL, ?, ?,
			?, ?, ?, ?
		)
	`, id, p.RepoID, p.Directory, p.Branch, boolToInt(p.IsWorktree),
		p.Title, now, p.PermissionMode, p.Model,
		boolToInt(p.FirstLaunchHere), now, p.RailPos, p.PendingResumeClaudeSessionID, p.GroupID,
		boolToInt(p.EffortSeed != nil), p.EffortSeed, p.EffortRequested, boolToInt(p.Plugin),
	); err != nil {
		return SessionRow{}, fmt.Errorf("inserting session for %q: %w", p.Directory, err)
	}

	if err := kvSet(ctx, tx, sessionIDWatermarkKey, strconv.FormatInt(id, 10)); err != nil {
		return SessionRow{}, fmt.Errorf("persisting session id watermark: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return SessionRow{}, fmt.Errorf("committing session insert for %q: %w", p.Directory, err)
	}

	return s.GetSession(ctx, id)
}

// BumpIDWatermark raises the persisted session id watermark to at least minID, leaving it
// untouched if it's already higher: an unknown "muster-<N>" or "muster-<N>-shell" tmux
// session found on the socket during reconcile must still block id N from ever being
// allocated to a new row, even though no row names it
// (kb:adr/lifecycle-session-ids-monotonic-never-reused).
//
// The read and the conditional write run in one transaction: Open's
// single connection (SetMaxOpenConns(1)) means a held *sql.Tx has exclusive use of it
// until Commit/Rollback, so this can never interleave with InsertSession's own
// watermark-reading transaction — a bump can never lower a watermark InsertSession has
// concurrently raised, whichever one actually runs first.
func (s *Store) BumpIDWatermark(ctx context.Context, minID int64) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("beginning id watermark bump transaction: %w", err)
	}
	defer func() { _ = tx.Rollback() }() // no-op once Commit has succeeded

	current, err := readIDWatermark(ctx, tx)
	if err != nil {
		return err
	}
	if minID > current {
		if err := kvSet(ctx, tx, sessionIDWatermarkKey, strconv.FormatInt(minID, 10)); err != nil {
			return fmt.Errorf("persisting session id watermark: %w", err)
		}
	}

	if err := tx.Commit(); err != nil {
		return fmt.Errorf("committing id watermark bump: %w", err)
	}
	return nil
}

// DeleteSession removes a session row — the launch-failure rollback path: on a spawn
// failure the row is deleted rather than left behind.
func (s *Store) DeleteSession(ctx context.Context, id int64) error {
	if _, err := s.db.ExecContext(ctx, `DELETE FROM session WHERE id = ?`, id); err != nil {
		return fmt.Errorf("deleting session %d: %w", id, err)
	}
	return nil
}

// UpdateSession writes back the full row (whole-object, matching the whole-object
// sessionUpsert design — kb:anchor/ws.session) after any mutation.
func (s *Store) UpdateSession(ctx context.Context, row SessionRow) error {
	stateSince := encodeTime(row.StateSince)
	var attentionSince, endedAt *string
	if row.AttentionSince != nil {
		v := encodeTime(*row.AttentionSince)
		attentionSince = &v
	}
	if row.EndedAt != nil {
		v := encodeTime(*row.EndedAt)
		endedAt = &v
	}

	var lastSnapshotAt *string
	if row.LastSnapshotAt != nil {
		v := encodeTime(*row.LastSnapshotAt)
		lastSnapshotAt = &v
	}

	var cacheExpiresAt *string
	if row.CacheExpiresAt != nil {
		v := encodeTime(*row.CacheExpiresAt)
		cacheExpiresAt = &v
	}

	var cacheReportedExpiresAt *string
	if row.CacheReportedExpiresAt != nil {
		v := encodeTime(*row.CacheReportedExpiresAt)
		cacheReportedExpiresAt = &v
	}

	addedDirs, err := encodeAddedDirs(row.AddedDirs)
	if err != nil {
		return fmt.Errorf("encoding added dirs of session %d: %w", row.ID, err)
	}

	_, err = s.db.ExecContext(ctx, `
		UPDATE session SET
			tmux_target = ?, tmux_pane = ?, claude_session_id = ?, directory = ?, branch = ?,
			is_worktree = ?, title = ?, state = ?, state_since = ?, permission_mode = ?,
			permission_mode_source = ?, model = ?, model_display_name = ?, compactions = ?,
			attention_reason = ?, attention_since = ?, failure_error = ?, failure_message = ?,
			last_activity = ?, alive = ?, ended_at = ?, first_launch_here = ?,
			context_used_pct = ?, context_total_input_tokens = ?, context_window_size = ?,
			last_snapshot = ?, last_snapshot_at = ?, pinned = ?, rail_pos = ?, title_override = ?, note = ?,
			transcript_file = ?, plan_path = ?, plan_exists = ?, unread = ?, last_prompt = ?,
			pending_resume_claude_session_id = ?, background_tasks = ?, attention_agent = ?, claude_dir = ?,
			added_dirs = ?, group_id = ?, cache_expires_at = ?, cache_ttl_seconds = ?, cache_requests = ?,
			cache_reported_expires_at = ?,
			effort_known = ?, effort_level = ?, effort_requested = ?,
			effort_warning_requested = ?, effort_warning_actual = ?, effort_warning_model = ?,
			claude_version = ?, restart_pending = ?, scratchpad_dir = ?, diff_review = ?
		WHERE id = ?
	`,
		row.TmuxTarget, row.TmuxPane, row.ClaudeSessionID, row.Directory, row.Branch,
		boolToInt(row.IsWorktree), row.Title, row.State, stateSince, row.PermissionMode,
		row.PermissionModeSource, row.Model, row.ModelDisplayName, row.Compactions,
		row.AttentionReason, attentionSince, row.FailureError, row.FailureMessage,
		row.LastActivity, boolToInt(row.Alive), endedAt, boolToInt(row.FirstLaunchHere),
		row.ContextUsedPct, row.ContextTotalInputTokens, row.ContextWindowSize,
		row.LastSnapshot, lastSnapshotAt, boolToInt(row.Pinned), row.RailPos, row.TitleOverride, row.Note,
		row.TranscriptPath, row.PlanPath, boolToInt(row.PlanExists), boolToInt(row.Unread), row.LastPrompt,
		row.PendingResumeClaudeSessionID, row.BackgroundTasks, row.AttentionAgent, row.ClaudeDir,
		addedDirs, row.GroupID, cacheExpiresAt, row.CacheTTLSeconds, row.CacheRequests, cacheReportedExpiresAt,
		boolToInt(row.EffortKnown), row.EffortLevel, row.EffortRequested,
		row.EffortWarningRequested, row.EffortWarningActual, row.EffortWarningModel,
		row.ClaudeVersion, boolToInt(row.RestartPending), row.ScratchpadDir, row.DiffReview,
		row.ID,
	)
	if err != nil {
		return fmt.Errorf("updating session %d: %w", row.ID, err)
	}
	return nil
}

const sessionColumns = `
	id, tmux_target, tmux_pane, claude_session_id, repo_id, directory, branch, is_worktree,
	title, state, state_since, permission_mode, permission_mode_source, model,
	model_display_name, compactions, attention_reason, attention_since, failure_error,
	failure_message, last_activity, alive, ended_at, first_launch_here, created_at,
	context_used_pct, context_total_input_tokens, context_window_size,
	last_snapshot, last_snapshot_at, pinned, rail_pos, title_override, note,
	transcript_file, plan_path, plan_exists, unread, last_prompt,
	pending_resume_claude_session_id, background_tasks, attention_agent, claude_dir, added_dirs, group_id,
	cache_expires_at, cache_ttl_seconds, cache_requests, cache_reported_expires_at,
	effort_known, effort_level, effort_requested,
	effort_warning_requested, effort_warning_actual, effort_warning_model,
	claude_version, restart_pending, scratchpad_dir, diff_review, plugin
`

func (s *Store) GetSession(ctx context.Context, id int64) (SessionRow, error) {
	row := s.db.QueryRowContext(ctx, `SELECT `+sessionColumns+` FROM session WHERE id = ?`, id)
	r, err := s.scanSession(row)
	if err != nil {
		return SessionRow{}, fmt.Errorf("getting session %d: %w", id, err)
	}
	return r, nil
}

// ListSessions returns every session row (order unspecified — the client sorts,
// kb:anchor/ws.snapshot), for daemon startup reload.
func (s *Store) ListSessions(ctx context.Context) ([]SessionRow, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT `+sessionColumns+` FROM session`)
	if err != nil {
		return nil, fmt.Errorf("listing sessions: %w", err)
	}
	defer rows.Close()

	var out []SessionRow
	for rows.Next() {
		r, err := s.scanSession(rows)
		if err != nil {
			return nil, fmt.Errorf("scanning session row: %w", err)
		}
		out = append(out, r)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("listing sessions: %w", err)
	}
	return out, nil
}

// decodeRowTime decodes a mandatory stored time column for scanSession. A single corrupt
// value must never fail the row it's on, let alone every other row in the same
// ListSessions call — a bad state_since would otherwise fail the whole query, LoadAll with
// it, and the daemon would boot with an empty session registry, reading every live
// muster-<n> tmux session as unknown. The corruption is still surfaced: a warning names
// the table, row id and column, and the field reads as zero, same as a row no post has
// ever reached.
func (s *Store) decodeRowTime(table string, id int64, column, text string) time.Time {
	t, err := decodeTime(text)
	if err != nil {
		s.log.Warn().Err(err).Str("table", table).Int64("row_id", id).Str("column", column).Msg("corrupt stored time; reading as zero")
		return time.Time{}
	}
	return t
}

// decodeRowTimePtr is decodeRowTime's nullable-column counterpart: ok is false on a
// corrupt value, and the caller leaves its pointer field nil (unset) rather than
// dereferencing a zero time that couldn't be told apart from "never set".
func (s *Store) decodeRowTimePtr(table string, id int64, column, text string) (t time.Time, ok bool) {
	t, err := decodeTime(text)
	if err != nil {
		s.log.Warn().Err(err).Str("table", table).Int64("row_id", id).Str("column", column).Msg("corrupt stored time; leaving unset")
		return time.Time{}, false
	}
	return t, true
}

func encodeAddedDirs(dirs []string) (*string, error) {
	if len(dirs) == 0 {
		return nil, nil
	}
	encoded, err := json.Marshal(dirs)
	if err != nil {
		return nil, err
	}
	text := string(encoded)
	return &text, nil
}

func (s *Store) decodeAddedDirs(id int64, text *string) []string {
	if text == nil {
		return nil
	}
	var dirs []string
	if err := json.Unmarshal([]byte(*text), &dirs); err != nil {
		s.log.Warn().Err(err).Int64("row_id", id).Msg("corrupt stored session added_dirs column; leaving unset")
		return nil
	}
	return dirs
}

func (s *Store) scanSession(row rowScanner) (SessionRow, error) {
	var (
		r                            SessionRow
		isWorktree, alive, firstHere int
		pinned                       int
		planExists                   int
		unread                       int
		effortKnown                  int
		stateSince, createdAt        string
		attentionSince, endedAt      *string
		lastSnapshotAt               *string
		cacheExpiresAt               *string
		cacheReportedExpiresAt       *string
		addedDirs                    *string
		restartPending               int
		plugin                       int
	)
	if err := row.Scan(
		&r.ID, &r.TmuxTarget, &r.TmuxPane, &r.ClaudeSessionID, &r.RepoID, &r.Directory, &r.Branch, &isWorktree,
		&r.Title, &r.State, &stateSince, &r.PermissionMode, &r.PermissionModeSource, &r.Model,
		&r.ModelDisplayName, &r.Compactions, &r.AttentionReason, &attentionSince, &r.FailureError,
		&r.FailureMessage, &r.LastActivity, &alive, &endedAt, &firstHere, &createdAt,
		&r.ContextUsedPct, &r.ContextTotalInputTokens, &r.ContextWindowSize,
		&r.LastSnapshot, &lastSnapshotAt, &pinned, &r.RailPos, &r.TitleOverride, &r.Note,
		&r.TranscriptPath, &r.PlanPath, &planExists, &unread, &r.LastPrompt,
		&r.PendingResumeClaudeSessionID, &r.BackgroundTasks, &r.AttentionAgent, &r.ClaudeDir, &addedDirs, &r.GroupID,
		&cacheExpiresAt, &r.CacheTTLSeconds, &r.CacheRequests, &cacheReportedExpiresAt,
		&effortKnown, &r.EffortLevel, &r.EffortRequested,
		&r.EffortWarningRequested, &r.EffortWarningActual, &r.EffortWarningModel,
		&r.ClaudeVersion, &restartPending, &r.ScratchpadDir, &r.DiffReview, &plugin,
	); err != nil {
		return SessionRow{}, err
	}
	r.EffortKnown = effortKnown != 0
	r.IsWorktree = isWorktree != 0
	r.Alive = alive != 0
	r.FirstLaunchHere = firstHere != 0
	r.Pinned = pinned != 0
	r.PlanExists = planExists != 0
	r.Unread = unread != 0
	r.RestartPending = restartPending != 0
	r.Plugin = plugin != 0
	r.AddedDirs = s.decodeAddedDirs(r.ID, addedDirs)
	r.StateSince = s.decodeRowTime("session", r.ID, "state_since", stateSince)
	r.CreatedAt = s.decodeRowTime("session", r.ID, "created_at", createdAt)
	if attentionSince != nil {
		if t, ok := s.decodeRowTimePtr("session", r.ID, "attention_since", *attentionSince); ok {
			r.AttentionSince = &t
		}
	}
	if endedAt != nil {
		if t, ok := s.decodeRowTimePtr("session", r.ID, "ended_at", *endedAt); ok {
			r.EndedAt = &t
		}
	}
	if lastSnapshotAt != nil {
		if t, ok := s.decodeRowTimePtr("session", r.ID, "last_snapshot_at", *lastSnapshotAt); ok {
			r.LastSnapshotAt = &t
		}
	}
	if cacheExpiresAt != nil {
		if t, ok := s.decodeRowTimePtr("session", r.ID, "cache_expires_at", *cacheExpiresAt); ok {
			r.CacheExpiresAt = &t
		}
	}
	if r.CacheExpiresAt == nil {
		r.CacheTTLSeconds = nil
	}
	if cacheReportedExpiresAt != nil {
		if t, ok := s.decodeRowTimePtr("session", r.ID, "cache_reported_expires_at", *cacheReportedExpiresAt); ok {
			r.CacheReportedExpiresAt = &t
		}
	}
	return r, nil
}

// UpdateSnapshot persists only the last captured pane screen for id
// (kb:anchor/sessions.pane), separate from UpdateSession's whole-row write since it
// happens on every liveness tick for every alive session — called only when the captured
// text actually changed (same pattern as usage_sample). Never logged (may hold prompt
// text).
func (s *Store) UpdateSnapshot(ctx context.Context, id int64, text string, at time.Time) error {
	ts := encodeTime(at)
	if _, err := s.db.ExecContext(ctx, `UPDATE session SET last_snapshot = ?, last_snapshot_at = ? WHERE id = ?`, text, ts, id); err != nil {
		return fmt.Errorf("updating snapshot for session %d: %w", id, err)
	}
	return nil
}
