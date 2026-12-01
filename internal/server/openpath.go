package server

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"

	"github.com/rs/zerolog"
)

const (
	defaultOpenCmd     = "open"
	openCmdTimeout     = 10 * time.Second
	maxOpenPathBody    = 64 << 10
	msgOpenPathFailed  = "couldn't open the path; see the daemon log"
	openActionOpened   = "opened"
	openActionRevealed = "revealed"
)

var revealExtensions = map[string]bool{
	".app": true, ".command": true, ".tool": true, ".terminal": true, ".pkg": true,
	".mpkg": true, ".workflow": true, ".action": true, ".prefpane": true,
	".jar": true, ".fileloc": true, ".inetloc": true,
}

type openPathRequest struct {
	Path string `json:"path"`
}

type openPathResponse struct {
	Action string `json:"action"`
}

type openRunner func(ctx context.Context, name string, args ...string) error

func execOpen(ctx context.Context, name string, args ...string) error {
	return exec.CommandContext(ctx, name, args...).Run()
}

type openPathFeature struct {
	cmd string
	run openRunner
	log zerolog.Logger
}

func newOpenPathFeature(cmd string, run openRunner, log zerolog.Logger) *openPathFeature {
	if cmd == "" {
		cmd = defaultOpenCmd
	}
	if run == nil {
		run = execOpen
	}
	return &openPathFeature{cmd: cmd, run: run, log: log}
}

func (f *openPathFeature) mount(mux *http.ServeMux, guard func(http.Handler) http.Handler) {
	mux.Handle("POST /api/open-path", guard(http.HandlerFunc(f.handleOpenPath)))
}

func (f *openPathFeature) handleOpenPath(w http.ResponseWriter, r *http.Request) {
	var req openPathRequest
	r.Body = http.MaxBytesReader(w, r.Body, maxOpenPathBody)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSONError(w, http.StatusBadRequest, "bad_request", "invalid body")
		return
	}
	ctx := context.WithoutCancel(r.Context())
	action, err := f.openPath(ctx, req.Path)
	switch {
	case errors.Is(err, errInvalidOpenPath):
		writeJSONError(w, http.StatusBadRequest, "bad_request", "invalid body")
	case errors.Is(err, fs.ErrNotExist):
		writeJSONError(w, http.StatusNotFound, "not_found", "no such file or directory")
	case err != nil:
		f.log.Error().Err(err).Str("open_cmd", f.cmd).Msg("opening path failed")
		writeJSONError(w, http.StatusInternalServerError, "open_failed", msgOpenPathFailed)
	default:
		writeJSON(w, http.StatusOK, openPathResponse{Action: action})
	}
}

var errInvalidOpenPath = errors.New("invalid open path")

func (f *openPathFeature) openPath(ctx context.Context, raw string) (string, error) {
	path, ok := expandOpenPath(raw)
	if !ok {
		return "", errInvalidOpenPath
	}
	reveal, err := mustReveal(path)
	if err != nil {
		return "", err
	}
	args, action := []string{path}, openActionOpened
	if reveal {
		args, action = []string{"-R", path}, openActionRevealed
	}
	ctx, cancel := context.WithTimeout(ctx, openCmdTimeout)
	defer cancel()
	if err := f.run(ctx, f.cmd, args...); err != nil {
		return "", err
	}
	return action, nil
}

func expandOpenPath(raw string) (string, bool) {
	switch {
	case raw == "~" || strings.HasPrefix(raw, "~/"):
		home, err := os.UserHomeDir()
		if err != nil {
			return "", false
		}
		return filepath.Join(home, raw[1:]), true
	case strings.HasPrefix(raw, "/"):
		return filepath.Clean(raw), true
	default:
		return "", false
	}
}

func mustReveal(path string) (bool, error) {
	resolved, err := filepath.EvalSymlinks(path)
	if err != nil {
		return false, err
	}
	info, err := os.Stat(resolved)
	if err != nil {
		return false, err
	}
	if revealExtensions[strings.ToLower(filepath.Ext(resolved))] {
		return true, nil
	}
	return info.Mode().IsRegular() && info.Mode().Perm()&0o111 != 0, nil
}
