package cli

import (
	"fmt"
	"strings"
)

const exitCodesText = "Exit codes: 0 success, 1 the daemon refused the request, 2 usage error, 3 the daemon cannot be reached.\n"

func runHelp(args []string, streams Streams) error {
	var text string
	switch {
	case len(args) == 0:
		text = overallHelp()
	default:
		cmd, rest := resolve(args)
		switch {
		case cmd != nil && len(rest) == 0:
			text = commandHelp(cmd)
		case len(args) == 1 && len(groupCommandsOf(args[0])) > 0:
			text = groupHelp(args[0])
		default:
			return usagef("no help for %q; run \"musterd help\"", strings.Join(args, " "))
		}
	}
	_, err := fmt.Fprint(streams.Out, text)
	return err
}

func overallHelp() string {
	var b strings.Builder
	b.WriteString("musterd manages Claude Code sessions running in tmux.\n\n")
	b.WriteString("Usage:\n")
	b.WriteString("  musterd [flags]                start the daemon (musterd -h lists its flags)\n")
	b.WriteString("  musterd <command> [arguments]  talk to a running daemon, print the answer and exit\n")
	b.WriteString("  musterd help [<command>]       this text, or one command's help\n\n")
	b.WriteString("Commands:\n")
	writeCommandList(&b, commands())
	b.WriteString("\nEvery command accepts -data-dir DIR, -json and -h.\n")
	b.WriteString(exitCodesText)
	return b.String()
}

func groupHelp(word string) string {
	var b strings.Builder
	fmt.Fprintf(&b, "musterd %s: %s\n\nCommands:\n", word, groupSummaries()[word])
	writeCommandList(&b, groupCommandsOf(word))
	fmt.Fprintf(&b, "\nmusterd help %s <command> shows one command's flags.\n", word)
	return b.String()
}

func writeCommandList(b *strings.Builder, cmds []*command) {
	width := 0
	for _, cmd := range cmds {
		width = max(width, len(cmd.name()+" "+cmd.use))
	}
	for _, cmd := range cmds {
		label := strings.TrimSpace(cmd.name() + " " + cmd.use)
		fmt.Fprintf(b, "  %-*s  %s\n", width, label, cmd.summary)
	}
}

func commandHelp(cmd *command) string {
	var b strings.Builder
	usage := strings.TrimSpace("musterd " + cmd.name() + " " + cmd.use)
	fmt.Fprintf(&b, "Usage: %s [flags]\n\n%s\n\nFlags:\n", usage, sentence(cmd.summary))
	flags := cmd.allFlags()
	width := 0
	for _, f := range flags {
		width = max(width, len(flagLabel(f)))
	}
	width = max(width, len("-h"))
	for _, f := range flags {
		fmt.Fprintf(&b, "  %-*s  %s\n", width, flagLabel(f), f.usage)
	}
	fmt.Fprintf(&b, "  %-*s  %s\n", width, "-h", "show this help")
	if subs := groupCommandsOf(cmd.name()); len(subs) > 0 {
		b.WriteString("\nSubcommands:\n")
		for _, sub := range subs {
			fmt.Fprintf(&b, "  %s  %s\n", strings.TrimSpace(sub.name()+" "+sub.use), sub.summary)
		}
	}
	if cmd.details != "" {
		b.WriteString("\n" + cmd.details)
	}
	b.WriteString("\n" + exitCodesText)
	return b.String()
}

func flagLabel(f flagDef) string {
	if f.kind == kindBool {
		return "-" + f.name
	}
	return "-" + f.name + " " + f.arg
}

func sentence(s string) string {
	if s == "" {
		return s
	}
	out := strings.ToUpper(s[:1]) + s[1:]
	if !strings.HasSuffix(out, ".") {
		out += "."
	}
	return out
}
