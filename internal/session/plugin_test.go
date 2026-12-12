package session

import (
	"context"
	"strconv"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/claudecode"
)

func createBoundSession(t *testing.T, mgr *Manager, repoID int64, dir, claudeID string, plugin bool) *Session {
	t.Helper()
	ctx := context.Background()
	params := createParams(dir)
	params.RepoID = repoID
	params.Plugin = plugin
	sess, err := mgr.CreateSession(ctx, params)
	require.NoError(t, err)
	_, err = mgr.RecordLaunch(ctx, sess.ID, "muster-pl-"+strconv.FormatInt(sess.ID, 10)+":@1", "%1")
	require.NoError(t, err)
	if claudeID != "" {
		_, err = mgr.Apply(ctx, sess.ID, claudeID, nil, claudecode.StateInput{Kind: claudecode.KindBind}, true)
		require.NoError(t, err)
	}
	return sess
}

func TestCreateSession_PluginPersistsAndReloads(t *testing.T) {
	t.Parallel()

	st := openTestStore(t)
	mgr := newTestManager(t, st, nil, nil)
	dir := t.TempDir()
	repoID := seedRepo(t, st, dir)
	on := createBoundSession(t, mgr, repoID, dir, "", true)
	off := createBoundSession(t, mgr, repoID, dir, "", false)

	reloaded := newTestManager(t, st, nil, nil)
	require.NoError(t, reloaded.LoadAll(context.Background()))

	gotOn, ok := reloaded.Get(on.ID)
	require.True(t, ok)
	assert.True(t, gotOn.Plugin)
	gotOff, ok := reloaded.Get(off.ID)
	require.True(t, ok)
	assert.False(t, gotOff.Plugin)
}

func TestPluginByClaudeSessionID(t *testing.T) { //nolint:tparallel // Subtests serial: the subtests share the test's mgr.
	t.Parallel()

	st := openTestStore(t)
	mgr := newTestManager(t, st, nil, nil)
	dir := t.TempDir()
	repoID := seedRepo(t, st, dir)

	t.Run("no row bound gives not ok, empty id too", func(t *testing.T) {
		_, ok := mgr.PluginByClaudeSessionID("nobody")
		assert.False(t, ok)
		_, ok = mgr.PluginByClaudeSessionID("")
		assert.False(t, ok)
	})

	t.Run("an alive row's value, true and false", func(t *testing.T) {
		createBoundSession(t, mgr, repoID, dir, "c-on", true)
		createBoundSession(t, mgr, repoID, dir, "c-off", false)
		on, ok := mgr.PluginByClaudeSessionID("c-on")
		assert.True(t, ok)
		assert.True(t, on)
		off, ok := mgr.PluginByClaudeSessionID("c-off")
		assert.True(t, ok)
		assert.False(t, off)
	})

	t.Run("an ended row still answers", func(t *testing.T) {
		sess := createBoundSession(t, mgr, repoID, dir, "c-ended", true)
		_, err := mgr.End(context.Background(), sess.ID)
		require.NoError(t, err)
		on, ok := mgr.PluginByClaudeSessionID("c-ended")
		assert.True(t, ok)
		assert.True(t, on)
	})

	t.Run("the most recently created row wins when two share the id", func(t *testing.T) {
		older := createBoundSession(t, mgr, repoID, dir, "c-shared", true)
		_, err := mgr.End(context.Background(), older.ID)
		require.NoError(t, err)
		createBoundSession(t, mgr, repoID, dir, "c-shared", false)
		on, ok := mgr.PluginByClaudeSessionID("c-shared")
		assert.True(t, ok)
		assert.False(t, on, "the newer row ran without the plugin")
	})
}
