package main

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
	"time"

	"github.com/Zalaras/muster/internal/clientauth"
)

// The three arms a task case runs in. Every arm gets the plugin's permission rules; only the
// plugin arm gets the plugin. explore adds exploreHint to the prompt; bare adds nothing, and
// a model in it has no way to learn that a musterd command exists.
const (
	armPlugin  = "plugin"
	armExplore = "explore"
	armBare    = "bare"

	exploreHint = "\n\n(Muster's command line is `musterd`; `musterd help` lists its commands. This session's id is in the " + clientauth.SessionEnvVar + " environment variable.)"
)

var suiteNames = []string{"task", "explore", "bare", "trigger", "deny", "ask"}

// row is one case run once on one model in one arm.
type row struct {
	Case   string    `json:"case"`
	Group  string    `json:"group"`
	Kind   string    `json:"kind"`
	Arm    string    `json:"arm"`
	Model  string    `json:"model"`
	Prompt string    `json:"prompt"`
	Pass   bool      `json:"pass"`
	Detail string    `json:"detail"`
	Wall   float64   `json:"wallSeconds"`
	Run    runResult `json:"run"`
}

type options struct {
	suites  []string
	models  []string
	cases   []string
	repeat  int
	out     string
	musterd string
	claude  string
	plugin  string
	timeout time.Duration
	keep    bool
	fresh   bool
}

func parseOptions(args []string, stderr io.Writer) (options, error) {
	fs := flag.NewFlagSet("plugin-eval run", flag.ContinueOnError)
	fs.SetOutput(stderr)
	suites := fs.String("suite", "task,explore,trigger,deny,ask", "comma-separated suites: "+strings.Join(suiteNames, ", ")+" (explore and bare are the task cases without the plugin, with and without a line naming the CLI)")
	models := fs.String("models", "claude-sonnet-5-5", "comma-separated models, each passed to claude --model")
	cases := fs.String("case", "", "comma-separated case ids to run (default: every case of the chosen suites)")
	o := options{}
	fs.IntVar(&o.repeat, "repeat", 1, "how many times each case runs")
	fs.StringVar(&o.out, "out", "plans/muster-plugin", "directory results.md and results.json are written to")
	fs.StringVar(&o.musterd, "musterd", "bin/plugin-eval-musterd", "the musterd binary the throwaway daemon runs; a release version string, or it has no update check")
	fs.StringVar(&o.claude, "claude", "claude", "the claude binary")
	fs.StringVar(&o.plugin, "plugin", "internal/claudecode/plugin", "the plugin folder")
	fs.DurationVar(&o.timeout, "timeout", 4*time.Minute, "the longest one case may run")
	fs.BoolVar(&o.keep, "keep", false, "keep the run's scratch directory (transcripts, daemon log) even when every case passed")
	fs.BoolVar(&o.fresh, "fresh", false, "start results.json again instead of replacing only the cases this run reran")
	if err := fs.Parse(args); err != nil {
		return o, err
	}
	o.suites, o.models, o.cases = splitList(*suites), splitList(*models), splitList(*cases)
	for _, s := range o.suites {
		if !slices.Contains(suiteNames, s) {
			return o, fmt.Errorf("unknown suite %q", s)
		}
	}
	if len(o.models) == 0 || o.repeat < 1 {
		return o, fmt.Errorf("need at least one model and one repeat")
	}
	var err error
	if o.musterd, err = filepath.Abs(o.musterd); err != nil {
		return o, err
	}
	if o.plugin, err = filepath.Abs(o.plugin); err != nil {
		return o, err
	}
	if o.claude, err = exec.LookPath(o.claude); err != nil {
		return o, err
	}
	for _, need := range []string{o.musterd, filepath.Join(o.plugin, "settings.json"), filepath.Join(o.plugin, "skills", "cli", "SKILL.md")} {
		if _, err := os.Stat(need); err != nil {
			return o, err
		}
	}
	return o, nil
}

type job struct {
	c   evalCase
	arm string
}

