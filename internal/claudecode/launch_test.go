package claudecode

import (
	"strconv"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// TestValidPermissionMode covers PermissionModes' membership set directly — every one of
// the five named constants must be accepted, and an unrecognized value, an empty string
// and each constant's own name lowercased/uppercased (a case-sensitivity check; Claude
// Code's own values are case-sensitive) must all be rejected.
func TestValidPermissionMode(t *testing.T) {
	t.Parallel()

	for _, mode := range []string{PermissionDefault, PermissionPlan, PermissionAcceptEdits, PermissionAuto, PermissionBypass} {
		t.Run(mode+" is valid", func(t *testing.T) {
			t.Parallel()

			assert.True(t, ValidPermissionMode(mode))
		})
	}

	for _, mode := range []string{"", "bogus", "BYPASSPERMISSIONS", "Default"} {
		t.Run(mode+" is invalid", func(t *testing.T) {
			t.Parallel()

			assert.False(t, ValidPermissionMode(mode))
		})
	}
}

// TestPermissionModes_IncludesBypass pins bypassPermissions' membership in the exported
// list validateLaunchRequest's error message is built from (internal/server/launcher.go) —
// a regression here would silently drop it from that message's enumeration.
func TestPermissionModes_IncludesBypass(t *testing.T) {
	t.Parallel()

	assert.Contains(t, PermissionModes, PermissionBypass)
	assert.Equal(t, []string{"default", "plan", "acceptEdits", "auto", "bypassPermissions"}, PermissionModes)
}

// TestBuildArgv covers the CLI argv construction confirmed by spike S2: every
// accepted mode, "default" included, now emits its own --permission-mode flag
// (kb:fact/permission-mode-no-flag-follows-configured-default — with no flag Claude Code
// starts in its own configured default, which is not always manual), and --name is only
// added when a title was given. --effort <level> follows --permission-mode on a launch and
// on a resume, only for a non-empty level, exactly once.
func TestBuildArgv(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name   string
		params LaunchParams
		want   []string
	}{
		{
			name:   "default mode with no title adds --permission-mode default and omits --name",
			params: LaunchParams{Model: "sonnet", PermissionMode: "default"},
			want:   []string{"claude", "--model", "sonnet", "--permission-mode", "default"},
		},
		{
			name:   "plan mode adds --permission-mode plan",
			params: LaunchParams{Model: "sonnet", PermissionMode: "plan"},
			want:   []string{"claude", "--model", "sonnet", "--permission-mode", "plan"},
		},
		{
			name:   "acceptEdits mode adds --permission-mode acceptEdits",
			params: LaunchParams{Model: "opus", PermissionMode: "acceptEdits"},
			want:   []string{"claude", "--model", "opus", "--permission-mode", "acceptEdits"},
		},
		{
			// 2026-09-03 permission-mode probe against 2.1.259 confirmed
			// `--permission-mode auto` (docs/history/spikes/canary-fields.md § Hook payloads).
			name:   "auto mode adds --permission-mode auto",
			params: LaunchParams{Model: "sonnet", PermissionMode: "auto"},
			want:   []string{"claude", "--model", "sonnet", "--permission-mode", "auto"},
		},
		{
			name:   "a title adds --name after --model, before --permission-mode default",
			params: LaunchParams{Model: "sonnet", Title: "Spike Title Probe", PermissionMode: "default"},
			want:   []string{"claude", "--model", "sonnet", "--name", "Spike Title Probe", "--permission-mode", "default"},
		},
		{
			name:   "title and non-default mode combine, model+name first then permission-mode",
			params: LaunchParams{Model: "haiku", Title: "My Session", PermissionMode: "acceptEdits"},
			want:   []string{"claude", "--model", "haiku", "--name", "My Session", "--permission-mode", "acceptEdits"},
		},
		{
			// kb:adr/launch-resume-passes-any-recorded-mode: BuildArgv trusts the caller
			// and emits --permission-mode for any non-empty value, recognized or not — a
			// resume must be able to pass a transcript-recorded mode the launch form
			// itself never offers (e.g. dontAsk) straight through to argv.
			name:   "an unrecognized permission mode still reaches argv verbatim (validation is the caller's job)",
			params: LaunchParams{Model: "sonnet", PermissionMode: "bogus"},
			want:   []string{"claude", "--model", "sonnet", "--permission-mode", "bogus"},
		},
		{
			name:   "empty title never adds --name",
			params: LaunchParams{Model: "sonnet", Title: "", PermissionMode: "default"},
			want:   []string{"claude", "--model", "sonnet", "--permission-mode", "default"},
		},
		{
			// A resume relaunch (kb:adr/rename-pushed-to-claude-once) carries the
			// not-yet-sent title override as --name beside --resume, between --resume and
			// --permission-mode (--permission-mode stays explicit on a resume).
			name:   "ResumeSessionID with a Title emits --resume then --name",
			params: LaunchParams{Model: "sonnet", Title: "Renamed In Muster", PermissionMode: "default", ResumeSessionID: "abc-123"},
			want:   []string{"claude", "--model", "sonnet", "--resume", "abc-123", "--name", "Renamed In Muster", "--permission-mode", "default"},
		},
		{
			name:   "ResumeSessionID with an empty Title emits no --name",
			params: LaunchParams{Model: "sonnet", Title: "", PermissionMode: "default", ResumeSessionID: "abc-123"},
			want:   []string{"claude", "--model", "sonnet", "--resume", "abc-123", "--permission-mode", "default"},
		},
		{
			name:   "ResumeSessionID with a Title and no model keeps --resume, --name and --permission-mode only",
			params: LaunchParams{Title: "T", PermissionMode: "plan", ResumeSessionID: "abc-123"},
			want:   []string{"claude", "--resume", "abc-123", "--name", "T", "--permission-mode", "plan"},
		},
		{
			name:   "a Title holding a space reaches argv as one element",
			params: LaunchParams{Model: "sonnet", Title: "two words", PermissionMode: "default", ResumeSessionID: "abc-123"},
			want:   []string{"claude", "--model", "sonnet", "--resume", "abc-123", "--name", "two words", "--permission-mode", "default"},
		},
		{
			name:   "ResumeSessionID combines with a non-default permission mode",
			params: LaunchParams{Model: "sonnet", PermissionMode: "plan", ResumeSessionID: "abc-123"},
			want:   []string{"claude", "--model", "sonnet", "--resume", "abc-123", "--permission-mode", "plan"},
		},
		{
			// The bypass mode emits --permission-mode bypassPermissions exactly like
			// any other recognized mode.
			name:   "bypassPermissions mode adds --permission-mode bypassPermissions",
			params: LaunchParams{Model: "sonnet", PermissionMode: "bypassPermissions"},
			want:   []string{"claude", "--model", "sonnet", "--permission-mode", "bypassPermissions"},
		},
		{
			// A resume-from-list never names a model — the transcript's own
			// model already comes back without one.
			name:   "an empty model omits --model",
			params: LaunchParams{Model: "", PermissionMode: "default"},
			want:   []string{"claude", "--permission-mode", "default"},
		},
		{
			// An empty model combined with the resume shape: no --model, --resume present, mode explicit.
			name:   "an empty model with ResumeSessionID omits --model but keeps --resume and --permission-mode",
			params: LaunchParams{Model: "", PermissionMode: "plan", ResumeSessionID: "abc-123"},
			want:   []string{"claude", "--resume", "abc-123", "--permission-mode", "plan"},
		},
		{
			name:   "effort: a launch with a level",
			params: LaunchParams{Model: "opus", PermissionMode: "auto", Effort: "max"},
			want:   []string{"claude", "--model", "opus", "--permission-mode", "auto", "--effort", "max"},
		},
		{
			name:   "effort: default launch sends no flag",
			params: LaunchParams{Model: "opus", PermissionMode: "auto"},
			want:   []string{"claude", "--model", "opus", "--permission-mode", "auto"},
		},
		{
			name:   "effort: Resume button: model, resume, mode, effort",
			params: LaunchParams{Model: "claude-opus-4-5", ResumeSessionID: "abc", PermissionMode: "plan", Effort: "medium"},
			want:   []string{"claude", "--model", "claude-opus-4-5", "--resume", "abc", "--permission-mode", "plan", "--effort", "medium"},
		},
		{
			name:   "effort: Resume-tab resume: no model, no name",
			params: LaunchParams{ResumeSessionID: "abc", PermissionMode: "default", Effort: "low"},
			want:   []string{"claude", "--resume", "abc", "--permission-mode", "default", "--effort", "low"},
		},
		{
			name:   "effort: Resume with no past effort sends none",
			params: LaunchParams{ResumeSessionID: "abc", PermissionMode: "default"},
			want:   []string{"claude", "--resume", "abc", "--permission-mode", "default"},
		},
		{
			name:   "effort: a level outside the five is passed verbatim, the caller validates",
			params: LaunchParams{ResumeSessionID: "abc", Effort: "ultra"},
			want:   []string{"claude", "--resume", "abc", "--effort", "ultra"},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			got := BuildArgv("claude", tt.params)
			assert.Equal(t, tt.want, got)
		})
	}
}

