package server

import (
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestNotifyTabPattern(t *testing.T) {
	t.Parallel()

	tests := []struct {
		tab string
		ok  bool
	}{
		{"abcdefgh", true},
		{"ABC-123-def-4567", true},
		{"abcdefg", false},
		{"", false},
		{"abcd efgh", false},
		{"abcdefg_h", false},
		{strings.Repeat("a", 64), true},
		{strings.Repeat("a", 65), false},
	}
	for _, tt := range tests {
		t.Run(strconv.Itoa(len(tt.tab))+"/"+tt.tab[:min(len(tt.tab), 12)], func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tt.ok, notifyTabPattern.MatchString(tt.tab))
		})
	}
}

func TestChannelFor(t *testing.T) {
	t.Parallel()

	tests := []struct{ choice, perm, want string }{
		{"auto", "granted", "browser"},
		{"auto", "denied", "inpage"},
		{"auto", "default", "inpage"},
		{"auto", "unsupported", "inpage"},
		{"browser", "granted", "browser"},
		{"inpage", "granted", "inpage"},
		{"inpage", "denied", "inpage"},
	}
	for _, tt := range tests {
		t.Run(tt.choice+"/"+tt.perm, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tt.want, channelFor(tt.choice, tt.perm))
		})
	}
}

var t0 = time.Date(2026, 12, 1, 12, 0, 0, 0, time.UTC)

func cand(id, perm string, focusedAgo, connectedAgo time.Duration) tabCandidate {
	c := tabCandidate{id: id, presence: tabPresence{permission: perm}, connectedAt: t0.Add(-connectedAgo)}
	if focusedAgo >= 0 {
		c.focusedAt = t0.Add(-focusedAgo)
	}
	return c
}

// D11: every presence combination of zero, one and two tabs, for each delivery choice.
func TestChooseTab(t *testing.T) {
	t.Parallel()

	never := time.Duration(-1)
	tests := []struct {
		name       string
		cands      []tabCandidate
		choice     string
		wantTab    string
		wantChan   string
		wantOK     bool
		wantNoCand bool
	}{
		{"zero tabs auto", nil, "auto", "", "", false, true},
		{"zero tabs browser", nil, "browser", "", "", false, true},
		{"zero tabs inpage", nil, "inpage", "", "", false, true},
		{"one granted auto", []tabCandidate{cand("a", "granted", never, 1)}, "auto", "a", "browser", true, false},
		{"one denied auto", []tabCandidate{cand("a", "denied", never, 1)}, "auto", "a", "inpage", true, false},
		{"one default auto", []tabCandidate{cand("a", "default", never, 1)}, "auto", "a", "inpage", true, false},
		{"one unsupported auto", []tabCandidate{cand("a", "unsupported", never, 1)}, "auto", "a", "inpage", true, false},
		{"one granted browser", []tabCandidate{cand("a", "granted", never, 1)}, "browser", "a", "browser", true, false},
		{"one denied browser drops", []tabCandidate{cand("a", "denied", never, 1)}, "browser", "", "", false, false},
		{"one granted inpage", []tabCandidate{cand("a", "granted", never, 1)}, "inpage", "a", "inpage", true, false},
		{"one denied inpage", []tabCandidate{cand("a", "denied", never, 1)}, "inpage", "a", "inpage", true, false},
		{"two granted, most recently focused wins", []tabCandidate{cand("a", "granted", 10*time.Second, 100), cand("b", "granted", 2*time.Second, 50)}, "auto", "b", "browser", true, false},
		{"two granted, never focused: most recently connected", []tabCandidate{cand("a", "granted", never, 10*time.Second), cand("b", "granted", never, 2*time.Second)}, "auto", "b", "browser", true, false},
		{"focused beats connected", []tabCandidate{cand("a", "granted", 1*time.Second, 100*time.Second), cand("b", "granted", never, 1)}, "auto", "a", "browser", true, false},
		{"auto prefers the granted tab over a more recent denied one", []tabCandidate{cand("a", "granted", 30*time.Second, 100), cand("b", "denied", 1*time.Second, 50)}, "auto", "a", "browser", true, false},
		{"browser picks the granted of two", []tabCandidate{cand("a", "denied", 1*time.Second, 100), cand("b", "granted", 30*time.Second, 50)}, "browser", "b", "browser", true, false},
		{"browser with none granted drops", []tabCandidate{cand("a", "denied", 1, 100), cand("b", "default", 2, 50)}, "browser", "", "", false, false},
		{"auto with none granted: newest, in page", []tabCandidate{cand("a", "denied", 30*time.Second, 100), cand("b", "default", 1*time.Second, 50)}, "auto", "b", "inpage", true, false},
		{"inpage ignores permission: newest wins", []tabCandidate{cand("a", "granted", 30*time.Second, 100), cand("b", "denied", 1*time.Second, 50)}, "inpage", "b", "inpage", true, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			tab, channel, ok, none := chooseTab(tt.cands, tt.choice)
			require.Equal(t, tt.wantOK, ok)
			assert.Equal(t, tt.wantNoCand, none)
			assert.Equal(t, tt.wantTab, tab.id)
			assert.Equal(t, tt.wantChan, channel)
		})
	}
}

// D12: the quiet rule's input.
func TestAnyLooking(t *testing.T) {
	t.Parallel()

	mk := func(v, f bool) tabCandidate { return tabCandidate{presence: tabPresence{visible: v, focused: f}} }
	tests := []struct {
		name  string
		cands []tabCandidate
		want  bool
	}{
		{"none", nil, false},
		{"visible only", []tabCandidate{mk(true, false)}, false},
		{"focused only", []tabCandidate{mk(false, true)}, false},
		{"visible and focused", []tabCandidate{mk(true, true)}, true},
		{"one of two", []tabCandidate{mk(false, false), mk(true, true)}, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tt.want, anyLooking(tt.cands))
		})
	}
}
