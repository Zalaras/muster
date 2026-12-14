package opener

import (
	"context"
	"os/exec"
	"time"
)

const (
	DefaultCmd  = "open"
	openTimeout = 10 * time.Second
)

type runner struct {
	run func(ctx context.Context, name string, args ...string) error
}

func newRunner() *runner {
	return &runner{run: func(ctx context.Context, name string, args ...string) error {
		return exec.CommandContext(ctx, name, args...).Run()
	}}
}

func Run(ctx context.Context, cmd string, args ...string) error {
	return newRunner().open(ctx, cmd, args...)
}

func (r *runner) open(ctx context.Context, cmd string, args ...string) error {
	if cmd == "" {
		cmd = DefaultCmd
	}
	ctx, cancel := context.WithTimeout(ctx, openTimeout)
	defer cancel()
	return r.run(ctx, cmd, args...)
}
