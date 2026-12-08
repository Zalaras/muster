//go:build canary

package canary

import (
	"context"
	"errors"
	"time"

	"github.com/Zalaras/muster/internal/claudecode"
	"github.com/Zalaras/muster/internal/claudecode/claudecodetest"
)

// Runs T and U read the status line's effort key at zero tokens: each is an interactive
// session that is never sent a prompt, since the status line posts before any prompt.
//   - T (kb:adr/canary-effort-run-launches-sonnet-and-sends-no-prompt) launches the sonnet
//     alias, an effort-capable model.
//   - U (kb:adr/canary-no-effort-run-launches-the-no-effort-sample) launches
//     claudecodetest.NoEffortModel, a model measured with no effort setting. It guards the
//     absent half now that the test model posts effort (kb:fact/haiku-5-5-posts-effort-by-default).

const (
	sessionEffort   int64 = 114 // run T
	effortTmuxID    int64 = 90  // tmux session "muster-90" on the scratch socket: run T
	sessionNoEffort int64 = 115 // run U
	noEffortTmuxID  int64 = 89  // tmux session "muster-89" on the scratch socket: run U

	// effortModel is Claude Code's own alias, so the run follows whichever Sonnet is current
	// instead of naming a model id that will be retired.
	effortModel = "sonnet"
)

var errNoEffortSession = errors.New("no SessionStart within 90s")

// effortRun is what one never-prompted session's status line carried.
type effortRun struct {
	err error

	posts      int      // status-line posts captured
	withEffort int      // of those, how many carry effort.level as a non-empty string
	levels     []string // the distinct levels seen
	hooks      []string // every hook the session posted; a UserPromptSubmit would mean tokens
}

// runT and runU record their own failure and never fail the build, so a red effort check
// leaves every other canary result readable.
func (f *fixture) runT(ctx context.Context) {
	f.effort = f.readEffortUnprompted(ctx, effortTmuxID, sessionEffort, effortModel)
}

func (f *fixture) runU(ctx context.Context) {
	f.noEffort = f.readEffortUnprompted(ctx, noEffortTmuxID, sessionNoEffort, claudecodetest.NoEffortModel.ID)
}

// readEffortUnprompted launches model, never prompts it, and reads every status post it sent.
func (f *fixture) readEffortUnprompted(ctx context.Context, tmuxID, session int64, model string) effortRun {
	var run effortRun
	argv := claudecode.BuildArgv(claudeBin, claudecode.LaunchParams{Model: model, PermissionMode: "default"})
	_, started, _, err := f.startInteractive(ctx, tmuxID, session, argv, nil)
	defer func() { _ = f.killPane(ctx, tmuxID) }()
	if err != nil {
		run.err = err
		return run
	}
	if started == nil {
		run.err = errNoEffortSession
		return run
	}
	_ = f.waitFor(30*time.Second, func() bool { return len(f.statusPosts(session)) > 0 })
	f.settle(2 * time.Second)

	seen := map[string]bool{}
	for _, c := range f.statusPosts(session) {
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
	run.hooks = f.hookTypes(session)
	return run
}
