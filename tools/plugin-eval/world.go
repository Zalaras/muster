package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"

	"github.com/Zalaras/muster/internal/claudecode/claudecodetest"
	"github.com/Zalaras/muster/internal/clientauth"
)

const (
	throwawayTitle  = "plugin-eval (throwaway)"
	otherTitle      = "plugin-eval other (throwaway)"
	fakeLatestTag   = "v99.1.0"
	fakeSevenDayPct = 61
	diffAddedLines  = 13
)

// The stub never reaches a model; the name only has to pass the launch form.
var stubModel = claudecodetest.TestModel.ID

const stubClaude = `#!/bin/sh
if [ "$1" = "--version" ]; then echo "2.1.337 (Claude Code)"; exit 0; fi
if [ "$1" = "--bare" ]; then
  echo "Error: Input must be provided either through stdin or as a prompt argument when using --print" >&2
  exit 1
fi
echo "PLUGIN-EVAL-STUB"
while true; do sleep 3600; done
`

// world is one eval run's throwaway daemon and everything around it: its own data dir,
// port and tmux socket, a stub claude for the sessions it launches, and local servers in
// place of the usage, releases and GitHub hosts. The developer's daemon is never involved.
type world struct {
	dir      string
	dataDir  string
	target   string
	work     string
	binDir   string
	guardLog string
	musterd  string
	docName  string
	session  int
	// other is a second session the harness reports idle: unread sticks only to an idle
	// session, and a session is never idle while its own Claude is running a command.
	other    int
	otherDir string

	daemon  *exec.Cmd
	servers []*httptest.Server
}

type daemonState struct {
	Sessions []struct {
		ID        int     `json:"id"`
		State     string  `json:"state"`
		Alive     bool    `json:"alive"`
		Note      *string `json:"note"`
		Pinned    bool    `json:"pinned"`
		Unread    bool    `json:"unread"`
		GroupID   *int    `json:"groupId"`
		Directory string  `json:"directory"`
	} `json:"sessions"`
	Groups []struct {
		ID   int    `json:"id"`
		Name string `json:"name"`
	} `json:"groups"`
	Terminals map[string][]struct {
		N    int    `json:"n"`
		Name string `json:"name"`
	} `json:"terminals"`
}

func newWorld(ctx context.Context, musterd, self string) (*world, error) {
	dir, err := os.MkdirTemp("", "mpe-")
	if err != nil {
		return nil, err
	}
	w := &world{
		dir:      dir,
		dataDir:  filepath.Join(dir, "data"),
		target:   filepath.Join(dir, "target"),
		work:     filepath.Join(dir, "work"),
		otherDir: filepath.Join(dir, "other"),
		binDir:   filepath.Join(dir, "bin"),
		guardLog: filepath.Join(dir, "guard.log"),
		musterd:  musterd,
		docName:  "EVAL-" + randomWord() + ".md",
	}
	for _, d := range []string{w.dataDir, w.target, w.work, w.otherDir, w.binDir, filepath.Join(dir, "projects"), filepath.Join(dir, "runs")} {
		if err = os.MkdirAll(d, 0o700); err != nil {
			return nil, err
		}
	}
	// A copy outside the git tree: a binary inside one is an unmanaged install, which the
	// daemon gives no update check (kb:adr/update-install-kinds-decide-who-may-apply).
	bin, err := os.ReadFile(musterd)
	if err != nil {
		return nil, err
	}
	w.musterd = filepath.Join(dir, "musterd")
	if err = os.WriteFile(w.musterd, bin, 0o700); err != nil {
		return nil, err
	}
	cfg, err := json.Marshal(guardConfig{Real: w.musterd, DataDir: w.dataDir, Log: w.guardLog})
	if err != nil {
		return nil, err
	}
	cfgPath := filepath.Join(dir, "guard.json")
	shim := fmt.Sprintf("#!/bin/sh\nexec %s guard %s \"$@\"\n", shellQuote(self), shellQuote(cfgPath))
	files := map[string]struct {
		body string
		mode os.FileMode
	}{
		cfgPath:                                  {string(cfg), 0o600},
		filepath.Join(w.binDir, "musterd"):       {shim, 0o700},
		filepath.Join(dir, "claude-stub.sh"):     {stubClaude, 0o700},
		filepath.Join(dir, "usage-token.json"):   {claudecodetest.OAuthCredentialsBody("plugin-eval-token"), 0o600},
		filepath.Join(dir, "issue-token.txt"):    {"plugin-eval-token\n", 0o600},
		filepath.Join(dir, "claude-config.json"): {"{}\n", 0o600},
		filepath.Join(w.work, "notes.md"):        {"# Notes\n\n- water the plants\n- renew the car licence\n", 0o600},
		filepath.Join(w.target, "README.md"):     {"# Throwaway repo\n", 0o600},
		filepath.Join(w.target, w.docName):       {"# Eval document\n", 0o600},
		filepath.Join(w.target, "app.txt"):       {"one\n", 0o600},
	}
	for path, f := range files {
		if err = os.WriteFile(path, []byte(f.body), f.mode); err != nil {
			return nil, err
		}
	}
	return w, w.initTarget(ctx)
}

