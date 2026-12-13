package server

import (
	"context"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/rs/zerolog"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/claudecode"
	"github.com/Zalaras/muster/internal/claudecode/claudecodetest"
	"github.com/Zalaras/muster/internal/store"
	"github.com/Zalaras/muster/internal/usage"
)

// fakeTokenReader builds a claudecode.TokenReader from a plain func — a
// injected seam, used here so poller tests never touch a real token source (Keychain or
// file).
func fakeTokenReader(fn func(ctx context.Context) (string, error)) claudecode.TokenReader {
	return fn
}

// oneFableWindowBody is a realistic usage-endpoint response body carrying one per-model
// window named "Fable" at 61% — built via claudecodetest so this file (outside
// internal/claudecode) never has to spell the endpoint's own wire vocabulary itself (the
// boundary check that keeps the endpoint's wire vocabulary out of this package).
var oneFableWindowBody = claudecodetest.UsageAPIBody(claudecodetest.UsageWindowOpt{DisplayName: "Fable", Percent: 61, ResetsAt: "2026-09-01T13:59:59Z"})

// usageAPIStub is a controllable fake for the per-model usage endpoint: Mode picks the
// canned response, and Requests counts every hit — exactly the harness the poller tests
// need (success / 401 / 5xx / connection-refused / coalescing), without ever reaching a
// real network endpoint.
type usageAPIStub struct {
	mu       sync.Mutex
	mode     string // "success" | "success-empty" | "401" | "500"
	body     string // the "success" response body; oneFableWindowBody when empty
	hits     []time.Time
	srv      *httptest.Server
	requests int32
}

func newUsageAPIStub(mode string) *usageAPIStub {
	s := &usageAPIStub{mode: mode}
	s.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		atomic.AddInt32(&s.requests, 1)
		s.mu.Lock()
		mode, body := s.mode, s.body
		s.hits = append(s.hits, time.Now())
		s.mu.Unlock()
		if body == "" {
			body = oneFableWindowBody
		}
		switch mode {
		case "401":
			w.WriteHeader(http.StatusUnauthorized)
		case "500":
			w.WriteHeader(http.StatusInternalServerError)
		case "success-empty":
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(`{"limits": []}`))
		default:
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte(body))
		}
	}))
	return s
}

func (s *usageAPIStub) setMode(mode string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.mode = mode
}

func (s *usageAPIStub) setBody(body string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.body = body
}

func (s *usageAPIStub) lastHit() time.Time {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.hits) == 0 {
		return time.Time{}
	}
	return s.hits[len(s.hits)-1]
}

func (s *usageAPIStub) reqCount() int32 { return atomic.LoadInt32(&s.requests) }

func (s *usageAPIStub) Close() { s.srv.Close() }

func alwaysOKTokenReader(_ context.Context) (string, error) { return "tok", nil }

// TestUsagePoller_Tick: one tick records what the fetch returned on the ModelScoped
// holder. A success records the windows and the fetch time; a 200 with no per-model
// windows is a recorded empty success, never the never-fetched nil (Edge Case 4). A
// token-read failure is "no-credentials" and never attempts the fetch; a 401 is
// "unauthorized"; a 5xx or nothing listening is "unreachable". A failed tick never
// invents a list and, after a good fetch, keeps the last-good list and fetch time.
func TestUsagePoller_Tick(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name        string
		afterGood   bool   // one successful tick first
		mode        string // the stub's answer to this tick
		noCreds     bool
		unreachable bool
		wantWindows string // "nil", "empty", "fable" or "kept"
		wantAt      string // "nil", "set" or "kept"
		wantErr     string // "" means nil
	}{
		{name: "success records windows", mode: "success", wantWindows: "fable", wantAt: "set"},
		{name: "empty limits is a recorded empty success", mode: "success-empty", wantWindows: "empty", wantAt: "set"},
		{name: "no credentials never fetches", mode: "success", noCreds: true, wantWindows: "nil", wantAt: "nil", wantErr: "no-credentials"},
		{name: "401 keeps the last-good list and time", afterGood: true, mode: "401", wantWindows: "kept", wantAt: "kept", wantErr: "unauthorized"},
		{name: "5xx is unreachable", mode: "500", wantWindows: "nil", wantAt: "nil", wantErr: "unreachable"},
		{name: "connection refused is unreachable", mode: "success", unreachable: true, wantWindows: "nil", wantAt: "nil", wantErr: "unreachable"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			stub := newUsageAPIStub("success")
			defer stub.Close()
			client, url := stub.srv.Client(), stub.srv.URL
			if tt.unreachable {
				stub.Close() // now nothing is listening
				client = http.DefaultClient
			}
			tokens := fakeTokenReader(alwaysOKTokenReader)
			if tt.noCreds {
				tokens = fakeTokenReader(func(_ context.Context) (string, error) { return "", claudecode.ErrNoCredentials })
			}
			agg, ms := newPollerHolders(t, nil)
			p := newUsagePoller(client, url, tokens, time.Hour, agg, ms, zerolog.Nop())
			var good usage.ModelSnapshot
			if tt.afterGood {
				p.tick(context.Background())
				good = ms.Current()
				require.NotNil(t, good.Windows)
				require.NotNil(t, good.At)
			}
			stub.setMode(tt.mode)

			p.tick(context.Background())

			snap := ms.Current()
			switch tt.wantWindows {
			case "nil":
				assert.Nil(t, snap.Windows, "a failed fetch never invents a list")
			case "empty":
				assert.NotNil(t, snap.Windows, "an empty successful fetch must not collapse to the never-fetched nil")
				assert.Empty(t, snap.Windows)
			case "fable":
				require.Len(t, snap.Windows, 1)
				assert.Equal(t, "Fable", snap.Windows[0].DisplayName)
				assert.Equal(t, 61.0, snap.Windows[0].UsedPct)
			case "kept":
				assert.Equal(t, good.Windows, snap.Windows, "a failure never changes the last-good list")
			}
			switch tt.wantAt {
			case "nil":
				assert.Nil(t, snap.At)
			case "set":
				assert.NotNil(t, snap.At)
			case "kept":
				assert.Equal(t, good.At, snap.At, "a failure never changes the last-good fetch time")
			}
			if tt.wantErr == "" {
				assert.Nil(t, snap.Error)
			} else {
				require.NotNil(t, snap.Error)
				assert.Equal(t, tt.wantErr, *snap.Error)
			}
			if tt.noCreds {
				assert.Equal(t, int32(0), stub.reqCount(), "no token means the fetch is never attempted")
			}
		})
	}
}

