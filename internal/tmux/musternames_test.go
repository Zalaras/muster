package tmux

import (
	"context"
	"io"
	"os"
	"os/exec"
	"strings"
	"testing"
	"time"

	"github.com/creack/pty"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// TestIsMusterShellName_Table covers the single "is this a terminal's tmux name" predicate:
// session terminals and the global terminal match; Claude panes and near-misses never do.
func TestIsMusterShellName_Table(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name  string
		input string
		want  bool
	}{
		{"session terminal", "muster-7-shell", true},
		{"numbered session terminal", "muster-7-shell-2", true},
		{"global terminal", GlobalShellSessionName, true},
		{"claude pane", "muster-7", false},
		{"malformed terminal suffix", "muster-7-shell-x", false},
		{"global suffix extended", "muster-global-shell-2", false},
		{"unrelated session", "other", false},
		{"empty", "", false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tt.want, IsMusterShellName(tt.input))
		})
	}
}

// TestServerOptions_TerminalFeaturesIncludeHyperlinks proves the tmux-observable effect on a
// private socket: a client attached with TERM=xterm-256color reports `hyperlinks` among its
// termfeatures, so OSC 8 links reach the outer terminal.
func TestServerOptions_TerminalFeaturesIncludeHyperlinks(t *testing.T) {
	t.Parallel()

	socket := newTestSocket(t)
	c := New(socket)
	ctx := context.Background()
	target, _, err := c.NewSession(ctx, nextID(t), t.TempDir(), nil, sleepCommand())
	require.NoError(t, err)

	argv := c.AttachArgv(target)
	cmd := exec.Command(argv[0], argv[1:]...)
	cmd.Env = append(os.Environ(), "TERM=xterm-256color")
	ptmx, err := pty.StartWithSize(cmd, &pty.Winsize{Rows: 24, Cols: 80})
	require.NoError(t, err)
	t.Cleanup(func() {
		_ = ptmx.Close()
		_ = cmd.Process.Kill()
		_ = cmd.Wait()
	})
	go func() { _, _ = io.Copy(io.Discard, ptmx) }()

	var features string
	require.Eventually(t, func() bool {
		out, lerr := exec.Command("tmux", "-S", socket, "list-clients", "-F", "#{client_termfeatures}").Output()
		features = strings.TrimSpace(string(out))
		return lerr == nil && features != ""
	}, 5*time.Second, 50*time.Millisecond)
	assert.Contains(t, features, "hyperlinks")
	assert.Contains(t, features, "RGB", "the RGB feature survives the shared option")
}
