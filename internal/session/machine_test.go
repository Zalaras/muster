package session

import (
	"strconv"
	"testing"
	"time"
	"unicode/utf8"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/claudecode"

	"github.com/Zalaras/muster/internal/claudecode/claudecodetest"
)

// newTestSession returns a baseline Session for the state-machine tests below: idle,
// permission mode latched to "default" by source "seed", alive, with a fixed StateSince
// so tests can assert whether setState actually moved it.
func newTestSession() *Session {
	return &Session{
		ID:                   1,
		State:                StateIdle,
		StateSince:           fixedNow,
		PermissionMode:       PermissionDefault,
		PermissionModeSource: "seed",
		Alive:                true,
	}
}

var fixedNow = time.Date(2026, 8, 22, 12, 0, 0, 0, time.UTC)

func laterNow() time.Time { return fixedNow.Add(time.Minute) }

// TestApplyInput_Bind covers kb:anchor/state.transitions's Bind row: a fresh session (no prior Claude
// session id) transitions to started and binds the id.
func TestApplyInput_Bind(t *testing.T) {
	t.Parallel()

	t.Run("binds a fresh session and sets started", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.State = StateStarted // launch seeds started; Bind is the first real transition

		applyInput(sess, "claude-1", nil, claudecode.StateInput{Kind: claudecode.KindBind}, fixedNow)

		assert.Equal(t, "claude-1", sess.ClaudeSessionID)
		assert.Equal(t, StateStarted, sess.State)
	})

	t.Run("captures the model id when SessionStart carries one", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		model := claudecodetest.TestModel.ID

		applyInput(sess, "claude-1", nil, claudecode.StateInput{Kind: claudecode.KindBind, Model: &model}, fixedNow)

		require.NotNil(t, sess.Model)
		assert.Equal(t, model, sess.Model.ID)
	})

	t.Run("a different model id shows as itself until the status line confirms a name", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.Model = &Model{ID: "sonnet", DisplayName: "sonnet"} // launch-time value, both fields equal
		newID := claudecodetest.TestModel.ID

		applyInput(sess, "claude-1", nil, claudecode.StateInput{Kind: claudecode.KindBind, Model: &newID}, fixedNow)

		assert.Equal(t, &Model{ID: newID, DisplayName: newID}, sess.Model, "kb:adr/lifecycle-bind-model-display-name-is-id: displayName is the id, not the launch alias")
	})

	t.Run("no model field present leaves Model nil", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()

		applyInput(sess, "claude-1", nil, claudecode.StateInput{Kind: claudecode.KindBind}, fixedNow)

		assert.Nil(t, sess.Model)
	})

	t.Run("binding the same claude session id twice is not a clear-rebind", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.ClaudeSessionID = "claude-1"
		sess.Compactions = 3
		sess.currentPromptID = "p1"

		applyInput(sess, "claude-1", nil, claudecode.StateInput{Kind: claudecode.KindBind}, fixedNow)

		assert.Equal(t, 3, sess.Compactions, "same id rebinding must not reset the compaction counter")
		assert.Equal(t, "p1", sess.currentPromptID)
	})
}

