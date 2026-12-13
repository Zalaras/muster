package session

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/claudecode"
)

// baselineForState returns a Session in the given state with every state-machine-owned
// field populated non-trivially, so the table test below has something to actually
// leak into if applyStatusUpdate ever reaches state/stateSince/attention/failure/alive/
// permissionMode/compactions.
func baselineForState(state State) *Session {
	sess := &Session{
		ID:                   1,
		State:                state,
		StateSince:           fixedNow,
		PermissionMode:       PermissionAcceptEdits,
		PermissionModeSource: "hook",
		Compactions:          3,
		Alive:                true,
	}
	if state == StateNeedsInput {
		sess.Attention = &Attention{Reason: "permission", Since: fixedNow}
	}
	if state == StateFailed {
		sess.Failure = &Failure{Error: "server_error", Message: "boom"}
	}
	return sess
}

// fullStatusUpdate is a status post carrying everything a status line can ever
// surface — every field applyStatusUpdate might touch, all different from
// baselineForState's zero values.
func fullStatusUpdate() claudecode.StatusUpdate {
	title := "Renamed by status line"
	return claudecode.StatusUpdate{
		Title:   &title,
		Model:   &claudecode.StatusModel{ID: "claude-opus-5", DisplayName: "Opus 5"},
		Context: &claudecode.StatusContext{UsedPct: 42, TotalInputTokens: 84000, WindowSize: 200000},
	}
}

// TestApplyStatusUpdate_NeverTouchesStateMachineOwnedFields checks exhaustively
// (m2-terminal retro rule: assert from every reachable source state, not just the
// convenient one): a full status-line update leaves state/stateSince/attention/
// failure/alive/permissionMode/compactions bit-identical from all six displayed states,
// plus a dead (alive:false) session.
func TestApplyStatusUpdate_NeverTouchesStateMachineOwnedFields(t *testing.T) {
	t.Parallel()

	states := []State{StateStarted, StatePlanning, StateWorking, StateNeedsInput, StateFailed, StateIdle}

	for _, state := range states {
		t.Run(string(state), func(t *testing.T) {
			t.Parallel()

			sess := baselineForState(state)

			applyStatusUpdate(sess, fullStatusUpdate())

			assert.Equal(t, state, sess.State)
			assert.True(t, fixedNow.Equal(sess.StateSince))
			assert.Equal(t, PermissionAcceptEdits, sess.PermissionMode)
			assert.Equal(t, "hook", sess.PermissionModeSource)
			assert.Equal(t, 3, sess.Compactions)
			assert.True(t, sess.Alive)

			if state == StateNeedsInput {
				require.NotNil(t, sess.Attention, "INV-1: attention must survive a status post while needs_input")
				assert.Equal(t, "permission", sess.Attention.Reason)
				assert.True(t, fixedNow.Equal(sess.Attention.Since))
			} else {
				assert.Nil(t, sess.Attention)
			}

			if state == StateFailed {
				require.NotNil(t, sess.Failure, "INV-1: failure must survive a status post while failed")
				assert.Equal(t, "server_error", sess.Failure.Error)
				assert.Equal(t, "boom", sess.Failure.Message)
			} else {
				assert.Nil(t, sess.Failure)
			}
		})
	}

	t.Run("dead session (alive:false)", func(t *testing.T) {
		t.Parallel()

		sess := baselineForState(StateIdle)
		sess.Alive = false
		endedAt := fixedNow
		sess.EndedAt = &endedAt

		applyStatusUpdate(sess, fullStatusUpdate())

		assert.False(t, sess.Alive, "INV-1: a status post must never resurrect a dead session")
		assert.Equal(t, StateIdle, sess.State)
		require.NotNil(t, sess.EndedAt)
		assert.True(t, sess.EndedAt.Equal(endedAt))
	})
}

