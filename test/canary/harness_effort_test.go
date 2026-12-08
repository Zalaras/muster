//go:build canary

package canary

import (
	"context"
	"errors"
	"time"

	"github.com/Zalaras/muster/internal/claudecode"
)

// Run T, the one run on a model other than Haiku
// (kb:adr/canary-effort-run-launches-sonnet-and-sends-no-prompt): an interactive session on an
// effort-capable model ($MUSTER_SESSION=114) that is never sent a prompt. The status line
// posts before any prompt, so the effort key is read at zero tokens. Haiku has no effort
// setting, so no Haiku run can show the key present.

const (
	sessionEffort int64 = 114 // run T
	effortTmuxID  int64 = 90  // tmux session "muster-90" on the scratch socket: run T

	// effortModel is Claude Code's own alias, so the run follows whichever Sonnet is current
	// instead of naming a model id that will be retired.
	effortModel = "sonnet"
)

var errNoEffortSession = errors.New("no SessionStart within 90s")

// effortRun is run T: what the effort-capable session's status line carried before any prompt.
type effortRun struct {
	err error

	posts      int      // status-line posts captured
	withEffort int      // of those, how many carry effort.level as a non-empty string
	levels     []string // the distinct levels seen
	hooks      []string // every hook the session posted; a UserPromptSubmit would mean tokens
}

// runT records its own failure and never fails the build, so a red effort check leaves every
// other canary result readable.
func (f *fixture) runT(ctx context.Context) {
	run := &f.effort
	argv := claudecode.BuildArgv(claudeBin, claudecode.LaunchParams{Model: effortModel, PermissionMode: "default"})
	_, started, _, err := f.startInteractive(ctx, effortTmuxID, sessionEffort, argv, nil)
	defer func() { _ = f.killPane(ctx, effortTmuxID) }()
	if err != nil {
		run.err = err
		return
	}
	if started == nil {
		run.err = errNoEffortSession
		return
	}
	_ = f.waitFor(30*time.Second, func() bool { return len(f.statusPosts(sessionEffort)) > 0 })
	f.settle(2 * time.Second)

	seen := map[string]bool{}
	for _, c := range f.statusPosts(sessionEffort) {
		run.posts++
		effort, _ := c.payload["effort"].(map[string]any)
		level, _ := effort["level"].(string)
		if level == "" {
			continue
		}
		run.withEffort++
		if !seen[level] {
			seen[level] = true
			run.levels = append(run.levels, level)
		}
	}
	run.hooks = f.hookTypes(sessionEffort)
}
