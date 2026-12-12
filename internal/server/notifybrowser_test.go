package server

import (
	"context"
	"errors"
	"fmt"
	"os"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
)

// fakeBrowserRun answers lsof with lsofOut and ps by pid from the ps table ("ppid comm").
func fakeBrowserRun(lsofOut string, lsofErr error, ps map[string]string, psCalls *[]string) func(context.Context, string, ...string) ([]byte, error) {
	return func(_ context.Context, name string, args ...string) ([]byte, error) {
		switch name {
		case "lsof":
			return []byte(lsofOut), lsofErr
		case "ps":
			pid := args[len(args)-1]
			*psCalls = append(*psCalls, pid)
			out, ok := ps[pid]
			if !ok {
				return nil, errors.New("no such pid")
			}
			return []byte(out), nil
		}
		return nil, fmt.Errorf("unexpected command %s", name)
	}
}

func TestBrowserFinder_Identify(t *testing.T) { //nolint:tparallel // Subtests serial: the subtests share the test's self.
	t.Parallel()

	self := fmt.Sprint(os.Getpid())
	chain := map[string]string{
		"100": "90 /usr/bin/helper\n",
		"90":  "80 /Applications/Google Chrome.app/Contents/Frameworks/Helper (Renderer)\n",
	}
	deep := map[string]string{}
	for i := 1; i <= 8; i++ { // never reaches an .app within the limit
		deep[fmt.Sprint(i)] = fmt.Sprintf("%d /bin/proc%d\n", i+1, i)
	}
	tests := []struct {
		name      string
		addr      string
		lsof      string
		err       error
		ps        map[string]string
		want      string // "" means nil
		wantCalls int    // -1: not asserted
	}{
		{"walks ppids to the app bundle", "127.0.0.1:5000", "p100\n", nil, chain, "Google Chrome", 2},
		{"skips the daemon's own pid", "127.0.0.1:5000", "p" + self + "\np100\n", nil, chain, "Google Chrome", 2},
		{"only the daemon's pid", "[::1]:5000", "p" + self + "\n", nil, chain, "", 0},
		{"non-loopback address", "10.0.0.5:5000", "p100\n", nil, chain, "", 0},
		{"bad address", "nonsense", "p100\n", nil, chain, "", 0},
		{"six-step limit", "127.0.0.1:5000", "p1\n", nil, deep, "", browserAncestorLimit},
		{"lsof run error", "127.0.0.1:5000", "", errors.New("boom"), chain, "", 0},
		{"ps run error", "127.0.0.1:5000", "p999\n", nil, chain, "", 1},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var psCalls []string
			f := &browserFinder{run: fakeBrowserRun(tt.lsof, tt.err, tt.ps, &psCalls)}

			got := f.identify(context.Background(), tt.addr)

			if tt.want == "" {
				assert.Nil(t, got)
			} else if assert.NotNil(t, got) {
				assert.Equal(t, tt.want, *got)
			}
			assert.NotContains(t, strings.Join(psCalls, ","), self, "never walks the daemon's own process")
			assert.Len(t, psCalls, tt.wantCalls)
		})
	}
}
