package server

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/rs/zerolog"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/claudecode"
	"github.com/Zalaras/muster/internal/claudecode/claudecodetest"
)

// countEventsForSession queries the store's own SQLite file directly (the same technique
// the E2E harness's sqlite3 oracle uses) since the store package exposes no event query
// by Claude session id.
func countEventsForSession(t *testing.T, srv *testServer, sessionID string) int {
	t.Helper()
	var n int
	require.NoError(t, srv.queryDB(t).QueryRowContext(context.Background(),
		`SELECT COUNT(*) FROM event WHERE claude_session_id = ?`, sessionID,
	).Scan(&n))
	return n
}

func totalEventCount(t *testing.T, srv *testServer) int {
	t.Helper()
	var n int
	require.NoError(t, srv.queryDB(t).QueryRowContext(context.Background(),
		`SELECT COUNT(*) FROM event`,
	).Scan(&n))
	return n
}

func eventSeqsForSession(t *testing.T, srv *testServer, sessionID string) []int {
	t.Helper()
	rows, err := srv.queryDB(t).QueryContext(context.Background(),
		`SELECT seq FROM event WHERE claude_session_id = ? ORDER BY id ASC`, sessionID)
	require.NoError(t, err)
	defer rows.Close()

	var seqs []int
	for rows.Next() {
		var seq int
		require.NoError(t, rows.Scan(&seq))
		seqs = append(seqs, seq)
	}
	require.NoError(t, rows.Err())
	return seqs
}

func postIngest(t *testing.T, srv *testServer, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodPost, path, strings.NewReader(body))
	rec := httptest.NewRecorder()
	srv.Handler().ServeHTTP(rec, req)
	return rec
}

func TestHandleIngest_WrongTokenReturns404AndPersistsNothing(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	srv.Start()
	t.Cleanup(func() { srv.Shutdown(context.Background()) })

	// Body content is irrelevant here — the token check happens before any parsing.
	rec := postIngest(t, srv, "/ingest/wrong-token/hook", `{"session_id":"wrong-token-test"}`)

	assert.Equal(t, http.StatusNotFound, rec.Code)
	assert.Equal(t, 0, countEventsForSession(t, srv, "wrong-token-test"))
}

func TestHandleIngest_WrongTokenOnStatusEndpointReturns404(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})

	rec := postIngest(t, srv, "/ingest/wrong-token/status", `{"session_id":"s1"}`)

	assert.Equal(t, http.StatusNotFound, rec.Code)
}

// TestMount_RegistersRoutesAtClaudecodeIngestPathDeclaration covers Major 2: mount builds
// its two route patterns from claudecode.IngestHookPath/IngestStatusPath rather than a
// second, hand-spelled "/ingest/.../hook"/".../status" literal of its own. Every other
// test in this file posts a hand-spelled literal, which would keep passing even if
// mount's own pattern silently drifted from the declaration — this one instead builds
// its request paths from the same functions WriteWrapperScripts uses to build a real
// hook script's URL, so a divergence between the two shows up as a 404 here.
func TestMount_RegistersRoutesAtClaudecodeIngestPathDeclaration(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	srv.Start()
	t.Cleanup(func() { srv.Shutdown(context.Background()) })

	hookRec := postIngest(t, srv, claudecode.IngestHookPath(testIngestToken), `{"session_id":"route-proof-hook"}`)
	assert.Equal(t, http.StatusOK, hookRec.Code)

	statusRec := postIngest(t, srv, claudecode.IngestStatusPath(testIngestToken), `{"session_id":"route-proof-status"}`)
	assert.Equal(t, http.StatusOK, statusRec.Code)
}

