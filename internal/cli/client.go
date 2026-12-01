package cli

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"time"

	"github.com/Zalaras/muster/internal/clientauth"
)

const (
	requestTimeout = 2 * time.Minute
)

func DefaultDataDir() string {
	if home, err := os.UserHomeDir(); err == nil {
		return filepath.Join(home, "Library", "Application Support", "Muster")
	}
	return "muster-data"
}

type daemon struct {
	base   string
	host   string
	cookie string
	http   *http.Client
}

func locate(dataDir string) (*daemon, error) {
	b, err := os.ReadFile(filepath.Join(dataDir, clientauth.TokensFileName))
	if errors.Is(err, fs.ErrNotExist) {
		return nil, unreachablef("no %s in %s: Muster has not run with that data directory (%w)", clientauth.TokensFileName, dataDir, err)
	}
	if err != nil {
		return nil, unreachablef("cannot read %s in %s: %w", clientauth.TokensFileName, dataDir, err)
	}
	var tf clientauth.TokensFile
	if jerr := json.Unmarshal(b, &tf); jerr != nil {
		return nil, unreachablef("%s in %s is not a Muster tokens file: %w", clientauth.TokensFileName, dataDir, jerr)
	}
	if tf.UIToken == "" {
		return nil, unreachablef("%s in %s is not a Muster tokens file: no uiToken", clientauth.TokensFileName, dataDir)
	}
	u, err := url.Parse(tf.DashboardURL)
	if err != nil || u.Host == "" || u.Scheme == "" {
		return nil, unreachablef("%s in %s names no daemon address", clientauth.TokensFileName, dataDir)
	}
	return &daemon{
		base:   u.Scheme + "://" + u.Host,
		host:   u.Host,
		cookie: clientauth.CookieName(u.Host) + "=" + tf.UIToken,
		http:   &http.Client{Timeout: requestTimeout, CheckRedirect: noRedirect},
	}, nil
}

func noRedirect(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }

type reply struct {
	status int
	body   []byte
}

type envelope struct {
	Error struct {
		Message string `json:"message"`
	} `json:"error"`
}

func versionHint(status int) error {
	return refusedf("the daemon answered HTTP %d, which is not a Muster answer; the running daemon may be a different version from this musterd", status)
}

func (d *daemon) do(ctx context.Context, method, path string, query url.Values, body []byte) (*reply, error) {
	target := d.base + path
	if len(query) > 0 {
		target += "?" + query.Encode()
	}
	req, err := http.NewRequestWithContext(ctx, method, target, bytes.NewReader(body))
	if err != nil {
		return nil, usagef("cannot build a request for %s: %w", path, err)
	}
	req.Header.Set("Cookie", d.cookie)
	if len(body) > 0 {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := d.http.Do(req)
	if err != nil {
		return nil, d.unreachable(err)
	}
	defer func() { _ = resp.Body.Close() }()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, d.unreachable(err)
	}
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		var env envelope
		if json.Unmarshal(data, &env) == nil && env.Error.Message != "" {
			return nil, refusedf("%s", env.Error.Message)
		}
		return nil, versionHint(resp.StatusCode)
	}
	return &reply{status: resp.StatusCode, body: data}, nil
}

func (d *daemon) unreachable(err error) error {
	if errors.Is(err, context.DeadlineExceeded) || isTimeout(err) {
		return unreachablef("musterd at %s did not answer in time: %w", d.host, err)
	}
	return unreachablef("musterd is not running at %s: %w", d.host, err)
}

func isTimeout(err error) bool {
	var ne net.Error
	return errors.As(err, &ne) && ne.Timeout()
}
