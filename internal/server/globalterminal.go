package server

import (
	"context"
	"net/http"
	"os"

	"github.com/coder/websocket"
	"github.com/rs/zerolog"

	"github.com/Zalaras/muster/internal/tmux"
)

type globalShellResponse struct {
	Created bool `json:"created"`
}

type globalTerminalFeature struct {
	registry  *shellRegistry
	terminals *terminalRegistry
	attach    attachFunc
	scroll    shellScroller
	log       zerolog.Logger
}

func newGlobalTerminalFeature(registry *shellRegistry, terminals *terminalRegistry, attach attachFunc, scroll shellScroller, log zerolog.Logger) *globalTerminalFeature {
	return &globalTerminalFeature{registry: registry, terminals: terminals, attach: attach, scroll: scroll, log: log}
}

func (f *globalTerminalFeature) mount(mux *http.ServeMux, guard func(http.Handler) http.Handler) {
	mux.Handle("POST /api/global-shell", guard(http.HandlerFunc(f.handleEnsure)))
	mux.Handle("GET /ws/global-shell", guard(http.HandlerFunc(f.handleAttach)))
}

func (f *globalTerminalFeature) handleEnsure(w http.ResponseWriter, r *http.Request) {
	home, err := os.UserHomeDir()
	if err != nil {
		writeDirectoryMissing(w, "~")
		return
	}
	if info, serr := os.Stat(home); serr != nil || !info.IsDir() {
		writeDirectoryMissing(w, home)
		return
	}
	created, err := f.registry.EnsureGlobal(context.WithoutCancel(r.Context()), home)
	if err != nil {
		f.log.Error().Err(err).Msg("spawning global shell failed")
		writeJSONError(w, http.StatusInternalServerError, "shell_spawn_failed", msgShellSpawnFailed)
		return
	}
	writeJSON(w, http.StatusOK, globalShellResponse{Created: created})
}

func (f *globalTerminalFeature) handleAttach(w http.ResponseWriter, r *http.Request) {
	exists, err := f.registry.PaneExists(r.Context(), tmux.GlobalShellSessionName)
	if err != nil {
		f.log.Error().Err(err).Msg("checking global shell pane failed")
		writeJSONError(w, http.StatusInternalServerError, "internal_error", msgInternalError)
		return
	}
	if !exists {
		writeJSONError(w, http.StatusConflict, "no_shell", "terminal is not running")
		return
	}

	attachAndPump(w, r, f.log, f.terminals, nil, 0, f.attach, terminalPump{
		target: tmux.GlobalShellSessionName,
		key:    terminalKey{surface: surfaceGlobal},
		socketToPTY: func(ctx context.Context, c *websocket.Conn, bridge paneConn) {
			pumpShellSocketToPTY(ctx, f.log, c, bridge, f.scroll, tmux.GlobalShellSessionName)
		},
	})
}
