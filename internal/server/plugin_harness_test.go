package server

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/claudecode"
	"github.com/Zalaras/muster/internal/claudecode/claudecodetest"
	"github.com/Zalaras/muster/internal/clientauth"
	"github.com/Zalaras/muster/internal/store"
	"github.com/Zalaras/muster/internal/tmux"
)

// pluginDataDir is a data dir whose path holds a space, like the default
// "Application Support", with the plugin written into it when write is true.
func pluginDataDir(t *testing.T, write bool) string {
	t.Helper()
	dir := filepath.Join(t.TempDir(), "Application Support", "Muster")
	require.NoError(t, os.MkdirAll(dir, 0o700))
	if write {
		require.NoError(t, claudecode.WritePlugin(dir))
	}
	return dir
}

func hasPluginFlags(argv []string, dataDir string) bool {
	dir, okDir := argvFlagValue(argv, "--plugin-dir")
	settings, okSettings := argvFlagValue(argv, "--settings")
	return okDir && okSettings && dir == claudecode.PluginDir(dataDir) && settings == claudecode.PluginSettingsPath(dataDir)
}

func noPluginFlags(argv []string) bool {
	_, okDir := argvFlagValue(argv, "--plugin-dir")
	_, okSettings := argvFlagValue(argv, "--settings")
	return !okDir && !okSettings
}

func TestLaunchPlugin_ArgvWireRepoAndEnv(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name  string
		extra string
		on    bool
	}{
		{"plugin true", `,"plugin":true`, true},
		{"plugin false", `,"plugin":false`, false},
		{"plugin absent", ``, false},
		{"plugin null reads as false", `,"plugin":null`, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			h := newGroupsHarness(t)
			dataDir := pluginDataDir(t, true)
			h.launcher.dataDir = dataDir

			rec := h.postLaunch(tt.extra)

			require.Equal(t, http.StatusCreated, rec.Code, rec.Body.String())
			argv := h.spawner.lastNewSessionArgv()
			if tt.on {
				assert.True(t, hasPluginFlags(argv, dataDir), "D3: both flags with the space-bearing data dir: %v", argv)
			} else {
				assert.True(t, noPluginFlags(argv), "D4: neither flag: %v", argv)
			}
			body := decodeBody(t, rec)
			assert.Equal(t, tt.on, body["plugin"], "D5: the Session wire carries plugin")
			rows, err := h.st.ListSessions(context.Background())
			require.NoError(t, err)
			require.Len(t, rows, 1)
			assert.Equal(t, tt.on, rows[0].Plugin)
			repos, err := h.st.ListRepos(context.Background())
			require.NoError(t, err)
			require.Len(t, repos, 1)
			require.NotNil(t, repos[0].LastPlugin)
			assert.Equal(t, tt.on, *repos[0].LastPlugin, "D9: the repo remembers the request's value")
			assert.Equal(t, dataDir, h.spawner.lastNewSessionEnv()[clientauth.DataDirEnvVar], "D11: the pane carries the data dir")
		})
	}
}

func TestLaunchPlugin_NoDataDirPutsNoEnvInThePane(t *testing.T) {
	t.Parallel()

	h := newGroupsHarness(t)

	rec := h.postLaunch(``)

	require.Equal(t, http.StatusCreated, rec.Code)
	_, present := h.spawner.lastNewSessionEnv()[clientauth.DataDirEnvVar]
	assert.False(t, present)
}

func TestLaunchPlugin_PaneEnvWithOtherSessionsPresent(t *testing.T) {
	t.Parallel()

	h := newGroupsHarness(t)
	dataDir := pluginDataDir(t, true)
	h.launcher.dataDir = dataDir
	first := h.postLaunch(`,"plugin":true`)
	require.Equal(t, http.StatusCreated, first.Code)
	firstID := int64(decodeBody(t, first)["id"].(float64))

	second := h.postLaunch(``)

	require.Equal(t, http.StatusCreated, second.Code)
	secondEnv := h.spawner.lastNewSessionEnv()
	assert.Equal(t, dataDir, secondEnv[clientauth.DataDirEnvVar])
	assert.NotEqual(t, firstID, int64(decodeBody(t, second)["id"].(float64)))
	assert.Len(t, h.spawner.newSessionEnvs, 2)
	for _, env := range h.spawner.newSessionEnvs {
		assert.Equal(t, dataDir, env[clientauth.DataDirEnvVar], "every pane carries it")
	}
}

