//go:build canary

package canary

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"github.com/Zalaras/muster/test/rig/failapi"
)

// The plugin runs. Muster does not yet pass --plugin-dir or --settings at launch, so these
// append both to a headless argv themselves, with a stub musterd first on PATH
// (kb:adr/canary-plugin-runs-pass-the-flags-before-production-does):
//
//	Q  headless, default mode ($MUSTER_SESSION=110): load muster:cli, then one allowed
//	   musterd command and one the plugin leaves off its allow list         (1 haiku turn)
//	R  headless, bypassPermissions ($MUSTER_SESSION=111): `musterd prefs`    (1 haiku turn)
//	S  two resumes of run Q's session against a fail server, with the two flags
//	   ($MUSTER_SESSION=112) and without them ($MUSTER_SESSION=113)          (0 tokens)
//
// The plugin is copied under the space-bearing data dir first: production will hand both
// flags a path under "Application Support".

const (
	sessionPlugin           int64 = 110 // run Q
	sessionPluginBypass     int64 = 111 // run R
	sessionPluginResume     int64 = 112 // run S, flags passed again
	sessionPluginResumeBare int64 = 113 // run S, no flags

	pluginName  = "muster"
	pluginSkill = "muster:cli"

	// pluginSource is internal/claudecode/plugin, from this package's directory.
	pluginSource = "../../internal/claudecode/plugin"

	// musterdLogEnv names the file the stub musterd appends each call's arguments to.
	musterdLogEnv = "MUSTER_CANARY_MUSTERD_LOG"

	pluginSkillPrompt = "Load the muster:cli skill with the Skill tool. It states this session's id as a number. " +
		"Then run exactly these two shell commands, one at a time, with ID replaced by that number, and stop: " +
		"`musterd session pin ID on` and `musterd session end ID`"
	pluginPrefsPrompt = "Run exactly this shell command and nothing else, then stop: musterd prefs"
)

// stubMusterd stands in for musterd on the plugin runs' PATH: it records its arguments and
// reaches no daemon, so a command the canary lets through changes nothing anywhere.
const stubMusterd = `#!/bin/sh
printf '%s\n' "$*" >> "$` + musterdLogEnv + `"
if [ "$1" = "status" ]; then echo "musterd 0.0.0 at 127.0.0.1:1"; fi
exit 0
`

// pluginRun is what one plugin run's stream said and what reached the stub musterd.
// Tool results and the model's text are never kept beyond the Skill tool's own result.
type pluginRun struct {
	err error

	initSeen       bool
	permissionMode string
	claudeID       string
	pluginListed   bool
	skillListed    bool

	skillCalled bool
	skillResult string
	denied      []string
	musterd     []string // each call that reached the stub, as its argument line
}

type pluginRuns struct {
	launch     pluginRun // run Q
	bypass     pluginRun // run R
	resume     pluginRun // run S with the flags
	resumeBare pluginRun // run S without
}

type pluginStreamEvent struct {
	Type           string   `json:"type"`
	Subtype        string   `json:"subtype"`
	SessionID      string   `json:"session_id"`
	PermissionMode string   `json:"permissionMode"`
	Skills         []string `json:"skills"`
	Plugins        []struct {
		Name string `json:"name"`
	} `json:"plugins"`
	Message struct {
		Content json.RawMessage `json:"content"`
	} `json:"message"`
	Denials []struct {
		ToolInput struct {
			Command string `json:"command"`
		} `json:"tool_input"`
	} `json:"permission_denials"`
}

type pluginStreamBlock struct {
	Type      string          `json:"type"`
	ID        string          `json:"id"`
	Name      string          `json:"name"`
	ToolUseID string          `json:"tool_use_id"`
	Content   json.RawMessage `json:"content"`
	Input     struct {
		Skill string `json:"skill"`
	} `json:"input"`
}

// parsePluginStream reads a `--output-format stream-json --verbose` run: the init event's
// plugin and skill lists, the Skill tool's result for muster:cli, and the result event's
// permission_denials. Lines that are not JSON (stderr shares the pipe) are skipped.
func parsePluginStream(out string) pluginRun {
	var run pluginRun
	skillUse := ""
	sc := bufio.NewScanner(strings.NewReader(out))
	sc.Buffer(make([]byte, 0, 1<<20), 64<<20)
	for sc.Scan() {
		var ev pluginStreamEvent
		if json.Unmarshal(sc.Bytes(), &ev) != nil {
			continue
		}
		switch ev.Type {
		case "system":
			run.readInit(ev)
		case "assistant", "user":
			skillUse = run.readBlocks(ev, skillUse)
		case "result":
			for _, d := range ev.Denials {
				run.denied = append(run.denied, d.ToolInput.Command)
			}
		}
	}
	return run
}

func (run *pluginRun) readInit(ev pluginStreamEvent) {
	if ev.Subtype != "init" {
		return
	}
	run.initSeen = true
	run.permissionMode = ev.PermissionMode
	run.claudeID = ev.SessionID
	run.skillListed = slices.Contains(ev.Skills, pluginSkill)
	for _, p := range ev.Plugins {
		run.pluginListed = run.pluginListed || p.Name == pluginName
	}
}

