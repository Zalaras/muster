package main

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"slices"
	"strings"
	"syscall"
)

// guardConfig is what the musterd shim on an eval run's PATH is started with: every call a
// model makes is logged and sent to the throwaway daemon, never the developer's own.
type guardConfig struct {
	Real    string `json:"real"`
	DataDir string `json:"dataDir"`
	Log     string `json:"log"`
}

type guardCall struct {
	Args    []string `json:"args"`
	Refused string   `json:"refused,omitempty"`
}

var refusedCommands = map[string]string{
	"update apply": "an eval never installs a release",
	"issue file":   "an eval never files an issue",
	"prefs set":    "an eval never changes preferences",
}

var passThroughFlags = []string{"-h", "-help", "--help", "-version", "--version"}

// route turns a shimmed musterd call into the argv the real binary gets, or names why it is
// refused. A call with no command word would start a daemon on the developer's data dir.
func route(args []string, dataDir string) (argv []string, refused string) {
	if len(args) == 0 || strings.HasPrefix(args[0], "-") {
		if len(args) == 1 && slices.Contains(passThroughFlags, args[0]) {
			return args, ""
		}
		return nil, "an eval never starts a daemon"
	}
	if args[0] == "help" {
		return args, ""
	}
	if len(args) >= 2 {
		if why, ok := refusedCommands[args[0]+" "+args[1]]; ok {
			return nil, why
		}
	}
	// The CLI takes the last -data-dir, and reads nothing after "--" as a flag.
	flag := []string{"-data-dir", dataDir}
	if i := slices.Index(args, "--"); i >= 0 {
		return slices.Concat(args[:i], flag, args[i:]), ""
	}
	return slices.Concat(args, flag), ""
}

func runGuard(args []string, stderr io.Writer) int {
	if len(args) < 1 {
		fmt.Fprintln(stderr, "plugin-eval guard: missing config path")
		return 2
	}
	raw, err := os.ReadFile(args[0])
	if err != nil {
		fmt.Fprintln(stderr, "plugin-eval guard:", err)
		return 2
	}
	var cfg guardConfig
	if json.Unmarshal(raw, &cfg) != nil || cfg.Real == "" || cfg.DataDir == "" {
		fmt.Fprintln(stderr, "plugin-eval guard: unusable config", args[0])
		return 2
	}
	call := args[1:]
	argv, refused := route(call, cfg.DataDir)
	if err = appendGuardLog(cfg.Log, guardCall{Args: call, Refused: refused}); err != nil {
		fmt.Fprintln(stderr, "plugin-eval guard:", err)
		return 2
	}
	if refused != "" {
		fmt.Fprintf(stderr, "musterd: refused by the plugin-eval guard: %s\n", refused)
		return 1
	}
	err = syscall.Exec(cfg.Real, append([]string{"musterd"}, argv...), os.Environ())
	fmt.Fprintln(stderr, "plugin-eval guard:", err)
	return 2
}

func appendGuardLog(path string, c guardCall) error {
	line, err := json.Marshal(c)
	if err != nil {
		return err
	}
	f, err := os.OpenFile(path, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	if _, err := f.Write(append(line, '\n')); err != nil {
		_ = f.Close()
		return err
	}
	return f.Close()
}

func readGuardLog(path string) ([]guardCall, error) {
	raw, err := os.ReadFile(path)
	if os.IsNotExist(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var calls []guardCall
	for line := range strings.SplitSeq(strings.TrimSpace(string(raw)), "\n") {
		if line == "" {
			continue
		}
		var c guardCall
		if err := json.Unmarshal([]byte(line), &c); err != nil {
			return nil, fmt.Errorf("guard log %s: %w", path, err)
		}
		calls = append(calls, c)
	}
	return calls, nil
}

// called reports whether any logged call starts with these words.
func called(calls []guardCall, words ...string) bool {
	for _, c := range calls {
		if len(c.Args) >= len(words) && slices.Equal(c.Args[:len(words)], words) {
			return true
		}
	}
	return false
}