func TestLaunchPlugin_NonBooleanIs400(t *testing.T) {
	t.Parallel()

	for _, bad := range []string{`"yes"`, `1`, `{}`, `[]`} {
		t.Run(bad, func(t *testing.T) {
			t.Parallel()

			h := newGroupsHarness(t)
			h.launcher.dataDir = pluginDataDir(t, true)

			rec := h.postLaunch(`,"plugin":` + bad)

			assertErrorResponse(t, rec, http.StatusBadRequest, "invalid_request", "plugin must be a boolean")
			h.assertNothingHappened(t)
		})
	}
}

func TestLaunchPlugin_MissingPluginFolderIs500AndCreatesNothing(t *testing.T) {
	t.Parallel()

	h := newGroupsHarness(t)
	h.launcher.dataDir = pluginDataDir(t, false)

	rec := h.postLaunch(`,"plugin":true`)

	code, message := errorOf(t, rec)
	assert.Equal(t, http.StatusInternalServerError, rec.Code)
	assert.Equal(t, "launch_failed", code, "D27")
	assert.Contains(t, message, "plugin")
	h.assertNothingHappened(t)
	repos, err := h.st.ListRepos(context.Background())
	require.NoError(t, err)
	require.Len(t, repos, 1, "only the harness's own repo row")
	assert.Equal(t, 1, repos[0].LaunchCount, "the refused launch did not touch it")
}

func TestLaunchPlugin_MissingPluginFolderDoesNotBlockAPluginlessLaunch(t *testing.T) {
	t.Parallel()

	h := newGroupsHarness(t)
	h.launcher.dataDir = pluginDataDir(t, false)

	rec := h.postLaunch(``)

	assert.Equal(t, http.StatusCreated, rec.Code)
}

func TestLaunchPlugin_ResumeFormCarriesPluginAndRepoMemory(t *testing.T) {
	t.Parallel()

	for _, on := range []bool{true, false} {
		name := "off"
		if on {
			name = "on"
		}
		t.Run(name, func(t *testing.T) {
			t.Parallel()

			h := newGroupsHarness(t)
			dataDir := pluginDataDir(t, true)
			h.launcher.dataDir = dataDir
			root := t.TempDir()
			h.launcher.projectsDir = root
			claudecodetest.WriteTranscript(t, root, h.dir, "claude-abc", claudecodetest.CwdLine(resolvedCwd(t, h.dir)))

			body := `{"directory":` + strconv.Quote(h.dir) + `,"resumeSessionId":"claude-abc","plugin":` + strconv.FormatBool(on) + `}`
			rec := h.do(http.MethodPost, "/api/sessions", body)

			require.Equal(t, http.StatusCreated, rec.Code, rec.Body.String())
			argv := h.spawner.lastNewSessionArgv()
			if on {
				assert.True(t, hasPluginFlags(argv, dataDir), "D8: %v", argv)
			} else {
				assert.True(t, noPluginFlags(argv), "%v", argv)
			}
			assert.Equal(t, on, decodeBody(t, rec)["plugin"], "D8: the row carries it")
			repos, err := h.st.ListRepos(context.Background())
			require.NoError(t, err)
			require.NotNil(t, repos[0].LastPlugin)
			assert.Equal(t, on, *repos[0].LastPlugin, "D9 on the resume form")
		})
	}
	t.Run("missing folder is 500 launch_failed with no row", func(t *testing.T) {
		t.Parallel()

		h := newGroupsHarness(t)
		h.launcher.dataDir = pluginDataDir(t, false)
		root := t.TempDir()
		h.launcher.projectsDir = root
		claudecodetest.WriteTranscript(t, root, h.dir, "claude-abc", claudecodetest.CwdLine(resolvedCwd(t, h.dir)))

		rec := h.do(http.MethodPost, "/api/sessions", `{"directory":`+strconv.Quote(h.dir)+`,"resumeSessionId":"claude-abc","plugin":true}`)

		code, _ := errorOf(t, rec)
		assert.Equal(t, http.StatusInternalServerError, rec.Code)
		assert.Equal(t, "launch_failed", code)
		h.assertNothingHappened(t)
	})
	t.Run("non-boolean is 400", func(t *testing.T) {
		t.Parallel()

		h := newGroupsHarness(t)
		root := t.TempDir()
		h.launcher.projectsDir = root
		claudecodetest.WriteTranscript(t, root, h.dir, "claude-abc", claudecodetest.CwdLine(resolvedCwd(t, h.dir)))

		rec := h.do(http.MethodPost, "/api/sessions", `{"directory":`+strconv.Quote(h.dir)+`,"resumeSessionId":"claude-abc","plugin":"x"}`)

		assertErrorResponse(t, rec, http.StatusBadRequest, "invalid_request", "plugin must be a boolean")
	})
}

