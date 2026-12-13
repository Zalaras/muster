package clientauth

import (
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"os"
	"path/filepath"

	"github.com/Zalaras/muster/internal/atomicfile"
)

const (
	DataDirEnvVar  = "MUSTER_DATA_DIR"
	SessionEnvVar  = "MUSTER_SESSION"
	TokensFileName = "tokens.json"
	CookieBaseName = "muster_auth"
)

const tokensFileMode = 0o600

type TokensFile struct {
	DashboardURL string `json:"dashboardUrl"`
	UIToken      string `json:"uiToken"`
	IngestToken  string `json:"ingestToken"`
}

var errNoUIToken = errors.New("no uiToken")

type NotTokensFileError struct{ Err error }

func (e *NotTokensFileError) Error() string { return e.Err.Error() }
func (e *NotTokensFileError) Unwrap() error { return e.Err }

func DefaultDataDir() string {
	if home, err := os.UserHomeDir(); err == nil {
		return filepath.Join(home, "Library", "Application Support", "Muster")
	}
	return "muster-data"
}

func CookieName(host string) string {
	if _, port, err := net.SplitHostPort(host); err == nil && port != "" {
		return CookieBaseName + "_" + port
	}
	return CookieBaseName
}

func WriteTokens(dataDir string, tf TokensFile) error {
	b, err := json.MarshalIndent(tf, "", "  ")
	if err != nil {
		return fmt.Errorf("encoding tokens file: %w", err)
	}
	path := filepath.Join(dataDir, TokensFileName)
	if err := atomicfile.Write(path, b, tokensFileMode); err != nil {
		return fmt.Errorf("writing %s: %w", path, err)
	}
	if err := os.Chmod(path, tokensFileMode); err != nil {
		return fmt.Errorf("chmod %s: %w", path, err)
	}
	return nil
}

func ReadTokens(dataDir string) (TokensFile, error) {
	b, err := os.ReadFile(filepath.Join(dataDir, TokensFileName))
	if err != nil {
		return TokensFile{}, err
	}
	var tf TokensFile
	if err := json.Unmarshal(b, &tf); err != nil {
		return TokensFile{}, &NotTokensFileError{Err: err}
	}
	if tf.UIToken == "" {
		return TokensFile{}, &NotTokensFileError{Err: errNoUIToken}
	}
	return tf, nil
}
