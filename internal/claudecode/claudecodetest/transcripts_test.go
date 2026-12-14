package claudecodetest_test

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/claudecode"
	"github.com/Zalaras/muster/internal/claudecode/claudecodetest"
)

// TestWriteTranscriptRoundTrip pins that the fixture lands exactly where PastSessions looks,
// for a directory reached through a symlink: the caller's TranscriptPath names the file and
// the cwd line it records is the resolved spelling.
func TestWriteTranscriptRoundTrip(t *testing.T) {
	t.Parallel()

	root := t.TempDir()
	realDir, err := filepath.EvalSymlinks(t.TempDir())
	require.NoError(t, err)
	link := filepath.Join(t.TempDir(), "link")
	require.NoError(t, os.Symlink(realDir, link))

	path, err := claudecode.TranscriptPath(root, link, "claude-rt")
	require.NoError(t, err)
	claudecodetest.WriteTranscript(t, path, claudecodetest.CwdLine(realDir), claudecodetest.AiTitleLine("Round trip"))

	got, err := claudecode.PastSessions(root, link)
	require.NoError(t, err)
	require.Len(t, got, 1)
	assert.Equal(t, "claude-rt", got[0].ClaudeSessionID)
	require.NotNil(t, got[0].Title)
	assert.Equal(t, "Round trip", *got[0].Title)
}
