package tmux

import (
	"context"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// TestIsGlobalShellSessionName_Table covers the global terminal's one name and every
// neighbouring shape that must not match it — and, crossing the other direction, that the
// global name parses as a session terminal never, so a sweep asking only
// IsShellSessionName would miss it (the reason both predicates exist).
func TestIsGlobalShellSessionName_Table(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name  string
		input string
		want  bool
	}{
		{"the global shell", "muster-global-shell", true},
		{"constant agrees", GlobalShellSessionName, true},
		{"session terminal", "muster-7-shell", false},
		{"numbered terminal", "muster-7-shell-2", false},
		{"claude pane", "muster-7", false},
		{"global without suffix", "muster-global", false},
		{"suffix extended", "muster-global-shell-2", false},
		{"unrelated session", "other", false},
		{"empty", "", false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tt.want, IsGlobalShellSessionName(tt.input))
		})
	}

	_, isShell := IsShellSessionName(GlobalShellSessionName)
	assert.False(t, isShell, "the global shell is not a session's terminal")
}

// TestClearPane_CommandSequence covers the tmux command order for each starting mode:
// Ctrl-L must reach the shell before history is dropped (scroll-on-clear would otherwise
// push the old screen back into history), and a pane in copy-mode is left first.
func TestClearPane_CommandSequence(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name     string
		display  string
		wantSubs []string
	}{
		{"live pane", "0 40\n", []string{"display-message", "send-keys", "clear-history"}},
		{"pane in copy mode", "1 40\n", []string{"display-message", "cancel", "C-l", "clear-history"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			var calls []string
			c := fakeActivityExec(t, func(args []string) ([]byte, error) {
				calls = append(calls, strings.Join(args, " "))
				if slices.Contains(args, "display-message") {
					return []byte(tt.display), nil
				}
				return nil, nil
			})

			require.NoError(t, c.ClearPane(context.Background(), "muster-global-shell"))

			require.Len(t, calls, len(tt.wantSubs))
			for i, sub := range tt.wantSubs {
				assert.Contains(t, calls[i], sub, "call %d", i)
				assert.Contains(t, calls[i], "=muster-global-shell:")
			}
			assert.Contains(t, calls[len(calls)-2], "C-l", "Ctrl-L precedes clear-history")
		})
	}
}

// TestClearPane_ErrorsPropagateAndStopTheSequence covers a failure at each step: the
// later steps must not run (clear-history before the redraw would leave the old screen
// scrollable).
func TestClearPane_ErrorsPropagateAndStopTheSequence(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name   string
		failOn string
	}{
		{"state read fails", "display-message"},
		{"copy-mode cancel fails", "cancel"},
		{"ctrl-l fails", "C-l"},
		{"clear-history fails", "clear-history"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			var calls []string
			c := fakeActivityExec(t, func(args []string) ([]byte, error) {
				joined := strings.Join(args, " ")
				calls = append(calls, joined)
				if strings.Contains(joined, tt.failOn) {
					return nil, exitErrorWithStderr(t, "boom")
				}
				if slices.Contains(args, "display-message") {
					return []byte("1 5\n"), nil
				}
				return nil, nil
			})

			err := c.ClearPane(context.Background(), "muster-global-shell")

			require.Error(t, err)
			assert.Contains(t, calls[len(calls)-1], tt.failOn, "no step after the failing one runs")
		})
	}
}

// TestClearPane_CancelledDuringRedrawWaitSkipsClearHistory covers the ctx path: a daemon
// shutting down mid-clear returns the context error and never drops history early.
func TestClearPane_CancelledDuringRedrawWaitSkipsClearHistory(t *testing.T) {
	t.Parallel()

	ctx, cancel := context.WithCancel(context.Background())
	var calls []string
	c := fakeActivityExec(t, func(args []string) ([]byte, error) {
		calls = append(calls, strings.Join(args, " "))
		switch {
		case slices.Contains(args, "display-message"):
			return []byte("0 5\n"), nil
		case slices.Contains(args, "C-l"):
			cancel()
		}
		return nil, nil
	})

	err := c.ClearPane(ctx, "muster-global-shell")

	require.ErrorIs(t, err, context.Canceled)
	for _, call := range calls {
		assert.NotContains(t, call, "clear-history")
	}
}

// TestClearPane_RealTmux_DropsOnlyTheTargetsHistory proves the tmux-observable effect on
// a private socket with two sessions coexisting: the target's history_size reaches 0 and
// the neighbour's is untouched.
func TestClearPane_RealTmux_DropsOnlyTheTargetsHistory(t *testing.T) {
	t.Parallel()

	c := New(newTestSocket(t))
	ctx := context.Background()
	target, _, err := c.NewSession(ctx, nextID(t), t.TempDir(), nil, scrollableRealSessionCommand())
	require.NoError(t, err)
	other, _, err := c.NewSession(ctx, nextID(t), t.TempDir(), nil, scrollableRealSessionCommand())
	require.NoError(t, err)

	hasHistory := func(tgt string) bool {
		hs, derr := c.DisplayVar(ctx, tgt, "#{history_size}")
		return derr == nil && hs != "0" && hs != ""
	}
	require.Eventually(t, func() bool { return hasHistory(target) && hasHistory(other) },
		5*time.Second, 50*time.Millisecond)

	require.NoError(t, c.ClearPane(ctx, target))

	hs, err := c.DisplayVar(ctx, target, "#{history_size}")
	require.NoError(t, err)
	assert.Equal(t, "0", hs, "the cleared pane's history is gone")
	assert.True(t, hasHistory(other), "the other session's history is untouched")
}