// TestApplyInput_ClearRebind checks and Edge Case 5: both an explicit
// SessionStart(source:"clear") and a Bind whose claude session id differs from an
// already-bound one (loss-tolerant auto-detection) must rebind, reset compactions and
// the current-prompt guard (closed prompt ids are kept), and set state to started while leaving Muster identity
// (id/tmuxTarget/title) untouched — the manager, not the machine, owns those fields, so
// this test only asserts what applyInput itself is responsible for.
func TestApplyInput_ClearRebind(t *testing.T) {
	t.Parallel()

	t.Run("explicit clear-rebind resets compactions and prompt guards", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.ClaudeSessionID = "old-claude-id"
		sess.Compactions = 5
		sess.currentPromptID = "p1"
		sess.closedPromptIDs = []string{"p0"}
		sess.State = StateFailed // pre-clear state must not survive

		applyInput(sess, "new-claude-id", nil, claudecode.StateInput{Kind: claudecode.KindClearRebind}, fixedNow)

		assert.Equal(t, "new-claude-id", sess.ClaudeSessionID)
		assert.Equal(t, 0, sess.Compactions)
		assert.Empty(t, sess.currentPromptID)
		assert.Equal(t, []string{"p0"}, sess.closedPromptIDs, "closed prompt ids survive a clear-rebind: stragglers from the old conversation stay closed")
		assert.Equal(t, StateStarted, sess.State)
	})

	t.Run("a plain Bind escalates to clear-rebind when the claude session id changed without a clear source", func(t *testing.T) {
		t.Parallel()

		// Edge Case 5: a new claude session id on a known pane without an explicit
		// source:"clear" is still treated as /clear (kb:anchor/ingest.envelope loss tolerance).
		sess := newTestSession()
		sess.ClaudeSessionID = "old-claude-id"
		sess.Compactions = 5

		applyInput(sess, "new-claude-id", nil, claudecode.StateInput{Kind: claudecode.KindBind}, fixedNow)

		assert.Equal(t, "new-claude-id", sess.ClaudeSessionID)
		assert.Equal(t, 0, sess.Compactions, "an unexplained new claude session id must still reset compactions like a real /clear")
	})

	t.Run("a clear-rebind naming a new model shows the new id as its display name", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.ClaudeSessionID = "old-claude-id"
		sess.Model = &Model{ID: "old-model", DisplayName: "Old Model"}
		newModel := "new-model"

		applyInput(sess, "new-claude-id", nil, claudecode.StateInput{Kind: claudecode.KindClearRebind, Model: &newModel}, fixedNow)

		assert.Equal(t, &Model{ID: "new-model", DisplayName: "new-model"}, sess.Model)
	})

	// /clear starts a fresh conversation with no context data yet —
	// the stale gauge from the previous conversation must not survive, alongside the
	// existing compactions/lastActivity reset.
	t.Run("explicit clear-rebind resets context to nil", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.ClaudeSessionID = "old-claude-id"
		sess.Context = &Context{UsedPct: 84, TotalInputTokens: 168000, WindowSize: 200000}

		applyInput(sess, "new-claude-id", nil, claudecode.StateInput{Kind: claudecode.KindClearRebind}, fixedNow)

		assert.Nil(t, sess.Context)
	})

	t.Run("id-change escalation to clear-rebind also resets context to nil", func(t *testing.T) {
		t.Parallel()

		// The loss-tolerant auto-detection path (Edge Case 5) is still a real /clear —
		// its context reset must fire exactly like the explicit-source path above.
		sess := newTestSession()
		sess.ClaudeSessionID = "old-claude-id"
		sess.Context = &Context{UsedPct: 84, TotalInputTokens: 168000, WindowSize: 200000}

		applyInput(sess, "new-claude-id", nil, claudecode.StateInput{Kind: claudecode.KindBind}, fixedNow)

		assert.Nil(t, sess.Context)
	})

	t.Run("a plain bind with an unchanged claude session id leaves context untouched", func(t *testing.T) {
		t.Parallel()

		// Not a /clear — the pre-existing context must survive (mirrors the existing
		// compactions/lastActivity assertions for this same non-clear path below).
		sess := newTestSession()
		sess.ClaudeSessionID = "claude-1"
		sess.Context = &Context{UsedPct: 84, TotalInputTokens: 168000, WindowSize: 200000}

		applyInput(sess, "claude-1", nil, claudecode.StateInput{Kind: claudecode.KindBind}, fixedNow)

		require.NotNil(t, sess.Context)
		assert.Equal(t, 84.0, sess.Context.UsedPct)
	})

	// review Critical 1: kb:anchor/ws.session's invariants ("attention non-null iff
	// needs_input", "failure non-null iff failed") must hold across a clear-rebind.
	// Before the fix, applyBind forced state=started without ever touching Attention/
	// Failure, so a card blocked on a permission prompt (or showing a stale failure)
	// kept displaying either after /clear started a fresh conversation — reproduced in
	// a real browser per the review. the earlier test only ever cleared from started, which is why
	// nothing caught this.
	t.Run("explicit clear-rebind from needs_input clears attention and failure and resets lastActivity", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.ClaudeSessionID = "old-claude-id"
		sess.State = StateNeedsInput
		sess.Attention = &Attention{Reason: "permission", Since: fixedNow}
		prior := "some earlier activity"
		sess.LastActivity = &prior

		applyInput(sess, "new-claude-id", nil, claudecode.StateInput{Kind: claudecode.KindClearRebind}, fixedNow)

		assert.Equal(t, StateStarted, sess.State)
		assert.Nil(t, sess.Attention, "a rebind must never leave a stale needs-input note on a started card")
		assert.Nil(t, sess.Failure)
		assert.Nil(t, sess.LastActivity, "/clear starts a fresh conversation; kb:anchor/ws.session: null until a first Stop")
	})

	t.Run("explicit clear-rebind from failed clears the stale failure and attention", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.ClaudeSessionID = "old-claude-id"
		sess.State = StateFailed
		sess.Failure = &Failure{Error: "server_error", Message: "API error ended the turn"}
		prior := "some earlier activity"
		sess.LastActivity = &prior

		applyInput(sess, "new-claude-id", nil, claudecode.StateInput{Kind: claudecode.KindClearRebind}, fixedNow)

		assert.Equal(t, StateStarted, sess.State)
		assert.Nil(t, sess.Attention)
		assert.Nil(t, sess.Failure, "a rebind must never leave the stale server_error note on a started card")
		assert.Nil(t, sess.LastActivity)
	})

	t.Run("id-change escalation from needs_input also clears attention and failure", func(t *testing.T) {
		t.Parallel()

		// Edge Case 5: a new claude session id on a known pane without an explicit
		// source:"clear" escalates to KindClearRebind inside applyBind itself — the
		// honesty fix must apply on that path too, not only the explicit-clear one.
		sess := newTestSession()
		sess.ClaudeSessionID = "old-claude-id"
		sess.State = StateNeedsInput
		sess.Attention = &Attention{Reason: "idle", Since: fixedNow}
		sess.Failure = &Failure{Error: "server_error", Message: "boom"}

		applyInput(sess, "new-claude-id", nil, claudecode.StateInput{Kind: claudecode.KindBind}, fixedNow)

		assert.Equal(t, StateStarted, sess.State)
		assert.Nil(t, sess.Attention)
		assert.Nil(t, sess.Failure)
	})

	// review cycle 2 Critical 1 (second half): SessionStart(source:"resume") reuses the
	// *original* claude_session_id (docs/history/spikes/canary-fields.md), so it arrives as a plain
	// KindBind — the id-change escalation above never fires, and there is no explicit
	// source:"clear" either. Before this fix, applyBind only cleared Attention/Failure
	// inside the KindClearRebind branch, so this exact path left a started card still
	// showing a stale needs-input note or failure. It must clear those two fields like
	// any other bind while leaving the /clear-only fields (Compactions, prompt guards,
	// LastActivity) untouched — a plain re-bind is not a fresh conversation.
	t.Run("plain bind with an unchanged claude session id from needs_input clears attention and failure but leaves clear-only fields untouched", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.ClaudeSessionID = "same-claude-id"
		sess.State = StateNeedsInput
		sess.Attention = &Attention{Reason: "permission", Since: fixedNow}
		sess.Compactions = 5
		sess.currentPromptID = "p1"
		sess.closedPromptIDs = []string{"p0"}
		prior := "some earlier activity"
		sess.LastActivity = &prior

		applyInput(sess, "same-claude-id", nil, claudecode.StateInput{Kind: claudecode.KindBind}, fixedNow)

		assert.Equal(t, StateStarted, sess.State)
		assert.Nil(t, sess.Attention, "a plain re-bind must never leave a stale needs-input note on a started card")
		assert.Nil(t, sess.Failure)
		assert.Equal(t, 5, sess.Compactions, "a plain re-bind (not a /clear) must not reset the compaction counter")
		assert.Equal(t, "p1", sess.currentPromptID, "a plain re-bind must not reset the current prompt guard")
		assert.Equal(t, []string{"p0"}, sess.closedPromptIDs, "a plain re-bind must not reset the closed-prompt guard")
		require.NotNil(t, sess.LastActivity, "a plain re-bind is not /clear — lastActivity must survive")
		assert.Equal(t, "some earlier activity", *sess.LastActivity)
	})

	t.Run("plain bind with an unchanged claude session id from failed clears failure and attention but leaves clear-only fields untouched", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.ClaudeSessionID = "same-claude-id"
		sess.State = StateFailed
		sess.Failure = &Failure{Error: "server_error", Message: "API error ended the turn"}
		sess.Compactions = 2
		sess.currentPromptID = "p1"
		prior := "some earlier activity"
		sess.LastActivity = &prior

		applyInput(sess, "same-claude-id", nil, claudecode.StateInput{Kind: claudecode.KindBind}, fixedNow)

		assert.Equal(t, StateStarted, sess.State)
		assert.Nil(t, sess.Attention)
		assert.Nil(t, sess.Failure, "a plain re-bind must never leave the stale server_error note on a started card")
		assert.Equal(t, 2, sess.Compactions, "a plain re-bind (not a /clear) must not reset the compaction counter")
		assert.Equal(t, "p1", sess.currentPromptID, "a plain re-bind must not reset the current prompt guard")
		require.NotNil(t, sess.LastActivity, "a plain re-bind is not /clear — lastActivity must survive")
		assert.Equal(t, "some earlier activity", *sess.LastActivity)
	})
}

