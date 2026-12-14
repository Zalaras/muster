package server

import (
	"context"
	"fmt"
	"path/filepath"
	"testing"

	"github.com/rs/zerolog"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/claudecode"
	"github.com/Zalaras/muster/internal/claudecode/claudecodetest"
	"github.com/Zalaras/muster/internal/session"
	"github.com/Zalaras/muster/internal/store"
)

// strPtr is this file's own helper for a createSessionRequest.ResumeSessionID literal —
// the field is a *string precisely so an absent JSON key differs from an explicit empty
// one (launcher.go's own doc comment on createSessionRequest).
func strPtr(s string) *string { return &s }

// resolvedCwd resolves dir's symlinks exactly like claudecode.PastSessions does before
// comparing a transcript's own cwd line — on macOS t.TempDir() sits under /var/folders,
// itself a symlink to /private/var/folders, so a fixture's cwd line must record the
// resolved form or it silently matches nothing.
func resolvedCwd(t *testing.T, dir string) string {
	t.Helper()
	resolved, err := filepath.EvalSymlinks(dir)
	require.NoError(t, err)
	return resolved
}

// writePastTranscript writes a fixture transcript for a session run in dir at the path
// claudecode.TranscriptPath gives it under root, and returns that path (for os.Chtimes).
func writePastTranscript(t *testing.T, root, dir, claudeSessionID string, lines ...string) string {
	t.Helper()
	path, err := claudecode.TranscriptPath(root, dir, claudeSessionID)
	require.NoError(t, err)
	claudecodetest.WriteTranscript(t, path, lines...)
	return path
}

// TestValidateResumeRequest covers the resume-request rules and the directory-rules prefix it shares with the
// ordinary form's validateLaunchRequest — the resume form's pure prefix, checked with no
// launcher state at all.
func TestValidateResumeRequest(t *testing.T) {
	t.Parallel()

	realDir := t.TempDir()

	tests := []struct {
		name    string
		req     createSessionRequest
		wantErr string // substring of the expected message; "" means nil (accepted)
	}{
		{
			name:    "missing directory",
			req:     createSessionRequest{ResumeSessionID: strPtr("abc")},
			wantErr: "directory must be an absolute path",
		},
		{
			name:    "relative directory",
			req:     createSessionRequest{Directory: "relative/dir", ResumeSessionID: strPtr("abc")},
			wantErr: "directory must be an absolute path",
		},
		{
			name:    "non-existent directory",
			req:     createSessionRequest{Directory: "/this/does/not/exist/anywhere", ResumeSessionID: strPtr("abc")},
			wantErr: "directory does not exist or is not a directory",
		},
		{
			name:    "empty resumeSessionId",
			req:     createSessionRequest{Directory: realDir, ResumeSessionID: strPtr("")},
			wantErr: "resumeSessionId must not be empty",
		},
		{
			name:    "resumeSessionId combined with title",
			req:     createSessionRequest{Directory: realDir, ResumeSessionID: strPtr("abc"), Title: "My Title"},
			wantErr: "resumeSessionId cannot be combined with title, model, permissionMode or effort",
		},
		{
			name:    "resumeSessionId combined with model",
			req:     createSessionRequest{Directory: realDir, ResumeSessionID: strPtr("abc"), Model: "sonnet"},
			wantErr: "resumeSessionId cannot be combined with title, model, permissionMode or effort",
		},
		{
			name:    "resumeSessionId combined with permissionMode",
			req:     createSessionRequest{Directory: realDir, ResumeSessionID: strPtr("abc"), PermissionMode: "default"},
			wantErr: "resumeSessionId cannot be combined with title, model, permissionMode or effort",
		},
		{
			name: "a clean request is accepted",
			req:  createSessionRequest{Directory: realDir, ResumeSessionID: strPtr("abc")},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			lerr := validateResumeRequest(tt.req)
			if tt.wantErr == "" {
				assert.Nil(t, lerr)
				return
			}
			require.NotNil(t, lerr)
			assert.Equal(t, "invalid_request", lerr.code)
			assert.Equal(t, tt.wantErr, lerr.message)
		})
	}
}