func TestHandleIngest_ReturnsBefore200WithNoSynchronousDBWork(t *testing.T) {
	t.Parallel()

	// The handler enqueues and returns 200 with no DB work on the request path.
	// Proof: the ingest worker is never started here, yet the handler still returns 200 —
	// if persistence happened synchronously in the handler this would deadlock or error
	// instead (there'd be nowhere for a synchronous insert to come from but the handler
	// itself, and no way to observe 200 without it happening).
	srv := newTestServer(t, ClaudeCodeInfo{})
	// Deliberately no srv.Start().

	// Body content is irrelevant here too — the worker that would parse it never runs.
	rec := postIngest(t, srv, "/ingest/"+testIngestToken+"/hook", `{"session_id":"async-proof"}`)

	assert.Equal(t, http.StatusOK, rec.Code)
	// The worker never ran, so nothing was persisted despite the 200.
	assert.Equal(t, 0, countEventsForSession(t, srv, "async-proof"))
}

func TestHandleIngest_HookPersistsAsynchronously(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	srv.Start()
	t.Cleanup(func() { srv.Shutdown(context.Background()) })

	rec := postIngest(t, srv, "/ingest/"+testIngestToken+"/hook",
		claudecodetest.RawHookBody("SessionStart", "ingest-hook-1"))
	assert.Equal(t, http.StatusOK, rec.Code)

	require.Eventually(t, func() bool {
		return countEventsForSession(t, srv, "ingest-hook-1") == 1
	}, 2*time.Second, 10*time.Millisecond, "event was never persisted by the async worker")
}

func TestHandleIngest_StatusPersistsAsTypeStatusLine(t *testing.T) {
	t.Parallel()

	// A status post persists as type status_line.
	srv := newTestServer(t, ClaudeCodeInfo{})
	srv.Start()
	t.Cleanup(func() { srv.Shutdown(context.Background()) })

	rec := postIngest(t, srv, "/ingest/"+testIngestToken+"/status",
		`{"session_id":"ingest-status-1","version":"2.1.233"}`)
	assert.Equal(t, http.StatusOK, rec.Code)

	require.Eventually(t, func() bool {
		return countEventsForSession(t, srv, "ingest-status-1") == 1
	}, 2*time.Second, 10*time.Millisecond)

	var eventType string
	require.NoError(t, srv.queryDB(t).QueryRowContext(context.Background(),
		`SELECT type FROM event WHERE claude_session_id = 'ingest-status-1'`).Scan(&eventType))
	assert.Equal(t, "status_line", eventType)
}

func TestHandleIngest_MalformedJSONReturns200AndPersistsNothing(t *testing.T) {
	t.Parallel()

	// A malformed body still answers 200 and persists nothing.
	srv := newTestServer(t, ClaudeCodeInfo{})
	srv.Start()
	t.Cleanup(func() { srv.Shutdown(context.Background()) })

	before := totalEventCount(t, srv)

	rec := postIngest(t, srv, "/ingest/"+testIngestToken+"/hook", `not valid json`)
	assert.Equal(t, http.StatusOK, rec.Code)

	// Give the async worker a moment to (not) do anything, then assert the count never
	// moved — there is no session id to poll for, so we poll the total instead.
	require.Never(t, func() bool {
		return totalEventCount(t, srv) != before
	}, 200*time.Millisecond, 10*time.Millisecond, "a malformed body must never be persisted")
}

func TestHandleIngest_MissingSessionIDReturns200AndPersistsNothing(t *testing.T) {
	t.Parallel()

	// Edge Case 4: a missing session id still answers 200 and persists nothing.
	srv := newTestServer(t, ClaudeCodeInfo{})
	srv.Start()
	t.Cleanup(func() { srv.Shutdown(context.Background()) })

	before := totalEventCount(t, srv)

	// ParseIngestBody checks session_id before it even looks at the hook-event-name field,
	// so an empty object is enough to exercise this drop path.
	rec := postIngest(t, srv, "/ingest/"+testIngestToken+"/hook", `{}`)
	assert.Equal(t, http.StatusOK, rec.Code)

	require.Never(t, func() bool {
		return totalEventCount(t, srv) != before
	}, 200*time.Millisecond, 10*time.Millisecond)
}

