package clientauth

import (
	"encoding/json"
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
