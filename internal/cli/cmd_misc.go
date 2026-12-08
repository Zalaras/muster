package cli

import (
	"io"
	"strings"
)

var miscCommands = []*command{
	{
		path:    []string{"status"},
		summary: "print the running daemon's version and address",
		routes:  []string{"GET /healthz"},
		run:     runStatus,
	},
	{
		path:    []string{"version"},
		summary: "print this binary's version; needs no running daemon",
		run:     runVersion,
	},
	{
		path:    []string{"state"},
		summary: "print the daemon's whole state as JSON",
		routes:  []string{routeState},
		run:     runState,
	},
	{
		path:    []string{"past"},
		use:     "<dir>",
		summary: "list a directory's past Claude Code sessions: id, last active time and title",
		routes:  []string{"GET /api/past-sessions"},
		run:     runPast,
	},
	{
		path:    []string{"usage"},
		summary: "print the account usage the daemon shows, as JSON",
		routes:  []string{routeState},
		run:     runUsage,
	},
	{
		path:    []string{"usage", "refresh"},
		summary: "ask the daemon to fetch usage now",
		routes:  []string{"POST /api/usage/refresh"},
		run:     runUsageRefresh,
	},
	{
		path:    []string{"prefs"},
		summary: "print the dashboard preferences as JSON",
		routes:  []string{routeState},
		run:     runPrefs,
	},
	{
		path:    []string{"prefs", "set"},
		use:     "<key>=<value>...",
		summary: "set preferences; true and false are sent as booleans, anything else as text",
		routes:  []string{"PUT /api/prefs"},
		run:     runPrefsSet,
	},
	{
		path:    []string{"models"},
		use:     "<model>...",
		summary: "ask whether the installed Claude Code recognises each model: model and verdict",
		routes:  []string{"GET /api/models"},
		run:     runModels,
	},
	{
		path:    []string{"repos"},
		summary: "list the directories launched before: path, branch and last model",
		routes:  []string{"GET /api/repos"},
		run:     runRepos,
	},
}

func runStatus(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	d, err := c.daemon()
	if err != nil {
		return err
	}
	rep, err := c.send("GET", "/healthz", nil, nil)
	if err != nil {
		return err
	}
	var health struct {
		Version string `json:"version"`
	}
	if err := decode(rep, &health); err != nil {
		return err
	}
	return c.emit(rep, "musterd "+field(health.Version)+" at "+d.host+"\n")
}

func runVersion(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	_, err := io.WriteString(c.io.Out, "musterd "+field(c.io.Version)+"\n")
	return err
}

func runState(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	rep, _, err := c.state()
	if err != nil {
		return err
	}
	return c.emit(rep, string(rep.body))
}

func runPast(c *call) error {
	if err := c.args(1, 1, "<dir>"); err != nil {
		return err
	}
	dir, err := absDir(c.p.pos[0])
	if err != nil {
		return err
	}
	rep, err := c.send("GET", "/api/past-sessions", queryOf("directory", dir), nil)
	if err != nil {
		return err
	}
	var past struct {
		Sessions []struct {
			ID           string  `json:"claudeSessionId"`
			LastActiveAt string  `json:"lastActiveAt"`
			Title        *string `json:"title"`
		} `json:"sessions"`
	}
	if err := decode(rep, &past); err != nil {
		return err
	}
	var out string
	for _, s := range past.Sessions {
		out += line(field(s.ID), field(s.LastActiveAt), optional(s.Title))
	}
	return c.emit(rep, out)
}

func runUsage(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	rep, st, err := c.state()
	if err != nil {
		return err
	}
	return c.emit(rep, string(st.Usage)+"\n")
}

func runUsageRefresh(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	rep, err := c.send("POST", "/api/usage/refresh", nil, nil)
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func runPrefs(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	rep, st, err := c.state()
	if err != nil {
		return err
	}
	return c.emit(rep, string(st.Prefs)+"\n")
}

func runPrefsSet(c *call) error {
	if err := c.args(1, -1, "<key>=<value>"); err != nil {
		return err
	}
	body := map[string]any{}
	for _, kv := range c.p.pos {
		key, value, ok := strings.Cut(kv, "=")
		if !ok || key == "" {
			return usagef("expected <key>=<value>, got %q", kv)
		}
		switch value {
		case "true":
			body[key] = true
		case "false":
			body[key] = false
		default:
			body[key] = value
		}
	}
	rep, err := c.send("PUT", "/api/prefs", nil, body)
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func runModels(c *call) error {
	if err := c.args(1, -1, "<model>"); err != nil {
		return err
	}
	rep, err := c.send("GET", "/api/models", queryOf("model", c.p.pos...), nil)
	if err != nil {
		return err
	}
	var models struct {
		Models []struct {
			Model   string `json:"model"`
			Verdict string `json:"verdict"`
		} `json:"models"`
	}
	if err := decode(rep, &models); err != nil {
		return err
	}
	var out string
	for _, m := range models.Models {
		out += line(field(m.Model), field(m.Verdict))
	}
	return c.emit(rep, out)
}

func runRepos(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	rep, err := c.send("GET", "/api/repos", nil, nil)
	if err != nil {
		return err
	}
	var repos []struct {
		Path      string  `json:"path"`
		Branch    *string `json:"branch"`
		LastModel *string `json:"lastModel"`
	}
	if err := decode(rep, &repos); err != nil {
		return err
	}
	var out string
	for _, r := range repos {
		out += line(field(r.Path), optional(r.Branch), optional(r.LastModel))
	}
	return c.emit(rep, out)
}
