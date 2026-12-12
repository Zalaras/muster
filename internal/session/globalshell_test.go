package session

import (
	"context"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/tmux"
)

// TestReconcile_GlobalShellIsKilledWithoutRaisingTheWatermark crosses the global shell
// against what else is on the socket: it is always killed and counted, never reported as
// unknown, and — carrying no id — never raises the id watermark.
func TestReconcile_GlobalShellIsKilledWithoutRaisingTheWatermark(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name       string
		others     []string
		wantMax    int64
		wantKilled int
		wantUnk    []string
	}{
		{"alone", nil, 0, 1, nil},
		{"beside a session terminal", []string{tmux.ShellSessionName(7)}, 7, 2, nil},
		{"beside an unknown claude session", []string{"muster-9"}, 9, 1, []string{"muster-9"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			names := append([]string{tmux.GlobalShellSessionName}, tt.others...)

			got := classifyTmuxNames(names, nil)
			assert.Equal(t, tt.wantMax, got.maxSeen, "the global shell contributes no id")
			assert.Contains(t, got.shellNames, tmux.GlobalShellSessionName)

			st := openTestStore(t)
			killer := newFakeTmuxSessions(names...)
			mgr := newTestManager(t, st, nil, nil, withTmuxSessions(killer))
			require.NoError(t, mgr.LoadAll(context.Background()))

			report := mgr.Reconcile(context.Background())

			assert.Contains(t, killer.killedNames(), tmux.GlobalShellSessionName)
			assert.Equal(t, tt.wantKilled, report.ShellsKilled)
			assert.Equal(t, tt.wantUnk, report.UnknownSessions)
		})
	}
}

// TestShellNamesAndCountIncludeTheGlobalShell covers D7: ShellNames, ShellCount and
// KillAllShells see the global shell beside session terminals, and none of them touch a
// Claude session or an unrelated tmux session.
func TestShellNamesAndCountIncludeTheGlobalShell(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name      string
		sessions  []string
		wantNames []string
	}{
		{"global alone", []string{tmux.GlobalShellSessionName}, []string{tmux.GlobalShellSessionName}},
		{"global among everything", []string{"muster-1", tmux.GlobalShellSessionName, "muster-2-shell", "muster-2-shell-3", "other"},
			[]string{tmux.GlobalShellSessionName, "muster-2-shell", "muster-2-shell-3"}},
		{"no global", []string{"muster-1", "muster-2-shell"}, []string{"muster-2-shell"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			st := openTestStore(t)
			killer := newFakeTmuxSessions(tt.sessions...)
			mgr := newTestManager(t, st, nil, nil, withTmuxSessions(killer))
			ctx := context.Background()

			names, err := mgr.ShellNames(ctx)
			require.NoError(t, err)
			assert.ElementsMatch(t, tt.wantNames, names)

			n, err := mgr.ShellCount(ctx)
			require.NoError(t, err)
			assert.Equal(t, len(tt.wantNames), n)

			killed, err := mgr.KillAllShells(ctx)
			require.NoError(t, err)
			assert.Equal(t, len(tt.wantNames), killed)
			assert.ElementsMatch(t, tt.wantNames, killer.killedNames(), "only shells are killed")
		})
	}
}
