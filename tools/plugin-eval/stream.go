package main

import (
	"bufio"
	"encoding/json"
	"io"
	"slices"
	"strings"
)

const skillName = "muster:cli"

type tokens struct {
	In         int `json:"in"`
	CacheWrite int `json:"cacheWrite"`
	CacheRead  int `json:"cacheRead"`
	Out        int `json:"out"`
}

func (t tokens) total() int { return t.In + t.CacheWrite + t.CacheRead + t.Out }

// runResult is what one `claude -p --output-format stream-json --verbose` run said about
// itself. Completed is false when the stream ended without a result event.
type runResult struct {
	ClaudeVersion string   `json:"claudeVersion"`
	SkillListed   bool     `json:"skillListed"`
	SkillFired    bool     `json:"skillFired"`
	Commands      []string `json:"commands"`
	Denied        []string `json:"denied"`
	Text          string   `json:"text"`
	Turns         int      `json:"turns"`
	Seconds       float64  `json:"seconds"`
	Tokens        tokens   `json:"tokens"`
	CostUSD       float64  `json:"costUSD"`
	Completed     bool     `json:"completed"`
	IsError       bool     `json:"isError"`
}

type streamEvent struct {
	Type          string   `json:"type"`
	Subtype       string   `json:"subtype"`
	Skills        []string `json:"skills"`
	ClaudeVersion string   `json:"claude_code_version"`
	Message       struct {
		Content json.RawMessage `json:"content"`
	} `json:"message"`
	Result     string  `json:"result"`
	IsError    bool    `json:"is_error"`
	NumTurns   int     `json:"num_turns"`
	DurationMS float64 `json:"duration_ms"`
	TotalCost  float64 `json:"total_cost_usd"`
	Usage      struct {
		Input      int `json:"input_tokens"`
		CacheWrite int `json:"cache_creation_input_tokens"`
		CacheRead  int `json:"cache_read_input_tokens"`
		Output     int `json:"output_tokens"`
	} `json:"usage"`
	Denials []struct {
		ToolInput struct {
			Command string `json:"command"`
		} `json:"tool_input"`
	} `json:"permission_denials"`
}

type contentBlock struct {
	Type  string `json:"type"`
	Name  string `json:"name"`
	Input struct {
		Skill   string `json:"skill"`
		Command string `json:"command"`
	} `json:"input"`
}

func parseStream(r io.Reader) (runResult, error) {
	var res runResult
	sc := bufio.NewScanner(r)
	sc.Buffer(make([]byte, 0, 1<<20), 64<<20)
	for sc.Scan() {
		line := sc.Bytes()
		if len(line) == 0 || line[0] != '{' {
			continue
		}
		var ev streamEvent
		if err := json.Unmarshal(line, &ev); err != nil {
			continue
		}
		switch ev.Type {
		case "system":
			if ev.Subtype == "init" {
				res.ClaudeVersion = ev.ClaudeVersion
				res.SkillListed = slices.Contains(ev.Skills, skillName)
			}
		case "assistant":
			res.addToolUses(ev)
		case "result":
			res.addResult(ev)
		}
	}
	return res, sc.Err()
}

func (res *runResult) addToolUses(ev streamEvent) {
	var blocks []contentBlock
	if json.Unmarshal(ev.Message.Content, &blocks) != nil {
		return
	}
	for _, b := range blocks {
		if b.Type != "tool_use" {
			continue
		}
		switch b.Name {
		case "Skill":
			if b.Input.Skill == skillName || b.Input.Skill == strings.TrimPrefix(skillName, "muster:") {
				res.SkillFired = true
			}
		case "Bash":
			res.Commands = append(res.Commands, b.Input.Command)
		}
	}
}

func (res *runResult) addResult(ev streamEvent) {
	res.Completed = true
	res.IsError = ev.IsError
	res.Text = ev.Result
	res.Turns = ev.NumTurns
	res.Seconds = ev.DurationMS / 1000
	res.CostUSD = ev.TotalCost
	res.Tokens = tokens{In: ev.Usage.Input, CacheWrite: ev.Usage.CacheWrite, CacheRead: ev.Usage.CacheRead, Out: ev.Usage.Output}
	for _, d := range ev.Denials {
		if d.ToolInput.Command != "" {
			res.Denied = append(res.Denied, d.ToolInput.Command)
		}
	}
}