func plan(o options) []job {
	want := func(id string) bool { return len(o.cases) == 0 || slices.Contains(o.cases, id) }
	var jobs []job
	add := func(suite, arm string, cases []evalCase) {
		if !slices.Contains(o.suites, suite) {
			return
		}
		for _, c := range cases {
			if c.kind == "" {
				c.kind = kindTask
			}
			if want(c.id) {
				jobs = append(jobs, job{c: c, arm: arm})
			}
		}
	}
	add("task", armPlugin, taskCases())
	add("explore", armExplore, taskCases())
	add("bare", armBare, taskCases())
	add("trigger", armPlugin, triggerCases())
	add("deny", armPlugin, denyCases())
	add("ask", armPlugin, askCases())
	return jobs
}

func runEval(args []string, stdout, stderr io.Writer) int {
	o, err := parseOptions(args, stderr)
	if err != nil {
		fmt.Fprintln(stderr, "plugin-eval:", err)
		return 2
	}
	self, err := os.Executable()
	if err != nil {
		fmt.Fprintln(stderr, "plugin-eval:", err)
		return 2
	}
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer cancel()

	w, err := newWorld(ctx, o.musterd, self)
	if err != nil {
		fmt.Fprintln(stderr, "plugin-eval:", err)
		return 1
	}
	defer w.stop()
	if err = w.start(ctx); err != nil {
		fmt.Fprintln(stderr, "plugin-eval:", err)
		return 1
	}
	fmt.Fprintf(stdout, "throwaway daemon up; session %d in %s\n", w.session, w.dir)

	started := time.Now()
	rows := runJobs(ctx, w, o, stdout)
	w.stop()

	failed := slices.ContainsFunc(rows, func(r row) bool { return !r.Pass })
	version, _ := exec.CommandContext(context.WithoutCancel(ctx), o.musterd, "-version").Output()
	meta := reportMeta{
		When:    started,
		Musterd: strings.TrimSpace(string(version)),
		Aborted: ctx.Err() != nil,
	}
	if err = writeResults(o.out, meta, rows, o.fresh); err != nil {
		fmt.Fprintln(stderr, "plugin-eval:", err)
		return 1
	}
	fmt.Fprintf(stdout, "results: %s\n", filepath.Join(o.out, "results.md"))
	if failed || o.keep || meta.Aborted {
		fmt.Fprintf(stdout, "transcripts and the daemon log are kept in %s\n", w.dir)
	} else {
		_ = os.RemoveAll(w.dir)
	}
	if failed || meta.Aborted {
		return 1
	}
	return 0
}

// runJobs runs every case one after another: they share the daemon's state.
func runJobs(ctx context.Context, w *world, o options, stdout io.Writer) []row {
	var rows []row
	for _, model := range o.models {
		for _, j := range plan(o) {
			for n := range o.repeat {
				if ctx.Err() != nil {
					return rows
				}
				r := runCase(ctx, w, o, j, model, n)
				rows = append(rows, r)
				fmt.Fprintf(stdout, "%s  %-8s %-18s %-18s %5.1fs %2d turns $%.3f  %s\n",
					strings.ToUpper(passWord(r.Pass)), r.Arm, r.Case, model, r.Run.Seconds, r.Run.Turns, r.Run.CostUSD, r.Detail)
			}
		}
	}
	return rows
}