func TestFindPastSession(t *testing.T) {
	t.Parallel()

	sessions := []claudecode.PastSession{{ClaudeSessionID: "a"}, {ClaudeSessionID: "b"}}

	found, ok := findPastSession(sessions, "b")
	require.True(t, ok)
	assert.Equal(t, "b", found.ClaudeSessionID)

	_, ok = findPastSession(sessions, "c")
	assert.False(t, ok)

	_, ok = findPastSession(nil, "a")
	assert.False(t, ok)
}

// newResumeLauncher builds a sessionLauncher wired for the resume-from-list branch:
// store+manager+fakeTmux like the rest of this package's launcher tests, plus
// projectsDir so launchResume's claudecode.PastSessions read has somewhere to look.
func newResumeLauncher(st *store.Store, mgr *session.Manager, fake *fakeTmux, projectsDir string) *sessionLauncher {
	return &sessionLauncher{
		store: st, manager: mgr, tmux: fake, log: zerolog.Nop(), claudeBin: "irrelevant-never-reached",
		hookScript: "/bin/true", statusLineScript: "/bin/true", projectsDir: projectsDir,
	}
}

// TestLauncher_LaunchResume_AdvancesMRUAndCountWithoutTouchingRememberedModelOrMode
// checks at the launcher level (internal/store/repo_test.go covers TouchRepo
// itself): a resume from the list into an already-known directory bumps launch_count
// but leaves the directory's remembered model/Start-in mode exactly as a real launch
// last set them.
func TestLauncher_LaunchResume_AdvancesMRUAndCountWithoutTouchingRememberedModelOrMode(t *testing.T) {
	t.Parallel()

	st := openLauncherTestStore(t)
	mgr := newSessionTestManager(t, st)
	fake := newFakeTmux()
	projectsRoot := t.TempDir()
	dir := t.TempDir()
	writePastTranscript(t, projectsRoot, dir, "claude-abc", claudecodetest.CwdLine(resolvedCwd(t, dir)))

	_, _, err := st.UpsertRepo(context.Background(), store.UpsertRepoParams{
		Path: dir, Name: "proj", Model: "opus", PermissionMode: "acceptEdits",
	})
	require.NoError(t, err)

	l := newResumeLauncher(st, mgr, fake, projectsRoot)

	sess, lerr := l.Launch(context.Background(), createSessionRequest{
		Directory: dir, ResumeSessionID: strPtr("claude-abc"),
	})
	require.Nil(t, lerr)

	repo, err := st.GetRepo(context.Background(), sess.RepoID)
	require.NoError(t, err)
	assert.Equal(t, 2, repo.LaunchCount)
	require.NotNil(t, repo.LastModel)
	assert.Equal(t, "opus", *repo.LastModel, "D15: TouchRepo must never clobber the remembered model")
	require.NotNil(t, repo.LastPermissionMode)
	assert.Equal(t, "acceptEdits", *repo.LastPermissionMode, "D15: TouchRepo must never clobber the remembered Start-in mode")
}

// launchBoundSession creates and launches a session in dir and, when claudeID is set,
// binds it to that Claude session id with kind (KindBind for a fresh launch,
// KindResumeBind for a `claude --resume`, whose row also carries the pending claim).
func launchBoundSession(t *testing.T, mgr *session.Manager, repoID int64, dir, claudeID string, kind claudecode.InputKind) *session.Session {
	t.Helper()
	params := session.CreateParams{RepoID: repoID, Directory: dir, PermissionMode: session.PermissionDefault, Model: "sonnet"}
	if kind == claudecode.KindResumeBind {
		params.ResumeClaudeSessionID = claudeID
	}
	sess, err := mgr.CreateSession(context.Background(), params)
	require.NoError(t, err)
	_, err = mgr.RecordLaunch(context.Background(), sess.ID, fmt.Sprintf("muster-%d:@1", sess.ID), "%1")
	require.NoError(t, err)
	if claudeID != "" {
		_, err = mgr.Apply(context.Background(), sess.ID, claudeID, nil, claudecode.StateInput{Kind: kind}, true)
		require.NoError(t, err)
	}
	return sess
}

