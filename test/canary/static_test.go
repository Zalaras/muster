//go:build canary

package canary

import (
	"bytes"
	"context"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/claudecode"
)

// scanChunkSize and scanOverlap bound TestInstalledBinaryCarriesInterfaceStrings' read of
// the installed binary (the Mach-O bundle is ~200 MB): read in fixed
// chunks, never the whole file into memory, keeping the tail of the previous chunk as
// overlap so a needle spanning a chunk boundary is still found. The longest needle below
// is "CLAUDE_CODE_SCROLL_SPEED" at 24 bytes; scanOverlap is comfortably above that.
const (
	scanChunkSize = 4 << 20
	scanOverlap   = 64
)

// sourceTextGoneFrom is the first Claude Code version whose binary was seen to carry its
// JavaScript in a form with no source text in it; 2.1.337 still had it and 2.1.338 was never
// installed here.
const sourceTextGoneFrom = "2.1.339"

// TestInstalledBinaryCarriesInterfaceStrings is the static tier: it resolves the
// `claude` on PATH to the real binary it symlinks to and asserts, by byte-string
// presence only, that interface surface Muster depends on but cannot drive through a
// canary run is still there — CLAUDE_CODE_SCROLL_SPEED (read from
// claudecode.LaunchEnv() so the assertion follows production, never spelling the
// variable itself), the theme enum members, the usage endpoint path and beta header, the
// credential JSON key, the Keychain mechanism, and the permission-mode flag name. A
// string surviving does not prove semantics — it catches rename or removal, the
// silent-degrade failure class named for CLAUDE_CODE_SCROLL_SPEED in launch.go. Launches
// no session and opens no network connection, so it runs under MUSTER_CANARY_OFFLINE=1
// — it does not call harness(t) or live(t) at all.
func TestInstalledBinaryCarriesInterfaceStrings(t *testing.T) {
	binPath, err := exec.LookPath(claudeBin)
	require.NoError(t, err, "claude must be on PATH")
	resolved, err := filepath.EvalSymlinks(binPath)
	require.NoErrorf(t, err, "resolving symlinks for %s", binPath)

	needles := map[string]string{}
	for k := range claudecode.LaunchEnv() {
		needles["LaunchEnv env var "+k] = k
	}
	for _, theme := range []string{"light-daltonized", "dark-daltonized", "light-ansi", "dark-ansi"} {
		needles["theme enum "+theme] = theme
	}
	needles["usage endpoint path"] = "/api/oauth/usage"
	needles["usage beta header"] = "oauth-2025-04-20"
	needles["credential JSON key"] = "claudeAiOauth"
	needles["Keychain mechanism"] = "find-generic-password"
	needles["permission-mode flag"] = "permission-mode"
	// The two flags and the stderr sentence the pre-check depends on
	// (kb:fact/model-catalog-precheck-zero-token) — internal/claudecode/modelcheck.go's own
	// strings, mirrored here rather than imported (that check scopes to internal/ and cmd/, where
	// test files are inside the net too; test/canary sits outside that boundary entirely,
	// and modelCatalogSentence is unexported, so mirroring rather than importing is the
	// only option here).
	needles["model catalog sentence"] = "isn't described by this version's model catalog"
	needles["model catalog sentence 2.1.299+"] = "Claude Code doesn't recognize the model"
	needles["--bare flag"] = "--bare"
	needles["--no-session-persistence flag"] = "--no-session-persistence"
	// The hook event and the two transcript marker texts the
	// turn-state fixes depend on — internal/claudecode's own literals (the hook list and the
	// marker prefix are unexported), mirrored for the same reason.
	// A rename silently breaks plan-feedback recovery (kb:fact/plan-feedback-emits-only-post-tool-batch)
	// and interrupt detection (kb:fact/interrupt-recorded-in-transcript).
	needles["PostToolBatch hook event"] = "PostToolBatch"
	needles["interrupt marker text"] = "[Request interrupted by user]"
	needles["interrupt-for-tool-use marker text"] = "[Request interrupted by user for tool use]"
	// The 2026-10-01 probe's surface that no canary run can drive. Production registers none
	// of these hook events, and changing model or effort live means /model or /effort, which
	// write ~/.claude/settings.json (kb:fact/slash-model-effort-write-user-settings). Presence
	// only: kb:fact/cwd-changed-hook, kb:fact/model-switch-hooks,
	// kb:fact/status-line-effort-key (the status-line builder's literal as minified in
	// 2.1.286), kb:fact/enter-worktree-moves-project-dir, and the reset half of
	// kb:fact/cwd-follows-claude-mid-session.
	needles["CwdChanged hook event"] = "CwdChanged"
	needles["CwdChanged old_cwd field"] = "old_cwd"
	needles["CwdChanged new_cwd field"] = "new_cwd"
	needles["PreModelSwitch hook event"] = "PreModelSwitch"
	needles["PostModelSwitch hook event"] = "PostModelSwitch"
	needles["model-switch requested_model field"] = "requested_model"
	// The effort builder is a fragment of the bundle's source, and from 2.1.339 the binary
	// carries no source text (kb:fact/binary-carries-no-source-text-from-2-1-339): it is looked
	// for only below that version, and TestEffortKeyPresentOnEffortModel reads the key live.
	if installed, verr := claudecode.InstalledVersion(context.Background(), claudeBin); verr != nil || claudecode.OlderVersion(installed, sourceTextGoneFrom) {
		needles["status-line effort builder"] = "effort:{level:"
	}
	// The launch form's Effort row and both resumes pass --effort (kb:fact/effort-flag-values);
	// internal/claudecode/launch.go's BuildArgv literal, mirrored for the same reason.
	needles["--effort flag"] = "--effort"
	needles["status-line worktree original_branch"] = "original_branch"
	needles["status-line worktree original_cwd"] = "original_cwd"
	needles["shell cwd reset message"] = "Shell cwd was reset to"
	// kb:fact/added-dirs-in-status-line: the hook /add-dir fires, which production does not
	// register, and the status-line key TestAddedDirsInStatusLine reads live.
	// The two flags a session with the Muster plugin is launched and resumed with
	// (kb:fact/plugin-dir-and-settings-flags-load-per-session). Runs Q to S drive them; these
	// name a rename or removal directly instead of through five failing plugin tests.
	needles["--plugin-dir flag"] = "--plugin-dir"
	needles["--settings flag"] = "--settings"
	needles["DirectoryAdded hook event"] = "DirectoryAdded"
	needles["status-line added_dirs field"] = "added_dirs"

	misses, err := scanForNeedles(resolved, needles)
	require.NoErrorf(t, err, "scanning %s", resolved)
	assert.Emptyf(t, misses, "installed binary %s lacks interface strings: %v", resolved, misses)
}

// scanForNeedles reads path in bounded, overlapping chunks and returns the name of every
// needle in needles that never appeared anywhere in it. It never holds the whole file in
// memory at once.
func scanForNeedles(path string, needles map[string]string) ([]string, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer func() { _ = f.Close() }()

	found := make(map[string]bool, len(needles))
	buf := make([]byte, scanChunkSize)
	var carry []byte
	for {
		n, readErr := f.Read(buf)
		if n > 0 {
			chunk := make([]byte, 0, len(carry)+n)
			chunk = append(chunk, carry...)
			chunk = append(chunk, buf[:n]...)
			for name, needle := range needles {
				if found[name] {
					continue
				}
				if bytes.Contains(chunk, []byte(needle)) {
					found[name] = true
				}
			}
			if len(chunk) > scanOverlap {
				carry = append([]byte(nil), chunk[len(chunk)-scanOverlap:]...)
			} else {
				carry = append([]byte(nil), chunk...)
			}
		}
		if readErr != nil {
			if errors.Is(readErr, io.EOF) {
				break
			}
			return nil, readErr
		}
	}

	var misses []string
	for name := range needles {
		if !found[name] {
			misses = append(misses, name)
		}
	}
	return misses, nil
}