// TestApplyInput_ResumeBind_SameClaudeIDFromEveryStateLandsIdleWithAttentionAndFailureCleared:
// a same-claude-id resume bind must land in idle with attention
// and failure cleared — asserted from every one of the six displayed states, not just the
// convenient one, per the m1-sessions review lesson (both review Criticals were stated
// invariants that per-transition tests missed because they all started from the one state
// with nothing to leak). Also asserts the "history exists, it is waiting for input,
// not new" contract: compactions/lastActivity/context survive, unlike a clear-rebind.
func TestApplyInput_ResumeBind_SameClaudeIDFromEveryStateLandsIdleWithAttentionAndFailureCleared(t *testing.T) {
	t.Parallel()

	states := []State{StateStarted, StatePlanning, StateWorking, StateNeedsInput, StateFailed, StateIdle}
	for _, from := range states {
		t.Run(string(from), func(t *testing.T) {
			t.Parallel()

			sess := newTestSession()
			sess.ClaudeSessionID = "claude-1"
			sess.State = from
			sess.Alive = false // dead before the resume — RecordResume sets Alive separately in the manager
			sess.Attention = &Attention{Reason: "permission", Since: fixedNow}
			sess.Failure = &Failure{Error: "server_error", Message: "boom"}
			sess.Compactions = 3
			prior := "earlier activity"
			sess.LastActivity = &prior
			sess.Context = &Context{UsedPct: 50, TotalInputTokens: 1000, WindowSize: 2000}

			applyInput(sess, "claude-1", nil, claudecode.StateInput{Kind: claudecode.KindResumeBind}, laterNow())

			assert.Equal(t, StateIdle, sess.State)
			assert.Nil(t, sess.Attention, "INV-6: attention non-null iff needs_input — a resume bind must never leave a stale note")
			assert.Nil(t, sess.Failure, "INV-6: failure non-null iff failed — a resume bind must never leave a stale failure")
			assert.False(t, sess.Alive, "INV-1: tmux pane existence is the sole authority for alive — a resume-bind hook (queued/late relative to tmux) must never flip it; RecordResume owns alive on the real resume path")
			assert.Equal(t, 3, sess.Compactions, "REQ-8: history exists — a resume is not a /clear, compactions survive")
			require.NotNil(t, sess.LastActivity, "REQ-8: lastActivity survives a resume")
			assert.Equal(t, "earlier activity", *sess.LastActivity)
			require.NotNil(t, sess.Context, "REQ-8: context survives a resume")
			assert.Equal(t, 50.0, sess.Context.UsedPct)
		})
	}
}

// TestApplyInput_ResumeBind_DifferentClaudeIDEscalatesToClearRebind covers Edge
// Case 5: a resume bind for a claude session id the machine doesn't already have bound
// (claude no longer has the requested id, or some other loss-tolerant mismatch) escalates
// to the ordinary clear-rebind path exactly like a plain Bind would, landing in started
// with a full reset rather than idle.
func TestApplyInput_ResumeBind_DifferentClaudeIDEscalatesToClearRebind(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	sess.ClaudeSessionID = "old-claude-id"
	sess.State = StateFailed
	sess.Failure = &Failure{Error: "server_error", Message: "boom"}
	sess.Attention = nil
	sess.Compactions = 5
	prior := "earlier activity"
	sess.LastActivity = &prior

	applyInput(sess, "new-claude-id", nil, claudecode.StateInput{Kind: claudecode.KindResumeBind}, fixedNow)

	assert.Equal(t, StateStarted, sess.State, "an unrecognized resume id escalates to clear-rebind, landing started — not idle")
	assert.Equal(t, "new-claude-id", sess.ClaudeSessionID)
	assert.Nil(t, sess.Attention)
	assert.Nil(t, sess.Failure)
	assert.Equal(t, 0, sess.Compactions, "escalation to clear-rebind resets compactions like any other /clear")
	assert.Nil(t, sess.LastActivity, "escalation to clear-rebind resets lastActivity like any other /clear")
}

// TestApplyInput_TurnActivity covers the ACTIVE transition and the latch semantics.
func TestApplyInput_TurnActivity(t *testing.T) {
	t.Parallel()

	t.Run("enters working when the permission latch is not plan", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		promptID := "p1"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnActivity}, fixedNow)

		assert.Equal(t, StateWorking, sess.State)
		assert.Equal(t, "p1", sess.currentPromptID)
	})

	t.Run("enters planning when the permission latch reads plan", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.PermissionMode = PermissionPlan
		promptID := "p1"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnActivity}, fixedNow)

		assert.Equal(t, StatePlanning, sess.State)
	})

	t.Run("a present permission_mode latches the mode with source hook", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		mode := "acceptEdits"

		applyInput(sess, "c1", nil, claudecode.StateInput{Kind: claudecode.KindTurnActivity, PermissionMode: &mode}, fixedNow)

		assert.Equal(t, PermissionAcceptEdits, sess.PermissionMode)
		assert.Equal(t, "hook", sess.PermissionModeSource)
	})

	t.Run("REQ-9: a nil permission_mode never resets the latch", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.PermissionMode = PermissionPlan
		sess.PermissionModeSource = "seed"

		applyInput(sess, "c1", nil, claudecode.StateInput{Kind: claudecode.KindTurnActivity, PermissionMode: nil}, fixedNow)

		assert.Equal(t, PermissionPlan, sess.PermissionMode)
		assert.Equal(t, "seed", sess.PermissionModeSource)
	})

	t.Run("REQ-5/D8: a session seeded auto is corrected to default/hook and lands in working, not planning, on the haiku-fallback UserPromptSubmit", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.PermissionMode = PermissionAuto
		sess.PermissionModeSource = "seed"
		mode := "default"
		promptID := "p1"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnActivity, PermissionMode: &mode}, fixedNow)

		assert.Equal(t, PermissionDefault, sess.PermissionMode)
		assert.Equal(t, "hook", sess.PermissionModeSource)
		assert.Equal(t, StateWorking, sess.State, "the haiku fallback must never land in planning")
	})

	t.Run("D12: an unseen prompt id opens ACTIVE even with no prior prompt at all", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		require.Empty(t, sess.currentPromptID)
		require.Empty(t, sess.closedPromptIDs)
		promptID := "brand-new"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnActivity}, fixedNow)

		assert.Equal(t, StateWorking, sess.State)
		assert.Equal(t, "brand-new", sess.currentPromptID)
	})

	t.Run("D11/Edge Case 2: turn-activity for an already-closed prompt causes no transition", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.State = StateIdle
		sess.StateSince = fixedNow
		sess.closedPromptIDs = []string{"p1"}

		promptID := "p1"
		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnActivity}, laterNow())

		assert.Equal(t, StateIdle, sess.State, "a straggler past Stop must not move the card off idle")
		assert.Equal(t, fixedNow, sess.StateSince)
		assert.Empty(t, sess.currentPromptID, "an unflagged event must not make a closed prompt id the current prompt")
	})

	t.Run("a nil prompt id is treated as open (no closed-prompt guard applies)", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.closedPromptIDs = []string{"p1"}

		applyInput(sess, "c1", nil, claudecode.StateInput{Kind: claudecode.KindTurnActivity}, fixedNow)

		assert.Equal(t, StateWorking, sess.State)
	})
}