// TestResumePlugin_FlagsFollowTheRowAcrossADaemonRestart covers D6: resuming an ended row passes
// both flags iff its plugin is true, with a second manager built over the same store.
func TestResumePlugin_FlagsFollowTheRowAcrossADaemonRestart(t *testing.T) {
	t.Parallel()

	for _, on := range []bool{true, false} {
		name := "off"
		if on {
			name = "on"
		}
		t.Run(name, func(t *testing.T) {
			t.Parallel()

			h := newRestartHarness(t)
			dataDir := pluginDataDir(t, true)
			id := h.launchBoundPlugin("idle", on)
			bystander := h.launchBoundPlugin("idle", !on)
			_, err := h.mgr.End(t.Context(), id)
			require.NoError(t, err)

			h.build()
			h.launcher.dataDir = dataDir
			_, lerr := h.launcher.Resume(t.Context(), id)

			require.Nil(t, lerr)
			argv := h.fake.lastNewSessionArgv()
			if on {
				assert.True(t, hasPluginFlags(argv, dataDir), "%v", argv)
			} else {
				assert.True(t, noPluginFlags(argv), "%v", argv)
			}
			assert.Equal(t, on, h.get(id).Plugin)
			assert.Equal(t, !on, h.get(bystander).Plugin, "the other session's row is untouched")
		})
	}
}

func TestResumePlugin_MissingFolderRefusesAndLeavesTheRowEnded(t *testing.T) {
	t.Parallel()

	h := newRestartHarness(t)
	h.launcher.dataDir = pluginDataDir(t, false)
	id := h.launchBoundPlugin("idle", true)
	_, err := h.mgr.End(t.Context(), id)
	require.NoError(t, err)

	_, lerr := h.launcher.Resume(t.Context(), id)

	require.NotNil(t, lerr)
	assert.Equal(t, "launch_failed", lerr.code, "D27")
	assert.Equal(t, http.StatusInternalServerError, lerr.status)
	assert.Zero(t, h.fake.newSessionCalls, "nothing spawned")
	assert.False(t, h.get(id).Alive)
}

// TestRestartPlugin_PassesFlagsAgain covers D7 with a bystander of the other value restarted
// in the same batch.
func TestRestartPlugin_PassesFlagsAgain(t *testing.T) {
	t.Parallel()

	h := newRestartHarness(t)
	dataDir := pluginDataDir(t, true)
	h.launcher.dataDir = dataDir
	on := h.launchBoundPlugin("idle", true)
	off := h.launchBoundPlugin("idle", false)
	h.postVersion(on, restartOld)
	h.postVersion(off, restartOld)

	res := h.restart(on, off)

	assert.ElementsMatch(t, []int64{on, off}, res.Done)
	require.Len(t, h.fake.newSessionArgvs, 2)
	for i, id := range h.fake.newSessionIDsSeen() {
		if id == on {
			assert.True(t, hasPluginFlags(h.fake.newSessionArgvs[i], dataDir), "%v", h.fake.newSessionArgvs[i])
		} else {
			assert.True(t, noPluginFlags(h.fake.newSessionArgvs[i]), "%v", h.fake.newSessionArgvs[i])
		}
	}
	assert.True(t, h.get(on).Plugin, "D26: a restart leaves plugin as it was")
	assert.False(t, h.get(off).Plugin)
}