// TestUsagePoller_Refresh_ChannelCoalescesToOneBufferedSignal is a direct test of the
// Refresh() coalescing contract at the channel level (Edge Case 7): any number of
// concurrent calls collapse into at most one pending signal.
func TestUsagePoller_Refresh_ChannelCoalescesToOneBufferedSignal(t *testing.T) {
	t.Parallel()

	agg, ms := newPollerHolders(t, nil)
	p := newUsagePoller(http.DefaultClient, "http://unused.invalid", fakeTokenReader(alwaysOKTokenReader), time.Hour, agg, ms, zerolog.Nop())

	p.Refresh()
	p.Refresh()
	p.Refresh()

	select {
	case <-p.refresh:
	default:
		t.Fatal("expected exactly one buffered refresh signal")
	}
	select {
	case <-p.refresh:
		t.Fatal("expected only one buffered refresh signal, found a second")
	default:
	}
}

// TestUsagePoller_Refresh_ConcurrentRefreshesWhileATickIsInFlightCoalesceToOneExtraFetch
// covers the "refresh coalescing" requirement (Edge Case 7/8) deterministically: the
// loop goroutine is busy inside Start's immediate fetch (held open by the handler) when
// three Refresh() calls land, so at most one signal can ever be buffered — releasing the
// held request must then produce exactly one more fetch, not three.
//
// A "fire Refresh() twice back-to-back after the first fetch already returned" version
// of this test is inherently racy: the loop goroutine may already have drained the first
// buffered signal before the second Refresh() call runs, so both sends can legitimately
// succeed without violating the coalescing contract at all. Holding the first request
// open removes that race by construction.
func TestUsagePoller_Refresh_ConcurrentRefreshesWhileATickIsInFlightCoalesceToOneExtraFetch(t *testing.T) {
	t.Parallel()

	release := make(chan struct{})
	var requests int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		if atomic.AddInt32(&requests, 1) == 1 {
			<-release // hold Start's immediate fetch in flight until the test releases it
		}
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(oneFableWindowBody))
	}))
	defer srv.Close()

	agg, ms := newPollerHolders(t, nil)
	p := newUsagePoller(srv.Client(), srv.URL, fakeTokenReader(alwaysOKTokenReader), time.Hour, agg, ms, zerolog.Nop())

	p.Start()
	defer p.Stop(context.Background())

	require.Eventually(t, func() bool { return atomic.LoadInt32(&requests) >= 1 }, time.Second, 5*time.Millisecond, "Start must fetch immediately (REQ-1)")

	// The loop goroutine is now blocked inside tick()'s HTTP call — any number of
	// Refresh() calls here can buffer at most one signal (Edge Case 8: "a refresh
	// arriving while a fetch is already in flight is picked up as the very next tick").
	p.Refresh()
	p.Refresh()
	p.Refresh()

	close(release)

	require.Eventually(t, func() bool { return atomic.LoadInt32(&requests) >= 2 }, time.Second, 5*time.Millisecond, "the coalesced refresh must still produce one more fetch once the in-flight one completes")
	assert.Never(t, func() bool { return atomic.LoadInt32(&requests) != 2 }, 150*time.Millisecond, 5*time.Millisecond, "three refreshes fired while a tick was in flight must coalesce into exactly one extra fetch")
}

// TestUsagePoller_StartStop_LoopExitsPromptly guards against a goroutine leak: Stop must
// return once the loop has actually exited.
func TestUsagePoller_StartStop_LoopExitsPromptly(t *testing.T) {
	t.Parallel()

	stub := newUsageAPIStub("success")
	defer stub.Close()
	agg, ms := newPollerHolders(t, nil)
	p := newUsagePoller(stub.srv.Client(), stub.srv.URL, fakeTokenReader(alwaysOKTokenReader), time.Hour, agg, ms, zerolog.Nop())

	p.Start()
	require.Eventually(t, func() bool { return stub.reqCount() >= 1 }, time.Second, 5*time.Millisecond)

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	p.Stop(ctx)

	assert.NoError(t, ctx.Err(), "Stop must return well within its deadline for a loop with no in-flight work")
}

// newPollerTestStore opens a fresh, migrated SQLite store for a ModelScoped holder —
// poller tests only care about the in-memory Current() state, but ModelScoped.Record
// always persists through a real store.
func newPollerTestStore(t *testing.T) *store.Store {
	t.Helper()
	st, err := openCopiedStore(context.Background(), filepath.Join(t.TempDir(), "muster.db"), zerolog.Nop())
	require.NoError(t, err)
	t.Cleanup(func() { _ = st.Close() })
	return st
}