func TestHandleIngest_NeverLogsPayloadBodies(t *testing.T) {
	t.Parallel()

	// CLAUDE.md hard rule: hook/status payload bodies (which carry prompt text) are
	// never written to any log output — including on the drop paths, which do log a
	// message about the drop.
	srv := newTestServer(t, ClaudeCodeInfo{})
	srv.Start()
	t.Cleanup(func() { srv.Shutdown(context.Background()) })

	const secretMarker = "super-secret-prompt-text-marker-should-never-be-logged"

	// A payload that will be persisted (status endpoint: no hook-event-name field needed)...
	postIngest(t, srv, "/ingest/"+testIngestToken+"/status",
		`{"session_id":"log-test-1","prompt":"`+secretMarker+`"}`)
	// ...one that will be dropped for having no session_id...
	postIngest(t, srv, "/ingest/"+testIngestToken+"/hook",
		`{"prompt":"`+secretMarker+`-dropped"}`)
	// ...and one that is malformed JSON but still contains the marker as raw bytes.
	postIngest(t, srv, "/ingest/"+testIngestToken+"/hook", secretMarker+`-malformed{{{`)

	require.Eventually(t, func() bool {
		return countEventsForSession(t, srv, "log-test-1") == 1
	}, 2*time.Second, 10*time.Millisecond)

	// Give the drop paths a moment to log, asserting none of the three marker variants ever
	// makes it into the log buffer meanwhile.
	assert.Never(t, func() bool { return strings.Contains(srv.logs.String(), secretMarker) }, 50*time.Millisecond, 5*time.Millisecond,
		"a hook payload's prompt text reached the log")
}

const ingestBodyLimitBytes = 20 << 20

var kibOfA = strings.Repeat("a", 1024)

// paddedIngestBody builds a valid JSON object of exactly size bytes: prefix (a JSON
// object's opening fields, ending in a comma) then one filler string field.
func paddedIngestBody(t *testing.T, prefix string, size int) string {
	t.Helper()
	const open, closing = `"pad":"`, `"}`
	fill := size - len(prefix) - len(open) - len(closing)
	require.Positive(t, fill)
	var b strings.Builder
	b.Grow(size)
	b.WriteString(prefix)
	b.WriteString(open)
	for range fill / 1024 {
		b.WriteString(kibOfA)
	}
	b.WriteString(kibOfA[:fill%1024])
	b.WriteString(closing)
	require.Equal(t, size, b.Len())
	return b.String()
}

var ingestKindCases = []struct {
	name   string
	path   string
	prefix func(sessionID string) string
}{
	{
		name: "hook",
		path: "/ingest/" + testIngestToken + "/hook",
		prefix: func(sessionID string) string {
			return `{"hook_event_name":"SessionStart","session_id":"` + sessionID + `",`
		},
	},
	{
		name: "status",
		path: "/ingest/" + testIngestToken + "/status",
		prefix: func(sessionID string) string {
			return `{"session_id":"` + sessionID + `",`
		},
	},
}

func TestHandleIngest_OversizedBodyReturns200AndPersistsNothing(t *testing.T) {
	t.Parallel()

	for _, kc := range ingestKindCases {
		t.Run(kc.name, func(t *testing.T) {
			t.Parallel()

			srv := newTestServer(t, ClaudeCodeInfo{})
			srv.Start()
			t.Cleanup(func() { srv.Shutdown(context.Background()) })

			rec := postIngest(t, srv, kc.path, paddedIngestBody(t, kc.prefix("oversized-"+kc.name), ingestBodyLimitBytes+1))

			assert.Equal(t, http.StatusOK, rec.Code)
			assert.Empty(t, rec.Body.String())

			// The queue is FIFO behind a single worker: once the sentinel posted after the
			// oversized body has persisted, anything enqueued before it has been processed.
			sentinel := "sentinel-" + kc.name
			require.Equal(t, http.StatusOK, postIngest(t, srv, kc.path, kc.prefix(sentinel)+`"x":1}`).Code)
			require.Eventually(t, func() bool {
				return countEventsForSession(t, srv, sentinel) == 1
			}, 5*time.Second, 10*time.Millisecond)

			assert.Equal(t, 0, countEventsForSession(t, srv, "oversized-"+kc.name))
			assert.Equal(t, 1, totalEventCount(t, srv), "only the sentinel may be persisted")
		})
	}
}

