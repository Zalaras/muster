// Command plugin-eval measures how well a real Claude model drives Muster through the
// plugin in internal/claudecode/plugin (kb:adr/process-plugin-evals-may-use-sonnet-and-opus).
//
//	bin/plugin-eval run [flags]        # every case against a throwaway daemon, then results.md
//	bin/plugin-eval guard <cfg> <args> # the musterd shim on the eval's PATH; never run by hand
//
// Developer-run only (make plugin-eval): each case is a fresh `claude -p` on the developer's
// subscription. Nothing here is reached by make check except the unit tests, which start
// neither claude nor a daemon.
package main

import (
	"fmt"
	"os"
)

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "usage: plugin-eval run [flags] | plugin-eval guard <config> <musterd args>")
		os.Exit(2)
	}
	switch os.Args[1] {
	case "run":
		os.Exit(runEval(os.Args[2:], os.Stdout, os.Stderr))
	case "guard":
		os.Exit(runGuard(os.Args[2:], os.Stderr))
	default:
		fmt.Fprintf(os.Stderr, "plugin-eval: unknown subcommand %q (want run or guard)\n", os.Args[1])
		os.Exit(2)
	}
}
