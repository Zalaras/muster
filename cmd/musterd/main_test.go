package main

import (
	"bytes"
	"io"
	"os"
	"testing"
	"time"

	"github.com/creack/pty"
	"github.com/rs/zerolog"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/selfupdate"
)

// TestResolveOnExit_ExplicitLeaveAndKillNeverConsultStdin: the two explicit
// flag values pass straight through without ever looking at stdin (nil is deliberately
// passed here — a real *os.File would panic isCharDevice-adjacent code if it were
// consulted, so a nil that's never touched proves the short-circuit).
func TestResolveOnExit_ExplicitLeaveAndKillNeverConsultStdin(t *testing.T) {
	t.Parallel()

	assert.Equal(t, onExitLeave, resolveOnExit("leave", nil, io.Discard, 3, 0, "muster"))
	assert.Equal(t, onExitKill, resolveOnExit("kill", nil, io.Discard, 3, 0, "muster"))
}

// TestResolveOnExit_AskWithNonTTYStdinIsLeave covers the underlying unit: "ask" against
// a non-terminal stdin (a pipe, exactly what daemon-implementation.md's Decisions
// records run()'s stdin parameter exists to inject in tests — never a real terminal,
// unlike a pty) resolves to leave without ever reading a line.
func TestResolveOnExit_AskWithNonTTYStdinIsLeave(t *testing.T) {
	t.Parallel()

	r, w, err := os.Pipe()
	require.NoError(t, err)
	t.Cleanup(func() { _ = r.Close(); _ = w.Close() })

	got := resolveOnExit("ask", newLineInput(r, isTerminal(r)), io.Discard, 2, 0, "muster")

	assert.Equal(t, onExitLeave, got)
}

func TestResolveOnExit_InvalidFlagValueFallsThroughToTheAskPath(t *testing.T) {
	t.Parallel()

	// fs.Parse already rejects an invalid -on-exit value before resolveOnExit is ever
	// reached in production (main's own switch), but resolveOnExit itself has no case for
	// anything but "kill"/"leave" — everything else takes the ask path. Pinning this so a
	// future refactor that removes main's own validation doesn't silently start killing
	// sessions on an unrecognized value.
	r, w, err := os.Pipe()
	require.NoError(t, err)
	t.Cleanup(func() { _ = r.Close(); _ = w.Close() })

	got := resolveOnExit("bogus", newLineInput(r, isTerminal(r)), io.Discard, 1, 0, "muster")

	assert.Equal(t, onExitLeave, got, "an unrecognized value must never silently resolve to kill")
}

// TestIsTerminal: isTerminal must report false for nil, a pipe, a
// regular file, and /dev/null — the last is the regression case this plan exists for,
// since /dev/null is also a character device (measured 2026-08-31:
// mode=Dcrw-rw-rw- charDevice=true) and the old isCharDevice check wrongly treated it as
// a terminal — and true for a real pty opened with creack/pty.
func TestIsTerminal(t *testing.T) {
	t.Parallel()

	t.Run("nil file is false", func(t *testing.T) {
		t.Parallel()

		assert.False(t, isTerminal(nil))
	})

	t.Run("a pipe is not a terminal", func(t *testing.T) {
		t.Parallel()

		r, w, err := os.Pipe()
		require.NoError(t, err)
		t.Cleanup(func() { _ = r.Close(); _ = w.Close() })

		assert.False(t, isTerminal(r))
	})

	t.Run("a regular file is not a terminal", func(t *testing.T) {
		t.Parallel()

		f, err := os.CreateTemp(t.TempDir(), "regular")
		require.NoError(t, err)
		t.Cleanup(func() { _ = f.Close() })

		assert.False(t, isTerminal(f))
	})

	t.Run("dev null is not a terminal, D12's regression case", func(t *testing.T) {
		t.Parallel()

		f, err := os.Open(os.DevNull)
		require.NoError(t, err)
		t.Cleanup(func() { _ = f.Close() })

		assert.False(t, isTerminal(f), "/dev/null is a character device but never a terminal — the bug REQ-9 fixes")
	})

	t.Run("a real pty is a terminal", func(t *testing.T) {
		t.Parallel()

		ptmx, tty, err := pty.Open()
		require.NoError(t, err)
		t.Cleanup(func() { _ = ptmx.Close(); _ = tty.Close() })

		assert.True(t, isTerminal(ptmx), "the pty master end is a terminal")
		assert.True(t, isTerminal(tty), "the pty slave end is a terminal")
	})
}