// TestBuildArgv_PermissionModeAlwaysExplicit: every accepted mode emits
// --permission-mode <mode> exactly once, on both a plain launch and a resume relaunch.
func TestBuildArgv_PermissionModeAlwaysExplicit(t *testing.T) {
	t.Parallel()

	for _, mode := range []string{"default", "plan", "acceptEdits", "auto", "bypassPermissions"} {
		for _, resumeID := range []string{"", "abc-123"} {
			name := mode + " resume=" + resumeID
			t.Run(name, func(t *testing.T) {
				t.Parallel()

				got := BuildArgv("claude", LaunchParams{
					Model:           "sonnet",
					PermissionMode:  mode,
					ResumeSessionID: resumeID,
				})

				count := 0
				for i, arg := range got {
					if arg == "--permission-mode" {
						count++
						require.Less(t, i+1, len(got), "--permission-mode has no value")
						assert.Equal(t, mode, got[i+1])
					}
				}
				assert.Equal(t, 1, count, "--permission-mode must appear exactly once, got argv %v", got)
			})
		}
	}
}

func TestBuildArgv_UsesTheGivenBinaryName(t *testing.T) {
	t.Parallel()

	// The -claude-bin flag lets E2E launch a stub binary instead of the real one.
	got := BuildArgv("/tmp/stub-claude.sh", LaunchParams{Model: "sonnet", PermissionMode: "default"})

	assert.Equal(t, []string{"/tmp/stub-claude.sh", "--model", "sonnet", "--permission-mode", "default"}, got)
}