// TestApplyInput_TurnActivity_ClosedPromptSubagentMarked: a turn-activity
// input for an already-closed prompt that carries the subagent marker is not a
// straggler — it transitions to ACTIVE exactly like open-prompt activity does, but
// (INV-P) the closed prompt id is neither reopened nor adopted as currentPromptID — only an
// unmarked event carrying ReopensClosedPrompt reopens (the reopen rows of
// TestApplyInput_CrossStateInvariants).
func TestApplyInput_TurnActivity_ClosedPromptSubagentMarked(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	sess.State = StateIdle
	sess.StateSince = fixedNow
	sess.closedPromptIDs = []string{"p1"}
	sess.currentPromptID = ""

	promptID := "p1"
	applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnActivity, FromSubagent: true}, laterNow())

	assert.Equal(t, StateWorking, sess.State, "a background subagent still working past the parent's Stop must read as working, not idle (#14)")
	assert.NotEqual(t, fixedNow, sess.StateSince, "the transition must actually move stateSince")
	assert.Empty(t, sess.currentPromptID, "INV-P: a marked, unflagged event must not adopt the closed prompt as current")
	assert.True(t, sess.promptClosed("p1"), "INV-P: a marked, unflagged event leaves the closed prompt id closed")
}

// TestApplyInput_NeedsInputPermission_ClosedPromptSubagentMarked: a
// needs-input-permission input for an already-closed prompt that carries the subagent
// marker corroborates a background permission wait exactly like the open-prompt case —
// same transition, no prompt reopening (the marker never reopens; only ReopensClosedPrompt does).
func TestApplyInput_NeedsInputPermission_ClosedPromptSubagentMarked(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	sess.State = StateIdle
	sess.closedPromptIDs = []string{"p1"}
	sess.currentPromptID = ""

	promptID := "p1"
	applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindNeedsInputPermission, FromSubagent: true}, fixedNow)

	assert.Equal(t, StateNeedsInput, sess.State)
	require.NotNil(t, sess.Attention)
	assert.Equal(t, "permission", sess.Attention.Reason)
	assert.Empty(t, sess.currentPromptID, "INV-P: an unflagged permission corroboration for a closed prompt must not adopt it as current")
	assert.True(t, sess.promptClosed("p1"), "INV-P: a marked, unflagged event leaves the closed prompt id closed")
}

// TestApplyInput_IdleNotice_FromFailedViaUnseenFreshPromptKeepsFailure covers the INV-F gap
// the orchestrator's ruling named explicitly (daemon-implementation.md "Fix Attempt 1"):
// StopFailure closes p1 and sets Failure, then p2's UserPromptSubmit hook is lost, then a
// Notification idle_prompt for p2 arrives. p2 is neither closed nor current, so the
// closed-prompt guard does not fire. Since the idle_prompt never raises needs_input
// the card stays failed with its failure note (the failure invariant holds as it was), p2 is closed,
// and the unrelated earlier closed prompt stays closed.
func TestApplyInput_IdleNotice_FromFailedViaUnseenFreshPromptKeepsFailure(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	sess.State = StateFailed
	sess.StateSince = fixedNow
	sess.Failure = &Failure{Error: "stale_error", Message: "stale message"}
	sess.closedPromptIDs = []string{"p1"}
	sess.currentPromptID = ""

	promptID := "p2" // unseen: not in closedPromptIDs, not currentPromptID
	applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindIdleNotice}, laterNow())

	assert.Equal(t, StateFailed, sess.State, "REQ-3: an idle_prompt on a failed card changes no state")
	assert.Equal(t, fixedNow, sess.StateSince)
	assert.Nil(t, sess.Attention, "REQ-1: an idle_prompt never sets attention")
	require.NotNil(t, sess.Failure, "INV-F: still failed, so the failure note stays")
	assert.Equal(t, "stale_error", sess.Failure.Error)
	assert.True(t, sess.promptClosed("p1"), "the unrelated earlier closed prompt must stay closed")
	assert.True(t, sess.promptClosed("p2"), "REQ-3: the named prompt is closed")
}

// TestApplyInput_TurnActivity_REQ20Shape covers #20's exact reported shape (Edge Case
// 5): attention latched under plan mode via an open PermissionRequest, then activity on
// the SAME open prompt arrives with a different permission_mode (auto, the
// plan-acceptance path) — must land working with attention cleared and the latch
// corrected to auto, not stuck on the stale plan/permission combination.
func TestApplyInput_TurnActivity_REQ20Shape(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	sess.State = StateNeedsInput
	sess.Attention = &Attention{Reason: "permission", Since: fixedNow}
	sess.PermissionMode = PermissionPlan
	sess.PermissionModeSource = "hook"
	sess.currentPromptID = "p1"

	promptID := "p1"
	mode := "auto"
	applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnActivity, PermissionMode: &mode}, laterNow())

	assert.Equal(t, StateWorking, sess.State, "auto must latch to working, never planning")
	assert.Nil(t, sess.Attention, "#20: activity on the resumed prompt must clear the stale permission-wait attention")
	assert.Equal(t, PermissionAuto, sess.PermissionMode)
	assert.Equal(t, "hook", sess.PermissionModeSource)
}

// TestApplyInput_TurnActivity_AfterFailureClearsFailureKeepsLastActivity covers Edge
// Case 6: failed (after StopFailure p1), then UserPromptSubmit p2 on a fresh prompt →
// working, failure cleared, lastActivity (set by an earlier successful Stop, untouched
// by StopFailure itself) left exactly as it was.
func TestApplyInput_TurnActivity_AfterFailureClearsFailureKeepsLastActivity(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	sess.State = StateFailed
	sess.Failure = &Failure{Error: "server_error", Message: "boom"}
	prior := "earlier successful turn"
	sess.LastActivity = &prior

	promptID := "p2"
	applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnActivity}, laterNow())

	assert.Equal(t, StateWorking, sess.State)
	assert.Nil(t, sess.Failure, "a new turn's activity must clear the previous turn's failure note")
	require.NotNil(t, sess.LastActivity, "turn-activity never touches lastActivity")
	assert.Equal(t, "earlier successful turn", *sess.LastActivity)
}

// TestApplyInput_TurnActivity_SubagentMarkedWhileParentPromptStillOpen covers Edge Case
// 7: subagent-marked activity arriving while the parent prompt is still open (mid-turn)
// is ordinary activity — adopts nothing new (same prompt already current), stays
// ACTIVE, clears attention/failure exactly like an unmarked event on the same open
// prompt would.
func TestApplyInput_TurnActivity_SubagentMarkedWhileParentPromptStillOpen(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	sess.State = StateWorking
	sess.currentPromptID = "p1"
	sess.Attention = &Attention{Reason: "permission", Since: fixedNow} // stale, must still clear
	sess.Failure = &Failure{Error: "stale", Message: "stale"}

	promptID := "p1"
	applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnActivity, FromSubagent: true}, laterNow())

	assert.Equal(t, StateWorking, sess.State)
	assert.Equal(t, "p1", sess.currentPromptID, "the marker is irrelevant when the prompt is already open and current")
	assert.Nil(t, sess.Attention)
	assert.Nil(t, sess.Failure)
}

