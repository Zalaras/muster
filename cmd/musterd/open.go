package main

import (
	"context"

	"github.com/rs/zerolog"

	"github.com/Zalaras/muster/internal/opener"
)

// openDashboard runs cmdName with url as its single argument on its own goroutine, never
// blocking the caller (kb:adr/connection-dashboard-auto-opens-on-terminal). A missing
// program, a non-zero exit (e.g. macOS open with no default browser configured) or the
// bounded timeout only logs a warning — startup and shutdown continue regardless. The
// warning never includes url itself — it already carries the UI token, and tokens.json
// plus the dashboard_url field on the "musterd starting" log line are the only two places
// that token appears.
func openDashboard(ctx context.Context, cmdName, url string, log zerolog.Logger) {
	go func() {
		if err := opener.Run(ctx, cmdName, url); err != nil {
			log.Warn().Err(err).Str("open_cmd", cmdName).Msg("could not auto-open the dashboard")
		}
	}()
}
