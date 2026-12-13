package main

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/cli"
	"github.com/Zalaras/muster/internal/clientauth"
)

func exitCodeOf(t *testing.T, err error) int {
	t.Helper()
	var exit *errExit
	require.ErrorAs(t, err, &exit)
	return exit.code
}

func TestRunDispatchesCommandWordsToTheClientWithoutStartingADaemon(t *testing.T) {
	t.Parallel()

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
			t.Parallel()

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
	t.Parallel()

	var out, errb bytes.Buffer
	err := run([]string{"-port", "9000", "state"}, nil, &out, &errb)
	assert.Equal(t, cli.ExitUsage, exitCodeOf(t, err))
	assert.Contains(t, errb.String(), "command word comes first")
}

func TestRunHelpWordNeedsNoDaemon(t *testing.T) {
	t.Parallel()

	var out, errb bytes.Buffer
	require.NoError(t, run([]string{"help"}, nil, &out, &errb))
	assert.Contains(t, out.String(), "session launch")
}

func TestFlagsOnlyStillReachTheDaemonPath(t *testing.T) {
	t.Parallel()

	var out, errb bytes.Buffer
	require.NoError(t, run([]string{"-version"}, nil, &out, &errb))
	assert.Contains(t, out.String(), "Claude Code verified")

	f, err := parseFlags([]string{"-port", "default", "-data-dir", t.TempDir()}, &errb)
	require.NoError(t, err)
	assert.NotEmpty(t, f.dataDir)

	f, err = parseFlags(nil, &errb)
	require.NoError(t, err)
	assert.Equal(t, clientauth.DefaultDataDir(), f.dataDir)
}

func TestUsageTextMentionsCommands(t *testing.T) {
	t.Parallel()

	var errb bytes.Buffer
	_, err := parseFlags([]string{"-h"}, &errb)
	require.Error(t, err)
	assert.Contains(t, errb.String(), "musterd <command>")
}

func TestDaemonDataDirIgnoresMusterDataDirEnv(t *testing.T) {
	// Not parallel: it uses t.Setenv.
	t.Setenv("MUSTER_DATA_DIR", t.TempDir())
	var errb bytes.Buffer

	f, err := parseFlags(nil, &errb)
	require.NoError(t, err)
	assert.Equal(t, clientauth.DefaultDataDir(), f.dataDir, "D14: the default, never the env")

	flagDir := t.TempDir()
	f, err = parseFlags([]string{"-data-dir", flagDir}, &errb)
	require.NoError(t, err)
	assert.Equal(t, flagDir, f.dataDir, "the flag is the daemon's data dir")
}

func TestAbsDataDir(t *testing.T) {
	t.Parallel()

	assert.Equal(t, "/abs/dir", absDataDir("/abs/dir"))
	got := absDataDir("rel/dir")
	assert.True(t, filepath.IsAbs(got), got)
	assert.True(t, strings.HasSuffix(got, "/rel/dir"), got)
}