// TestApplyInput_TurnActivity_SubagentMarkedUnseenPromptSelfHeals covers Edge Case 8:
// marked activity with an unseen prompt id (neither closed nor current) is the
// ordinary kb:anchor/state.ordering rule-3 self-heal — the marker is irrelevant when the prompt is open (in
// the sense of "not known closed"); it is simply adopted.
func TestApplyInput_TurnActivity_SubagentMarkedUnseenPromptSelfHeals(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	require.Empty(t, sess.currentPromptID)
	require.Empty(t, sess.closedPromptIDs)

	promptID := "brand-new"
	applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnActivity, FromSubagent: true}, fixedNow)

	assert.Equal(t, StateWorking, sess.State)
	assert.Equal(t, "brand-new", sess.currentPromptID)
}

// TestApplyInput_TurnActivity_SubagentMarkedNilPromptIsTreatedAsOpen covers Edge Case
// 9: marked activity with a nil prompt id is treated as open (existing rule); no
// closed-prompt guard applies, and since promptID is nil there is nothing to adopt —
// currentPromptID is left exactly as it was.
func TestApplyInput_TurnActivity_SubagentMarkedNilPromptIsTreatedAsOpen(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	sess.currentPromptID = "p-old"
	sess.Attention = &Attention{Reason: "idle", Since: fixedNow}
	sess.Failure = &Failure{Error: "stale", Message: "stale"}

	applyInput(sess, "c1", nil, claudecode.StateInput{Kind: claudecode.KindTurnActivity, FromSubagent: true}, laterNow())

	assert.Equal(t, StateWorking, sess.State)
	assert.Equal(t, "p-old", sess.currentPromptID, "a nil prompt id has nothing to adopt; the existing current prompt is left alone")
	assert.Nil(t, sess.Attention)
	assert.Nil(t, sess.Failure)
}

// TestApplyInput_CrossStateInvariants covers the cross-state invariants (a review lesson from the sessions work): the
// named invariants INV-A ("attention non-null iff needs_input"), INV-F ("failure
// non-null iff failed"), INV-G (an event without the subagent marker whose prompt id is
// closed and without ReopensClosedPrompt never changes any state-machine-owned field) and
// INV-P (an unflagged, unmarked event leaves a closed prompt id closed) must hold from EVERY reachable source state crossed against every input
// variant in the plan's Affected Files table — not just the one convenient state each
// narrower per-transition test above happens to start from. Every row seeds BOTH a
// stale Attention and a stale Failure regardless of the starting state's own
// invariant-consistency, so a clearing bug that only shows up leaving one convenient
// state can't hide behind a source state that never carried the stale field to begin
// with.
func TestApplyInput_CrossStateInvariants(t *testing.T) {
	t.Parallel()

	sourceStates := []struct {
		name  string
		state State
	}{
		{"started", StateStarted},
		{"planning", StatePlanning},
		{"working", StateWorking},
		{"needs_input_permission", StateNeedsInput},
		{"needs_input_idle", StateNeedsInput},
		{"failed", StateFailed},
		{"idle", StateIdle},
	}

	type step struct {
		name           string
		kind           claudecode.InputKind
		closed         bool // promptID "p1" pre-seeded into closedPromptIDs
		fromSubagent   bool
		wantTransition bool // false => genuine straggler, INV-G applies
	}
	steps := []step{
		{"open_prompt_activity", claudecode.KindTurnActivity, false, false, true},
		{"closed_prompt_marked_activity", claudecode.KindTurnActivity, true, true, true},
		{"closed_prompt_unmarked_activity", claudecode.KindTurnActivity, true, false, false},
		{"closed_prompt_marked_permission", claudecode.KindNeedsInputPermission, true, true, true},
		{"closed_prompt_unmarked_permission", claudecode.KindNeedsInputPermission, true, false, false},
		{"closed_prompt_unmarked_notification_idle", claudecode.KindIdleNotice, true, false, false},
	}

	for _, from := range sourceStates {
		for _, st := range steps {
			t.Run(from.name+"/"+st.name, func(t *testing.T) {
				t.Parallel()

				sess := newTestSession()
				sess.State = from.state
				sess.StateSince = fixedNow
				// Seed stale Attention and Failure regardless of the starting state's
				// own consistency (see doc comment above).
				sess.Attention = &Attention{Reason: "permission", Since: fixedNow}
				sess.Failure = &Failure{Error: "stale_error", Message: "stale message"}
				sess.currentPromptID = ""
				if st.closed {
					sess.closedPromptIDs = []string{"p1"}
				}

				promptID := "p1"
				in := claudecode.StateInput{Kind: st.kind, FromSubagent: st.fromSubagent}
				applyInput(sess, "c1", &promptID, in, laterNow())

				if !st.wantTransition {
					// INV-G: a genuine straggler must not change ANY state-machine-owned
					// field this input's kind could touch.
					assert.Equal(t, from.state, sess.State, "INV-G: a straggler must not transition state")
					assert.Equal(t, fixedNow, sess.StateSince, "INV-G: a straggler must not move stateSince")
					require.NotNil(t, sess.Attention, "INV-G: a straggler must not clear a pre-existing attention note")
					assert.Equal(t, "permission", sess.Attention.Reason)
					require.NotNil(t, sess.Failure, "INV-G: a straggler must not clear a pre-existing failure note")
					assert.Equal(t, "stale_error", sess.Failure.Error)
					assert.Empty(t, sess.currentPromptID, "INV-G/INV-P: an unflagged straggler must not adopt the closed prompt as current")
					assert.True(t, sess.promptClosed("p1"), "INV-P: a marked, unflagged event leaves the closed prompt id closed")
					return
				}

				switch st.kind {
				case claudecode.KindTurnActivity:
					assert.Equal(t, StateWorking, sess.State, "default-latched permission mode activates to working")
					assert.Nil(t, sess.Attention, "INV-A: a transitioning turn-activity input must clear a stale attention note (state is no longer needs_input)")
					assert.Nil(t, sess.Failure, "INV-F: a transitioning turn-activity input must clear a stale failure note (state is no longer failed)")
					if st.closed {
						assert.NotEqual(t, "p1", sess.currentPromptID, "INV-P: an unflagged event must not adopt a closed prompt as current")
						assert.True(t, sess.promptClosed("p1"), "INV-P: a marked, unflagged event leaves the closed prompt id closed")
					} else {
						assert.Equal(t, "p1", sess.currentPromptID, "an open prompt id is adopted as current")
					}
				case claudecode.KindNeedsInputPermission:
					assert.Equal(t, StateNeedsInput, sess.State)
					require.NotNil(t, sess.Attention, "INV-A: state is needs_input, attention must be non-null")
					assert.Equal(t, "permission", sess.Attention.Reason)
					assert.NotEqual(t, "p1", sess.currentPromptID, "INV-P: an unflagged permission corroboration for a closed prompt must not adopt it as current")
					assert.True(t, sess.promptClosed("p1"), "INV-P: a marked, unflagged event leaves the closed prompt id closed")
					// INV-F (kb:anchor/ws.session, unconditional): failure non-null IFF state ==
					// failed. State has just moved to needs_input, so a stale failure
					// left over from an earlier failed turn must not survive here.
					assert.Nil(t, sess.Failure, "INV-F: failure must be nil once state has moved off failed to needs_input")
				default:
					// The steps table drives only the two kinds above through a
					// transition; every other Kind is unreachable here, so there are no
					// kind-specific invariants left to assert.
				}
			})
		}
	}

	// A main-agent PreToolUse or PermissionRequest on a closed prompt reopens it
	// (ReopensClosedPrompt, kb:fact/teammate-reinvocation-reuses-closed-prompt-id): from every
	// source state the id leaves the closed ring and becomes current, and the stale notes are
	// cleared — except a wait another agent owns, which keeps needs_input (INV-B). The
	// unflagged twin of each row stays inert (INV-G), so the flag is the only difference.
	reopenSources := append([]struct {
		name  string
		state State
	}{{"needs_input_subagent_wait", StateNeedsInput}}, sourceStates...)
	reopenSteps := []struct {
		name   string
		kind   claudecode.InputKind
		reopen bool
	}{
		{"tool_start", claudecode.KindTurnActivity, true},
		{"permission_request", claudecode.KindNeedsInputPermission, true},
		{"unflagged_activity", claudecode.KindTurnActivity, false},
		{"unflagged_permission", claudecode.KindNeedsInputPermission, false},
	}
	for _, from := range reopenSources {
		for _, st := range reopenSteps {
			t.Run("reopen/"+from.name+"/"+st.name, func(t *testing.T) {
				t.Parallel()

				sess := newTestSession()
				sess.State = from.state
				sess.StateSince = fixedNow
				sess.Attention = &Attention{Reason: "permission", Since: fixedNow}
				sess.Failure = &Failure{Error: "stale_error", Message: "stale message"}
				sess.closedPromptIDs = []string{"p1"}
				ownedByOther := from.name == "needs_input_subagent_wait"
				if ownedByOther {
					sess.AttentionAgent = "agent-a"
				}

				promptID := "p1"
				in := claudecode.StateInput{Kind: st.kind, ReopensClosedPrompt: st.reopen}
				applyInput(sess, "c1", &promptID, in, laterNow())

				if !st.reopen {
					assert.Equal(t, from.state, sess.State, "INV-G: an unflagged event on a closed prompt is a straggler")
					assert.Empty(t, sess.currentPromptID)
					assert.True(t, sess.promptClosed("p1"), "INV-P: an unflagged event leaves the id closed")
					return
				}
				assert.Equal(t, "p1", sess.currentPromptID, "the reopened id is adopted as current")
				assert.False(t, sess.promptClosed("p1"), "the reopened id leaves the closed ring")
				switch {
				case st.kind == claudecode.KindNeedsInputPermission:
					assert.Equal(t, StateNeedsInput, sess.State)
					require.NotNil(t, sess.Attention, "INV-A")
					assert.Empty(t, sess.AttentionAgent, "the main agent owns the wait it raised")
					assert.Nil(t, sess.Failure, "INV-F")
				case ownedByOther:
					assert.Equal(t, StateNeedsInput, sess.State, "INV-B: main tool start on a reopened prompt keeps another agent's wait")
					require.NotNil(t, sess.Attention)
					assert.Equal(t, "agent-a", sess.AttentionAgent)
				default:
					assert.Equal(t, StateWorking, sess.State)
					assert.Nil(t, sess.Attention, "INV-A: working carries no attention")
					assert.Nil(t, sess.Failure, "INV-F: working carries no failure")
				}
			})
		}
	}
}