// TestLauncher_LaunchResume_SeedsFromTheListing: a resume from the list spawns
// --resume <id> with the transcript's own permission mode — any recorded mode verbatim,
// even one the launch form never offers (kb:adr/launch-bypass-and-dontask-unoffered),
// and "default" when it records none — never --model or --name (REQ-10), and seeds the
// session's title, model and mode from the listing. No recorded model seeds a nil Model,
// not one with an empty id (D16).
func TestLauncher_LaunchResume_SeedsFromTheListing(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name      string
		lines     []string
		wantTitle string // "" means nil
		wantModel string // "" means nil
		wantMode  string
	}{
		{
			name: "title, model and mode recorded",
			lines: []string{
				claudecodetest.CustomTitleLine("My Old Session"),
				claudecodetest.PermissionModeTranscriptLine("plan"),
				claudecodetest.AssistantModelLine("claude-opus-4"),
			},
			wantTitle: "My Old Session", wantModel: "claude-opus-4", wantMode: "plan",
		},
		{name: "a recorded mode the form never offers reaches argv verbatim", lines: []string{claudecodetest.PermissionModeTranscriptLine("dontAsk")}, wantMode: "dontAsk"},
		{name: "nothing recorded seeds default and a nil model", wantMode: "default"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			st := openLauncherTestStore(t)
			fake := newFakeTmux()
			projectsRoot := t.TempDir()
			dir := t.TempDir()
			writePastTranscript(t, projectsRoot, dir, "claude-abc", append([]string{claudecodetest.CwdLine(resolvedCwd(t, dir))}, tt.lines...)...)
			l := newResumeLauncher(st, newSessionTestManager(t, st), fake, projectsRoot)

			sess, lerr := l.Launch(context.Background(), createSessionRequest{Directory: dir, ResumeSessionID: strPtr("claude-abc")})

			require.Nil(t, lerr)
			require.NotNil(t, sess)
			if tt.wantTitle == "" {
				assert.Nil(t, sess.Title)
			} else {
				require.NotNil(t, sess.Title)
				assert.Equal(t, tt.wantTitle, *sess.Title)
			}
			if tt.wantModel == "" {
				assert.Nil(t, sess.Model)
			} else {
				require.NotNil(t, sess.Model)
				assert.Equal(t, tt.wantModel, sess.Model.ID)
			}
			assert.Equal(t, session.PermissionMode(tt.wantMode), sess.PermissionMode)
			assert.Equal(t, "seed", sess.PermissionModeSource)
			assert.True(t, sess.FirstLaunchHere)

			argv := fake.lastNewSessionArgv()
			require.NotEmpty(t, argv)
			assert.NotContains(t, argv, "--model", "a resume from the list never names a model")
			assert.NotContains(t, argv, "--name", "a resume from the list never names a title")
			assert.Contains(t, argv, "--resume")
			assert.Contains(t, argv, "claude-abc")
			assert.Contains(t, argv, "--permission-mode")
			assert.Contains(t, argv, tt.wantMode)
		})
	}
}

