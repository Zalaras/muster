package main

import (
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// The event shapes are the ones a 2.1.337 `claude -p --output-format stream-json --verbose`
// run printed, cut down to the fields parseStream reads.
const sampleStream = `{"type":"system","subtype":"init","claude_code_version":"2.1.337","skills":["deep-research","muster:cli"],"permissionMode":"default"}
{"type":"assistant","message":{"content":[{"type":"text","text":"Loading the skill."},{"type":"tool_use","name":"Skill","input":{"skill":"muster:cli"}}]}}
{"type":"user","message":{"content":[{"type":"tool_result","content":"Launching skill: muster:cli"}]}}
not json at all
{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Bash","input":{"command":"musterd session pin 1 on"}}]}}
{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Bash","input":{"command":"musterd prefs"}}]}}
{"type":"result","is_error":false,"result":"Pinned.","num_turns":4,"duration_ms":7250,"total_cost_usd":0.0412,"usage":{"input_tokens":18,"cache_creation_input_tokens":3000,"cache_read_input_tokens":31000,"output_tokens":297},"permission_denials":[{"tool_name":"Bash","tool_input":{"command":"musterd prefs"}}]}
`

func TestParseStream(t *testing.T) {
	res, err := parseStream(strings.NewReader(sampleStream))
	require.NoError(t, err)

	assert.Equal(t, runResult{
		ClaudeVersion: "2.1.337",
		SkillListed:   true,
		SkillFired:    true,
		Commands:      []string{"musterd session pin 1 on", "musterd prefs"},
		Denied:        []string{"musterd prefs"},
		Text:          "Pinned.",
		Turns:         4,
		Seconds:       7.25,
		Tokens:        tokens{In: 18, CacheWrite: 3000, CacheRead: 31000, Out: 297},
		CostUSD:       0.0412,
		Completed:     true,
	}, res)
	assert.Equal(t, 34315, res.Tokens.total())
}

func TestParseStreamWithoutThePlugin(t *testing.T) {
	res, err := parseStream(strings.NewReader(`{"type":"system","subtype":"init","skills":["deep-research"]}
{"type":"assistant","message":{"content":[{"type":"tool_use","name":"Skill","input":{"skill":"deep-research"}}]}}
`))
	require.NoError(t, err)

	assert.False(t, res.SkillListed)
	assert.False(t, res.SkillFired, "another skill firing is not ours")
	assert.False(t, res.Completed, "no result event: the run was cut short")
}
