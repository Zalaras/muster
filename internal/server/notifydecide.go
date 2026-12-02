package server

import (
	"time"

	"github.com/Zalaras/muster/internal/session"
)

const (
	eventPermission    = "permission"
	eventTurnFinished  = "turnFinished"
	eventTurnFailed    = "turnFailed"
	eventSessionEnded  = "sessionEnded"
	eventFiveHour      = "fiveHour"
	eventSevenDay      = "sevenDay"
	eventLimitReset    = "limitReset"
	eventClaudeUpdated = "claudeUpdated"
	eventTest          = "test"
)

const notifyFlapWindow = 5 * time.Second

type sessionSeen struct {
	state session.State
	alive bool
}

func seenOf(s *session.Session) sessionSeen {
	return sessionSeen{state: s.State, alive: s.Alive}
}

var enteredEvent = map[session.State]string{
	session.StateNeedsInput: eventPermission,
	session.StateFailed:     eventTurnFailed,
}

func turnOpen(state session.State) bool {
	return state == session.StateWorking || state == session.StatePlanning || state == session.StateNeedsInput
}

func eventBetween(prev, cur sessionSeen) string {
	if prev.alive && !cur.alive {
		return eventSessionEnded
	}
	if !prev.alive || !cur.alive || prev.state == cur.state {
		return ""
	}
	if event := enteredEvent[cur.state]; event != "" {
		return event
	}
	if cur.state == session.StateIdle && turnOpen(prev.state) {
		return eventTurnFinished
	}
	return ""
}

func eventOf(cur sessionSeen) string {
	if !cur.alive {
		return eventSessionEnded
	}
	if event := enteredEvent[cur.state]; event != "" {
		return event
	}
	if cur.state == session.StateIdle {
		return eventTurnFinished
	}
	return ""
}

func isSessionEvent(event string) bool {
	switch event {
	case eventPermission, eventTurnFinished, eventTurnFailed, eventSessionEnded:
		return true
	}
	return false
}

type windowMemory struct {
	ResetsAt   string `json:"resetsAt"`
	Threshold  int    `json:"threshold"`
	Reached100 bool   `json:"reached100"`
}

type usageMemory struct {
	FiveHour windowMemory `json:"fiveHour"`
	SevenDay windowMemory `json:"sevenDay"`
}

type windowFire struct {
	limitReset bool
	threshold  int
}

func judgeWindow(mem windowMemory, pct float64, resetsAt time.Time, at int) (windowMemory, []windowFire) {
	stamp := resetsAt.UTC().Format(time.RFC3339)
	var fires []windowFire
	if mem.ResetsAt != "" && mem.ResetsAt != stamp {
		remembered, err := time.Parse(time.RFC3339, mem.ResetsAt)
		if err == nil && !resetsAt.After(remembered) {
			return mem, nil
		}
		if mem.Reached100 {
			fires = append(fires, windowFire{limitReset: true})
		}
		mem = windowMemory{}
	}
	mem.ResetsAt = stamp
	if pct >= 100 {
		mem.Reached100 = true
	}
	if pct >= float64(at) && at > mem.Threshold {
		mem.Threshold = at
		fires = append(fires, windowFire{threshold: at})
	}
	return mem, fires
}
