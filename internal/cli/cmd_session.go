package cli

import (
	"strconv"
	"strings"
)

const routeState = "GET /api/state"

var sessionCommands = []*command{
	{
		path:    []string{"session", "list"},
		summary: "list sessions: id, state, title and directory, tab-separated",
		routes:  []string{routeState},
		run:     runSessionList,
	},
	{
		path:    []string{"session", "launch"},
		use:     "<dir>",
		summary: "launch a session in a directory, or resume a past Claude Code session there with -resume; prints the new session id",
		flags: []flagDef{
			{name: "model", kind: kindString, arg: "MODEL", usage: "the model, passed to Claude Code as given (required unless -resume)"},
			{name: "mode", kind: kindString, arg: "MODE", usage: "the starting permission mode: default, plan, acceptEdits, auto or bypassPermissions, sent as typed (required unless -resume)"},
			{name: "title", kind: kindString, arg: "TITLE", usage: "the session's name"},
			{name: "effort", kind: kindString, arg: "LEVEL", usage: "the effort level; left out, Claude Code decides"},
			{name: "resume", kind: kindString, arg: "CLAUDE-SESSION-ID", usage: "resume this past Claude Code session (see: musterd past) instead of starting a new one"},
			{name: "group", kind: kindString, arg: "ID", usage: "put the session in this group"},
			{name: "new-group", kind: kindString, arg: "NAME", usage: "create a group with this name and put the session in it"},
			{name: "plugin", kind: kindBool, usage: "load the Muster Claude plugin into the session, so Claude can use musterd from inside it"},
		},
		routes: []string{"POST /api/sessions"},
		run:    runSessionLaunch,
	},
	{
		path:    []string{"session", "resume"},
		use:     "<id>",
		summary: "resume an ended session in a fresh pane",
		routes:  []string{"POST /api/sessions/{id}/resume"},
		run:     runSessionResume,
	},
	{
		path:    []string{"session", "end"},
		use:     "<id>...",
		summary: "end live sessions; several ids print the daemon's outcome and exit 1 if any failed",
		routes:  []string{"POST /api/sessions/{id}/end", "POST /api/sessions/end"},
		run:     runSessionEnd,
	},
	{
		path:    []string{"session", "remove"},
		use:     "<id>...",
		summary: "remove sessions, ending them first if live; several ids print the daemon's outcome and exit 1 if any failed",
		routes:  []string{"DELETE /api/sessions/{id}", "POST /api/sessions/remove"},
		run:     runSessionRemove,
	},
	{
		path:    []string{"session", "restart"},
		use:     "<id>...",
		summary: "restart live sessions onto the installed Claude Code; prints the daemon's outcome and exits 1 if any failed",
		routes:  []string{"POST /api/sessions/restart"},
		run:     runSessionRestart,
	},
	{
		path:    []string{"session", "title"},
		use:     "<id> [<text>]",
		summary: "print a session's title, or set it from the argument, from -file, or from standard input when the argument is -",
		flags: []flagDef{
			{name: "file", kind: kindString, arg: "PATH", usage: "read the new title from this file"},
			{name: "clear", kind: kindBool, usage: "clear the title override"},
		},
		routes: []string{routeState, "PUT /api/sessions/{id}/title"},
		run:    runTextField("title"),
	},
	{
		path:    []string{"session", "note"},
		use:     "<id> [<text>]",
		summary: "print a session's note, or set it from the argument, from -file, or from standard input when the argument is -",
		flags: []flagDef{
			{name: "file", kind: kindString, arg: "PATH", usage: "read the new note from this file"},
			{name: "clear", kind: kindBool, usage: "clear the note"},
			{name: "append", kind: kindString, arg: "TEXT", usage: "add TEXT to the end of the note after a blank line (- reads it from standard input)"},
		},
		routes: []string{routeState, "PUT /api/sessions/{id}/note"},
		run:    runTextField("note"),
	},
	{
		path:    []string{"session", "pin"},
		use:     "<id> on|off",
		summary: "pin or unpin a session in the rail",
		routes:  []string{"PUT /api/sessions/{id}/pin"},
		run:     runSessionToggle("/pin", "pinned"),
	},
	{
		path:    []string{"session", "unread"},
		use:     "<id> on|off",
		summary: "mark a session unread or read",
		routes:  []string{"PUT /api/sessions/{id}/unread"},
		run:     runSessionToggle("/unread", "unread"),
	},
	{
		path:    []string{"session", "group"},
		use:     "<groupId|none> <id>...",
		summary: "move sessions into a group, or out of every group with none",
		routes:  []string{"PUT /api/sessions/group"},
		run:     runSessionGroup,
	},
	{
		path:    []string{"session", "order"},
		use:     "<id>...",
		summary: "set the rail order of the listed sessions; the first -pinned of them become pinned",
		flags: []flagDef{
			{name: "pinned", kind: kindString, arg: "N", usage: "how many of the listed sessions are pinned (required)"},
			{name: "group", kind: kindString, arg: "ID|none", usage: "also move the listed sessions into this group, or out of every group with none"},
		},
		routes: []string{"PUT /api/sessions/order"},
		run:    runSessionOrder,
	},
	{
		path:    []string{"session", "pane"},
		use:     "<id>",
		summary: "print the last screen the daemon captured from a session's pane",
		routes:  []string{"GET /api/sessions/{id}/pane"},
		run:     runSessionPane,
	},
	{
		path:    []string{"session", "dismiss-effort-warning"},
		use:     "<id>",
		summary: "dismiss a session's effort-mismatch warning",
		routes:  []string{"DELETE /api/sessions/{id}/effort-warning"},
		run:     runSessionDismiss,
	},
}