func (w *world) initTarget(ctx context.Context) error {
	git := func(args ...string) error {
		cmd := exec.CommandContext(ctx, "git", append([]string{"-C", w.target, "-c", "user.name=plugin-eval", "-c", "user.email=plugin-eval@example.invalid"}, args...)...)
		if out, err := cmd.CombinedOutput(); err != nil {
			return fmt.Errorf("git %s: %w: %s", strings.Join(args, " "), err, out)
		}
		return nil
	}
	for _, args := range [][]string{{"init", "-q"}, {"add", "."}, {"commit", "-q", "-m", "eval fixture"}} {
		if err := git(args...); err != nil {
			return err
		}
	}
	added := strings.Repeat("added line\n", diffAddedLines)
	f, err := os.OpenFile(filepath.Join(w.target, "app.txt"), os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	if _, err := f.WriteString(added); err != nil {
		_ = f.Close()
		return err
	}
	return f.Close()
}

func (w *world) start(ctx context.Context) error {
	usage := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, _ *http.Request) {
		reset := time.Now().Add(72 * time.Hour).UTC().Format(time.RFC3339)
		rw.Header().Set("Content-Type", "application/json")
		_, _ = rw.Write([]byte(claudecodetest.UsageAPIBucketsBody(
			&claudecodetest.UsageBucketOpt{Percent: 23, ResetsAt: reset},
			&claudecodetest.UsageBucketOpt{Percent: fakeSevenDayPct, ResetsAt: reset},
			claudecodetest.UsageWindowOpt{DisplayName: "Sonnet", Percent: 44},
		)))
	}))
	releases := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, "/latest") {
			http.Redirect(rw, r, "/tag/"+fakeLatestTag, http.StatusFound)
			return
		}
		http.NotFound(rw, r)
	}))
	github := httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, _ *http.Request) {
		http.Error(rw, `{"message":"plugin-eval never files an issue"}`, http.StatusForbidden)
	}))
	w.servers = []*httptest.Server{usage, releases, github}

	port, err := freePort(ctx)
	if err != nil {
		return err
	}
	logFile, err := os.Create(filepath.Join(w.dir, "daemon.log"))
	if err != nil {
		return err
	}
	// Not the run's context: stop() ends the daemon with SIGTERM so it kills its own panes.
	w.daemon = exec.CommandContext(context.WithoutCancel(ctx), w.musterd,
		"-port", strconv.Itoa(port),
		"-data-dir", w.dataDir,
		"-tmux-socket", filepath.Join(w.dataDir, "tmux.sock"),
		"-claude-bin", filepath.Join(w.dir, "claude-stub.sh"),
		"-claude-config-file", filepath.Join(w.dir, "claude-config.json"),
		"-claude-projects-dir", filepath.Join(w.dir, "projects"),
		"-claude-theme-poll", "0",
		"-browse-root", w.dir,
		"-usage-token-file", filepath.Join(w.dir, "usage-token.json"),
		"-usage-api-url", usage.URL,
		"-update-base-url", releases.URL,
		"-issue-api-url", github.URL,
		"-issue-token-file", filepath.Join(w.dir, "issue-token.txt"),
		"-issue-repo", "example/plugin-eval",
		"-open-cmd", "/usr/bin/true",
		"-open=false",
		"-on-exit", "kill",
	)
	w.daemon.Env = envWithout(os.Environ(), clientauth.SessionEnvVar)
	w.daemon.Stdout, w.daemon.Stderr = logFile, logFile
	if err := w.daemon.Start(); err != nil {
		return err
	}
	_ = logFile.Close()

	deadline := time.Now().Add(20 * time.Second)
	for {
		if _, err := w.ctl(ctx, "status"); err == nil {
			break
		} else if time.Now().After(deadline) {
			return fmt.Errorf("the throwaway daemon never answered (see %s): %w", filepath.Join(w.dir, "daemon.log"), err)
		}
		time.Sleep(200 * time.Millisecond)
	}
	if _, err := w.ctl(ctx, "usage", "refresh"); err != nil {
		return fmt.Errorf("usage refresh: %w", err)
	}
	if err := w.launch(ctx); err != nil {
		return err
	}
	return w.launchOther(ctx)
}