// TestAskKillPrompt covers Edge Case 10 and the answer parsing: only y/Y/yes
// (case-insensitive) answers kill; anything else — including an empty line — answers
// leave. Every case also asserts the prompt text names the live-session count and socket.
func TestAskKillPrompt(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name  string
		input string
		want  onExitDecision
	}{
		{"lowercase y answers kill", "y\n", onExitKill},
		{"uppercase Y answers kill", "Y\n", onExitKill},
		{"yes answers kill", "yes\n", onExitKill},
		{"YES (mixed case) answers kill", "YES\n", onExitKill},
		{"n answers leave", "n\n", onExitLeave},
		{"empty line answers leave", "\n", onExitLeave},
		{"garbage answers leave", "maybe\n", onExitLeave},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			r, w, err := os.Pipe()
			require.NoError(t, err)
			t.Cleanup(func() { _ = r.Close() })
			_, werr := w.WriteString(tt.input)
			require.NoError(t, werr)
			require.NoError(t, w.Close())

			var stderr bytes.Buffer
			got := askKillPrompt(newLineInput(r, false), &stderr, 3, 0, "muster")

			assert.Equal(t, tt.want, got)
			assert.Contains(t, stderr.String(), "3 live sessions and 0 shells on tmux socket muster")
		})
	}
}

// TestAskKillPrompt_EOFWithNoInputAnswersLeave covers a stdin that closes before sending
// any line at all (e.g. piped from a command that produced no output) — ReadString
// returns io.EOF with an empty string, which must resolve to leave, not kill.
func TestAskKillPrompt_EOFWithNoInputAnswersLeave(t *testing.T) {
	t.Parallel()

	r, w, err := os.Pipe()
	require.NoError(t, err)
	t.Cleanup(func() { _ = r.Close() })
	require.NoError(t, w.Close()) // EOF immediately, no bytes ever written

	got := askKillPrompt(newLineInput(r, false), io.Discard, 1, 0, "muster")

	assert.Equal(t, onExitLeave, got)
}

// TestRun_InvalidOnExitValueIsRejected covers the flag-parsing guard ahead of
// resolveOnExit: an unrecognized -on-exit value must fail fast at startup rather than
// silently falling back to a default policy.
func TestRun_InvalidOnExitValueIsRejected(t *testing.T) {
	t.Parallel()

	err := run([]string{"-on-exit", "bogus", "-port", "0"}, nil, io.Discard, io.Discard)

	require.Error(t, err)
	assert.Contains(t, err.Error(), "-on-exit")
}