func runSessionList(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	rep, st, err := c.state()
	if err != nil {
		return err
	}
	var out string
	for _, s := range st.Sessions {
		out += line(strconv.Itoa(s.ID), s.State, optional(s.Title), field(s.Directory))
	}
	return c.emit(rep, out)
}

func runSessionLaunch(c *call) error {
	if err := c.args(1, 1, "<dir>"); err != nil {
		return err
	}
	dir, err := absDir(c.p.pos[0])
	if err != nil {
		return err
	}
	body := map[string]any{"directory": dir}
	resume := c.p.has("resume")
	if resume {
		body["resumeSessionId"] = c.p.str("resume")
	}
	for flagName, key := range map[string]string{"model": "model", "mode": "permissionMode", "title": "title", "effort": "effort", "new-group": "newGroup"} {
		if c.p.has(flagName) {
			body[key] = c.p.str(flagName)
		}
	}
	if !resume {
		for _, required := range []string{"model", "mode"} {
			if !c.p.has(required) {
				return usagef("missing flag -%s", required)
			}
		}
	}
	if c.p.flag("plugin") {
		body["plugin"] = true
	}
	if c.p.has("group") {
		gid, gidErr := number(c.p.str("group"), "group id")
		if gidErr != nil {
			return gidErr
		}
		body["groupId"] = gid
	}
	rep, err := c.send("POST", "/api/sessions", nil, body)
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

func runSessionResume(c *call) error {
	if err := c.args(1, 1, "<id>"); err != nil {
		return err
	}
	path, err := sessionPath(c.p.pos[0], "/resume")
	if err != nil {
		return err
	}
	rep, err := c.send("POST", path, nil, nil)
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func runSessionEnd(c *call) error {
	return runSessionBatch(c, "/end", "POST", "/api/sessions/end")
}

func runSessionRemove(c *call) error {
	return runSessionBatch(c, "", "DELETE", "/api/sessions/remove")
}

func runSessionBatch(c *call, tail, singleMethod, batchPath string) error {
	if err := c.args(1, -1, "<id>"); err != nil {
		return err
	}
	ids, err := sessionIDs(c.p.pos)
	if err != nil {
		return err
	}
	if len(ids) == 1 {
		single, singleErr := c.send(singleMethod, "/api/sessions/"+strconv.Itoa(ids[0])+tail, nil, nil)
		if singleErr != nil {
			return singleErr
		}
		return c.emit(single, "")
	}
	rep, err := c.send("POST", batchPath, nil, map[string]any{"ids": ids})
	if err != nil {
		return err
	}
	return c.emitFailing(rep)
}

func runSessionRestart(c *call) error {
	if err := c.args(1, -1, "<id>"); err != nil {
		return err
	}
	ids, err := sessionIDs(c.p.pos)
	if err != nil {
		return err
	}
	rep, err := c.send("POST", "/api/sessions/restart", nil, map[string]any{"ids": ids})
	if err != nil {
		return err
	}
	return c.emitFailing(rep)
}

func runTextField(name string) func(*call) error {
	return func(c *call) error {
		if err := c.args(1, 2, "<id>"); err != nil {
			return err
		}
		text, given, err := c.textArg(1, name)
		if err != nil {
			return err
		}
		if c.p.has("append") {
			return appendNote(c, given)
		}
		clearing := c.p.flag("clear")
		switch {
		case clearing && given:
			return usagef("-clear takes no %s", name)
		case !clearing && !given:
			return showTextField(c, name)
		}
		path, err := sessionPath(c.p.pos[0], "/"+name)
		if err != nil {
			return err
		}
		var value any
		if !clearing {
			value = string(text)
		}
		rep, err := c.send("PUT", path, nil, map[string]any{name: value})
		if err != nil {
			return err
		}
		return c.emit(rep, "")
	}
}

func appendNote(c *call, textGiven bool) error {
	if textGiven || c.p.flag("clear") {
		return usagef("-append cannot be combined with a note text, -file or -clear")
	}
	addition, err := c.flagText("append")
	if err != nil {
		return err
	}
	_, sess, err := c.sessionFromState(c.p.pos[0])
	if err != nil {
		return err
	}
	path, err := sessionPath(c.p.pos[0], "/note")
	if err != nil {
		return err
	}
	put, err := c.send("PUT", path, nil, map[string]any{"note": joinNote(sess.Note, addition)})
	if err != nil {
		return err
	}
	return c.emit(put, "")
}

func joinNote(existing *string, addition string) string {
	if existing == nil || strings.TrimSpace(*existing) == "" {
		return addition
	}
	if strings.HasSuffix(*existing, "\n\n") {
		return *existing + addition
	}
	if strings.HasSuffix(*existing, "\n") {
		return *existing + "\n" + addition
	}
	return *existing + "\n\n" + addition
}

func showTextField(c *call, name string) error {
	rep, sess, err := c.sessionFromState(c.p.pos[0])
	if err != nil {
		return err
	}
	if name == "note" {
		if sess.Note == nil {
			return c.emit(rep, "")
		}
		return c.emit(rep, *sess.Note)
	}
	if sess.Title == nil {
		return c.emit(rep, "")
	}
	return c.emit(rep, *sess.Title+"\n")
}

func runSessionToggle(tail, key string) func(*call) error {
	return func(c *call) error {
		if err := c.args(2, 2, "<id> on|off"); err != nil {
			return err
		}
		path, err := sessionPath(c.p.pos[0], tail)
		if err != nil {
			return err
		}
		on, err := onOff(c.p.pos[1])
		if err != nil {
			return err
		}
		rep, err := c.send("PUT", path, nil, map[string]any{key: on})
		if err != nil {
			return err
		}
		return c.emit(rep, "")
	}
}

func runSessionGroup(c *call) error {
	if err := c.args(2, -1, "<groupId|none> <id>"); err != nil {
		return err
	}
	gid, err := groupRef(c.p.pos[0], true)
	if err != nil {
		return err
	}
	ids, err := sessionIDs(c.p.pos[1:])
	if err != nil {
		return err
	}
	rep, err := c.send("PUT", "/api/sessions/group", nil, map[string]any{"ids": ids, "groupId": gid})
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func runSessionOrder(c *call) error {
	if err := c.args(0, -1, ""); err != nil {
		return err
	}
	ids, err := sessionIDs(c.p.pos)
	if err != nil {
		return err
	}
	if !c.p.has("pinned") {
		return usagef("missing flag -pinned")
	}
	pinned, err := number(c.p.str("pinned"), "-pinned")
	if err != nil {
		return err
	}
	body := map[string]any{"ids": ids, "pinnedCount": pinned}
	if c.p.has("group") {
		gid, gidErr := groupRef(c.p.str("group"), true)
		if gidErr != nil {
			return gidErr
		}
		body["groupId"] = gid
	}
	rep, err := c.send("PUT", "/api/sessions/order", nil, body)
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func runSessionPane(c *call) error {
	if err := c.args(1, 1, "<id>"); err != nil {
		return err
	}
	path, err := sessionPath(c.p.pos[0], "/pane")
	if err != nil {
		return err
	}
	rep, err := c.send("GET", path, nil, nil)
	if err != nil {
		return err
	}
	var pane struct {
		Text string `json:"text"`
	}
	if err := decode(rep, &pane); err != nil {
		return err
	}
	return c.emit(rep, pane.Text)
}

func runSessionDismiss(c *call) error {
	if err := c.args(1, 1, "<id>"); err != nil {
		return err
	}
	path, err := sessionPath(c.p.pos[0], "/effort-warning")
	if err != nil {
		return err
	}
	rep, err := c.send("DELETE", path, nil, nil)
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}