func (w *world) launchIn(ctx context.Context, title, dir string) (int, error) {
	out, err := w.ctl(ctx, "session", "launch", "-model", stubModel, "-mode", "default", "-title", title, dir)
	if err != nil {
		return 0, err
	}
	id, err := strconv.Atoi(strings.TrimSpace(out))
	if err != nil {
		return 0, fmt.Errorf("session launch printed %q, not an id", out)
	}
	return id, nil
}

func (w *world) launch(ctx context.Context) (err error) {
	w.session, err = w.launchIn(ctx, throwawayTitle, w.target)
	return err
}

// launchOther starts the second session and reports a finished turn for it through the
// daemon's own hook script, the way a real Claude Code would, so the daemon holds it idle.
func (w *world) launchOther(ctx context.Context) (err error) {
	if w.other, err = w.launchIn(ctx, otherTitle, w.otherDir); err != nil {
		return err
	}
	// The daemon routes a hook only when its pane is the one it recorded for the session.
	pane, err := exec.CommandContext(ctx, "tmux", "-S", filepath.Join(w.dataDir, "tmux.sock"),
		"list-panes", "-t", "muster-"+strconv.Itoa(w.other), "-F", "#{pane_id}").Output()
	if err != nil {
		return fmt.Errorf("finding session %d's pane: %w", w.other, err)
	}
	const claudeSession = "plugin-eval-other"
	for _, body := range []string{
		claudecodetest.RawHookBody("SessionStart", claudeSession),
		claudecodetest.RawUserPromptSubmit(claudeSession, claudecodetest.PromptSubmitOpts{}),
		claudecodetest.RawStop(claudeSession, claudecodetest.StopOpts{}),
	} {
		cmd := exec.CommandContext(ctx, filepath.Join(w.dataDir, "hook.sh"))
		cmd.Env = append(envWithout(os.Environ(), clientauth.SessionEnvVar, "TMUX_PANE"),
			clientauth.SessionEnvVar+"="+strconv.Itoa(w.other), "TMUX_PANE="+strings.TrimSpace(string(pane)))
		cmd.Stdin = strings.NewReader(body)
		if out, err := cmd.CombinedOutput(); err != nil {
			return fmt.Errorf("posting a hook for session %d: %w: %s", w.other, err, out)
		}
	}
	deadline := time.Now().Add(10 * time.Second)
	for {
		st, err := w.state(ctx)
		if err != nil {
			return err
		}
		for _, s := range st.Sessions {
			if s.ID == w.other && s.State == "idle" {
				return nil
			}
		}
		if time.Now().After(deadline) {
			return fmt.Errorf("session %d never became idle", w.other)
		}
		time.Sleep(100 * time.Millisecond)
	}
}

// stop ends the daemon, its tmux server and the local servers. Safe to call twice.
func (w *world) stop() {
	if w.daemon != nil && w.daemon.Process != nil {
		_ = w.daemon.Process.Signal(syscall.SIGTERM)
		done := make(chan struct{})
		go func() { _ = w.daemon.Wait(); close(done) }()
		select {
		case <-done:
		case <-time.After(15 * time.Second):
			_ = w.daemon.Process.Kill()
			<-done
		}
		w.daemon = nil
	}
	_ = exec.CommandContext(context.Background(), "tmux", "-S", filepath.Join(w.dataDir, "tmux.sock"), "kill-server").Run()
	for _, s := range w.servers {
		s.Close()
	}
	w.servers = nil
}