// TestApplyStatusUpdate_FieldAdoptedOnlyWhenPresentAndDifferent: a status post's title,
// model and context are each adopted only when present and different, and only then
// report a change. An absent field leaves the session's own untouched; the first value
// on a session with none is a change. A model differing only in display name, or a
// context differing only in a token count at the same percentage, is still a change —
// the model pair and the context triple are each one unit (R3: a missed diff would
// silently drop upserts).
func TestApplyStatusUpdate_FieldAdoptedOnlyWhenPresentAndDifferent(t *testing.T) {
	t.Parallel()

	str := func(s string) *string { return &s }
	type fields struct {
		title   *string
		model   *Model
		context *Context
	}
	tests := []struct {
		name        string
		start       fields
		update      claudecode.StatusUpdate
		wantChanged bool
		want        fields
	}{
		{
			name: "absent title leaves it", start: fields{title: str("Existing")},
			want: fields{title: str("Existing")},
		},
		{
			name: "different title", start: fields{title: str("Existing")}, update: claudecode.StatusUpdate{Title: str("New")},
			wantChanged: true, want: fields{title: str("New")},
		},
		{
			name: "identical title", start: fields{title: str("Same")}, update: claudecode.StatusUpdate{Title: str("Same")},
			want: fields{title: str("Same")},
		},
		{
			name: "first title", update: claudecode.StatusUpdate{Title: str("First Title")},
			wantChanged: true, want: fields{title: str("First Title")},
		},
		{
			name: "absent model leaves it", start: fields{model: &Model{ID: "sonnet", DisplayName: "Sonnet"}},
			want: fields{model: &Model{ID: "sonnet", DisplayName: "Sonnet"}},
		},
		{
			name:        "different model id",
			start:       fields{model: &Model{ID: "sonnet", DisplayName: "Sonnet"}},
			update:      claudecode.StatusUpdate{Model: &claudecode.StatusModel{ID: "claude-opus-5", DisplayName: "Opus 5"}},
			wantChanged: true, want: fields{model: &Model{ID: "claude-opus-5", DisplayName: "Opus 5"}},
		},
		{
			name:        "same model id, different display name",
			start:       fields{model: &Model{ID: "sonnet", DisplayName: "sonnet"}},
			update:      claudecode.StatusUpdate{Model: &claudecode.StatusModel{ID: "sonnet", DisplayName: "Sonnet"}},
			wantChanged: true, want: fields{model: &Model{ID: "sonnet", DisplayName: "Sonnet"}},
		},
		{
			name:   "identical model",
			start:  fields{model: &Model{ID: "sonnet", DisplayName: "Sonnet"}},
			update: claudecode.StatusUpdate{Model: &claudecode.StatusModel{ID: "sonnet", DisplayName: "Sonnet"}},
			want:   fields{model: &Model{ID: "sonnet", DisplayName: "Sonnet"}},
		},
		{
			name:        "first model",
			update:      claudecode.StatusUpdate{Model: &claudecode.StatusModel{ID: "sonnet", DisplayName: "Sonnet"}},
			wantChanged: true, want: fields{model: &Model{ID: "sonnet", DisplayName: "Sonnet"}},
		},
		{
			name: "absent context leaves it", start: fields{context: &Context{UsedPct: 10, TotalInputTokens: 1000, WindowSize: 200000}},
			want: fields{context: &Context{UsedPct: 10, TotalInputTokens: 1000, WindowSize: 200000}},
		},
		{
			name:        "different context",
			start:       fields{context: &Context{UsedPct: 10, TotalInputTokens: 1000, WindowSize: 200000}},
			update:      claudecode.StatusUpdate{Context: &claudecode.StatusContext{UsedPct: 42, TotalInputTokens: 84000, WindowSize: 200000}},
			wantChanged: true, want: fields{context: &Context{UsedPct: 42, TotalInputTokens: 84000, WindowSize: 200000}},
		},
		{
			name:   "identical context",
			start:  fields{context: &Context{UsedPct: 42, TotalInputTokens: 84000, WindowSize: 200000}},
			update: claudecode.StatusUpdate{Context: &claudecode.StatusContext{UsedPct: 42, TotalInputTokens: 84000, WindowSize: 200000}},
			want:   fields{context: &Context{UsedPct: 42, TotalInputTokens: 84000, WindowSize: 200000}},
		},
		{
			name:        "first context",
			update:      claudecode.StatusUpdate{Context: &claudecode.StatusContext{UsedPct: 5, TotalInputTokens: 500, WindowSize: 200000}},
			wantChanged: true, want: fields{context: &Context{UsedPct: 5, TotalInputTokens: 500, WindowSize: 200000}},
		},
		{
			name:        "token count differs at the same percentage",
			start:       fields{context: &Context{UsedPct: 42, TotalInputTokens: 84000, WindowSize: 200000}},
			update:      claudecode.StatusUpdate{Context: &claudecode.StatusContext{UsedPct: 42, TotalInputTokens: 85000, WindowSize: 200000}},
			wantChanged: true, want: fields{context: &Context{UsedPct: 42, TotalInputTokens: 85000, WindowSize: 200000}},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			sess := newTestSession()
			sess.Title, sess.Model, sess.Context = tt.start.title, tt.start.model, tt.start.context

			changed := applyStatusUpdate(sess, tt.update)

			assert.Equal(t, tt.wantChanged, changed)
			assert.Equal(t, tt.want.title, sess.Title)
			assert.Equal(t, tt.want.model, sess.Model)
			assert.Equal(t, tt.want.context, sess.Context)
		})
	}
}

func TestApplyStatusUpdate_EmptyUpdateReportsNoChangeAndTouchesNothing(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	title := "Unchanged"
	sess.Title = &title
	sess.Model = &Model{ID: "sonnet", DisplayName: "Sonnet"}
	sess.Context = &Context{UsedPct: 10, TotalInputTokens: 1000, WindowSize: 200000}

	changed := applyStatusUpdate(sess, claudecode.StatusUpdate{})

	assert.False(t, changed)
	assert.Equal(t, "Unchanged", *sess.Title)
	assert.Equal(t, "sonnet", sess.Model.ID)
	assert.Equal(t, 10.0, sess.Context.UsedPct)
}

// TestApplyStatusUpdate_MultipleFieldsChangingAtOnceStillReportsChangedOnce guards
// against a boolean accumulation bug (e.g. overwriting changed instead of OR-ing it).
func TestApplyStatusUpdate_MultipleFieldsChangingAtOnceStillReportsChangedOnce(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	newTitle := "New Title"

	changed := applyStatusUpdate(sess, claudecode.StatusUpdate{
		Title:   &newTitle,
		Model:   &claudecode.StatusModel{ID: "claude-opus-5", DisplayName: "Opus 5"},
		Context: &claudecode.StatusContext{UsedPct: 42, TotalInputTokens: 84000, WindowSize: 200000},
	})

	assert.True(t, changed)
	require.NotNil(t, sess.Title)
	assert.Equal(t, "New Title", *sess.Title)
	require.NotNil(t, sess.Model)
	assert.Equal(t, "claude-opus-5", sess.Model.ID)
	require.NotNil(t, sess.Context)
	assert.Equal(t, 42.0, sess.Context.UsedPct)
}
