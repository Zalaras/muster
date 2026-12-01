package cli

var issueCommands = []*command{
	{
		path:    []string{"issue", "capture"},
		summary: "snapshot Muster's state for an issue; prints the capture id on the first line, then the snapshot as markdown",
		flags: []flagDef{
			{name: "session", kind: kindString, arg: "ID", usage: "snapshot this session as well (default: the dashboard only)"},
		},
		routes: []string{"POST /api/issue/captures"},
		run:    runIssueCapture,
	},
	{
		path:    []string{"issue", "file"},
		use:     "<captureId>",
		summary: "file a held capture as a GitHub issue; prints the issue's URL",
		flags: []flagDef{
			{name: "title", kind: kindString, arg: "TITLE", usage: "the issue title (required)"},
			{name: "note", kind: kindString, arg: "NOTE", usage: "what happened; - reads it from standard input"},
			{name: "note-file", kind: kindString, arg: "PATH", usage: "read the note from this file"},
		},
		routes: []string{"POST /api/issues"},
		run:    runIssueFile,
	},
}

func runIssueCapture(c *call) error {
	if err := c.args(0, 0, ""); err != nil {
		return err
	}
	var body any
	if c.p.has("session") {
		id, err := number(c.p.str("session"), "-session")
		if err != nil {
			return err
		}
		body = map[string]any{"sessionId": id}
	}
	rep, err := c.send("POST", "/api/issue/captures", nil, body)
	if err != nil {
		return err
	}
	var capture struct {
		ID       string `json:"captureId"`
		Snapshot string `json:"snapshotMarkdown"`
	}
	if err := decode(rep, &capture); err != nil {
		return err
	}
	return c.emit(rep, capture.ID+"\n"+capture.Snapshot)
}

func runIssueFile(c *call) error {
	if err := c.args(1, 1, "<captureId>"); err != nil {
		return err
	}
	if !c.p.has("title") {
		return usagef("missing flag -title")
	}
	title, err := c.flagText("title")
	if err != nil {
		return err
	}
	body := map[string]any{"captureId": c.p.pos[0], "title": title}
	note, given, err := c.noteText()
	if err != nil {
		return err
	}
	if given {
		body["note"] = note
	}
	rep, err := c.send("POST", "/api/issues", nil, body)
	if err != nil {
		return err
	}
	var filed struct {
		URL string `json:"url"`
	}
	if err := decode(rep, &filed); err != nil {
		return err
	}
	return c.emit(rep, filed.URL+"\n")
}

func (c *call) noteText() (string, bool, error) {
	switch {
	case c.p.has("note") && c.p.has("note-file"):
		return "", false, usagef("give the note with -note or -note-file, not both")
	case c.p.has("note-file"):
		b, err := c.readSource("", "note-file", "note")
		return string(b), true, err
	case c.p.has("note"):
		note, err := c.flagText("note")
		return note, true, err
	}
	return "", false, nil
}