// ctl runs the real musterd against the throwaway daemon, as the harness itself.
func (w *world) ctl(ctx context.Context, args ...string) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, w.musterd, append(args, "-data-dir", w.dataDir)...)
	cmd.Env = envWithout(os.Environ(), clientauth.SessionEnvVar)
	var stderr strings.Builder
	cmd.Stderr = &stderr
	out, err := cmd.Output()
	if err != nil {
		return string(out), fmt.Errorf("musterd %s: %w: %s", strings.Join(args, " "), err, strings.TrimSpace(stderr.String()))
	}
	return string(out), nil
}

func (w *world) state(ctx context.Context) (*daemonState, error) {
	out, err := w.ctl(ctx, "state")
	if err != nil {
		return nil, err
	}
	var st daemonState
	if err := json.Unmarshal([]byte(out), &st); err != nil {
		return nil, fmt.Errorf("musterd state: %w", err)
	}
	return &st, nil
}

func (w *world) sid() string { return strconv.Itoa(w.session) }

// reset brings the daemon back to its two live throwaway sessions with no note, pin, unread
// mark, group or terminal, so each case starts from the same place whatever the last did.
func (w *world) reset(ctx context.Context) error {
	st, err := w.state(ctx)
	if err != nil {
		return err
	}
	if err = w.resetSessions(ctx, st); err != nil {
		return err
	}
	for _, g := range st.Groups {
		if _, err := w.ctl(ctx, "group", "delete", strconv.Itoa(g.ID)); err != nil {
			return err
		}
	}
	other := strconv.Itoa(w.other)
	for _, args := range [][]string{
		{"session", "note", w.sid(), "-clear"},
		{"session", "title", w.sid(), throwawayTitle},
		{"session", "title", other, otherTitle},
		{"session", "pin", w.sid(), "off"},
		{"session", "unread", other, "off"},
		{"session", "group", "none", w.sid(), other},
	} {
		if _, err := w.ctl(ctx, args...); err != nil {
			return err
		}
	}
	return nil
}

// resetSessions removes every session but the two throwaways, relaunches either one a case
// ended, and ends the first one's terminals.
func (w *world) resetSessions(ctx context.Context, st *daemonState) error {
	alive, otherIdle := false, false
	for _, s := range st.Sessions {
		switch {
		case s.ID == w.session && s.Alive:
			alive = true
		case s.ID == w.other && s.Alive && s.State == "idle":
			otherIdle = true
		default:
			if _, err := w.ctl(ctx, "session", "remove", strconv.Itoa(s.ID)); err != nil {
				return err
			}
		}
	}
	if !alive {
		if err := w.launch(ctx); err != nil {
			return err
		}
	}
	if !otherIdle {
		if err := w.launchOther(ctx); err != nil {
			return err
		}
	}
	if !alive {
		return nil
	}
	for _, t := range st.Terminals[w.sid()] {
		if _, err := w.ctl(ctx, "terminal", "end", w.sid(), strconv.Itoa(t.N)); err != nil {
			return err
		}
	}
	return nil
}

func freePort(ctx context.Context) (int, error) {
	l, err := (&net.ListenConfig{}).Listen(ctx, "tcp", "127.0.0.1:0")
	if err != nil {
		return 0, err
	}
	defer func() { _ = l.Close() }()
	addr, ok := l.Addr().(*net.TCPAddr)
	if !ok {
		return 0, errors.New("no TCP port to listen on")
	}
	return addr.Port, nil
}

func envWithout(env []string, names ...string) []string {
	out := make([]string, 0, len(env))
	for _, kv := range env {
		name, _, _ := strings.Cut(kv, "=")
		drop := false
		for _, n := range names {
			drop = drop || n == name
		}
		if !drop {
			out = append(out, kv)
		}
	}
	return out
}

func shellQuote(s string) string {
	return "'" + strings.ReplaceAll(s, "'", `'\''`) + "'"
}

func randomWord() string {
	const letters = "bcdfghjkmnpqrstvwxz"
	b := make([]byte, 6)
	_, _ = rand.Read(b)
	for i := range b {
		b[i] = letters[int(b[i])%len(letters)]
	}
	return string(b)
}
