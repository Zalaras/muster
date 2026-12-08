package cli

import (
	"context"
	"slices"
	"strings"
)

type command struct {
	path    []string
	use     string
	summary string
	flags   []flagDef
	routes  []string
	run     func(*call) error
	details string
}

func (cmd *command) name() string { return strings.Join(cmd.path, " ") }

func (cmd *command) allFlags() []flagDef {
	return append(slices.Clone(cmd.flags), commonFlags...)
}

func commands() []*command {
	return slices.Concat(
		sessionCommands, groupCommands, terminalCommands, miscCommands,
		docsCommands, diffCommands, updateCommands, issueCommands,
	)
}

func groupSummaries() map[string]string {
	return map[string]string{
		"session":  "launch, end, resume and organise sessions",
		"group":    "rail groups",
		"terminal": "a session's plain-shell terminals",
		"docs":     "a session's markdown files",
		"diff":     "a session's diff, comments and review ticks",
		"update":   "check for and apply musterd updates",
		"issue":    "file a GitHub issue from a snapshot of Muster's state",
		"usage":    "account usage",
		"prefs":    "dashboard preferences",
	}
}

func IsCommandWord(arg string) bool {
	return arg != "" && !strings.HasPrefix(arg, "-")
}

func Run(ctx context.Context, args []string, streams Streams) int {
	return exitCodeFor(dispatch(ctx, args, streams), streams.Err)
}

func dispatch(ctx context.Context, args []string, streams Streams) error {
	if len(args) == 0 {
		return usagef("no command given; run \"musterd help\"")
	}
	if args[0] == "help" {
		return runHelp(args[1:], streams)
	}
	cmd, rest := resolve(args)
	if cmd == nil {
		return unknownCommand(args, streams)
	}
	p, err := parseArgs(rest, cmd.allFlags())
	if err != nil {
		return err
	}
	if p.help {
		_, err := streams.Out.Write([]byte(commandHelp(cmd)))
		return err
	}
	return cmd.run(&call{ctx: ctx, io: streams, p: p})
}

func resolve(args []string) (*command, []string) {
	all := commands()
	if len(args) >= 2 {
		for _, cmd := range all {
			if len(cmd.path) == 2 && cmd.path[0] == args[0] && cmd.path[1] == args[1] {
				return cmd, args[2:]
			}
		}
	}
	for _, cmd := range all {
		if len(cmd.path) == 1 && cmd.path[0] == args[0] {
			return cmd, args[1:]
		}
	}
	return nil, nil
}

func unknownCommand(args []string, streams Streams) error {
	if len(groupCommandsOf(args[0])) == 0 {
		return usagef("unknown command %q; run \"musterd help\"", args[0])
	}
	if len(args) == 1 || strings.HasPrefix(args[1], "-") {
		_, err := streams.Out.Write([]byte(groupHelp(args[0])))
		return err
	}
	return usagef("unknown command \"%s %s\"; run \"musterd help %s\"", args[0], args[1], args[0])
}

func groupCommandsOf(word string) []*command {
	var out []*command
	for _, cmd := range commands() {
		if len(cmd.path) == 2 && cmd.path[0] == word {
			out = append(out, cmd)
		}
	}
	return out
}