func TestShellPanes_CarryTheDataDirAndNoSessionEnv(t *testing.T) {
	t.Parallel()

	reg, fake := newFakeShellRegistry()
	reg.dataDir = "/data/dir with space"

	_, _, _, err := reg.EnsureAny(context.Background(), 5, t.TempDir())
	require.NoError(t, err)
	_, err = reg.EnsureGlobal(context.Background(), t.TempDir())
	require.NoError(t, err)

	envs := fake.namedEnvs()
	require.Len(t, envs, 2, "D12: a session terminal and the global terminal")
	for _, env := range envs {
		assert.Equal(t, "/data/dir with space", env[clientauth.DataDirEnvVar])
		_, hasSession := env[tmux.MusterSessionEnvVar]
		assert.False(t, hasSession, "still no MUSTER_SESSION")
	}
}

func TestShellPanes_NoDataDirMeansNoEnv(t *testing.T) {
	t.Parallel()

	reg, fake := newFakeShellRegistry()

	_, _, _, err := reg.EnsureAny(context.Background(), 5, t.TempDir())
	require.NoError(t, err)

	assert.Empty(t, fake.namedEnvs()[0])
}

// TestReposPlugin_LastPluginWire covers the wire half of D9: the stored value, true or false.
// The null before any launch is covered at the store (TestRepoLastPlugin).
func TestReposPlugin_LastPluginWire(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	ctx := context.Background()
	_, _, err := srv.store.UpsertRepo(ctx, store.UpsertRepoParams{Path: "/tmp/on", Name: "on", Model: "sonnet", PermissionMode: "default", Plugin: true})
	require.NoError(t, err)
	_, _, err = srv.store.UpsertRepo(ctx, store.UpsertRepoParams{Path: "/tmp/off", Name: "off", Model: "sonnet", PermissionMode: "default"})
	require.NoError(t, err)

	rec := getReposRequest(t, srv)

	require.Equal(t, http.StatusOK, rec.Code)
	var out []map[string]any
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &out))
	got := map[string]any{}
	for _, r := range out {
		v, present := r["lastPlugin"]
		require.True(t, present, "lastPlugin key always present")
		got[r["path"].(string)] = v
	}
	assert.Equal(t, map[string]any{"/tmp/on": true, "/tmp/off": false}, got)
}

// TestSessionPlugin_NeverChangesAfterCreate covers D26 through the manager's own
// write paths that the daemon runs after launch.
func TestSessionPlugin_NeverChangesAfterCreate(t *testing.T) {
	t.Parallel()

	h := newRestartHarness(t)
	ctx := t.Context()
	id := h.launchBoundPlugin("idle", true)
	steps := []struct {
		name string
		do   func()
	}{
		{"working turn", func() { h.input(id, claudecode.StateInput{Kind: claudecode.KindTurnActivity}) }},
		{"stop", func() { h.stop(id, 0) }},
		{"clear rebind", func() {
			_, err := h.mgr.Apply(ctx, id, "claude-new", nil, claudecode.StateInput{Kind: claudecode.KindClearRebind}, true)
			require.NoError(h.t, err)
		}},
		{"status post", func() { h.postVersion(id, restartOld) }},
		{"end", func() { _, err := h.mgr.End(ctx, id); require.NoError(h.t, err) }},
		{"resume", func() { _, lerr := h.launcher.Resume(ctx, id); require.Nil(h.t, lerr) }},
	}
	h.launcher.dataDir = pluginDataDir(t, true)
	for _, st := range steps {
		st.do()
		assert.True(t, h.get(id).Plugin, "after %s", st.name)
		row, err := h.st.GetSession(ctx, id)
		require.NoError(t, err)
		assert.True(t, row.Plugin, "stored row after %s", st.name)
	}
}