// TestBuildServerConfig_MapsEveryFlagOntoTheServerConfig pins the wiring buildServerConfig
// does. It branches on nothing, so a field wired to the wrong source — or left at its zero
// value when a flag was meant to reach it — cannot fail a build or a unit test anywhere
// else; it surfaces only as a feature quietly not working in E2E, or not at all. Every
// value below is deliberately distinct so a crossed pair cannot pass.
func TestBuildServerConfig_MapsEveryFlagOntoTheServerConfig(t *testing.T) {
	t.Parallel()

	f := &cliFlags{
		webDist:             "/web/dist",
		claudeBin:           "/bin/claude-stub",
		tmuxSocket:          "sock-under-test",
		browseRoot:          "/browse/root",
		usagePoll:           7 * time.Minute,
		usageAPIURL:         "https://usage.example",
		usageTokenFile:      "/usage/token",
		issueRepo:           "owner/repo",
		issueAPIURL:         "https://issues.example",
		issueTokenFile:      "/issue/token",
		claudeThemePoll:     11 * time.Second,
		claudeConfigFile:    "/claude/config.json",
		updateBaseURL:       "https://releases.example",
		updateCheckInterval: 13 * time.Hour,
		repoPoll:            17 * time.Second,
	}
	serving := &servingEnv{
		uiToken:          "ui-token",
		ingestToken:      "ingest-token",
		port:             4321,
		dashboardURL:     "http://127.0.0.1:4321/auth?token=ui-token",
		hookScript:       "/data/hook.sh",
		statusLineScript: "/data/statusline.sh",
		legacyScript:     "/data/legacy.sh",
	}
	install := selfupdate.Install{Kind: selfupdate.KindHomebrew, Remedy: selfupdate.HomebrewRemedy}
	pubKey := []byte("minisign-public-key")
	// A distinct sentinel result, not install itself, so the assertion below can tell
	// "buildServerConfig threaded the caller's own reclassify closure through" apart from
	// "it silently rebuilt one from cfg.Update.Install".
	reclassifyResult := selfupdate.Install{Kind: selfupdate.KindInstaller, Path: "reclassify-sentinel-path"}
	reclassify := func() selfupdate.Install { return reclassifyResult }

	cfg := buildServerConfig(f, nil, zerolog.Nop(), serving, install, reclassify, "/usr/local/bin/musterd", pubKey)

	assert.Equal(t, "ui-token", cfg.UIToken)
	assert.Equal(t, "ingest-token", cfg.IngestToken)
	assert.Equal(t, "/web/dist", cfg.WebDist)
	assert.Equal(t, version, cfg.DaemonVersion)
	assert.Equal(t, "sock-under-test", cfg.TmuxSocket)
	assert.NotNil(t, cfg.Locator, "the launch picker is unusable without a locator")

	assert.Equal(t, "/bin/claude-stub", cfg.Launch.ClaudeBin)
	assert.Equal(t, "/browse/root", cfg.Launch.BrowseRoot)
	assert.Equal(t, "/data/hook.sh", cfg.Launch.HookScript)
	assert.Equal(t, "/data/statusline.sh", cfg.Launch.StatusLineScript)
	assert.Equal(t, []string{"/data/legacy.sh"}, cfg.Launch.LegacyScripts)

	assert.Equal(t, 7*time.Minute, cfg.Usage.Poll)
	assert.Equal(t, "https://usage.example", cfg.Usage.APIURL)
	assert.Equal(t, "/usage/token", cfg.Usage.TokenFile)

	assert.Equal(t, "owner/repo", cfg.Issue.Repo)
	assert.Equal(t, "https://issues.example", cfg.Issue.APIURL)
	assert.Equal(t, "/issue/token", cfg.Issue.TokenFile)

	assert.Equal(t, claudeVersionLookInterval, cfg.ClaudeVersion.Poll, "the version watch never runs a check when its Poll is left at zero")

	assert.Equal(t, 11*time.Second, cfg.Theme.Poll)
	assert.Equal(t, "/claude/config.json", cfg.Theme.ConfigFile)

	assert.Equal(t, "https://releases.example", cfg.Update.BaseURL)
	assert.Equal(t, 13*time.Hour, cfg.Update.CheckInterval)
	assert.Equal(t, 17*time.Second, cfg.RepoRefresh.Poll)
	assert.Equal(t, pubKey, cfg.Update.PublicKey)
	assert.Equal(t, install, cfg.Update.Install)
	assert.Equal(t, "/usr/local/bin/musterd", cfg.Update.ExePath)
	require.NotNil(t, cfg.Update.Reclassify, "the reclassify seam must be threaded through to the server config")
	assert.Equal(t, reclassifyResult, cfg.Update.Reclassify(), "buildServerConfig must pass the caller's own reclassify closure through, not rebuild one")
}

// TestParseFlags_RejectsInvalidValues covers the two post-parse validations parseFlags
// owns; the defaults themselves are covered by the E2E daemon that runs with none set.
func TestParseFlags_RejectsInvalidValues(t *testing.T) {
	t.Parallel()

	t.Run("on-exit must be one of the three policies", func(t *testing.T) {
		t.Parallel()

		_, err := parseFlags([]string{"-on-exit=maybe"}, io.Discard)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "must be ask, leave, or kill")
	})

	t.Run("update-check-interval must be positive", func(t *testing.T) {
		t.Parallel()

		_, err := parseFlags([]string{"-update-check-interval=0"}, io.Discard)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "must be > 0")
	})

	t.Run("repo-poll must not be negative", func(t *testing.T) {
		t.Parallel()

		_, err := parseFlags([]string{"-repo-poll=-1s"}, io.Discard)
		require.Error(t, err)
		assert.Contains(t, err.Error(), "invalid -repo-poll value")
	})

	t.Run("repo-poll 0 is valid: no timer, nudges only", func(t *testing.T) {
		t.Parallel()

		f, err := parseFlags([]string{"-repo-poll=0"}, io.Discard)
		require.NoError(t, err)
		assert.Zero(t, f.repoPoll)
	})

	t.Run("repo-poll takes a duration", func(t *testing.T) {
		t.Parallel()

		f, err := parseFlags([]string{"-repo-poll=200ms"}, io.Discard)
		require.NoError(t, err)
		assert.Equal(t, 200*time.Millisecond, f.repoPoll)
	})

	t.Run("defaults parse", func(t *testing.T) {
		t.Parallel()

		f, err := parseFlags(nil, io.Discard)
		require.NoError(t, err)
		assert.Equal(t, 5*time.Second, f.repoPoll, "the liveness poll's cadence")
		assert.Equal(t, "ask", f.onExit)
		assert.Equal(t, defaultUpdateCheckInterval, f.updateCheckInterval)
		assert.Equal(t, defaultUpdateBaseURL, f.updateBaseURL)
	})
}