// TestLauncher_LaunchResume_Refusals: a resume from the list is refused before tmux is
// touched when the request also names a model, when the id names no transcript in the
// directory (nothing is written at all), or when an alive session already holds the id,
// however it was bound (kb:adr/launch-resume-one-alive-row-per-claude-session) — then the
// envelope names that session.
func TestLauncher_LaunchResume_Refusals(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name       string
		openBound  claudecode.InputKind // an alive session bound to "claude-open" this way; "" for none
		req        createSessionRequest
		wantStatus int
		wantCode   string
	}{
		{"combined with a model", "", createSessionRequest{ResumeSessionID: strPtr("claude-open"), Model: "sonnet"}, 400, "invalid_request"},
		{"unknown id writes nothing", "", createSessionRequest{ResumeSessionID: strPtr("claude-nonexistent")}, 404, "unknown_claude_session"},
		{"already open by a launch", claudecode.KindBind, createSessionRequest{ResumeSessionID: strPtr("claude-open")}, 409, "already_open"},
		{"already open by a resume", claudecode.KindResumeBind, createSessionRequest{ResumeSessionID: strPtr("claude-open")}, 409, "already_open"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			st := openLauncherTestStore(t)
			mgr := newSessionTestManager(t, st)
			fake := newFakeTmux()
			projectsRoot := t.TempDir()
			dir := t.TempDir()
			writePastTranscript(t, projectsRoot, dir, "claude-open", claudecodetest.CwdLine(resolvedCwd(t, dir)))
			var open *session.Session
			if tt.openBound != "" {
				repo, _, err := st.UpsertRepo(context.Background(), store.UpsertRepoParams{Path: dir, Name: "proj", Model: "sonnet", PermissionMode: "default"})
				require.NoError(t, err)
				open = launchBoundSession(t, mgr, repo.ID, dir, "claude-open", tt.openBound)
			}
			l := newResumeLauncher(st, mgr, fake, projectsRoot)
			req := tt.req
			req.Directory = dir

			_, lerr := l.Launch(context.Background(), req)

			require.NotNil(t, lerr)
			assert.Equal(t, tt.wantStatus, lerr.status)
			assert.Equal(t, tt.wantCode, lerr.code)
			assert.Equal(t, 0, fake.newSessionCalls, "tmux is never touched once the refusal is decided")
			if open != nil {
				require.NotNil(t, lerr.id)
				assert.Equal(t, open.ID, *lerr.id)
			} else {
				repos, err := st.ListRepos(context.Background())
				require.NoError(t, err)
				assert.Empty(t, repos, "nothing is written for a refused resume")
			}
		})
	}
}

// TestLauncher_Resume_RefusesADeadSessionWhoseClaudeIDAnAliveSessionHolds: the Resume
// action on a dead row must not resurrect it into a second live pane once another alive
// session holds the same Claude session id, however that one was bound
// (kb:adr/launch-resume-one-alive-row-per-claude-session). An unrelated alive session on
// another Claude id is present too, so the guard trips only on the one bound to this id,
// and is left untouched.
func TestLauncher_Resume_RefusesADeadSessionWhoseClaudeIDAnAliveSessionHolds(t *testing.T) {
	t.Parallel()

	for _, kind := range []claudecode.InputKind{claudecode.KindBind, claudecode.KindResumeBind} {
		t.Run(string(kind), func(t *testing.T) {
			t.Parallel()

			st := openLauncherTestStore(t)
			mgr := newSessionTestManager(t, st)
			dir := t.TempDir()
			repo, _, err := st.UpsertRepo(context.Background(), store.UpsertRepoParams{Path: dir, Name: "proj", Model: "sonnet", PermissionMode: "default"})
			require.NoError(t, err)
			l := &sessionLauncher{
				store: st, manager: mgr, tmux: newFakeTmux(), log: zerolog.Nop(), claudeBin: "irrelevant-never-reached",
				hookScript: "/bin/true", statusLineScript: "/bin/true",
			}
			unrelated := launchBoundSession(t, mgr, repo.ID, dir, "claude-unrelated", claudecode.KindBind)
			dead := launchBoundSession(t, mgr, repo.ID, dir, "claude-shared", claudecode.KindBind)
			_, err = mgr.End(context.Background(), dead.ID)
			require.NoError(t, err)
			holder := launchBoundSession(t, mgr, repo.ID, dir, "claude-shared", kind)

			_, lerr := l.Resume(context.Background(), dead.ID)

			require.NotNil(t, lerr)
			assert.Equal(t, "not_resumable", lerr.code)
			assert.Contains(t, lerr.message, fmt.Sprintf("%d", holder.ID), "the message names the session already holding this Claude session")
			still, ok := mgr.Get(unrelated.ID)
			require.True(t, ok)
			assert.True(t, still.Alive)
		})
	}
}
