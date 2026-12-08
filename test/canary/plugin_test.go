//go:build canary

package canary

import (
	"fmt"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// TestPluginLoadsPerLaunch guards kb:fact/plugin-dir-and-settings-flags-load-per-session:
// --plugin-dir lists the plugin and its skill in the session's init event, from a path with
// a space in it, and the --settings file does not displace the hooks the project's
// settings.local.json registers.
func TestPluginLoadsPerLaunch(t *testing.T) {
	run := harness(t).plugin.launch
	require.NoError(t, run.err)

	assert.True(t, run.pluginListed, "the init event must list the muster plugin")
	assert.True(t, run.skillListed, "the init event must list the muster:cli skill")
	assert.Equal(t, "default", run.permissionMode)

	hooks := harness(t).hookTypes(sessionPlugin)
	assert.Contains(t, hooks, "SessionStart", "a session launched with --settings must still post the hooks settings.local.json registers")
	assert.Contains(t, hooks, "Stop")
}

// TestPluginSkillLoadsWithSessionID guards
// kb:fact/skill-shell-injection-runs-through-permission-check: the command the skill injects
// when it loads passes the permission check under the plugin's own rules, so Claude reads the
// session's id as a number and uses it in a command.
func TestPluginSkillLoadsWithSessionID(t *testing.T) {
	run := harness(t).plugin.launch
	require.NoError(t, run.err)

	require.True(t, run.skillCalled, "the run never called the Skill tool for muster:cli")
	assert.Contains(t, run.skillResult, "Launching skill", "the skill must load")
	assert.NotContains(t, run.skillResult, "permission check failed",
		"the skill's injected command was refused: the whole skill fails to load")
	assert.Contains(t, run.musterd, fmt.Sprintf("session pin %d on", sessionPlugin),
		"the command must carry the session id the skill injected, not a variable")
}

// TestPluginAllowsNamedCommandsAndAsksForTheRest guards
// kb:adr/launch-plugin-allows-named-commands-destructive-ones-prompt in default mode: a
// command on the plugin's allow list runs unprompted, and one left off it needs approval,
// which a headless run reports as a denial.
func TestPluginAllowsNamedCommandsAndAsksForTheRest(t *testing.T) {
	run := harness(t).plugin.launch
	require.NoError(t, run.err)

	pin := fmt.Sprintf("session pin %d on", sessionPlugin)
	end := fmt.Sprintf("session end %d", sessionPlugin)
	assert.Contains(t, run.musterd, pin, "an allowed command must run without approval")
	assert.Contains(t, run.denied, "musterd "+end, "a command off the allow list must need approval")
	assert.NotContains(t, run.musterd, end, "the unapproved command must not reach musterd")
}

// TestPluginDenyHoldsUnderBypass guards kb:fact/settings-flag-deny-holds-in-bypass-and-auto
// for the one rule the plugin relies on in every mode: `musterd prefs` is refused even when
// the session bypasses permissions.
func TestPluginDenyHoldsUnderBypass(t *testing.T) {
	run := harness(t).plugin.bypass
	require.NoError(t, run.err)

	assert.Equal(t, "bypassPermissions", run.permissionMode)
	assert.Contains(t, run.denied, "musterd prefs")
	for _, call := range run.musterd {
		assert.Falsef(t, strings.HasPrefix(call, "prefs"), "prefs reached musterd under bypass: %q", call)
	}
}

// TestPluginNeedsItsFlagsAgainOnResume guards
// kb:fact/resume-needs-plugin-and-settings-flags-again: the same Claude session resumed with
// both flags lists the plugin and its skill, and resumed without them lists neither.
func TestPluginNeedsItsFlagsAgainOnResume(t *testing.T) {
	f := harness(t)
	launch := f.plugin.launch
	require.NoError(t, launch.err)
	require.NotEmpty(t, launch.claudeID)

	t.Run("with both flags the plugin is back", func(t *testing.T) {
		run := f.plugin.resume
		require.NoError(t, run.err)
		assert.Equal(t, launch.claudeID, run.claudeID, "the resume must be the same Claude session")
		assert.True(t, run.pluginListed)
		assert.True(t, run.skillListed)
	})

	t.Run("without them it is gone", func(t *testing.T) {
		run := f.plugin.resumeBare
		require.NoError(t, run.err)
		assert.Equal(t, launch.claudeID, run.claudeID, "the resume must be the same Claude session")
		assert.False(t, run.pluginListed, "a resume keeps --plugin-dir: Muster no longer needs to pass it again")
		assert.False(t, run.skillListed)
	})
}
