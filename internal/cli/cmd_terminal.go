package cli

import (
	"strconv"
)

var terminalCommands = []*command{
	{
		path:    []string{"terminal", "list"},
		use:     "<id>",
		summary: "list a session's terminals: number, name and whether one is busy",
		routes:  []string{routeState},
		run:     runTerminalList,
	},
	{
		path:    []string{"terminal", "open"},
		use:     "<id>",
		summary: "make sure a session has a terminal, starting terminal 1 if none runs; prints the terminal's number",
		routes:  []string{"POST /api/sessions/{id}/shell"},
		run:     runTerminalOpen,
	},
	{
		path:    []string{"terminal", "new"},
		use:     "<id>",
		summary: "start another terminal in a session; prints its number",
		flags: []flagDef{
			{name: "name", kind: kindString, arg: "NAME", usage: "name the new terminal"},
		},
		routes: []string{"POST /api/sessions/{id}/shells", "PUT /api/sessions/{id}/shells/{n}/name"},
		run:    runTerminalNew,
	},
	{
		path:    []string{"terminal", "name"},
		use:     "<id> <n> [<name>]",
		summary: "name a terminal, or clear its name with -clear",
		flags: []flagDef{
			{name: "clear", kind: kindBool, usage: "clear the terminal's name"},
		},
		routes: []string{"PUT /api/sessions/{id}/shells/{n}/name"},
		run:    runTerminalName,
	},
	{
		path:    []string{"terminal", "end"},
		use:     "<id> <n>",
		summary: "end one terminal",
		routes:  []string{"DELETE /api/sessions/{id}/shells/{n}"},
		run:     runTerminalEnd,
	},
}

func runTerminalList(c *call) error {
	if err := c.args(1, 1, "<id>"); err != nil {
		return err
	}
	id, err := number(c.p.pos[0], "session id")
	if err != nil {
		return err
	}
	rep, st, err := c.state()
	if err != nil {
		return err
	}
	var out string
	for _, t := range st.Terminals[terminalKey(id)] {
		out += line(strconv.Itoa(t.N), field(t.Name), strconv.FormatBool(t.Busy))
	}
	return c.emit(rep, out)
}

type terminalReply struct {
	N int `json:"n"`
}

func runTerminalOpen(c *call) error {
	if err := c.args(1, 1, "<id>"); err != nil {
		return err
	}
	path, err := sessionPath(c.p.pos[0], "/shell")
	if err != nil {
		return err
	}
	rep, err := c.send("POST", path, nil, nil)
	if err != nil {
		return err
	}
	var t terminalReply
	if err := decode(rep, &t); err != nil {
		return err
	}
	return c.emit(rep, idText(t.N))
}

func runTerminalNew(c *call) error {
	if err := c.args(1, 1, "<id>"); err != nil {
		return err
	}
	path, err := sessionPath(c.p.pos[0], "/shells")
	if err != nil {
		return err
	}
	rep, err := c.send("POST", path, nil, nil)
	if err != nil {
		return err
	}
	var t terminalReply
	if err := decode(rep, &t); err != nil {
		return err
	}
	if !c.p.has("name") {
		return c.emit(rep, idText(t.N))
	}
	_, namingErr := c.send("PUT", path+"/"+strconv.Itoa(t.N)+"/name", nil, map[string]any{"name": c.p.str("name")})
	if err := c.emit(rep, idText(t.N)); err != nil {
		return err
	}
	return namingErr
}

func runTerminalName(c *call) error {
	if err := c.args(2, 3, "<id> <n>"); err != nil {
		return err
	}
	clearing := c.p.flag("clear")
	named := len(c.p.pos) == 3
	switch {
	case clearing && named:
		return usagef("-clear takes no name")
	case !clearing && !named:
		return usagef("missing argument: <name>")
	}
	n, err := number(c.p.pos[1], "terminal number")
	if err != nil {
		return err
	}
	path, err := sessionPath(c.p.pos[0], "/shells/"+strconv.Itoa(n)+"/name")
	if err != nil {
		return err
	}
	name := ""
	if named {
		name = c.p.pos[2]
	}
	rep, err := c.send("PUT", path, nil, map[string]any{"name": name})
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func runTerminalEnd(c *call) error {
	if err := c.args(2, 2, "<id> <n>"); err != nil {
		return err
	}
	n, err := number(c.p.pos[1], "terminal number")
	if err != nil {
		return err
	}
	path, err := sessionPath(c.p.pos[0], "/shells/"+strconv.Itoa(n))
	if err != nil {
		return err
	}
	rep, err := c.send("DELETE", path, nil, nil)
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}
