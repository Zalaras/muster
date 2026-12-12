package server

import (
	"context"
	"net/http"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// TestNew_RegistersLifecycleFeaturesInStartOrder pins this: Start and Stop must run the
// independent-goroutine features in exactly today's order — ingest, usage poller,
// theme poller, shell activity poller, updates (server.go's own comment above the
// ingest/usage/theme/shellActivity registrations) — since Start
// and Shutdown both iterate s.features in registration order, unreversed.
func TestNew_RegistersLifecycleFeaturesInStartOrder(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	var lifecycles []feature
	for _, f := range srv.features {
		if _, ok := f.(lifecycle); ok {
			lifecycles = append(lifecycles, f)
		}
	}

	require.Len(t, lifecycles, 9, "exactly nine features implement lifecycle: restart, notify, ingest, usage, theme, shellActivity, update, repoRefresh, claudeVersion")
	assert.Same(t, srv.restart, lifecycles[0], "the restart queue registers right after actions, before any poller")
	assert.Same(t, srv.notify, lifecycles[1], "notify registers before the pollers, so its restart scan runs before any usage or version callback")
	assert.Same(t, srv.ingest, lifecycles[2], "REQ-11: ingest must start before the pollers")
	assert.Same(t, srv.usage, lifecycles[3], "REQ-11: usage poller must start after ingest")
	assert.Same(t, srv.theme, lifecycles[4], "REQ-11: theme poller must start after usage")
	assert.Same(t, srv.shellActivity, lifecycles[5], "REQ-11: shell activity poller must start after theme")
	assert.Same(t, srv.update, lifecycles[6], "REQ-11: updates must start after the shell activity poller")
	assert.Same(t, srv.repoRefresh, lifecycles[7], "the repo poll registers after the manager it reads exists")
	assert.Same(t, srv.claudeVersion, lifecycles[8], "the version watch registers last, after the issue feature that reads its Current")
}

// TestNew_ZeroValueLaunchConfigDefaultsClaudeBin checks for LaunchConfig: a Config
// built with a zero-value Launch sub-struct must default ClaudeBin to "claude" rather than
// spawning an empty argv[0] — the one LaunchConfig field New itself interprets, as opposed
// to sessionLauncher.Launch's own request-time defaults (kb:anchor/sessions.create's create
// path is exercised elsewhere; this pins New's construction-time default in isolation).
func TestNew_ZeroValueLaunchConfigDefaultsClaudeBin(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{}) // Config.Launch left at its zero value

	assert.Equal(t, "claude", srv.launch.launcher.claudeBin, "a zero-value LaunchConfig.ClaudeBin must default to \"claude\"")
}

// recordingLifecycleFeature is a minimal feature+lifecycle double that appends its name to
// a shared, ordered log on Start/Stop, so a test can assert actual invocation order rather
// than inferring it from registration order alone.
type recordingLifecycleFeature struct {
	name string
	log  *[]string
}

func (f *recordingLifecycleFeature) mount(*http.ServeMux, func(http.Handler) http.Handler) {}
func (f *recordingLifecycleFeature) Start()                                                { *f.log = append(*f.log, "start:"+f.name) }
func (f *recordingLifecycleFeature) Stop(context.Context)                                  { *f.log = append(*f.log, "stop:"+f.name) }

// TestServerShutdown_StopsLifecycleFeaturesInStartOrderUnreversed covers the Stop half
// directly: TestNew_RegistersLifecycleFeaturesInStartOrder above only inspects the order
// features land in s.features, which pins what Start (looping that slice forward) will do
// but proves nothing about Shutdown's own loop body — a future edit reversing Shutdown's
// teardown to LIFO (a common, plausible convention) would not be caught by a test that never
// calls Shutdown. This test replaces s.features with recording doubles and calls Shutdown
// itself, asserting the Stop calls land in the same forward order as registration
// (unreversed, since these four run independent goroutines with no dependency on one another).
func TestServerShutdown_StopsLifecycleFeaturesInStartOrderUnreversed(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	var log []string
	srv.features = []feature{
		&recordingLifecycleFeature{name: "ingest", log: &log},
		&recordingLifecycleFeature{name: "usage", log: &log},
		&recordingLifecycleFeature{name: "theme", log: &log},
		&recordingLifecycleFeature{name: "update", log: &log},
	}

	srv.Shutdown(context.Background())

	assert.Equal(t, []string{"stop:ingest", "stop:usage", "stop:theme", "stop:update"}, log,
		"REQ-11: Shutdown must stop lifecycle features in the same forward order they start, not LIFO")
}