func TestHandleIngest_BodyAtLimitPersists(t *testing.T) {
	// Not parallel: a limit-sized body per kind overruns its persist wait under parallel -race load.

	for _, kc := range ingestKindCases {
		t.Run(kc.name, func(t *testing.T) {
			srv := newTestServer(t, ClaudeCodeInfo{})
			srv.Start()
			t.Cleanup(func() { srv.Shutdown(context.Background()) })

			rec := postIngest(t, srv, kc.path, paddedIngestBody(t, kc.prefix("at-limit-"+kc.name), ingestBodyLimitBytes))

			assert.Equal(t, http.StatusOK, rec.Code)
			require.Eventually(t, func() bool {
				return countEventsForSession(t, srv, "at-limit-"+kc.name) == 1
			}, 10*time.Second, 10*time.Millisecond, "a body of exactly the limit must be accepted")
		})
	}
}

func TestHandleIngest_OversizedBodyLogsKindAndLimitButNoPayload(t *testing.T) {
	t.Parallel()

	srv := newTestServer(t, ClaudeCodeInfo{})
	srv.Start()
	t.Cleanup(func() { srv.Shutdown(context.Background()) })

	const secretMarker = "oversized-secret-prompt-marker"
	prefix := `{"hook_event_name":"UserPromptSubmit","session_id":"oversized-log","prompt":"` + secretMarker + `",`

	rec := postIngest(t, srv, "/ingest/"+testIngestToken+"/hook", paddedIngestBody(t, prefix, ingestBodyLimitBytes+1))
	require.Equal(t, http.StatusOK, rec.Code)

	logged := srv.logs.String()
	assert.NotContains(t, logged, secretMarker)
	assert.NotContains(t, logged, "aaaaaaaaaaaaaaaa")

	var warnLines []string
	for _, line := range strings.Split(logged, "\n") {
		if strings.Contains(line, `"level":"warn"`) && strings.Contains(line, `"kind":"hook"`) {
			warnLines = append(warnLines, line)
		}
	}
	require.Len(t, warnLines, 1, "one warn line naming the kind; log was: %s", logged)
	assert.Regexp(t, `20971520|20 ?MiB`, warnLines[0])
}

func TestIngestPipeline_SeqAssignmentAcrossHookAndStatusEndpoints(t *testing.T) {
	t.Parallel()

	// Seq assignment per claude_session_id, shared across both ingest endpoints
	// is exercised end-to-end through the real HTTP handlers rather than a direct
	// store call.
	srv := newTestServer(t, ClaudeCodeInfo{})
	srv.Start()
	t.Cleanup(func() { srv.Shutdown(context.Background()) })

	const session = "cross-endpoint-seq"

	// One real call through /hook (needs a genuine hook-event-name field to parse) interleaved
	// with a /status call for the same session — enough to prove the seq counter is
	// shared across both endpoints, since both funnel through the same
	// Store.InsertEvent call (internal/server/ingest.go's process()). The exhaustive,
	// endpoint-agnostic seq-assignment logic itself is unit-tested directly against
	// Store.InsertEvent in internal/store/store_test.go.
	postIngest(t, srv, "/ingest/"+testIngestToken+"/hook",
		claudecodetest.EnvelopedHookBody(1, "%12", "SessionStart", session))
	postIngest(t, srv, "/ingest/"+testIngestToken+"/status",
		`{"musterSession":1,"tmuxPane":"%12","payload":{"session_id":"`+session+`"}}`)

	require.Eventually(t, func() bool {
		return len(eventSeqsForSession(t, srv, session)) == 2
	}, 2*time.Second, 10*time.Millisecond)

	assert.Equal(t, []int{1, 2}, eventSeqsForSession(t, srv, session))
}

