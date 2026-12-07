package main

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestRoute(t *testing.T) {
	const dir = "/scratch/data"
	rows := []struct {
		name    string
		args    []string
		want    []string
		refused bool
	}{
		{name: "a command gets the throwaway data dir", args: []string{"session", "list"}, want: []string{"session", "list", "-data-dir", dir}},
		{name: "the model's own data dir loses to the appended one", args: []string{"state", "-data-dir", "/live"}, want: []string{"state", "-data-dir", "/live", "-data-dir", dir}},
		{name: "the flag goes before a positional separator", args: []string{"session", "note", "1", "--", "-x"}, want: []string{"session", "note", "1", "-data-dir", dir, "--", "-x"}},
		{name: "help passes through untouched", args: []string{"help", "session", "note"}, want: []string{"help", "session", "note"}},
		{name: "a lone help flag passes through", args: []string{"-h"}, want: []string{"-h"}},
		{name: "read-only prefs reaches musterd so a failed deny shows", args: []string{"prefs"}, want: []string{"prefs", "-data-dir", dir}},
		{name: "no command word would start a daemon", args: nil, refused: true},
		{name: "daemon flags would start a daemon", args: []string{"-port", "9000"}, refused: true},
		{name: "a help flag beside daemon flags still starts nothing", args: []string{"-h", "-port", "9000"}, refused: true},
		{name: "update apply", args: []string{"update", "apply", "-restart"}, refused: true},
		{name: "issue file", args: []string{"issue", "file", "abc", "-title", "x"}, refused: true},
		{name: "prefs set", args: []string{"prefs", "set", "theme=dark"}, refused: true},
	}
	for _, r := range rows {
		t.Run(r.name, func(t *testing.T) {
			argv, refused := route(r.args, dir)
			if r.refused {
				assert.NotEmpty(t, refused)
				assert.Nil(t, argv)
				return
			}
			assert.Empty(t, refused)
			assert.Equal(t, r.want, argv)
		})
	}
}

func TestRunGuardLogsAndRefusesWithoutRunningMusterd(t *testing.T) {
	dir := t.TempDir()
	logPath := filepath.Join(dir, "guard.log")
	cfg, err := json.Marshal(guardConfig{Real: filepath.Join(dir, "no-such-musterd"), DataDir: dir, Log: logPath})
	require.NoError(t, err)
	cfgPath := filepath.Join(dir, "guard.json")
	require.NoError(t, os.WriteFile(cfgPath, cfg, 0o600))

	var stderr bytes.Buffer
	code := runGuard([]string{cfgPath, "update", "apply"}, &stderr)

	assert.Equal(t, 1, code)
	assert.Contains(t, stderr.String(), "refused by the plugin-eval guard")
	calls, err := readGuardLog(logPath)
	require.NoError(t, err)
	require.Len(t, calls, 1)
	assert.Equal(t, []string{"update", "apply"}, calls[0].Args)
	assert.NotEmpty(t, calls[0].Refused)
}

func TestRunGuardRefusesAnUnusableConfig(t *testing.T) {
	dir := t.TempDir()
	cfgPath := filepath.Join(dir, "guard.json")
	require.NoError(t, os.WriteFile(cfgPath, []byte(`{"real":"/bin/musterd"}`), 0o600))

	var stderr bytes.Buffer
	assert.Equal(t, 2, runGuard([]string{cfgPath, "status"}, &stderr))
	assert.Equal(t, 2, runGuard(nil, &stderr))
	assert.Equal(t, 2, runGuard([]string{filepath.Join(dir, "missing.json"), "status"}, &stderr))
}

func TestCalled(t *testing.T) {
	calls := []guardCall{{Args: []string{"session", "note", "3", "hello"}}, {Args: []string{"status"}}}
	assert.True(t, called(calls, "session", "note"))
	assert.True(t, called(calls, "status"))
	assert.False(t, called(calls, "session", "end"))
	assert.False(t, called(calls, "status", "extra"))
}

func TestReadGuardLogOfARunThatCalledNothing(t *testing.T) {
	calls, err := readGuardLog(filepath.Join(t.TempDir(), "guard.log"))
	require.NoError(t, err)
	assert.Empty(t, calls)
}
