package cli

import "sort"

func CoveredRoutes() []string {
	seen := map[string]bool{}
	var out []string
	for _, cmd := range commands() {
		for _, r := range cmd.routes {
			if !seen[r] {
				seen[r] = true
				out = append(out, r)
			}
		}
	}
	sort.Strings(out)
	return out
}

func LeftOutRoutes() map[string]string {
	return map[string]string{
		"GET /auth":                      "the client sends the auth cookie itself instead of exchanging the token",
		"GET /api/browse":                "the launch dialog's folder listing; a shell lists folders",
		"POST /api/sessions/{id}/locate": "works around a browser hiding a dropped file's path",
		"PUT /api/notify/presence":       "a browser tab reports its own visibility and focus; a shell has no tab",
		"POST /api/notify/test":          "fires a test notification into one named browser tab; a shell has no tab",
		"GET /ws":                        "state returns the same data on request",
		"GET /ws/terminal/{id}":          "attaching a live terminal is held for later",
		"GET /ws/shell/{id}/{n}":         "attaching a live terminal is held for later",
		"GET /ws/global-shell":           "attaching a live terminal is held for later",
		"POST /api/global-shell":         "opening the global terminal waits for the work that lets a client drive a terminal",
		"POST /api/open-path":            "serves a terminal link's click; a shell runs open",
	}
}