// TestLaunchEnv pins the exact Claude Code variable name and a usable value. The name is
// an unsupported interface (spikes/S6-scroll-bandwidth.md §6) — a rename upstream degrades
// silently rather than failing, so the spelling is worth asserting somewhere that a diff
// will show. The value is checked as a positive integer rather than a literal so tuning
// ScrollSpeed doesn't churn the test.
func TestLaunchEnv(t *testing.T) {
	t.Parallel()

	env := LaunchEnv()

	v, ok := env["CLAUDE_CODE_SCROLL_SPEED"]
	assert.True(t, ok, "CLAUDE_CODE_SCROLL_SPEED must be set — it is the only lever on wheel scroll distance")

	n, err := strconv.Atoi(v)
	require.NoError(t, err, "Claude Code parses this as an integer and rejects anything else")
	assert.Greater(t, n, 1, "must beat Claude Code's own ~1 line per notch default to be worth setting")
}

// TestLaunchEnv_ReturnsAFreshMap guards the two call sites in internal/server, which merge
// the result into their own env map: handing back a shared map would let one launch's
// mutation leak into the next.
func TestLaunchEnv_ReturnsAFreshMap(t *testing.T) {
	t.Parallel()

	first := LaunchEnv()
	first["CLAUDE_CODE_SCROLL_SPEED"] = "999"

	assert.Equal(t, ScrollSpeed, LaunchEnv()["CLAUDE_CODE_SCROLL_SPEED"])
}
