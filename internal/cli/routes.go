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
		"GET /ws":                        "state returns the same data on request",
		"GET /ws/terminal/{id}":          "attaching a live terminal is held for later",
		"GET /ws/shell/{id}/{n}":         "attaching a live terminal is held for later",
	}
}