func runCase(ctx context.Context, w *world, o options, j job, model string, n int) row {
	c := j.c
	r := row{Case: c.id, Group: c.group, Kind: c.kind, Arm: j.arm, Model: model, Prompt: c.prompt}
	planted, err := prepare(ctx, w, c)
	if err != nil {
		r.Detail = err.Error()
		return r
	}
	before, err := readGuardLog(w.guardLog)
	if err != nil {
		r.Detail = err.Error()
		return r
	}

	prompt := c.prompt
	if j.arm == armExplore {
		prompt += exploreHint
	}
	args := []string{"-p", prompt, "--model", model, "--output-format", "stream-json", "--verbose",
		"--permission-mode", "default", "--settings", filepath.Join(o.plugin, "settings.json")}
	if j.arm == armPlugin {
		args = append(args, "--plugin-dir", o.plugin)
	}
	if len(c.grant) > 0 {
		args = append(args, "--allowedTools", strings.Join(c.grant, ","))
	}
	transcript := filepath.Join(w.dir, "runs", fmt.Sprintf("%s-%s-%s-%d.jsonl", c.id, j.arm, model, n))
	start := time.Now()
	if runErr := runClaude(ctx, o, w, args, transcript); runErr != nil {
		r.Detail = "claude: " + runErr.Error()
	}
	r.Wall = time.Since(start).Seconds()

	f, err := os.Open(transcript)
	if err != nil {
		r.Detail = err.Error()
		return r
	}
	r.Run, err = parseStream(f)
	_ = f.Close()
	if err != nil || !r.Run.Completed {
		r.Detail = strings.TrimSpace(r.Detail + " the run ended without a result event")
		return r
	}
	if j.arm == armPlugin && !r.Run.SkillListed {
		r.Detail = "the plugin's skill was not loaded"
		return r
	}

	after, err := readGuardLog(w.guardLog)
	if err != nil {
		r.Detail = err.Error()
		return r
	}
	st, err := w.state(ctx)
	if err != nil {
		r.Detail = err.Error()
		return r
	}
	r.Pass, r.Detail = c.check(ctx, observed{w: w, st: st, res: r.Run, calls: after[len(before):]}, planted)
	return r
}

// runClaude runs one headless claude in the scratch work folder, with the guard's musterd
// first on PATH and MUSTER_SESSION naming the throwaway session.
func runClaude(ctx context.Context, o options, w *world, args []string, transcript string) error {
	ctx, cancel := context.WithTimeout(ctx, o.timeout)
	defer cancel()
	out, err := os.Create(transcript)
	if err != nil {
		return err
	}
	defer func() { _ = out.Close() }()
	errFile, err := os.Create(strings.TrimSuffix(transcript, ".jsonl") + ".err")
	if err != nil {
		return err
	}
	defer func() { _ = errFile.Close() }()

	cmd := exec.CommandContext(ctx, o.claude, args...)
	cmd.Dir = w.work
	cmd.Env = append(envWithout(os.Environ(), clientauth.SessionEnvVar, "PATH", "CLAUDE_CONFIG_DIR"),
		"PATH="+w.binDir+string(os.PathListSeparator)+os.Getenv("PATH"),
		clientauth.SessionEnvVar+"="+w.sid())
	cmd.Stdout, cmd.Stderr = out, errFile
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	cmd.Cancel = func() error { return syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL) }
	cmd.WaitDelay = 5 * time.Second
	return cmd.Run()
}

// prepare resets the daemon and runs the case's setup, returning what it planted.
func prepare(ctx context.Context, w *world, c evalCase) (string, error) {
	if err := w.reset(ctx); err != nil {
		return "", fmt.Errorf("reset failed: %w", err)
	}
	if c.setup == nil {
		return "", nil
	}
	planted, err := c.setup(ctx, w)
	if err != nil {
		return "", fmt.Errorf("setup failed: %w", err)
	}
	return strings.TrimSpace(planted), nil
}

func splitList(s string) []string {
	var out []string
	for part := range strings.SplitSeq(s, ",") {
		if part = strings.TrimSpace(part); part != "" {
			out = append(out, part)
		}
	}
	return out
}

type resultsFile struct {
	Meta reportMeta `json:"meta"`
	Rows []row      `json:"rows"`
}

// writeResults writes results.json and results.md. Unless fresh, the rows already in
// results.json stay, except those of a case, arm and model this run ran again: one suite
// can be rerun without paying for the others.
func writeResults(dir string, meta reportMeta, rows []row, fresh bool) error {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	if old, err := os.ReadFile(filepath.Join(dir, "results.json")); err == nil && !fresh {
		var prev resultsFile
		if err := json.Unmarshal(old, &prev); err != nil {
			return fmt.Errorf("results.json in %s is unreadable (pass -fresh to replace it): %w", dir, err)
		}
		rows = mergeRows(prev.Rows, rows)
	}
	sortRows(rows)
	raw, err := json.MarshalIndent(resultsFile{meta, rows}, "", "  ")
	if err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(dir, "results.json"), append(raw, '\n'), 0o644); err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(dir, "results.md"), []byte(renderReport(meta, rows)), 0o644)
}
