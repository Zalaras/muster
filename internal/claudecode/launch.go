package claudecode

import "slices"

// PermissionDefault, PermissionPlan, PermissionAcceptEdits and PermissionAuto are every
// value Claude Code's `--permission-mode` flag accepts (kb:fact/permission-mode-flag-on-wire)
// — Claude-Code-format vocabulary, so this package is its one owner (CLAUDE.md hard
// rule). internal/session's PermissionMode constants derive from these (session already
// imports claudecode, so that direction never cycles); internal/server validates
// incoming requests through whichever of the two it already has in hand.
const (
	PermissionDefault     = "default"
	PermissionPlan        = "plan"
	PermissionAcceptEdits = "acceptEdits"
	PermissionAuto        = "auto"
	// PermissionBypass is Claude Code's danger mode (kb:adr/launch-bypass-offered-with-danger-guardrails):
	// every tool call runs unprompted. Claude Code's own bypass warning blocks startup
	// like the trust prompt (kb:fact/bypass-acceptance-blocks-startup) — Muster never
	// answers it.
	PermissionBypass = "bypassPermissions"
)

// PermissionModes lists every value above, in the order ValidPermissionMode's error
// text (internal/server/launcher.go) reports them.
var PermissionModes = []string{PermissionDefault, PermissionPlan, PermissionAcceptEdits, PermissionAuto, PermissionBypass}

// ValidPermissionMode reports whether s is one of PermissionModes.
func ValidPermissionMode(s string) bool {
	return slices.Contains(PermissionModes, s)
}

const (
	EffortLow    = "low"
	EffortMedium = "medium"
	EffortHigh   = "high"
	EffortXHigh  = "xhigh"
	EffortMax    = "max"
)

var EffortLevels = []string{EffortLow, EffortMedium, EffortHigh, EffortXHigh, EffortMax}

func ValidEffort(s string) bool {
	return slices.Contains(EffortLevels, s)
}

// LaunchParams are the neutral inputs to building the `claude` CLI invocation
// (kb:anchor/sessions.create). BuildArgv assembles argv from these values as given: it
// never re-validates PermissionMode against PermissionModes (see BuildArgv's own doc),
// so validating a value here, or deliberately not, is the caller's job.
type LaunchParams struct {
	Model          string // optional; empty omits --model (a resume-from-list never names one — the transcript's own model already comes back)
	Title          string // optional; empty omits --name
	PermissionMode string // any non-empty value is sent verbatim via --permission-mode, whether or not it's in PermissionModes (kb:adr/launch-resume-passes-any-recorded-mode); empty omits the flag
	Effort         string

	ResumeSessionID string

	PluginDataDir string
}

// BuildArgv returns the full argv (binary included) for launching `claude` with p.
// Every non-empty PermissionMode is sent as an explicit flag verbatim, "default"
// included: with no flag at all Claude Code starts in its own configured default, which
// the 2026-09-23 probe measured as auto on the developer's machine, not manual
// (kb:fact/permission-mode-no-flag-follows-configured-default) — omitting the flag for
// "default" no longer means manual. BuildArgv trusts the string outright rather than
// re-validating it against ValidPermissionMode a second time (validation, or its
// deliberate absence, is the caller's job, per LaunchParams' own doc): a resume-from-list
// passes its transcript's recorded mode through unchanged even when it names one the
// launch form itself never offers, such as dontAsk (kb:adr/launch-resume-passes-any-recorded-mode).
// An empty PermissionMode — never produced by any of this package's own callers today —
// omits the flag.
func BuildArgv(binary string, p LaunchParams) []string {
	args := []string{binary}
	if p.Model != "" {
		args = append(args, "--model", p.Model)
	}
	if p.ResumeSessionID != "" {
		args = append(args, "--resume", p.ResumeSessionID)
	}
	if p.Title != "" {
		args = append(args, "--name", p.Title)
	}
	if p.PermissionMode != "" {
		args = append(args, "--permission-mode", p.PermissionMode)
	}
	if p.Effort != "" {
		args = append(args, "--effort", p.Effort)
	}
	if p.PluginDataDir != "" {
		args = append(args, "--plugin-dir", PluginDir(p.PluginDataDir), "--settings", PluginSettingsPath(p.PluginDataDir))
	}
	return args
}

// ScrollSpeed is the mouse-wheel scroll rate, in lines per notch, handed to Claude Code's
// TUI via CLAUDE_CODE_SCROLL_SPEED. Claude Code owns the wheel — its TUI enables mouse
// tracking (1000/1002/1003 plus SGR 1006) whether or not tmux is in the loop
// (spikes/S6-scroll-bandwidth.md) — so this is the only lever Muster has over scroll
// distance; nothing in the dashboard or in tmux can widen it
// (kb:adr/surfaces-scroll-speed-via-launch-env).
//
// Why 5: Claude Code's own default measured ~1 line per notch (9 lines over 10 notches)
// against 17 lines for a single PageUp on the same screen, which is the "scrolling is
// slow" half of issue #13. 5 is the conventional terminal wheel step of 3 rounded up
// toward that PageUp distance, and measured 4.9 lines/notch end to end through a
// Muster-launched session. Values above ~10 are unverified: a higher setting ran off the
// top of its 120-line transcript before the rate could be read, so proportionality is
// confirmed at 5 and assumed, not measured, beyond it (spikes/S6-scroll-bandwidth.md).
//
// UNSUPPORTED INTERFACE: the variable is absent from `claude --help` and was found by
// reading strings out of the binary; it carries no compatibility promise
// (kb:fact/scroll-speed-env-present). Measured on 2.1.259, inside the verified range
// declared in docs/claude-code-versions.md; these numbers want re-confirming if a future
// canary run pushes the verified ceiling past that build. `make canary`'s static tier
// asserts this variable's presence (by name, read from LaunchEnv()) in the installed
// binary, which catches an upstream rename or removal; it does not catch a change in the
// variable's effect on scroll rate — that stays a manual re-measurement against
// spikes/S6-scroll-bandwidth.md.
const ScrollSpeed = "5"

// LaunchEnv returns the Claude-Code-specific environment shared by a launch and a resume.
// It lives here, not at the two call sites in internal/server, so no Claude Code variable
// name leaks outside this package (the package-boundary hard rule). Callers merge it over
// their own env; it never overwrites MUSTER_SESSION or the locale pair, which use
// different keys.
func LaunchEnv() map[string]string {
	return map[string]string{"CLAUDE_CODE_SCROLL_SPEED": ScrollSpeed}
}
