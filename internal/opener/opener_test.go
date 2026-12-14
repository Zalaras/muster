package opener

import (
	"context"
	"errors"
	"testing"
	"testing/synctest"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type call struct {
	name string
	args []string
}

func TestOpen(t *testing.T) {
	t.Parallel()

	boom := errors.New("exit status 1")
	tests := []struct {
		name     string
		cmd      string
		args     []string
		runErr   error
		wantName string
		wantArgs []string
	}{
		{"empty command runs the default", "", []string{"http://127.0.0.1:1/"}, nil, "open", []string{"http://127.0.0.1:1/"}},
		{"named command runs as given", "xdg-open", []string{"-a", "Foo", "/tmp/x"}, nil, "xdg-open", []string{"-a", "Foo", "/tmp/x"}},
		{"no arguments", "stub", nil, nil, "stub", nil},
		{"program error is returned", "stub", []string{"x"}, boom, "stub", []string{"x"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			var got []call
			r := &runner{run: func(_ context.Context, name string, args ...string) error {
				got = append(got, call{name, args})
				return tt.runErr
			}}

			err := r.open(context.Background(), tt.cmd, tt.args...)

			require.Len(t, got, 1)
			assert.Equal(t, tt.wantName, got[0].name)
			assert.Equal(t, tt.wantArgs, got[0].args)
			if tt.runErr != nil {
				assert.ErrorIs(t, err, tt.runErr)
			} else {
				assert.NoError(t, err)
			}
		})
	}
}

func TestOpen_BoundedByTimeout(t *testing.T) {
	t.Parallel()

	synctest.Test(t, func(t *testing.T) {
		r := &runner{run: func(ctx context.Context, _ string, _ ...string) error {
			<-ctx.Done()
			return ctx.Err()
		}}

		start := time.Now()
		err := r.open(context.Background(), "stub", "x")

		require.ErrorIs(t, err, context.DeadlineExceeded)
		assert.Equal(t, 10*time.Second, time.Since(start))
	})
}
