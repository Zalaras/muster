package server

import (
	"encoding/json"
	"errors"
	"net/http"
)

func (f *notifyFeature) mount(mux *http.ServeMux, guard func(http.Handler) http.Handler) {
	mux.Handle("PUT /api/notify/presence", guard(http.HandlerFunc(f.handlePresence)))
	mux.Handle("POST /api/notify/test", guard(http.HandlerFunc(f.handleTest)))
}

type presenceRequest struct {
	Tab        *string `json:"tab"`
	Visible    *bool   `json:"visible"`
	Focused    *bool   `json:"focused"`
	Permission *string `json:"permission"`
}

type presenceResponse struct {
	Browser *string `json:"browser"`
}

type notifyTestResponse struct {
	Channel *string `json:"channel"`
	Reason  *string `json:"reason"`
}

const msgUnknownTab = "no open /ws socket carries this tab id"

func decodePresence(r *http.Request) (id string, p tabPresence, msg string) {
	var req presenceRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		var typeErr *json.UnmarshalTypeError
		if errors.As(err, &typeErr) {
			return "", p, typeErr.Field + " must be a " + typeErr.Type.String()
		}
		return "", p, "invalid JSON body"
	}
	switch {
	case req.Tab == nil || *req.Tab == "":
		return "", p, "tab is required"
	case req.Visible == nil:
		return "", p, "visible is required"
	case req.Focused == nil:
		return "", p, "focused is required"
	case req.Permission == nil || !validPermission(*req.Permission):
		return "", p, "permission must be one of granted, denied, default, unsupported"
	}
	return *req.Tab, tabPresence{visible: *req.Visible, focused: *req.Focused, permission: *req.Permission}, ""
}

// handlePresence is PUT /api/notify/presence (kb:anchor/notify.presence): a tab reports
// whether it is visible and focused and what its browser allows.
func (f *notifyFeature) handlePresence(w http.ResponseWriter, r *http.Request) {
	id, p, msg := decodePresence(r)
	if msg != "" {
		writeJSONError(w, http.StatusBadRequest, "invalid_request", msg)
		return
	}
	if !f.setPresence(r.Context(), id, p) {
		writeJSONError(w, http.StatusNotFound, "unknown_tab", msgUnknownTab)
		return
	}
	writeJSON(w, http.StatusOK, presenceResponse{Browser: f.browserFor(r.Context(), id, r.RemoteAddr)})
}

// handleTest is POST /api/notify/test (kb:anchor/notify.test).
func (f *notifyFeature) handleTest(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Tab string `json:"tab"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Tab == "" {
		writeJSONError(w, http.StatusBadRequest, "invalid_request", "tab is required")
		return
	}
	channel, reason, found := f.test(r.Context(), req.Tab)
	if !found {
		writeJSONError(w, http.StatusNotFound, "unknown_tab", msgUnknownTab)
		return
	}
	writeJSON(w, http.StatusOK, notifyTestResponse{Channel: channel, Reason: reason})
}
