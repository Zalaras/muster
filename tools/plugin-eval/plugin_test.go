package main

import (
	"bytes"
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/cli"
)

const pluginDir = "../../internal/claudecode/plugin"

// cliCommands reads the command names out of `musterd help`, the CLI's own index.
func cliCommands(t *testing.T) []string {
	t.Helper()
	var out bytes.Buffer
	require.Equal(t, 0, cli.Run(context.Background(), []string{"help"}, cli.Streams{Out: &out, Err: &out}))
	_, list, found := strings.Cut(out.String(), "Commands:\n")
	require.True(t, found, "musterd help has no Commands block")
	var names []string
	for line := range strings.SplitSeq(list, "\n") {
		if !strings.HasPrefix(line, "  ") {
			break
		}
		use := regexp.MustCompile(`\s{2,}`).Split(strings.TrimSpace(line), 2)[0]
		var words []string
		for _, w := range strings.Fields(use) {
			if strings.ContainsAny(w[:1], "<[") {
				break
			}
			words = append(words, w)
		}
		names = append(names, strings.Join(words, " "))
	}
	require.Greater(t, len(names), 40, "the help parse lost the command list")
	return names
}

type pluginRules struct {
	allow, deny, needsApproval []string
	skill                      string
}

func readPlugin(t *testing.T) pluginRules {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(pluginDir, "settings.json"))
	require.NoError(t, err)
	var settings struct {
		Permissions struct {
			Allow []string `json:"allow"`
			Deny  []string `json:"deny"`
		} `json:"permissions"`
	}
	require.NoError(t, json.Unmarshal(raw, &settings))
	skill, err := os.ReadFile(filepath.Join(pluginDir, "skills", "cli", "SKILL.md"))
	require.NoError(t, err)

	prefixes := func(rules []string) []string {
		var out []string
		for _, r := range rules {
			if p, ok := strings.CutPrefix(r, "Bash(musterd "); ok {
				out = append(out, strings.TrimSuffix(p, ":*)"))
			}
		}
		return out
	}
	_, section, found := strings.Cut(string(skill), "\n## Needs approval\n")
	require.True(t, found, "SKILL.md has no Needs approval section")
	var needs []string
	for _, m := range regexp.MustCompile("`([a-z]+ [a-z-]+)`").FindAllStringSubmatch(section, -1) {
		needs = append(needs, m[1])
	}
	return pluginRules{allow: prefixes(settings.Permissions.Allow), deny: prefixes(settings.Permissions.Deny), needsApproval: needs, skill: string(skill)}
}

func covered(prefixes []string, command string) bool {
	for _, p := range prefixes {
		if command == p || strings.HasPrefix(command, p+" ") {
			return true
		}
	}
	return false
}

// A new CLI command has to be given a place: pre-approved, denied, or named as needing the
// user's approval. One with none of the three would prompt with no word about it in the skill.
func TestEveryCommandHasOnePermissionDecision(t *testing.T) {
	p := readPlugin(t)
	for _, name := range cliCommands(t) {
		decisions := 0
		for _, in := range []bool{covered(p.allow, name), covered(p.deny, name), covered(p.needsApproval, name)} {
			if in {
				decisions++
			}
		}
		assert.Equalf(t, 1, decisions, "musterd %s must be exactly one of: allowed in settings.json, denied there, or listed under Needs approval in SKILL.md", name)
	}
}

func TestSkillIndexNamesEveryCommand(t *testing.T) {
	p := readPlugin(t)
	for _, name := range cliCommands(t) {
		if covered(p.deny, name) && name != "prefs" {
			continue
		}
		assert.Truef(t, strings.Contains(p.skill, "`"+name+"`") || strings.Contains(p.skill, "`"+name+" "),
			"SKILL.md does not index musterd %s", name)
	}
}

func TestPermissionRulesNameOnlyRealCommands(t *testing.T) {
	p := readPlugin(t)
	commands := cliCommands(t)
	for _, prefix := range append(append([]string{}, p.allow...), p.needsApproval...) {
		if prefix == "help" {
			continue
		}
		known := false
		for _, name := range commands {
			known = known || name == prefix || strings.HasPrefix(name, prefix+" ")
		}
		assert.Truef(t, known, "the plugin names musterd %s, which the CLI does not have", prefix)
	}
}

func TestSkillStaysAShortIndex(t *testing.T) {
	p := readPlugin(t)
	assert.Less(t, len(strings.Fields(p.skill)), 700, "the skill is an index pointing at musterd help, not a manual")
	assert.Contains(t, p.skill, "!`printenv MUSTER_SESSION`", "the literal session id is what keeps commands free of a variable")
	assert.Contains(t, p.skill, "musterd help <command>")
}