// TestApplyInput_NeedsInput covers the permission notification, the idle notification that
// never raises needs_input, and the closed-prompt guard.
func TestApplyInput_NeedsInput(t *testing.T) {
	t.Parallel()

	t.Run("permission notification sets needs_input with reason permission", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		promptID := "p1"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindNeedsInputPermission}, fixedNow)

		assert.Equal(t, StateNeedsInput, sess.State)
		require.NotNil(t, sess.Attention)
		assert.Equal(t, "permission", sess.Attention.Reason)
		assert.Equal(t, fixedNow, sess.Attention.Since)
	})

	t.Run("idle notification never sets needs_input", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		promptID := "p1"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindIdleNotice}, fixedNow)

		assert.Equal(t, StateIdle, sess.State, "REQ-1/REQ-3: an idle card stays idle")
		assert.Nil(t, sess.Attention)
	})

	t.Run("a needs-input event for an already-closed prompt causes no transition", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.State = StateIdle
		sess.StateSince = fixedNow
		sess.closedPromptIDs = []string{"p1"}
		promptID := "p1"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindNeedsInputPermission}, laterNow())

		assert.Equal(t, StateIdle, sess.State)
		assert.Nil(t, sess.Attention)
	})
}

// TestApplyInput_TurnClosed covers Stop's transition to idle, prompt closing,
// LastActivity truncation, and clearing attention/failure.
func TestApplyInput_TurnClosed(t *testing.T) {
	t.Parallel()

	t.Run("closes the prompt and enters idle, clearing attention and failure", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.State = StateNeedsInput
		sess.Attention = &Attention{Reason: "permission", Since: fixedNow}
		sess.Failure = &Failure{Error: "server_error", Message: "boom"}
		sess.currentPromptID = "p1"
		promptID := "p1"
		msg := "all done"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnClosed, LastActivity: &msg}, fixedNow)

		assert.Equal(t, StateIdle, sess.State)
		assert.Nil(t, sess.Attention)
		assert.Nil(t, sess.Failure)
		assert.True(t, sess.promptClosed("p1"))
		assert.Empty(t, sess.currentPromptID)
		require.NotNil(t, sess.LastActivity)
		assert.Equal(t, "all done", *sess.LastActivity)
	})

	t.Run("truncates lastActivity to 200 chars", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		long := make([]byte, 250)
		for i := range long {
			long[i] = 'x'
		}
		msg := string(long)
		promptID := "p1"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnClosed, LastActivity: &msg}, fixedNow)

		require.NotNil(t, sess.LastActivity)
		assert.Len(t, *sess.LastActivity, 200)
	})

	t.Run("a nil lastActivity leaves the previous value untouched", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		prior := "previous message"
		sess.LastActivity = &prior
		promptID := "p1"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnClosed}, fixedNow)

		require.NotNil(t, sess.LastActivity)
		assert.Equal(t, "previous message", *sess.LastActivity)
	})

	t.Run("latches a present permission_mode on close too", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		mode := "plan"
		promptID := "p1"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnClosed, PermissionMode: &mode}, fixedNow)

		assert.Equal(t, PermissionPlan, sess.PermissionMode)
		assert.Equal(t, "hook", sess.PermissionModeSource)
	})

	t.Run("reapplying Stop for an already-closed prompt is idempotent (no error, still idle)", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.State = StateIdle
		sess.closedPromptIDs = []string{"p1"}
		promptID := "p1"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnClosed}, fixedNow)

		assert.Equal(t, StateIdle, sess.State)
		assert.True(t, sess.promptClosed("p1"))
	})
}

