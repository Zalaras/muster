package cli

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/Zalaras/muster/internal/claudecode"
	"github.com/Zalaras/muster/internal/clientauth"
)

type Streams struct {
	In  io.Reader
	Out io.Writer
	Err io.Writer

	Version string
}

type call struct {
	ctx context.Context
	io  Streams
	p   *parsed
	d   *daemon
}

func (c *call) args(least, most int, what string) error {
	n := len(c.p.pos)
	switch {
	case n < least:
		return usagef("missing argument: %s", what)
	case most >= 0 && n > most:
		return usagef("unexpected argument %q", c.p.pos[most])
	}
	return nil
}

func (c *call) daemon() (*daemon, error) {
	if c.d != nil {
		return c.d, nil
	}
	dir := c.p.str("data-dir")
	if dir == "" {
		dir = os.Getenv(clientauth.DataDirEnvVar)
	}
	if dir == "" {
		dir = DefaultDataDir()
	}
	d, err := locate(dir)
	if err != nil {
		return nil, err
	}
	c.d = d
	return d, nil
}

func (c *call) send(method, path string, query url.Values, body any) (*reply, error) {
	var raw []byte
	switch b := body.(type) {
	case nil:
	case []byte:
		raw = b
	default:
		enc, err := json.Marshal(b)
		if err != nil {
			return nil, usagef("cannot shape the request body: %w", err)
		}
		raw = enc
	}
	d, err := c.daemon()
	if err != nil {
		return nil, err
	}
	return d.do(c.ctx, method, path, query, raw)
}

func (c *call) emit(rep *reply, human string) error {
	if c.p.flag("json") {
		_, err := c.io.Out.Write(rep.body)
		return err
	}
	if human == "" {
		return nil
	}
	_, err := io.WriteString(c.io.Out, human)
	return err
}

func decode(rep *reply, into any) error {
	if err := json.Unmarshal(rep.body, into); err != nil {
		return versionHint(rep.status)
	}
	return nil
}

func (c *call) emitFailing(rep *reply) error {
	if _, err := c.io.Out.Write(rep.body); err != nil {
		return err
	}
	if hasFailures(rep.body) {
		return &exitError{code: ExitRefused}
	}
	return nil
}

func hasFailures(body []byte) bool {
	var out struct {
		Failed   []json.RawMessage `json:"failed"`
		Sessions struct {
			Failed []json.RawMessage `json:"failed"`
		} `json:"sessions"`
	}
	if json.Unmarshal(body, &out) != nil {
		return false
	}
	return len(out.Failed) > 0 || len(out.Sessions.Failed) > 0
}

func number(s, what string) (int, error) {
	for _, r := range s {
		if r < '0' || r > '9' {
			return 0, usagef("%s must be a number, got %q", what, s)
		}
	}
	n, err := strconv.Atoi(s)
	if err != nil {
		return 0, usagef("%s must be a number, got %q", what, s)
	}
	return n, nil
}

func parseList(list []string, parse func(string) (int, error)) ([]int, error) {
	out := make([]int, 0, len(list))
	for _, s := range list {
		n, err := parse(s)
		if err != nil {
			return nil, err
		}
		out = append(out, n)
	}
	return out, nil
}

func numbers(list []string, what string) ([]int, error) {
	return parseList(list, func(s string) (int, error) { return number(s, what) })
}

func onOff(s string) (bool, error) {
	switch s {
	case "on":
		return true, nil
	case "off":
		return false, nil
	}
	return false, usagef("expected on or off, got %q", s)
}

func groupRef(s string, allowNone bool) (any, error) {
	if allowNone && s == "none" {
		return nil, nil
	}
	return number(s, "group id")
}

const thisSession = "this"

func sessionID(arg string) (int, error) {
	if arg != thisSession {
		return number(arg, "session id")
	}
	env := os.Getenv(claudecode.MusterSessionEnvVar)
	if env == "" {
		return 0, usagef("%q needs a Muster session, but this command is not running inside one (%s is not set)", thisSession, claudecode.MusterSessionEnvVar)
	}
	return number(env, claudecode.MusterSessionEnvVar)
}

func sessionIDs(list []string) ([]int, error) {
	return parseList(list, sessionID)
}

func sessionPath(id, tail string) (string, error) {
	n, err := sessionID(id)
	if err != nil {
		return "", err
	}
	return "/api/sessions/" + strconv.Itoa(n) + tail, nil
}

func absDir(dir string) (string, error) {
	abs, err := filepath.Abs(dir)
	if err != nil {
		return "", usagef("cannot resolve directory %q: %w", dir, err)
	}
	return abs, nil
}

func (c *call) readSource(arg, fileFlag, what string) ([]byte, error) {
	switch {
	case c.p.has(fileFlag):
		b, err := os.ReadFile(c.p.str(fileFlag))
		if err != nil {
			return nil, usagef("cannot read -%s %s: %w", fileFlag, c.p.str(fileFlag), err)
		}
		return b, nil
	case arg == "-":
		b, err := io.ReadAll(c.io.In)
		if err != nil {
			return nil, usagef("cannot read %s from standard input: %w", what, err)
		}
		return b, nil
	}
	return []byte(arg), nil
}

func (c *call) textArg(index int, what string) (text []byte, given bool, err error) {
	switch {
	case c.p.has("file") && len(c.p.pos) > index:
		return nil, false, usagef("give the %s as an argument or with -file, not both", what)
	case c.p.has("file"):
		b, err := c.readSource("", "file", what)
		return b, true, err
	case len(c.p.pos) > index:
		b, err := c.readSource(c.p.pos[index], "file", what)
		return b, true, err
	}
	return nil, false, nil
}

func (c *call) flagText(name string) (string, error) {
	v := c.p.str(name)
	if v != "-" {
		return v, nil
	}
	b, err := io.ReadAll(c.io.In)
	if err != nil {
		return "", usagef("cannot read -%s from standard input: %w", name, err)
	}
	return string(b), nil
}

func field(s string) string {
	return strings.NewReplacer("\t", " ", "\r", " ", "\n", " ").Replace(s)
}

func optional(s *string) string {
	if s == nil {
		return ""
	}
	return field(*s)
}

func line(fields ...string) string {
	return strings.Join(fields, "\t") + "\n"
}

func idText(n int) string {
	return fmt.Sprintf("%d\n", n)
}
