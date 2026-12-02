package server

import (
	"regexp"
	"time"
)

var notifyTabPattern = regexp.MustCompile(`^[A-Za-z0-9-]{8,64}$`)

const (
	permissionGranted     = "granted"
	permissionDenied      = "denied"
	permissionDefault     = "default"
	permissionUnsupported = "unsupported"
)

func validPermission(v string) bool {
	switch v {
	case permissionGranted, permissionDenied, permissionDefault, permissionUnsupported:
		return true
	}
	return false
}

type tabPresence struct {
	visible    bool
	focused    bool
	permission string
}

type tabCandidate struct {
	id          string
	presence    tabPresence
	focusedAt   time.Time
	connectedAt time.Time
}

func (a tabCandidate) moreRecent(b tabCandidate) bool {
	if !a.focusedAt.Equal(b.focusedAt) {
		return a.focusedAt.After(b.focusedAt)
	}
	return a.connectedAt.After(b.connectedAt)
}

func newest(cands []tabCandidate) (tabCandidate, bool) {
	var best tabCandidate
	found := false
	for _, c := range cands {
		if !found || c.moreRecent(best) {
			best, found = c, true
		}
	}
	return best, found
}

func channelFor(choice, permission string) string {
	if choice == notifyChannelAuto {
		if permission == permissionGranted {
			return notifyChannelBrowser
		}
		return notifyChannelInPage
	}
	return choice
}

func chooseTab(cands []tabCandidate, choice string) (tab tabCandidate, channel string, ok, noCandidate bool) {
	if len(cands) == 0 {
		return tabCandidate{}, "", false, true
	}
	pool := cands
	if choice != notifyChannelInPage {
		var granted []tabCandidate
		for _, c := range cands {
			if c.presence.permission == permissionGranted {
				granted = append(granted, c)
			}
		}
		if len(granted) == 0 && choice == notifyChannelBrowser {
			return tabCandidate{}, "", false, false
		}
		if len(granted) > 0 {
			pool = granted
		}
	}
	tab, _ = newest(pool)
	return tab, channelFor(choice, tab.presence.permission), true, false
}

func anyLooking(cands []tabCandidate) bool {
	for _, c := range cands {
		if c.presence.visible && c.presence.focused {
			return true
		}
	}
	return false
}