// TestApplyInput_TurnFailed: StopFailure never carries permission_mode
// (docs/history/spikes/canary-fields.md), so the latch must never be touched by this input kind —
// a session failing in plan mode stays planning-latched even though the displayed
// state is failed.
func TestApplyInput_TurnFailed(t *testing.T) {
	t.Parallel()

	t.Run("sets Failure and state failed, clears attention, closes the prompt", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.State = StateWorking
		sess.Attention = &Attention{Reason: "idle", Since: fixedNow}
		promptID := "p1"
		errTok := "server_error"
		msg := "API error ended the turn"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{
			Kind: claudecode.KindTurnFailed, FailureError: &errTok, LastActivity: &msg,
		}, fixedNow)

		assert.Equal(t, StateFailed, sess.State)
		assert.Nil(t, sess.Attention)
		require.NotNil(t, sess.Failure)
		assert.Equal(t, "server_error", sess.Failure.Error)
		assert.Equal(t, "API error ended the turn", sess.Failure.Message)
		assert.True(t, sess.promptClosed("p1"))
	})

	t.Run("D13: the permission-mode latch is untouched by a failure while seeded in plan mode", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		sess.PermissionMode = PermissionPlan
		sess.PermissionModeSource = "seed"
		promptID := "p1"
		errTok := "server_error"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnFailed, FailureError: &errTok}, fixedNow)

		assert.Equal(t, StateFailed, sess.State)
		assert.Equal(t, PermissionPlan, sess.PermissionMode, "a failure must never reset the permission latch")
		assert.Equal(t, "seed", sess.PermissionModeSource)
	})

	t.Run("a nil FailureError produces an empty (never nil-panicking) token", func(t *testing.T) {
		t.Parallel()

		sess := newTestSession()
		promptID := "p1"

		applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnFailed}, fixedNow)

		require.NotNil(t, sess.Failure)
		assert.Empty(t, sess.Failure.Error)
		assert.Empty(t, sess.Failure.Message)
	})
}

// TestApplyInput_Compaction: PreCompact increments the counter with no
// state transition.
func TestApplyInput_Compaction(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	sess.State = StateWorking
	sess.StateSince = fixedNow
	sess.Compactions = 2

	applyInput(sess, "c1", nil, claudecode.StateInput{Kind: claudecode.KindCompactionBegan}, laterNow())

	assert.Equal(t, 3, sess.Compactions)
	assert.Equal(t, StateWorking, sess.State, "PreCompact must cause no state transition")
	assert.Equal(t, fixedNow, sess.StateSince)
}

// TestApplyInput_SessionEndNeverWritesAlive covers the sessionend-alive-hint decision
// (plans/maintainability-cleanup/decisions/sessionend-alive-hint/decision.md): alive is
// decided by pane existence alone (kb:adr/lifecycle-liveness-from-pane-existence,
// kb:adr/lifecycle-alive-flag-not-a-state), so a non-clear SessionEnd (KindDeathHint) must
// leave Alive, EndedAt and State byte-identical from every source state and starting
// liveness — not just the one "currently alive" case a single-row test would exercise
// (kb:lesson/invariant-missed-by-per-transition-tests).
func TestApplyInput_SessionEndNeverWritesAlive(t *testing.T) { //nolint:tparallel // Subtests serial: the subtests share the test's priorEnd.
	t.Parallel()

	sourceStates := []State{
		StateStarted,
		StatePlanning,
		StateWorking,
		StateNeedsInput,
		StateFailed,
		StateIdle,
	}
	priorEnd := fixedNow.Add(-time.Hour)

	for _, state := range sourceStates {
		for _, alive := range []bool{true, false} {
			t.Run(string(state)+"/alive="+strconv.FormatBool(alive), func(t *testing.T) {
				sess := newTestSession()
				sess.State = state
				sess.StateSince = fixedNow
				sess.Alive = alive
				if !alive {
					// A session already marked not-alive may already carry an EndedAt from
					// an earlier hint or from Reconcile; a second death hint must not touch
					// it either.
					sess.EndedAt = &priorEnd
				}

				applyInput(sess, "c1", nil, claudecode.StateInput{Kind: claudecode.KindDeathHint}, laterNow())

				assert.Equal(t, alive, sess.Alive, "a death hint must never write alive")
				assert.Equal(t, state, sess.State, "a death hint must never change the displayed state")
				assert.Equal(t, fixedNow, sess.StateSince, "a death hint must never move stateSince")
				if alive {
					assert.Nil(t, sess.EndedAt, "a death hint must never set endedAt")
				} else {
					require.NotNil(t, sess.EndedAt)
					assert.Equal(t, priorEnd, *sess.EndedAt, "a death hint must never overwrite an existing endedAt")
				}
			})
		}
	}
}

// TestApplyInput_ClearDeathHintAndInert cover the other half and kb:anchor/state.transitions's forward-
// compatibility row: both are pure no-ops.
func TestApplyInput_ClearDeathHintAndInert(t *testing.T) {
	t.Parallel()

	for _, kind := range []claudecode.InputKind{claudecode.KindClearDeathHint, claudecode.KindInert} {
		t.Run(string(kind), func(t *testing.T) {
			t.Parallel()

			sess := newTestSession()
			sess.State = StateWorking
			sess.StateSince = fixedNow
			sess.Alive = true

			applyInput(sess, "c1", nil, claudecode.StateInput{Kind: kind}, laterNow())

			assert.True(t, sess.Alive, "SessionEnd(reason:clear) must not be read as a death hint")
			assert.Equal(t, StateWorking, sess.State)
			assert.Equal(t, fixedNow, sess.StateSince)
		})
	}
}

// TestSetState_NoopWhenUnchanged covers Edge Case 3: reapplying an event that resolves
// to the same state must not touch stateSince.
func TestSetState_NoopWhenUnchanged(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	sess.State = StateWorking
	sess.StateSince = fixedNow
	promptID := "p1"
	sess.currentPromptID = promptID

	// A second turn-activity for the same still-open prompt resolves to the same
	// activeState (working) — must be a true no-op on stateSince.
	applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnActivity}, laterNow())

	assert.Equal(t, StateWorking, sess.State)
	assert.Equal(t, fixedNow, sess.StateSince, "reapplying to the same state must not move stateSince")
}

// TestClosePrompt_BoundedRing covers the plan's Schema Changes note: the closed-prompt
// guard is bounded to the last 8 ids so a long-lived session's memory doesn't grow
// unboundedly.
func TestClosePrompt_BoundedRing(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	for i := range 9 {
		sess.closePrompt(promptIDFor(i))
	}

	assert.Len(t, sess.closedPromptIDs, maxClosedPrompts)
	assert.False(t, sess.promptClosed(promptIDFor(0)), "the oldest closed id must have been evicted")
	for i := 1; i < 9; i++ {
		assert.True(t, sess.promptClosed(promptIDFor(i)), "id %d should still be tracked as closed", i)
	}
}

func TestClosePrompt_ClearsCurrentPromptIDWhenItIsTheOneClosed(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	sess.currentPromptID = "p1"

	sess.closePrompt("p1")

	assert.Empty(t, sess.currentPromptID)
}

func TestClosePrompt_IdempotentForAnAlreadyClosedID(t *testing.T) {
	t.Parallel()

	sess := newTestSession()
	sess.closePrompt("p1")
	sess.closePrompt("p1")

	count := 0
	for _, id := range sess.closedPromptIDs {
		if id == "p1" {
			count++
		}
	}
	assert.Equal(t, 1, count, "closing the same id twice must not duplicate it in the ring")
}

