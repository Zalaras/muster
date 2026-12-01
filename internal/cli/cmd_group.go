package cli

import (
	"strconv"
)

var groupCommands = []*command{
	{
		path:    []string{"group", "list"},
		summary: "list rail groups: id and name, in rail order; Ungrouped is 0",
		routes:  []string{routeState},
		run:     runGroupList,
	},
	{
		path:    []string{"group", "create"},
		use:     "<name> [<id>...]",
		summary: "create a group, optionally moving sessions into it; prints the new group id",
		routes:  []string{"POST /api/groups"},
		run:     runGroupCreate,
	},
	{
		path:    []string{"group", "rename"},
		use:     "<groupId> <name>",
		summary: "rename a group",
		routes:  []string{"PUT /api/groups/{id}"},
		run:     runGroupRename,
	},
	{
		path:    []string{"group", "collapse"},
		use:     "<groupId|all> on|off",
		summary: "collapse or expand one group, or every group with all",
		routes:  []string{"PUT /api/groups/{id}", "PUT /api/groups/collapsed"},
		run:     runGroupCollapse,
	},
	{
		path:    []string{"group", "order"},
		use:     "<groupId>...",
		summary: "set the order of the rail's sections; list every group id and 0 for Ungrouped",
		routes:  []string{"PUT /api/groups/order"},
		run:     runGroupOrder,
	},
	{
		path:    []string{"group", "delete"},
		use:     "<groupId>",
		summary: "delete a group and print the daemon's outcome; exits 1 if a member could not be removed",
		flags: []flagDef{
			{name: "sessions", kind: kindString, arg: "ungroup|move|remove", usage: "what happens to the group's sessions (default: ungroup)"},
			{name: "to", kind: kindString, arg: "ID", usage: "the group to move the sessions to, with -sessions move"},
		},
		routes: []string{"DELETE /api/groups/{id}"},
		run:    runGroupDelete,
	},
}

func runGroupList(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	rep, st, err := c.state()
	if err != nil {
		return err
	}
	var out string
	for _, g := range st.sectionsByPos() {
		out += line(strconv.Itoa(g.ID), field(g.Name))
	}
	return c.emit(rep, out)
}

func runGroupCreate(c *call) error {
	if err := c.args(1, -1, "<name>"); err != nil {
		return err
	}
	body := map[string]any{"name": c.p.pos[0]}
	if len(c.p.pos) > 1 {
		ids, err := numbers(c.p.pos[1:], "session id")
		if err != nil {
			return err
		}
		body["sessionIds"] = ids
	}
	rep, err := c.send("POST", "/api/groups", nil, body)
	if err != nil {
		return err
	}
	var created struct {
		ID int `json:"id"`
	}
	if err := decode(rep, &created); err != nil {
		return err
	}
	return c.emit(rep, idText(created.ID))
}

func runGroupRename(c *call) error {
	if err := c.args(2, 2, "<groupId> <name>"); err != nil {
		return err
	}
	gid, err := number(c.p.pos[0], "group id")
	if err != nil {
		return err
	}
	rep, err := c.send("PUT", "/api/groups/"+strconv.Itoa(gid), nil, map[string]any{"name": c.p.pos[1]})
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func runGroupCollapse(c *call) error {
	if err := c.args(2, 2, "<groupId|all> on|off"); err != nil {
		return err
	}
	on, err := onOff(c.p.pos[1])
	if err != nil {
		return err
	}
	path := "/api/groups/collapsed"
	if c.p.pos[0] != "all" {
		gid, gidErr := number(c.p.pos[0], "group id")
		if gidErr != nil {
			return gidErr
		}
		path = "/api/groups/" + strconv.Itoa(gid)
	}
	rep, err := c.send("PUT", path, nil, map[string]any{"collapsed": on})
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func runGroupOrder(c *call) error {
	if err := c.args(1, -1, "<groupId>"); err != nil {
		return err
	}
	ids, err := numbers(c.p.pos, "group id")
	if err != nil {
		return err
	}
	rep, err := c.send("PUT", "/api/groups/order", nil, map[string]any{"order": ids})
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func runGroupDelete(c *call) error {
	if err := c.args(1, 1, "<groupId>"); err != nil {
		return err
	}
	gid, err := number(c.p.pos[0], "group id")
	if err != nil {
		return err
	}
	var body any
	shaped := map[string]any{}
	if c.p.has("sessions") {
		shaped["sessions"] = c.p.str("sessions")
	}
	if c.p.has("to") {
		to, toErr := number(c.p.str("to"), "-to")
		if toErr != nil {
			return toErr
		}
		shaped["to"] = to
	}
	if len(shaped) > 0 {
		body = shaped
	}
	rep, err := c.send("DELETE", "/api/groups/"+strconv.Itoa(gid), nil, body)
	if err != nil {
		return err
	}
	return c.emitFailing(rep)
}
