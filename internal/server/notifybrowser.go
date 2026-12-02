package server

import (
	"context"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

const (
	browserLookupTimeout = 1500 * time.Millisecond
	browserAncestorLimit = 6
)

type browserFinder struct {
	run func(ctx context.Context, name string, args ...string) ([]byte, error)
}

func newBrowserFinder() *browserFinder {
	return &browserFinder{run: runBrowserCommand}
}

func (b *browserFinder) identify(ctx context.Context, remoteAddr string) *string {
	host, port, err := net.SplitHostPort(remoteAddr)
	if err != nil {
		return nil
	}
	if ip := net.ParseIP(host); ip == nil || !ip.IsLoopback() {
		return nil
	}
	ctx, cancel := context.WithTimeout(ctx, browserLookupTimeout)
	defer cancel()

	out, err := b.run(ctx, "lsof", "-nP", "-iTCP:"+port, "-sTCP:ESTABLISHED", "-Fp")
	if err != nil {
		return nil
	}
	for _, line := range strings.Split(string(out), "\n") {
		pid, ok := strings.CutPrefix(line, "p")
		if !ok || pid == strconv.Itoa(os.Getpid()) {
			continue
		}
		if name := b.appNameOf(ctx, pid); name != "" {
			return &name
		}
	}
	return nil
}

func (b *browserFinder) appNameOf(ctx context.Context, pid string) string {
	for range browserAncestorLimit {
		raw, err := b.run(ctx, "ps", "-o", "ppid=,comm=", "-p", pid)
		if err != nil {
			return ""
		}
		out := string(raw)
		fields := strings.Fields(out)
		if len(fields) < 2 {
			return ""
		}
		command := strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(out), fields[0]))
		if i := strings.Index(command, ".app/"); i >= 0 {
			return filepath.Base(command[:i])
		}
		pid = fields[0]
	}
	return ""
}

func runBrowserCommand(ctx context.Context, name string, args ...string) ([]byte, error) {
	cmd := exec.CommandContext(ctx, name, args...)
	cmd.WaitDelay = time.Second
	return cmd.Output()
}
