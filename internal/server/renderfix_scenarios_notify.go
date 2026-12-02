//go:build renderfix

package server

import (
	"context"

	"github.com/Zalaras/muster/internal/claudecode/claudecodetest"
)

func init() {
	renderScenarios = append(renderScenarios,
		renderScenario{"notifications", driveNotifications},
		renderScenario{"notifications-custom", withPrefs(driveNotifications, map[string]any{
			"notifications": map[string]any{
				"enabled":    false,
				"channel":    "inpage",
				"sound":      false,
				"events":     map[string]any{"fiveHour": false},
				"sevenDayAt": 95,
			},
		})},
		renderScenario{"notifications-light", withPrefs(driveNotifications, map[string]any{"theme": "light"})},
	)
}

func driveNotifications(ctx context.Context, r *renderRig) error {
	s, err := r.idleSession(ctx, "fix-tests")
	if err != nil {
		return err
	}
	return r.status(ctx, claudecodetest.EnvelopedStatusLineFull("cs-fix-tests", claudecodetest.StatusLineFullOpts{
		MusterSession:    int(s.id),
		TmuxPane:         s.pane,
		ModelID:          renderModelSonnet,
		ModelDisplayName: "Sonnet 4.5",
		FiveHourPct:      81,
		FiveHourResetsAt: 4070912400,
		SevenDayPct:      40,
		SevenDayResetsAt: 4071340800,
	}))
}
