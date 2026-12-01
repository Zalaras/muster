package cli

import (
	"net/url"
	"path/filepath"
)

func readerPaths(rep *reply) ([]string, error) {
	var listing struct {
		Directory string `json:"directory"`
		Plan      *struct {
			Path   string `json:"path"`
			Exists bool   `json:"exists"`
		} `json:"plan"`
		Files []struct {
			Path string `json:"path"`
		} `json:"files"`
		Scratch *struct {
			Dir   string `json:"dir"`
			Files []struct {
				Path string `json:"path"`
			} `json:"files"`
		} `json:"scratch"`
	}
	if err := decode(rep, &listing); err != nil {
		return nil, err
	}
	var paths []string
	seen := map[string]bool{}
	add := func(p string) {
		if !seen[p] {
			seen[p] = true
			paths = append(paths, p)
		}
	}
	if listing.Plan != nil && listing.Plan.Exists {
		add(listing.Plan.Path)
	}
	for _, f := range listing.Files {
		add(filepath.Join(listing.Directory, filepath.FromSlash(f.Path)))
	}
	if listing.Scratch != nil {
		for _, f := range listing.Scratch.Files {
			add(filepath.Join(listing.Scratch.Dir, filepath.FromSlash(f.Path)))
		}
	}
	return paths, nil
}

var docsCommands = []*command{
	{
		path:    []string{"docs", "list"},
		use:     "<id>",
		summary: "list a session's readable markdown files as absolute paths: its plan, its directory's files, its scratchpad",
		routes:  []string{"GET /api/sessions/{id}/reader"},
		run:     runDocsList,
	},
	{
		path:    []string{"docs", "read"},
		use:     "<id> <path>",
		summary: "print one markdown file from a session's docs listing, as the daemon serves it",
		routes:  []string{"GET /api/sessions/{id}/reader/file"},
		run:     runDocsRead,
	},
}

func runDocsList(c *call) error {
	if err := c.args(1, 1, "<id>"); err != nil {
		return err
	}
	path, err := sessionPath(c.p.pos[0], "/reader")
	if err != nil {
		return err
	}
	rep, err := c.send("GET", path, nil, nil)
	if err != nil {
		return err
	}
	paths, err := readerPaths(rep)
	if err != nil {
		return err
	}
	var out string
	for _, p := range paths {
		out += line(field(p))
	}
	return c.emit(rep, out)
}

func runDocsRead(c *call) error {
	if err := c.args(2, 2, "<id> <path>"); err != nil {
		return err
	}
	path, err := sessionPath(c.p.pos[0], "/reader/file")
	if err != nil {
		return err
	}
	rep, err := c.send("GET", path, url.Values{"path": {c.p.pos[1]}}, nil)
	if err != nil {
		return err
	}
	return c.emit(rep, string(rep.body))
}
