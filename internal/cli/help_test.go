package cli

import (
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestOverallHelpNamesEveryCommand(t *testing.T) {
	res := runBare(t, "", "help")
	require.Equal(t, 0, res.code, res.stderr)
	for _, cmd := range commands() {
		assert.Contains(t, res.stdout, cmd.name(), "help lists %s", cmd.name())
		assert.Contains(t, res.stdout, cmd.summary)
	}
	assert.Contains(t, res.stdout, "Exit codes")
}

func TestGroupWordAloneListsItsCommands(t *testing.T) {
	for word := range groupSummaries() {
		subs := groupCommandsOf(word)
		if own, _ := resolve([]string{word}); len(subs) == 0 || own != nil {
			continue
		}
		t.Run(word, func(t *testing.T) {
			alone := runBare(t, "", word)
			viaHelp := runBare(t, "", "help", word)
			require.Equal(t, 0, alone.code, alone.stderr)
			assert.Equal(t, alone.stdout, viaHelp.stdout)
			for _, sub := range subs {
				assert.Contains(t, alone.stdout, sub.name())
			}
		})
	}
}

func TestEveryCommandHelpTwoWaysIsIdenticalAndComplete(t *testing.T) {
	for _, cmd := range commands() {
		t.Run(cmd.name(), func(t *testing.T) {
			viaHelp := runBare(t, "", append([]string{"help"}, cmd.path...)...)
			viaFlag := runBare(t, "", append(append([]string(nil), cmd.path...), "-h")...)
			require.Equal(t, 0, viaHelp.code, viaHelp.stderr)
			require.Equal(t, 0, viaFlag.code, viaFlag.stderr)
			assert.Equal(t, viaHelp.stdout, viaFlag.stdout)
			assert.Contains(t, viaHelp.stdout, "Usage: musterd "+cmd.name())
			for _, f := range cmd.allFlags() {
				assert.Contains(t, viaHelp.stdout, "-"+f.name, "flag %s", f.name)
				assert.NotEmpty(t, f.usage, "flag %s has a one-line description", f.name)
			}
			assert.Contains(t, viaHelp.stdout, "-h")
		})
	}
}

func TestHelpForUnknownThingIsUsageError(t *testing.T) {
	res := runBare(t, "", "help", "nonsense")
	assert.Equal(t, ExitUsage, res.code)
}

func TestEveryCommandRowIsWellFormed(t *testing.T) {
	seen := map[string]bool{}
	for _, cmd := range commands() {
		key := cmd.name() + " " + cmd.use
		assert.False(t, seen[key], "duplicate %s", key)
		seen[key] = true
		if cmd.name() != "version" {
			assert.NotEmpty(t, cmd.routes, cmd.name())
		}
		assert.NotNil(t, cmd.run, cmd.name())
		assert.NotContains(t, cmd.summary, "\n", cmd.name())
	}
}