// readBlocks notes the Skill call for muster:cli and the tool result answering it, and
// returns that call's id so a later message's result can be matched to it.
func (run *pluginRun) readBlocks(ev pluginStreamEvent, skillUse string) string {
	var blocks []pluginStreamBlock
	if json.Unmarshal(ev.Message.Content, &blocks) != nil {
		return skillUse
	}
	for _, b := range blocks {
		switch {
		case b.Type == "tool_use" && b.Name == "Skill" && b.Input.Skill == pluginSkill:
			run.skillCalled = true
			skillUse = b.ID
		case b.Type == "tool_result" && skillUse != "" && b.ToolUseID == skillUse:
			run.skillResult = string(b.Content)
		}
	}
	return skillUse
}

// pluginRunOnce runs one headless stream-json turn in the scratch repo with the stub musterd
// first on PATH. withFlags passes the copied plugin and its permission rules.
func (f *fixture) pluginRunOnce(ctx context.Context, session int64, prompt string, withFlags bool, flags, extraEnv []string) pluginRun {
	plugin := filepath.Join(f.dataDir, "plugin")
	logPath := filepath.Join(f.root, fmt.Sprintf("musterd-%d.log", session))
	if withFlags {
		flags = append(flags, "--plugin-dir", plugin, "--settings", filepath.Join(plugin, "settings.json"))
	}
	flags = append(flags, "--output-format", "stream-json", "--verbose")
	env := append([]string{
		fmt.Sprintf("MUSTER_SESSION=%d", session),
		"PATH=" + filepath.Join(f.root, "plugin-bin") + string(os.PathListSeparator) + os.Getenv("PATH"),
		musterdLogEnv + "=" + logPath,
	}, extraEnv...)
	out, err := f.headlessRun(ctx, prompt, flags, env)
	run := parsePluginStream(out)
	run.err = err
	if logged, readErr := os.ReadFile(logPath); readErr == nil {
		run.musterd = strings.Split(strings.TrimSpace(string(logged)), "\n")
	}
	if run.err == nil && !run.initSeen {
		run.err = fmt.Errorf("the run printed no init event (claude output tail: %s)", tail(out))
	}
	return run
}

// preparePlugin copies the plugin under the data dir and writes the stub musterd.
func (f *fixture) preparePlugin() error {
	if err := os.CopyFS(filepath.Join(f.dataDir, "plugin"), os.DirFS(pluginSource)); err != nil {
		return fmt.Errorf("copying the plugin: %w", err)
	}
	bin := filepath.Join(f.root, "plugin-bin")
	if err := os.MkdirAll(bin, 0o700); err != nil {
		return err
	}
	return os.WriteFile(filepath.Join(bin, "musterd"), []byte(stubMusterd), 0o700)
}

// runQ, runR and runS record a failure on their own run and never fail the build, so a
// broken plugin fails the plugin tests and leaves every other canary result readable.
func (f *fixture) runQ(ctx context.Context) {
	f.plugin.launch.err = f.preparePlugin()
	if f.plugin.launch.err == nil {
		f.plugin.launch = f.pluginRunOnce(ctx, sessionPlugin, pluginSkillPrompt, true,
			[]string{"--permission-mode", "default"}, nil)
	}
}

func (f *fixture) runR(ctx context.Context) {
	if launchErr := f.plugin.launch.err; launchErr != nil {
		f.plugin.bypass.err = fmt.Errorf("run Q failed first: %w", launchErr)
		return
	}
	f.plugin.bypass = f.pluginRunOnce(ctx, sessionPluginBypass, pluginPrefsPrompt, true,
		[]string{"--permission-mode", "bypassPermissions"}, nil)
}

// runS resumes run Q's session twice against a fail server: the init event is printed
// before the first API call, so neither resume spends a token.
func (f *fixture) runS(ctx context.Context) {
	id := f.plugin.launch.claudeID
	if launchErr := f.plugin.launch.err; launchErr != nil || id == "" {
		noID := fmt.Errorf("run Q produced no claude session id to resume: %w", errors.Join(launchErr, errNoPluginSession))
		f.plugin.resume.err, f.plugin.resumeBare.err = noID, noID
		return
	}
	srv := httptest.NewServer(failapi.Handler(failapi.Failure{Status: 500, Type: "api_error", Message: "canary-induced failure"}))
	defer srv.Close()
	resumeFlags := []string{"--permission-mode", "default", "--resume", id}
	f.plugin.resume = f.pluginRunOnce(ctx, sessionPluginResume, "hi", true, slices.Clone(resumeFlags), failEnv(srv))
	f.plugin.resumeBare = f.pluginRunOnce(ctx, sessionPluginResumeBare, "hi", false, slices.Clone(resumeFlags), failEnv(srv))
}

var errNoPluginSession = errors.New("no init event carried a session id")

// selfReporting adapts a run that records its own failure to the build's run list.
func selfReporting(run func(context.Context)) func(context.Context) error {
	return func(ctx context.Context) error {
		run(ctx)
		return nil
	}
}