func promptIDFor(i int) string {
	return "p" + strconv.Itoa(i)
}

// TestActiveState covers the ACTIVE-state split the permission latch drives.
func TestActiveState(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name string
		mode PermissionMode
		want State
	}{
		{"plan latches to planning", PermissionPlan, StatePlanning},
		{"default latches to working", PermissionDefault, StateWorking},
		{"acceptEdits latches to working", PermissionAcceptEdits, StateWorking},
		{"auto latches to working", PermissionAuto, StateWorking},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			sess := newTestSession()
			sess.PermissionMode = tt.mode
			assert.Equal(t, tt.want, sess.activeState())
		})
	}
}

// TestLatchPermissionMode_SeedThenHookInvariant checks exhaustively: "source is
// seed until the first hook carrying permission_mode, then hook forever after; the
// value is always the last one carried." Per-transition tests above (e.g. "a present
// permission_mode latches the mode with source hook") each start from one convenient
// seed; this table instead crosses every reachable starting seed (including the new
// auto value, the instance of the invariant) against every possible hook-reported
// value, through both input kinds that call latchPermissionMode (TurnActivity and
// TurnClosed/Stop), so a bug that only shows up from a non-default starting seed (e.g.
// an auto seed getting stuck instead of correcting) can't hide behind the narrower
// per-transition tests.
func TestLatchPermissionMode_SeedThenHookInvariant(t *testing.T) {
	t.Parallel()

	seeds := []PermissionMode{PermissionDefault, PermissionPlan, PermissionAcceptEdits, PermissionAuto}
	hookValues := []string{"default", "plan", "acceptEdits", "auto"}
	kinds := []claudecode.InputKind{claudecode.KindTurnActivity, claudecode.KindTurnClosed}

	for _, seed := range seeds {
		for _, kind := range kinds {
			for _, hookValue := range hookValues {
				name := string(seed) + "_seed/" + kindName(kind) + "/hook_" + hookValue
				t.Run(name, func(t *testing.T) {
					t.Parallel()

					sess := newTestSession()
					sess.PermissionMode = seed
					sess.PermissionModeSource = "seed"
					promptID := "p1"
					mode := hookValue

					applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: kind, PermissionMode: &mode}, fixedNow)

					assert.Equal(t, PermissionMode(hookValue), sess.PermissionMode, "value must always be the last one carried")
					assert.Equal(t, "hook", sess.PermissionModeSource, "any hook carrying permission_mode must flip source to hook, regardless of the starting seed")
				})
			}
		}
	}

	// The other half of the invariant: with no hook value carried at all (nil
	// permission_mode), source must stay "seed" from every starting seed — already
	// covered per-kind above ("a nil permission_mode never resets the latch" for
	// TurnActivity); this closes the same gap for TurnClosed/Stop across all four seeds.
	for _, seed := range seeds {
		t.Run(string(seed)+"_seed/turn_closed/nil_hook_leaves_seed_untouched", func(t *testing.T) {
			t.Parallel()

			sess := newTestSession()
			sess.PermissionMode = seed
			sess.PermissionModeSource = "seed"
			promptID := "p1"

			applyInput(sess, "c1", &promptID, claudecode.StateInput{Kind: claudecode.KindTurnClosed}, fixedNow)

			assert.Equal(t, seed, sess.PermissionMode)
			assert.Equal(t, "seed", sess.PermissionModeSource)
		})
	}
}

func kindName(k claudecode.InputKind) string {
	switch k {
	case claudecode.KindTurnActivity:
		return "turn_activity"
	case claudecode.KindTurnClosed:
		return "turn_closed"
	default:
		return "other"
	}
}

// TestTruncate covers the helper setState/turn-closed relies on for the 200-char cap.
func TestTruncate(t *testing.T) {
	t.Parallel()

	assert.Equal(t, "short", truncate("short", 200))
	assert.Equal(t, "ab", truncate("abcdef", 2))
	assert.Empty(t, truncate("", 5))

	// LastPrompt/LastActivity are hook-supplied text, so a byte-count cut can
	// land inside a multi-byte rune. "ab€" is 5 bytes ('a', 'b', then the 3-byte euro
	// sign); n=4 lands on the euro sign's last byte, so a plain s[:n] would keep two of
	// its three bytes and persist invalid UTF-8. truncate must back off to the nearest
	// rune boundary at or before n instead of splitting it.
	got := truncate("ab€", 4)
	assert.Equal(t, "ab", got, "must back off to the rune boundary rather than split the euro sign")
	assert.True(t, utf8.ValidString(got), "truncate must never return invalid UTF-8")
}

// TestApplyBind_ModelRule is the model-binding rule as a table: the bound model is crossed with
// both bind kinds and every machine state, because a bind applies from any of them and the
// "displayName is never empty" invariant must hold after each, not only from idle.
func TestApplyBind_ModelRule(t *testing.T) {
	t.Parallel()

	x, y := "claude-sonnet-5-5", claudecodetest.TestModel.ID
	confirmed := &Model{ID: x, DisplayName: "Sonnet 5.5"}

	cases := []struct {
		name     string
		before   *Model
		reported *string
		want     *Model
		samePtr  bool
	}{
		{name: "no model yet, id reported", before: nil, reported: strPtr(x), want: &Model{ID: x, DisplayName: x}},
		{name: "same id keeps the confirmed display name and the same pointer", before: confirmed, reported: strPtr(x), want: confirmed, samePtr: true},
		{name: "different id resets the display name to the new id", before: confirmed, reported: strPtr(y), want: &Model{ID: y, DisplayName: y}},
		{name: "launch alias replaced by the reported id", before: &Model{ID: "sonnet", DisplayName: "sonnet"}, reported: strPtr(x), want: &Model{ID: x, DisplayName: x}},
		{name: "nothing reported leaves a model alone", before: confirmed, reported: nil, want: confirmed, samePtr: true},
		{name: "nothing reported and no model stays nil", before: nil, reported: nil, want: nil},
	}
	kinds := []claudecode.InputKind{claudecode.KindBind, claudecode.KindClearRebind}
	states := []State{StateStarted, StateIdle, StateWorking, StateNeedsInput, StateFailed}

	for _, tc := range cases {
		for _, kind := range kinds {
			for _, state := range states {
				t.Run(tc.name+"/"+string(state)+"/"+string(kind), func(t *testing.T) {
					t.Parallel()

					sess := baselineForState(state)
					sess.Model = tc.before

					applyInput(sess, "claude-1", nil, claudecode.StateInput{Kind: kind, Model: tc.reported}, fixedNow)

					assert.Equal(t, tc.want, sess.Model)
					if tc.samePtr {
						assert.Same(t, tc.before, sess.Model, "an unchanged model is not replaced")
					}
					if sess.Model != nil {
						assert.NotEmpty(t, sess.Model.DisplayName, "INV-3: model non-null implies displayName is never empty")
					}
				})
			}
		}
	}
}