func TestIngestQueue_OverflowDropsCountsAndLogs(t *testing.T) {
	t.Parallel()

	// A full queue drops the job, counts it, and logs — it must
	// never block the caller. Build a tiny queue directly (bypassing the HTTP layer, which
	// would need a slow store to actually observe backpressure) and never start its
	// worker, so every enqueue after the buffer fills is an overflow.
	var logBuf strings.Builder
	logger := zerolog.New(&logBuf)
	q := newIngestQueue(nil, logger, 1, nil, nil, nil)

	q.enqueue(ingestJob{kind: claudecode.KindHook, body: []byte(`{}`)})
	q.enqueue(ingestJob{kind: claudecode.KindHook, body: []byte(`{}`)}) // overflow #1
	q.enqueue(ingestJob{kind: claudecode.KindHook, body: []byte(`{}`)}) // overflow #2

	assert.Equal(t, int64(2), q.dropped.Load())
	assert.Contains(t, logBuf.String(), "dropping event")
}

// Drain returns once every job enqueued before this call has been fully processed —
// through Observe, the reader's write record — by sending a marker job behind
// them on the same channel and waiting for the single worker to reach it. It returns
// ctx.Err() if that does not happen before ctx is done: nothing was queued (returns at
// once), and the worker is not running (blocks until the deadline) both fall out of this
// same wait, with no special-casing. Test-only: production code never waits on the
// ingest queue's own backpressure.
func (q *ingestQueue) Drain(ctx context.Context) error {
	ack := make(chan struct{})
	select {
	case q.ch <- ingestJob{drainAck: ack}:
	case <-ctx.Done():
		return ctx.Err()
	}
	select {
	case <-ack:
		return nil
	case <-ctx.Done():
		return ctx.Err()
	}
}

// TestIngestQueue_Drain_NothingQueuedReturnsImmediately covers the first
// half: with the worker running and nothing else on the channel, Drain's own marker job
// is reached at once — it must not wait out ctx's deadline.
func TestIngestQueue_Drain_NothingQueuedReturnsImmediately(t *testing.T) {
	t.Parallel()

	q := newIngestQueue(nil, zerolog.Nop(), 4, nil, nil, nil)
	q.Start()
	t.Cleanup(func() {
		stopCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		q.Stop(stopCtx)
	})

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	start := time.Now()
	require.NoError(t, q.Drain(ctx))
	assert.Less(t, time.Since(start), 500*time.Millisecond, "D3: nothing queued must return at once, not wait out ctx's deadline")
}

// TestIngestQueue_Drain_WorkerNotRunningBlocksToDeadline covers the second
// half: with no worker ever draining q.ch, Drain's marker job is enqueued (the channel has
// room) but never reached, so Drain blocks until ctx's own deadline and returns its error.
func TestIngestQueue_Drain_WorkerNotRunningBlocksToDeadline(t *testing.T) {
	t.Parallel()

	q := newIngestQueue(nil, zerolog.Nop(), 4, nil, nil, nil)
	// Deliberately never Start()ed.

	ctx, cancel := context.WithTimeout(context.Background(), 100*time.Millisecond)
	defer cancel()
	start := time.Now()
	err := q.Drain(ctx)

	require.ErrorIs(t, err, context.DeadlineExceeded)
	assert.GreaterOrEqual(t, time.Since(start), 100*time.Millisecond, "Drain must actually wait out the deadline, not return early")
}

func TestIngestQueue_EnqueueNeverBlocksWhenFull(t *testing.T) {
	t.Parallel()

	logger := zerolog.Nop()
	q := newIngestQueue(nil, logger, 1, nil, nil, nil)
	q.enqueue(ingestJob{kind: claudecode.KindHook, body: []byte(`{}`)})

	done := make(chan struct{})
	go func() {
		q.enqueue(ingestJob{kind: claudecode.KindHook, body: []byte(`{}`)})
		close(done)
	}()

	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("enqueue blocked on a full queue instead of dropping")
	}
}
