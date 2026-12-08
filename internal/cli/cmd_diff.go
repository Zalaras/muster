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
		routes:  []string{"PUT /api/sessions/{id}/diff/comments/{commentId}"},
		run:     runDiffComment,
		details: diffCommentDetails,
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
		routes:  []string{"POST /api/sessions/{id}/diff/ticks"},
		run:     runDiffTick,
		details: diffTickDetails,
	},
}

const diffCommentDetails = `The comment JSON (every key required; <commentId> is 1-64 of A-Z a-z 0-9 _ -):
  path      string   the file's path as the diff lists it
  start     object   {"side": "new" or "old", "line": integer >= 1}; new for an added or context line, old for a removed one
  end       object   the same shape; equal to start for a single line
  quote     string[] 1-500 entries: the text of every displayed row of the range, top to bottom
  body      string   the comment, not blank
  resolved  boolean

Example:
  musterd diff comment 12 c-fix1 '{"path":"web/src/game/engine.ts","start":{"side":"new","line":93},"end":{"side":"new","line":96},"quote":["  let lastPraise","","  function pickPraise","    return PRAISE"],"body":"Should this fall back to the previous word?","resolved":false}'
`

const diffTickDetails = `A tick key marks one change of the diff as reviewed. The dashboard mints the keys from the
change's content, so a key is opaque text of 1-256 characters: copy keys from the ticks list of
"musterd diff review <id>" rather than making them up. Adding a key already ticked, or removing one
that is not, changes nothing.

Example:
  musterd diff tick 12 -add k1:9e1f -remove k1:03ab
`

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
