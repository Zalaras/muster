package main

import (
	"bufio"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"strings"
	"syscall"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func (d *spawnedDaemon) hostPort(t *testing.T) string {
	t.Helper()
	u, err := url.Parse(d.baseURL)
	require.NoError(t, err)
	return u.Host
}

// completeOneRequest finishes a request before any signal, so the daemon is past signal.Notify.
func (d *spawnedDaemon) completeOneRequest(t *testing.T) {
	t.Helper()
	client := &http.Client{Transport: &http.Transport{DisableKeepAlives: true}, Timeout: 10 * time.Second}
	resp, err := client.Get(d.baseURL + "/healthz")
	require.NoError(t, err, "stderr so far: %s", d.stderr)
	_ = resp.Body.Close()
}

func TestShutdown_UnusedConnectionDoesNotHoldExit(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name string
		sent string
	}{
		{"nothing sent", ""},
		{"half a request header sent", "GET /healthz HTTP/1.1\r\nHost: 127.0.0.1\r\n"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			d := spawnDaemon(t, "leave", nil)
			d.completeOneRequest(t)

			conn, err := net.Dial("tcp", d.hostPort(t))
			require.NoError(t, err)
			t.Cleanup(func() { _ = conn.Close() })
			if tc.sent != "" {
				_, err = conn.Write([]byte(tc.sent))
				require.NoError(t, err)
			}

			start := time.Now()
			exitCode := d.signalAndWaitExit(t, syscall.SIGTERM, 15*time.Second)
			elapsed := time.Since(start)

			assert.Equal(t, 0, exitCode, "stderr: %s", d.stderr)
			assert.Less(t, elapsed, 3*time.Second, "the stdlib's five-second floor must not hold the stop")
		})
	}
}

func TestShutdown_RequestInProgressStillCompletes(t *testing.T) {
	t.Parallel()

	d := spawnDaemon(t, "leave", nil)
	d.completeOneRequest(t)

	conn, err := net.Dial("tcp", d.hostPort(t))
	require.NoError(t, err)
	t.Cleanup(func() { _ = conn.Close() })
	cookie := d.authCookie(t)
	header := fmt.Sprintf("PUT /api/prefs HTTP/1.1\r\nHost: %s\r\nCookie: %s=%s\r\nContent-Type: application/json\r\nContent-Length: 16\r\nExpect: 100-continue\r\nConnection: close\r\n\r\n",
		d.hostPort(t), cookie.Name, cookie.Value)
	_, err = conn.Write([]byte(header))
	require.NoError(t, err)

	r := bufio.NewReader(conn)
	require.NoError(t, conn.SetReadDeadline(time.Now().Add(10*time.Second)))
	line, err := r.ReadString('\n')
	require.NoError(t, err)
	require.True(t, strings.HasPrefix(line, "HTTP/1.1 100"), "got %q", line)
	_, err = r.ReadString('\n')
	require.NoError(t, err)

	require.NoError(t, d.cmd.Process.Signal(syscall.SIGTERM))
	done := make(chan error, 1)
	go func() { done <- d.cmd.Wait() }()
	select {
	case waitErr := <-done:
		t.Fatalf("musterd exited with a request in progress: %v; stderr: %s", waitErr, d.stderr)
	case <-time.After(time.Second):
	}

	_, err = conn.Write([]byte(`{"theme":"dark"}`))
	require.NoError(t, err)
	status, err := r.ReadString('\n')
	require.NoError(t, err)
	assert.True(t, strings.HasPrefix(status, "HTTP/1.1 204"), "got %q; stderr: %s", status, d.stderr)

	select {
	case waitErr := <-done:
		require.NoError(t, waitErr, "exit code must be 0; stderr: %s", d.stderr)
	case <-time.After(15 * time.Second):
		_ = d.cmd.Process.Kill()
		t.Fatalf("musterd did not exit after the request completed; stderr: %s", d.stderr)
	}
}
