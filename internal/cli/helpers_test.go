package cli

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/clientauth"
)

const (
	testUIToken     = "UITOKEN-0123456789abcdef"
	testIngestToken = "INGESTTOKEN-fedcba9876543210"
)

type seen struct {
	Method string
	Path   string
	Query  string
	Body   string
	Cookie string
}

type canned struct {
	status int
	body   string
}

type fakeDaemon struct {
	t       *testing.T
	srv     *httptest.Server
	dataDir string
	mu      sync.Mutex
	reqs    []seen
	replies map[string]canned
	deflt   canned
}

func newFakeDaemon(t *testing.T) *fakeDaemon {
	t.Helper()
	f := &fakeDaemon{t: t, replies: map[string]canned{}, deflt: canned{status: 200, body: `{}`}}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		f.mu.Lock()
		f.reqs = append(f.reqs, seen{r.Method, r.URL.Path, r.URL.RawQuery, string(b), r.Header.Get("Cookie")})
		rep, ok := f.replies[r.Method+" "+r.URL.Path]
		f.mu.Unlock()
		if !ok {
			rep = f.deflt
		}
		w.WriteHeader(rep.status)
		_, _ = io.WriteString(w, rep.body)
	}))
	t.Cleanup(f.srv.Close)
	f.dataDir = writeTokens(t, f.srv.URL)
	return f
}

func (f *fakeDaemon) reply(method, path string, status int, body string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.replies[method+" "+path] = canned{status, body}
}

func (f *fakeDaemon) requests() []seen {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]seen(nil), f.reqs...)
}

func writeTokens(t *testing.T, baseURL string) string {
	t.Helper()
	dir := t.TempDir()
	b, err := json.Marshal(map[string]string{
		"dashboardUrl": baseURL + "/auth?token=" + testUIToken,
		"uiToken":      testUIToken,
		"ingestToken":  testIngestToken,
	})
	require.NoError(t, err)
	require.NoError(t, os.WriteFile(filepath.Join(dir, clientauth.TokensFileName), b, 0o600))
	return dir
}

type result struct {
	code   int
	stdout string
	stderr string
}

func runCLI(t *testing.T, dataDir, stdin string, args ...string) result {
	t.Helper()
	return runBare(t, stdin, append(append([]string(nil), args...), "-data-dir", dataDir)...)
}

func runBare(t *testing.T, stdin string, full ...string) result {
	t.Helper()
	var out, errb bytes.Buffer
	code := Run(context.Background(), full, Streams{In: strings.NewReader(stdin), Out: &out, Err: &errb})
	return result{code: code, stdout: out.String(), stderr: errb.String()}
}

func quote(s string) string {
	b, err := json.Marshal(s)
	if err != nil {
		panic(err)
	}
	return string(b)
}

func hostOf(t *testing.T, rawURL string) string {
	t.Helper()
	u, err := url.Parse(rawURL)
	require.NoError(t, err)
	return u.Host
}
