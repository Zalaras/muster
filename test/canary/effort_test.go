//go:build canary

package canary

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// TestEffortKeyPresentOnEffortModel guards the present half of
// kb:fact/status-line-effort-key: a session on a model that supports effort carries
// effort.level on every status-line post, before any prompt. The absent half is
// TestEffortKeyAbsentOnNoEffortModel's. Until 2.1.339 the static tier stood in for this with a fragment of
// the bundle's source, which the binary no longer carries
// (kb:fact/binary-carries-no-source-text-from-2-1-339).
func TestEffortKeyPresentOnEffortModel(t *testing.T) {
	run := harness(t).effort
	require.NoError(t, run.err)

	require.Positive(t, run.posts, "the effort-capable session posted no status line before a prompt")
	assert.Equal(t, run.posts, run.withEffort, "every status post of an effort-capable model must carry effort.level")
	assert.NotEmpty(t, run.levels)
	assert.NotContains(t, run.hooks, "UserPromptSubmit", "run T must never send a prompt: it is the one run not on Haiku")
	assert.NotContains(t, run.hooks, "Stop")
}

// TestEffortKeyAbsentOnNoEffortModel guards the absent half of kb:fact/status-line-effort-key:
// a session on a model without effort (claudecodetest.NoEffortModel, kb:fact/effort-levels-per-model)
// carries no effort key on any status-line post, before any prompt. Run U, never prompted.
func TestEffortKeyAbsentOnNoEffortModel(t *testing.T) {
	run := harness(t).noEffort
	require.NoError(t, run.err)

	require.Positive(t, run.posts, "the no-effort session posted no status line before a prompt")
	assert.Zero(t, run.withEffort, "no status post of a model without effort may carry effort.level; saw %v", run.levels)
	assert.NotContains(t, run.hooks, "UserPromptSubmit", "run U must never send a prompt")
	assert.NotContains(t, run.hooks, "Stop")
}
