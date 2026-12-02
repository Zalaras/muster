package main

import (
	"context"
	"net"
	"net/http"
	"sync"
	"time"
)

const unusedConnGrace = 250 * time.Millisecond

type stoppableServer struct {
	*http.Server

	mu    sync.Mutex
	fresh map[net.Conn]struct{}
}

func newStoppableServer(handler http.Handler) *stoppableServer {
	s := &stoppableServer{fresh: make(map[net.Conn]struct{})}
	s.Server = &http.Server{Handler: handler, ConnState: s.trackConn}
	return s
}

func (s *stoppableServer) trackConn(c net.Conn, state http.ConnState) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if state == http.StateNew {
		s.fresh[c] = struct{}{}
		return
	}
	delete(s.fresh, c)
}

func (s *stoppableServer) closeFresh() {
	s.mu.Lock()
	defer s.mu.Unlock()
	for c := range s.fresh {
		_ = c.Close()
	}
}

func (s *stoppableServer) stop(ctx context.Context) error {
	timer := time.AfterFunc(unusedConnGrace, s.closeFresh)
	defer timer.Stop()
	return s.Shutdown(ctx)
}
