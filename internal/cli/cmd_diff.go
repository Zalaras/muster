package cli

import (
	"net/url"
)

var diffCommands = []*command{
	{
		path:    []string{"diff", "summary"},
		use:     "<id>",
		summary: "print the counts and fingerprints of a session's diff scopes, as JSON",
		routes:  []string{"GET /api/sessions/{id}/diff/summary"},
		run:     runDiffGet("/diff/summary"),
	},
	{
		path:    []string{"diff", "show"},
		use:     "<id>",
		summary: "print one scope of a session's diff as the daemon's JSON",
		flags: []flagDef{
			{name: "scope", kind: kindString, arg: "uncommitted|branch", usage: "which diff to read (default: uncommitted)"},
		},
		routes: []string{"GET /api/sessions/{id}/diff"},
		run:    runDiffGet("/diff"),
	},
	{
		path:    []string{"diff", "review"},
		use:     "<id>",
		summary: "print a session's diff comments and review ticks, as JSON",
		routes:  []string{"GET /api/sessions/{id}/diff/review"},
		run:     runDiffGet("/diff/review"),
	},
	{
		path:    []string{"diff", "comment"},
		use:     "<id> <commentId> [<json>]",
		summary: "create or replace a diff comment from the JSON the daemon documents, given as the argument, with -file, or on standard input when the argument is -",
		flags: []flagDef{
			{name: "file", kind: kindString, arg: "PATH", usage: "read the comment JSON from this file"},
		},
		routes: []string{"PUT /api/sessions/{id}/diff/comments/{commentId}"},
		run:    runDiffComment,
	},
	{
		path:    []string{"diff", "uncomment"},
		use:     "<id> <commentId>",
		summary: "delete a diff comment",
		routes:  []string{"DELETE /api/sessions/{id}/diff/comments/{commentId}"},
		run:     runDiffUncomment,
	},
	{
		path:    []string{"diff", "tick"},
		use:     "<id>",
		summary: "add and remove review tick keys",
		flags: []flagDef{
			{name: "add", kind: kindList, arg: "KEY", usage: "a tick key to add; repeatable"},
			{name: "remove", kind: kindList, arg: "KEY", usage: "a tick key to remove; repeatable"},
		},
		routes: []string{"POST /api/sessions/{id}/diff/ticks"},
		run:    runDiffTick,
	},
}

func runDiffGet(tail string) func(*call) error {
	return func(c *call) error {
		if err := c.args(1, 1, "<id>"); err != nil {
			return err
		}
		path, err := sessionPath(c.p.pos[0], tail)
		if err != nil {
			return err
		}
		var query url.Values
		if c.p.has("scope") {
			query = url.Values{"scope": {c.p.str("scope")}}
		}
		rep, err := c.send("GET", path, query, nil)
		if err != nil {
			return err
		}
		return c.emit(rep, string(rep.body))
	}
}

func runDiffComment(c *call) error {
	if err := c.args(2, 3, "<id> <commentId>"); err != nil {
		return err
	}
	body, given, err := c.textArg(2, "comment JSON")
	if err != nil {
		return err
	}
	if !given {
		return usagef("missing argument: <json>")
	}
	path, err := sessionPath(c.p.pos[0], "/diff/comments/"+url.PathEscape(c.p.pos[1]))
	if err != nil {
		return err
	}
	rep, err := c.send("PUT", path, nil, body)
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func runDiffUncomment(c *call) error {
	if err := c.args(2, 2, "<id> <commentId>"); err != nil {
		return err
	}
	path, err := sessionPath(c.p.pos[0], "/diff/comments/"+url.PathEscape(c.p.pos[1]))
	if err != nil {
		return err
	}
	rep, err := c.send("DELETE", path, nil, nil)
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func runDiffTick(c *call) error {
	if err := c.args(1, 1, "<id>"); err != nil {
		return err
	}
	path, err := sessionPath(c.p.pos[0], "/diff/ticks")
	if err != nil {
		return err
	}
	body := map[string]any{"add": nonNil(c.p.list("add")), "remove": nonNil(c.p.list("remove"))}
	rep, err := c.send("POST", path, nil, body)
	if err != nil {
		return err
	}
	return c.emit(rep, "")
}

func nonNil(list []string) []string {
	if list == nil {
		return []string{}
	}
	return list
}
