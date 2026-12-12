package store

import (
	"context"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func seedNotifySession(t *testing.T, st *Store, repoID int64) int64 {
	t.Helper()
	row, err := st.InsertSession(context.Background(), InsertSessionParams{
		RepoID: repoID, Directory: "/tmp/proj", PermissionMode: "default",
	})
	require.NoError(t, err)
	return row.ID
}

func TestSetNotifySession_RecordsAndReplacesOneRowPerSession(t *testing.T) {
	t.Parallel()

	st := openTestStore(t)
	ctx := context.Background()
	id := seedNotifySession(t, st, seedTestRepo(t, st))
	first := time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC)
	second := first.Add(time.Minute)

	require.NoError(t, st.SetNotifySession(ctx, id, "permission", first))
	got, err := st.NotifySessions(ctx)
	require.NoError(t, err)
	require.Len(t, got, 1)
	assert.Equal(t, "permission", got[id].Event)
	assert.True(t, first.Equal(got[id].At), "at round-trips: %v", got[id].At)

	require.NoError(t, st.SetNotifySession(ctx, id, "turnFinished", second))
	got, err = st.NotifySessions(ctx)
	require.NoError(t, err)
	require.Len(t, got, 1, "a second event replaces the row, never adds one")
	assert.Equal(t, "turnFinished", got[id].Event)
	assert.True(t, second.Equal(got[id].At))
}

func TestSetNotifySession_UnknownSessionIsIgnored(t *testing.T) {
	t.Parallel()

	st := openTestStore(t)
	ctx := context.Background()

	require.NoError(t, st.SetNotifySession(ctx, 9999, "permission", time.Now()))

	got, err := st.NotifySessions(ctx)
	require.NoError(t, err)
	assert.Empty(t, got)
}

// D15: removing a session deletes its row (the foreign key cascades) and leaves the
// rows of the sessions beside it alone.
func TestDeleteSession_CascadesOnlyItsNotifyRow(t *testing.T) {
	t.Parallel()

	st := openTestStore(t)
	ctx := context.Background()
	repoID := seedTestRepo(t, st)
	gone := seedNotifySession(t, st, repoID)
	stays := seedNotifySession(t, st, repoID)
	at := time.Date(2026, 12, 1, 10, 0, 0, 0, time.UTC)
	require.NoError(t, st.SetNotifySession(ctx, gone, "permission", at))
	require.NoError(t, st.SetNotifySession(ctx, stays, "turnFailed", at))

	require.NoError(t, st.DeleteSession(ctx, gone))

	got, err := st.NotifySessions(ctx)
	require.NoError(t, err)
	require.Len(t, got, 1)
	assert.Equal(t, "turnFailed", got[stays].Event, "the bystander's row is untouched")
}
