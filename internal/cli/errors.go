package cli

import (
	"errors"
	"fmt"
	"io"
)

const (
	ExitOK          = 0
	ExitRefused     = 1
	ExitUsage       = 2
	ExitUnreachable = 3
)

type exitError struct {
	code int
	err  error
}

func (e *exitError) Error() string {
	if e.err == nil {
		return ""
	}
	return e.err.Error()
}

func (e *exitError) Unwrap() error { return e.err }

func usagef(format string, args ...any) error {
	return &exitError{code: ExitUsage, err: fmt.Errorf("musterd: "+format, args...)}
}

func refusedf(format string, args ...any) error {
	return &exitError{code: ExitRefused, err: fmt.Errorf(format, args...)}
}

func unreachablef(format string, args ...any) error {
	return &exitError{code: ExitUnreachable, err: fmt.Errorf(format, args...)}
}

func exitCodeFor(err error, stderr io.Writer) int {
	if err == nil {
		return ExitOK
	}
	var ee *exitError
	if errors.As(err, &ee) {
		if msg := ee.Error(); msg != "" {
			fmt.Fprintln(stderr, msg)
		}
		return ee.code
	}
	fmt.Fprintln(stderr, "musterd:", err)
	return ExitRefused
}
