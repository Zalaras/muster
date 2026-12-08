package clientauth

import "net"

const DataDirEnvVar = "MUSTER_DATA_DIR"

const (
	TokensFileName = "tokens.json"
	CookieBaseName = "muster_auth"
)

type TokensFile struct {
	DashboardURL string `json:"dashboardUrl"`
	UIToken      string `json:"uiToken"`
	IngestToken  string `json:"ingestToken"`
}

func CookieName(host string) string {
	if _, port, err := net.SplitHostPort(host); err == nil && port != "" {
		return CookieBaseName + "_" + port
	}
	return CookieBaseName
}
