package main

import (
	"bufio"
	"context"
	"errors"
	"net"
	"net/http"
	"sync/atomic"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// stopFixture serves a stoppableServer on a loopback port. Handlers: /ok answers 200;
// /hold announces itself on held, blocks until release closes, then answers 200;
// /hijack hands its raw connection to hijacked and returns.
type stopFixture struct {
	srv      *stoppableServer
	addr     string
	held     chan struct{}
	release  chan struct{}
	hijacked chan net.Conn
}

func newStopFixture(t *testing.T) *stopFixture {
	t.Helper()
	f := &stopFixture{held: make(chan struct{}, 4), release: make(chan struct{}), hijacked: make(chan net.Conn, 1)}
	mux := http.NewServeMux()
	mux.HandleFunc("/ok", func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) })
	mux.HandleFunc("/hold", func(w http.ResponseWriter, _ *http.Request) {
		f.held <- struct{}{}
		<-f.release
		w.WriteHeader(http.StatusOK)
	})
	mux.HandleFunc("/hijack", func(w http.ResponseWriter, _ *http.Request) {
		c, _, err := w.(http.Hijacker).Hijack()
		if err == nil {
			f.hijacked <- c
		}
	})
	f.srv = newStoppableServer(mux)
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	require.NoError(t, err)
	f.addr = ln.Addr().String()
	go func() { _ = f.srv.Serve(ln) }()
	t.Cleanup(func() { _ = f.srv.Close() })
	return f
}

func (f *stopFixture) dial(t *testing.T) net.Conn {
	t.Helper()
	c, err := net.Dial("tcp", f.addr)
	require.NoError(t, err)
	t.Cleanup(func() { _ = c.Close() })
	return c
}

func (f *stopFixture) beginStop(t *testing.T) <-chan error {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	t.Cleanup(cancel)
	done := make(chan error, 1)
	go func() { done <- f.srv.stop(ctx) }()
	return done
}

func (f *stopFixture) waitHeld(t *testing.T) {
	t.Helper()
	select {
	case <-f.held:
	case <-time.After(5 * time.Second):
		t.Fatal("handler never reached")
	}
}

func requestLine(path string) string {
	return "GET " + path + " HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n"
}

func statusLine(t *testing.T, c net.Conn) string {
	t.Helper()
	require.NoError(t, c.SetReadDeadline(time.Now().Add(5*time.Second)))
	line, err := bufio.NewReader(c).ReadString('\n')
	require.NoError(t, err)
	return line
}

// awaitClosed returns once the server has closed c, failing if it stays open.
func awaitClosed(t *testing.T, c net.Conn) {
	t.Helper()
	require.NoError(t, c.SetReadDeadline(time.Now().Add(3*time.Second)))
	_, err := c.Read(make([]byte, 1))
	require.Error(t, err)
	var ne net.Error
	if errors.As(err, &ne) {
		assert.False(t, ne.Timeout(), "server did not close the unused connection")
	}
}

// closeRecorder is a net.Conn that records Close.
type closeRecorder struct {
	net.Conn
	closed atomic.Bool
}

func (c *closeRecorder) Close() error {
	c.closed.Store(true)
	return nil
}

// The stdlib drops a request whose header completes after Shutdown began, so the grace cannot be
// observed sparing it over the wire; the tracker is what decides, and is driven here directly.
func TestStoppableServer_GraceSparesConnectionThatLeftStateNew(t *testing.T) {
	t.Parallel()

	for _, left := range []http.ConnState{http.StateActive, http.StateIdle, http.StateHijacked, http.StateClosed} {
		t.Run(left.String(), func(t *testing.T) {
			t.Parallel()

			srv := newStoppableServer(http.NewServeMux())
			moved := &closeRecorder{}
			stillNew := &closeRecorder{}
			srv.trackConn(moved, http.StateNew)
			srv.trackConn(stillNew, http.StateNew)

			srv.trackConn(moved, left) // the header completed before the grace fired
			srv.closeFresh()

			assert.False(t, moved.closed.Load(), "a connection past StateNew must not be closed by the grace")
			assert.True(t, stillNew.closed.Load(), "a connection still in StateNew is closed")
		})
	}
}

func TestStoppableServer_UnusedConnectionSurvivesServingPastGrace(t *testing.T) {
	t.Parallel()

	f := newStopFixture(t)
	c := f.dial(t)
	time.Sleep(2 * unusedConnGrace) //nolint:forbidigo // the grace is net/http's real conn-state timer over a real socket; synctest cannot bubble network I/O

	_, err := c.Write([]byte(requestLine("/ok")))
	require.NoError(t, err)
	assert.Contains(t, statusLine(t, c), "200")
}

func TestStoppableServer_StopLeavesHijackedConnectionOpen(t *testing.T) {
	t.Parallel()

	f := newStopFixture(t)
	hold := f.dial(t)
	_, err := hold.Write([]byte(requestLine("/hold")))
	require.NoError(t, err)
	f.waitHeld(t)

	hj := f.dial(t)
	_, err = hj.Write([]byte(requestLine("/hijack")))
	require.NoError(t, err)
	var serverSide net.Conn
	select {
	case serverSide = <-f.hijacked:
	case <-time.After(5 * time.Second):
		t.Fatal("never hijacked")
	}
	t.Cleanup(func() { _ = serverSide.Close() })
	bare := f.dial(t)

	done := f.beginStop(t) // the held request keeps Shutdown running past the grace
	awaitClosed(t, bare)
	time.Sleep(50 * time.Millisecond) //nolint:forbidigo // gives the hijacked conn a real-socket window to be (wrongly) closed after Stop; there is no event to wait on for a close that must not happen

	_, err = serverSide.Write([]byte("ping\n"))
	require.NoError(t, err)
	assert.Equal(t, "ping\n", statusLine(t, hj))

	close(f.release)
	assert.Contains(t, statusLine(t, hold), "200")
	require.NoError(t, <-done)
}
