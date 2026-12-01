package cli

import "strings"

type flagKind int

const (
	kindString flagKind = iota
	kindBool
	kindList
)

type flagDef struct {
	name  string
	kind  flagKind
	arg   string
	usage string
}

var commonFlags = []flagDef{
	{name: "data-dir", kind: kindString, arg: "DIR", usage: "the daemon's data directory, where tokens.json is read from (default: the daemon's own default)"},
	{name: "json", kind: kindBool, usage: "print the daemon's response body unchanged instead of the formatted output"},
}

type parsed struct {
	pos  []string
	vals map[string][]string
	help bool
}

func (p *parsed) has(name string) bool {
	_, ok := p.vals[name]
	return ok
}

func (p *parsed) str(name string) string {
	v := p.vals[name]
	if len(v) == 0 {
		return ""
	}
	return v[len(v)-1]
}

func (p *parsed) list(name string) []string {
	return p.vals[name]
}

func (p *parsed) flag(name string) bool {
	return p.has(name) && p.str(name) != "false"
}

func findFlag(defs []flagDef, name string) (flagDef, bool) {
	for _, d := range defs {
		if d.name == name {
			return d, true
		}
	}
	return flagDef{}, false
}

func parseArgs(args []string, defs []flagDef) (*parsed, error) {
	p := &parsed{vals: map[string][]string{}}
	for i := 0; i < len(args); i++ {
		tok := args[i]
		if tok == "--" {
			p.pos = append(p.pos, args[i+1:]...)
			break
		}
		if tok == "-h" || tok == "-help" || tok == "--help" {
			p.help = true
			continue
		}
		name, inline, hasInline := splitFlag(tok)
		def, known := findFlag(defs, name)
		if !known {
			p.pos = append(p.pos, tok)
			continue
		}
		switch {
		case def.kind == kindBool && hasInline:
			p.vals[name] = append(p.vals[name], inline)
		case def.kind == kindBool:
			p.vals[name] = append(p.vals[name], "true")
		case hasInline:
			p.vals[name] = append(p.vals[name], inline)
		case i+1 < len(args):
			i++
			p.vals[name] = append(p.vals[name], args[i])
		default:
			return nil, usagef("flag -%s needs a value", name)
		}
	}
	return p, nil
}

func splitFlag(tok string) (name, value string, hasValue bool) {
	if len(tok) < 2 || tok[0] != '-' {
		return "", "", false
	}
	body := strings.TrimPrefix(strings.TrimPrefix(tok, "-"), "-")
	name, value, hasValue = strings.Cut(body, "=")
	return name, value, hasValue
}
