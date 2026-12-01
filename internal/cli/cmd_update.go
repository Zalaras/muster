package cli

var updateCommands = []*command{
	{
		path:    []string{"update", "check"},
		summary: "check for a newer release now and print the update state as JSON",
		routes:  []string{"POST /api/update/check"},
		run:     runUpdateCheck,
	},
	{
		path:    []string{"update", "apply"},
		summary: "download and install the available release",
		flags: []flagDef{
			{name: "restart", kind: kindBool, usage: "restart the daemon in place once installed"},
		},
		routes: []string{"POST /api/update/apply"},
		run:    runUpdateApply,
	},
	{
		path:    []string{"update", "impact"},
		summary: "list the terminals a restart would end, as JSON",
		routes:  []string{"GET /api/update/restart-impact"},
		run:     runUpdateImpact,
	},
}

func runUpdateCheck(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	rep, err := c.send("POST", "/api/update/check", nil, nil)
	if err != nil {
		return err
	}
	return c.emit(rep, string(rep.body))
}

func runUpdateApply(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	rep, err := c.send("POST", "/api/update/apply", nil, map[string]any{"restart": c.p.flag("restart")})
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func runUpdateImpact(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	rep, err := c.send("GET", "/api/update/restart-impact", nil, nil)
	if err != nil {
		return err
	}
	return c.emit(rep, string(rep.body))
}
