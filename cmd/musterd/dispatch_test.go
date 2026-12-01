package main

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/cli"
)

func exitCodeOf(t *testing.T, err error) int {
	t.Helper()
	var exit *errExit
	require.ErrorAs(t, err, &exit)
	return exit.code
}

func TestRunDispatchesCommandWordsToTheClientWithoutStartingADaemon(t *testing.T) {
	cases := []struct {
		name string
		args []string
		code int
	}{
		{"unknown word", []string{"foo"}, cli.ExitUsage},
		{"daemon flag then command", []string{"-port", "9000", "state"}, cli.ExitUsage},
		{"known command with nothing running", []string{"state"}, cli.ExitUnreachable},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			dataDir := filepath.Join(t.TempDir(), "data")
			var out, errb bytes.Buffer
			err := run(append(append([]string(nil), tc.args...), "-data-dir", dataDir), nil, &out, &errb)

			assert.Equal(t, tc.code, exitCodeOf(t, err), "stderr: %s", errb.String())
			_, statErr := os.Stat(dataDir)
			assert.True(t, os.IsNotExist(statErr), "no daemon step ran: the data dir was not created")
			assert.Empty(t, out.String())
		})
	}
}

func TestRunWithAFlagThenACommandSaysTheCommandComesFirst(t *testing.T) {
	var out, errb bytes.Buffer
	err := run([]string{"-port", "9000", "state"}, nil, &out, &errb)
	assert.Equal(t, cli.ExitUsage, exitCodeOf(t, err))
	assert.Contains(t, errb.String(), "command word comes first")
}

func TestRunHelpWordNeedsNoDaemon(t *testing.T) {
	var out, errb bytes.Buffer
	require.NoError(t, run([]string{"help"}, nil, &out, &errb))
	assert.Contains(t, out.String(), "session launch")
}

func TestFlagsOnlyStillReachTheDaemonPath(t *testing.T) {
	var out, errb bytes.Buffer
	require.NoError(t, run([]string{"-version"}, nil, &out, &errb))
	assert.Contains(t, out.String(), "Claude Code verified")

	f, err := parseFlags([]string{"-port", "default", "-data-dir", t.TempDir()}, &errb)
	require.NoError(t, err)
	assert.NotEmpty(t, f.dataDir)

	f, err = parseFlags(nil, &errb)
	require.NoError(t, err)
	assert.Equal(t, cli.DefaultDataDir(), f.dataDir)
}

func TestUsageTextMentionsCommands(t *testing.T) {
	var errb bytes.Buffer
	_, err := parseFlags([]string{"-h"}, &errb)
	require.Error(t, err)
	assert.Contains(t, errb.String(), "musterd <command>")
}
