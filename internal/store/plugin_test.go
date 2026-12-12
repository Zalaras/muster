package store

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestRepoLastPlugin(t *testing.T) {
	t.Parallel()

	st := openTestStore(t)
	ctx := context.Background()
	_, err := st.db.ExecContext(ctx, `INSERT INTO repo (path, name, is_git, pinned, last_launched_at, launch_count, created_at) VALUES ('/old', 'old', 0, 0, '2020-01-01T00:00:00Z', 1, '2020-01-01T00:00:00Z')`)
	require.NoError(t, err)

	repos, err := st.ListRepos(ctx)
	require.NoError(t, err)
	require.Len(t, repos, 1)
	assert.Nil(t, repos[0].LastPlugin, "null before any launch since the change")

	on, _, err := st.UpsertRepo(ctx, UpsertRepoParams{Path: "/old", Name: "old", Model: "m", PermissionMode: "default", Plugin: true})
	require.NoError(t, err)
	require.NotNil(t, on.LastPlugin)
	assert.True(t, *on.LastPlugin)

	off, _, err := st.UpsertRepo(ctx, UpsertRepoParams{Path: "/old", Name: "old", Model: "m", PermissionMode: "default"})
	require.NoError(t, err)
	require.NotNil(t, off.LastPlugin)
	assert.False(t, *off.LastPlugin)

	touched, _, err := st.TouchRepo(ctx, TouchRepoParams{Path: "/old", Name: "old", Plugin: true})
	require.NoError(t, err)
	require.NotNil(t, touched.LastPlugin)
	assert.True(t, *touched.LastPlugin, "the resume-from-list touch records it too")
}

func TestSessionPlugin_WrittenAtInsertOnly(t *testing.T) {
	t.Parallel()

	st := openTestStore(t)
	ctx := context.Background()
	repoID := seedTestRepo(t, st)

	plain, err := st.InsertSession(ctx, InsertSessionParams{RepoID: repoID, Directory: "/tmp/a", PermissionMode: "default"})
	require.NoError(t, err)
	assert.False(t, plain.Plugin, "rows from before the change, and plain launches, are false")

	with, err := st.InsertSession(ctx, InsertSessionParams{RepoID: repoID, Directory: "/tmp/b", PermissionMode: "default", Plugin: true})
	require.NoError(t, err)
	assert.True(t, with.Plugin)

	with.Plugin = false
	with.State = "working"
	require.NoError(t, st.UpdateSession(ctx, with))
	plain.Plugin = true
	require.NoError(t, st.UpdateSession(ctx, plain))

	gotWith, err := st.GetSession(ctx, with.ID)
	require.NoError(t, err)
	assert.True(t, gotWith.Plugin, "UpdateSession never writes plugin (INV-2)")
	assert.Equal(t, "working", gotWith.State, "the rest of the row still updates")
	gotPlain, err := st.GetSession(ctx, plain.ID)
	require.NoError(t, err)
	assert.False(t, gotPlain.Plugin)
}
