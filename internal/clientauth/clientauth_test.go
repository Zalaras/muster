package clientauth

import (
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"sync"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestCookieName(t *testing.T) {
	cases := []struct{ host, want string }{
		{"127.0.0.1:8080", "muster_auth_8080"},
		{"localhost:9", "muster_auth_9"},
		{"[::1]:7000", "muster_auth_7000"},
		{"localhost", "muster_auth"},
		{"localhost:", "muster_auth"},
		{"", "muster_auth"},
	}
	for _, tc := range cases {
		t.Run(tc.host, func(t *testing.T) {
			assert.Equal(t, tc.want, CookieName(tc.host))
		})
	}
	assert.NotEqual(t, CookieName("127.0.0.1:1"), CookieName("127.0.0.1:2"))
}

func TestTokensFileKeys(t *testing.T) {
	assert.Equal(t, "tokens.json", TokensFileName)
	b, err := json.Marshal(TokensFile{DashboardURL: "http://h/auth?token=u", UIToken: "u", IngestToken: "i"})
	require.NoError(t, err)
	var raw map[string]string
	require.NoError(t, json.Unmarshal(b, &raw))
	assert.Equal(t, map[string]string{"dashboardUrl": "http://h/auth?token=u", "uiToken": "u", "ingestToken": "i"}, raw)

	var back TokensFile
	require.NoError(t, json.Unmarshal([]byte(`{"dashboardUrl":"d","uiToken":"u","ingestToken":"i","extra":1}`), &back))
	assert.Equal(t, TokensFile{DashboardURL: "d", UIToken: "u", IngestToken: "i"}, back)
}

func TestWriteTokens_ReplacesTheFileRatherThanRewritingIt(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	path := filepath.Join(dir, TokensFileName)

	require.NoError(t, WriteTokens(dir, TokensFile{DashboardURL: "http://127.0.0.1:8765", UIToken: "ui-one", IngestToken: "ingest-one"}))
	before, err := os.Stat(path)
	require.NoError(t, err)

	require.NoError(t, WriteTokens(dir, TokensFile{DashboardURL: "http://127.0.0.1:8765", UIToken: "ui-two", IngestToken: "ingest-two"}))
	after, err := os.Stat(path)
	require.NoError(t, err)

	assert.False(t, os.SameFile(before, after), "the tokens file was rewritten in place")
}

func TestWriteTokens_ReaderNeverSeesAPartWrittenFile(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	values := [2]string{"ui-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "ui-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"}
	write := func(i int) error {
		return WriteTokens(dir, TokensFile{DashboardURL: "http://127.0.0.1:8765", UIToken: values[i%2], IngestToken: "ingest"})
	}
	require.NoError(t, write(0))

	stop := make(chan struct{})
	var wg sync.WaitGroup
	wg.Add(1)
	go func() {
		defer wg.Done()
		for i := 0; ; i++ {
			select {
			case <-stop:
				return
			default:
			}
			_ = write(i)
		}
	}()

	const reads = 20000
	bad := 0
	for range reads {
		tf, err := ReadTokens(dir)
		if err != nil || (tf.UIToken != values[0] && tf.UIToken != values[1]) {
			bad++
		}
	}
	close(stop)
	wg.Wait()

	assert.Zero(t, bad, "reads that failed to decode or carried neither token value")
}

func TestWriteTokens_ForcesMode0600OnIdenticalRewrite(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	path := filepath.Join(dir, TokensFileName)
	tf := TokensFile{DashboardURL: "http://127.0.0.1:8765", UIToken: "ui", IngestToken: "ingest"}

	require.NoError(t, WriteTokens(dir, tf))
	require.NoError(t, os.Chmod(path, 0o644))
	require.NoError(t, WriteTokens(dir, tf))

	info, err := os.Stat(path)
	require.NoError(t, err)
	assert.Equal(t, os.FileMode(0o600), info.Mode().Perm())
}

func TestReadTokens(t *testing.T) {
	t.Parallel()
	valid := TokensFile{DashboardURL: "http://h/auth?token=u", UIToken: "u", IngestToken: "i"}

	cases := []struct {
		name     string
		setup    func(t *testing.T, dir string)
		wantErr  bool
		notFile  bool
		isErr    error
		asSyntax bool
		want     TokensFile
	}{
		{name: "valid file round-trips", setup: func(t *testing.T, dir string) { require.NoError(t, WriteTokens(dir, valid)) }, want: valid},
		{name: "missing file wraps ErrNotExist", wantErr: true, isErr: fs.ErrNotExist,
			setup: func(*testing.T, string) {}},
		{name: "unreadable file is the raw read error, not a tokens-file error", wantErr: true,
			setup: func(t *testing.T, dir string) {
				require.NoError(t, os.Mkdir(filepath.Join(dir, TokensFileName), 0o700))
			}},
		{name: "not JSON wraps the decode error", wantErr: true, notFile: true, asSyntax: true,
			setup: func(t *testing.T, dir string) {
				require.NoError(t, os.WriteFile(filepath.Join(dir, TokensFileName), []byte("{not json"), 0o600))
			}},
		{name: "empty file wraps the decode error", wantErr: true, notFile: true, asSyntax: true,
			setup: func(t *testing.T, dir string) {
				require.NoError(t, os.WriteFile(filepath.Join(dir, TokensFileName), nil, 0o600))
			}},
		{name: "no uiToken", wantErr: true, notFile: true, isErr: errNoUIToken,
			setup: func(t *testing.T, dir string) {
				require.NoError(t, os.WriteFile(filepath.Join(dir, TokensFileName), []byte(`{"dashboardUrl":"d","ingestToken":"i"}`), 0o600))
			}},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			dir := t.TempDir()
			tc.setup(t, dir)

			got, err := ReadTokens(dir)
			if !tc.wantErr {
				require.NoError(t, err)
				assert.Equal(t, tc.want, got)
				return
			}
			require.Error(t, err)
			assert.Zero(t, got)
			var notFile *NotTokensFileError
			assert.Equal(t, tc.notFile, errors.As(err, &notFile))
			if tc.isErr != nil {
				require.ErrorIs(t, err, tc.isErr)
			}
			if tc.asSyntax {
				var syn *json.SyntaxError
				assert.ErrorAs(t, err, &syn, "the JSON error stays reachable")
			}
		})
	}
}
