package claudecode

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestVersionRE(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name string
		out  string
		want string // "" means: expect no match
	}{
		{"native install format", "2.1.233 (Claude Code)", "2.1.233"},
		{"bare version", "2.1.233", "2.1.233"},
		{"multi-digit minor", "2.10.0 (Claude Code)", "2.10.0"},
		{"not a version", "command not found", ""},
		{"incomplete version", "2.1 (Claude Code)", ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			m := versionRE.FindStringSubmatch(tt.out)
			if tt.want == "" {
				assert.Nil(t, m)
				return
			}
			require.NotNil(t, m)
			assert.Equal(t, tt.want, m[1])
		})
	}
}

// writeVersionLeakStub writes a real executable that prints the pinned --version output
// and then exits successfully while a *descendant* it forked keeps the inherited stdout
// pipe open for a long time. This is the exact shape that hung musterd's startup before
// its first log line at e0319f8: the direct child (the one exec.CommandContext
// tracks) exits promptly, so a stub that merely slept *before* exiting would only prove
// the ordinary context-deadline/kill path, not this bug — os/exec's Wait blocks on the
// stdout pipe reaching EOF, and that requires every fd holder to close it, including a
// backgrounded grandchild the shell never waits for.
func writeVersionLeakStub(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	path := filepath.Join(dir, "claude")
	script := "#!/bin/sh\n" +
		"echo '" + Verified() + " (Claude Code)'\n" +
		"sleep 60 &\n" +
		"exit 0\n"
	require.NoError(t, os.WriteFile(path, []byte(script), 0o755))
	return path
}

// TestInstalledVersion_DescendantHoldingStdoutDoesNotHangStartup covers Edge
// Cases 1-2: a claude binary that exits 0 promptly but leaves a descendant holding stdout
// must not stall InstalledVersion past the WaitDelay bound, since this runs on musterd's
// startup path before any log line. Its oracle is require.ErrorIs(err, exec.ErrWaitDelay)
// — which can only hold if WaitDelay actually fired — not a wall-clock elapsed assertion
// (a wall-clock bound is exactly the flaky-under-load shape this
// cleanup exists to remove). The call still runs in a goroutine behind the test's own select,
// bounded at 45s — comfortably under the stub's 60s sleep — whose only job is to fail with
// a diagnostic instead of hanging the whole `go test` run if WaitDelay is ever reverted or
// removed; it proves nothing on its own, ErrWaitDelay is what proves the fix held.
func TestInstalledVersion_DescendantHoldingStdoutDoesNotHangStartup(t *testing.T) {
	t.Parallel()

	bin := writeVersionLeakStub(t)

	type result struct {
		version string
		err     error
	}
	done := make(chan result, 1)
	go func() {
		v, err := InstalledVersion(context.Background(), bin)
		done <- result{v, err}
	}()

	select {
	case res := <-done:
		// The pipe is force-closed mid-read once WaitDelay elapses, which os/exec
		// reports as an error even though the direct process itself exited 0 — so the
		// version is unavailable this time, but the call still returned promptly
		// rather than hanging (the happy-path parse is covered by the existing
		// subprocess-free TestVersionRE table, Edge Case 3).
		require.Error(t, res.err)
		require.ErrorIs(t, res.err, exec.ErrWaitDelay)
		assert.Empty(t, res.version)
	case <-time.After(45 * time.Second):
		t.Fatal("InstalledVersion did not return within 45s of a descendant holding stdout open — this is the startup hang REQ-2 fixes (revert cmd.WaitDelay in version.go to reproduce)")
	}
}

// ---------------------------------------------------------------------------------------
// ParseObservedVersions / RangeOf / Floor / Verified

func TestParseObservedVersions_ValidRowsCommentsAndBlankLines(t *testing.T) {
	t.Parallel()

	r := strings.NewReader(strings.Join([]string{
		"# a leading comment",
		"",
		"2.1.246 2026-08-29 m4-canary",
		"   ", // whitespace-only line
		"# another comment",
		"2.1.267 2026-09-10 canary-full-coverage",
		"",
	}, "\n"))

	rows, err := ParseObservedVersions(r)
	require.NoError(t, err)
	require.Len(t, rows, 2)
	assert.Equal(t, ObservedVersion{Version: "2.1.246", Date: "2026-08-29", Note: "m4-canary"}, rows[0])
	assert.Equal(t, ObservedVersion{Version: "2.1.267", Date: "2026-09-10", Note: "canary-full-coverage"}, rows[1])
}

func TestParseObservedVersions_NoteMayContainSpaces(t *testing.T) {
	t.Parallel()

	rows, err := ParseObservedVersions(strings.NewReader("2.1.246 2026-08-29 make canary, forced review run\n"))
	require.NoError(t, err)
	require.Len(t, rows, 1)
	assert.Equal(t, "make canary, forced review run", rows[0].Note)
}

func TestParseObservedVersions_RejectsDuplicateVersion(t *testing.T) {
	t.Parallel()

	_, err := ParseObservedVersions(strings.NewReader(
		"2.1.246 2026-08-29 first\n2.1.246 2026-09-01 second\n"))
	require.Error(t, err)
	assert.Contains(t, err.Error(), "duplicate")
	assert.Contains(t, err.Error(), "2.1.246")
}

func TestParseObservedVersions_RejectsMalformedRow(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name string
		line string
	}{
		{"non-semver version", "not-a-version 2026-08-29 note\n"},
		{"missing date", "2.1.246 note-without-a-date\n"},
		{"missing note", "2.1.246 2026-08-29\n"},
		{"bad date shape", "2.1.246 08-29-2026 note\n"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			_, err := ParseObservedVersions(strings.NewReader(tt.line))
			require.Error(t, err)
			assert.Contains(t, err.Error(), "malformed row")
		})
	}
}

func TestParseObservedVersions_EmptyRecordErrors(t *testing.T) {
	t.Parallel()

	_, err := ParseObservedVersions(strings.NewReader("# only comments\n\n"))
	require.Error(t, err)
	assert.Contains(t, err.Error(), "no version rows")
}

func TestRangeOf_MinMaxIndependentOfRowOrder(t *testing.T) {
	t.Parallel()

	ascending := []ObservedVersion{{Version: "2.1.246"}, {Version: "2.1.250"}, {Version: "2.1.267"}}
	descending := []ObservedVersion{{Version: "2.1.267"}, {Version: "2.1.250"}, {Version: "2.1.246"}}
	shuffled := []ObservedVersion{{Version: "2.1.250"}, {Version: "2.1.267"}, {Version: "2.1.246"}}

	for name, rows := range map[string][]ObservedVersion{"ascending": ascending, "descending": descending, "shuffled": shuffled} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()

			floor, verified := RangeOf(rows)
			assert.Equal(t, "2.1.246", floor)
			assert.Equal(t, "2.1.267", verified)
		})
	}
}

func TestRangeOf_SingleRow_FloorEqualsVerified(t *testing.T) {
	t.Parallel()

	floor, verified := RangeOf([]ObservedVersion{{Version: "2.1.246"}})
	assert.Equal(t, "2.1.246", floor)
	assert.Equal(t, floor, verified)
}

func TestRangeOf_EmptyRowsYieldsEmptyStrings(t *testing.T) {
	t.Parallel()

	floor, verified := RangeOf(nil)
	assert.Empty(t, floor)
	assert.Empty(t, verified)
}

func TestRangeOf_ComparesNumericallyNotLexically(t *testing.T) {
	t.Parallel()

	// A lexical compare would put "2.1.9" after "2.1.267" wrongly; the numeric compare
	// must not.
	floor, verified := RangeOf([]ObservedVersion{{Version: "2.1.9"}, {Version: "2.1.267"}})
	assert.Equal(t, "2.1.9", floor)
	assert.Equal(t, "2.1.267", verified)
}

// TestFloorAndVerified_MatchEmbeddedRecord checks against the real, embedded
// observed_versions.txt. The floor is a literal because it never moves — `versions bump`
// only ever appends a version above the ceiling — but the ceiling is recomputed here from
// the rows rather than restated, so extending the range stays a one-file edit: restating it
// made every green canary outside the range red `make check` until someone hand-edited this
// test, which the ritual in docs/claude-code-versions.md never told them to do.
func TestFloorAndVerified_MatchEmbeddedRecord(t *testing.T) {
	t.Parallel()

	rows := ObservedVersions()
	require.NotEmpty(t, rows, "the embedded record must list at least one green version")

	lowest, highest := rows[0].Version, rows[0].Version
	for _, row := range rows[1:] {
		if compareTo(t, row.Version, lowest) < 0 {
			lowest = row.Version
		}
		if compareTo(t, row.Version, highest) > 0 {
			highest = row.Version
		}
	}
	assert.Equal(t, "2.1.246", lowest, "the floor moves only if a version below it is ever recorded")
	assert.Equal(t, lowest, Floor())
	assert.Equal(t, highest, Verified())
}

// compareTo orders two x.y.z strings, independently of parseSemver/compareSemver, so the
// test above checks the production ordering rather than reusing it.
func compareTo(t *testing.T, a, b string) int {
	t.Helper()
	pa, pb := strings.Split(a, "."), strings.Split(b, ".")
	require.Len(t, pa, 3, "%q is not x.y.z", a)
	require.Len(t, pb, 3, "%q is not x.y.z", b)
	for i := range pa {
		x, err := strconv.Atoi(pa[i])
		require.NoError(t, err)
		y, err := strconv.Atoi(pb[i])
		require.NoError(t, err)
		if x != y {
			if x < y {
				return -1
			}
			return 1
		}
	}
	return 0
}

func TestObservedVersions_EmbeddedFileParsesWithoutPanicking(t *testing.T) {
	t.Parallel()

	require.NotPanics(t, func() {
		rows := ObservedVersions()
		assert.GreaterOrEqual(t, len(rows), 2, "D6: the embedded record must list every green canary version")
		for _, row := range rows {
			assert.Regexpf(t, `^\d+\.\d+\.\d+$`, row.Version, "row %+v has no x.y.z version", row)
			assert.NotEmptyf(t, row.Date, "row %+v has no date", row)
		}
	})
}

// ---------------------------------------------------------------------------------------
// FormatRange

func TestFormatRange(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name            string
		floor, verified string
		want            string
	}{
		{"distinct versions render an en-dash range", "2.1.246", "2.1.267", "2.1.246–2.1.267"},
		{"equal versions render just the one version", "2.1.267", "2.1.267", "2.1.267"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tt.want, FormatRange(tt.floor, tt.verified))
		})
	}
}

// ---------------------------------------------------------------------------------------
// ClassifyAgainst / Classify — synthetic rows so the table is independent of
// whatever the embedded record happens to contain.

func TestClassifyAgainst(t *testing.T) {
	t.Parallel()

	rows := []ObservedVersion{{Version: "2.1.267"}, {Version: "2.1.246"}} // deliberately unsorted

	tests := []struct {
		name      string
		installed string
		want      VersionStatus
	}{
		{"empty string is unknown", "", StatusUnknown},
		{"garbage is unknown", "not-a-version", StatusUnknown},
		{"one below floor", "2.1.245", StatusBelow},
		{"far below floor", "1.0.0", StatusBelow},
		{"equal to floor is verified", "2.1.246", StatusVerified},
		{"equal to ceiling is verified", "2.1.267", StatusVerified},
		{"intermediate never-run version is verified (inferred)", "2.1.250", StatusVerified},
		{"suffixed version compares on the leading semver only", "2.1.250-e2e-stub", StatusVerified},
		{"suffixed version below floor", "2.0.0-e2e-stub", StatusBelow},
		{"one above ceiling", "2.1.268", StatusAbove},
		{"far above ceiling", "3.0.0", StatusAbove},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			assert.Equal(t, tt.want, ClassifyAgainst(tt.installed, rows))
		})
	}
}

func TestClassifyAgainst_SingleRowRange_EqualIsVerifiedNeighboursAreNot(t *testing.T) {
	t.Parallel()

	rows := []ObservedVersion{{Version: "2.1.246"}}
	assert.Equal(t, StatusVerified, ClassifyAgainst("2.1.246", rows))
	assert.Equal(t, StatusBelow, ClassifyAgainst("2.1.245", rows))
	assert.Equal(t, StatusAbove, ClassifyAgainst("2.1.247", rows))
}

// TestClassify_UsesEmbeddedRecord is a thin integration check that Classify wires
// ClassifyAgainst to the real embedded ObservedVersions() (the table above already covers
// the classification logic exhaustively against synthetic rows).
func TestClassify_UsesEmbeddedRecord(t *testing.T) {
	t.Parallel()

	assert.Equal(t, StatusUnknown, Classify(""))
	assert.Equal(t, StatusVerified, Classify(Floor()))
	assert.Equal(t, StatusVerified, Classify(Verified()))
}

// ---------------------------------------------------------------------------------------
// versionChecker.installedVersion (c-adapters Minor 2): the exec-output-to-version-or-
// error mapping that CheckVersion's classification rows used to exercise by forking a
// freshly written stub script per row (conventions §Testing: "a fork per test is what
// made `make test` load-sensitive"; kb:lesson/first-exec-of-fresh-script-costs-270ms).
// InstalledVersion (version.go) is now a one-line wrapper over this same-package type
// (kb:adr/process-adapter-run-seam-constructor-default, the modelChecker/versionProber
// shape), so the mapping is tested directly against a fake run, no subprocess at all —
// the same split modelcheck_test.go already draws between TestCheckModel_* (fake run)
// and TestRunModelCheck_* (real subprocess mechanics only).

func TestVersionChecker_InstalledVersion(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name       string
		run        func(ctx context.Context, bin string, args ...string) ([]byte, error)
		wantErrHas string
		want       string
	}{
		{
			name: "run error is wrapped",
			run: func(context.Context, string, ...string) ([]byte, error) {
				return nil, errors.New("exit status 1")
			},
			wantErrHas: "running claude --version",
		},
		{
			name: "unparseable output is wrapped",
			run: func(context.Context, string, ...string) ([]byte, error) {
				return []byte("not a version string"), nil
			},
			wantErrHas: "parsing claude --version output",
		},
		{
			name: "below the floor",
			run: func(context.Context, string, ...string) ([]byte, error) {
				return []byte("1.0.0 (Claude Code)"), nil
			},
			want: "1.0.0",
		},
		{
			name: "equal to the floor",
			run: func(context.Context, string, ...string) ([]byte, error) {
				return []byte(Floor() + " (Claude Code)"), nil
			},
			want: Floor(),
		},
		{
			name: "equal to the ceiling",
			run: func(context.Context, string, ...string) ([]byte, error) {
				return []byte(Verified() + " (Claude Code)"), nil
			},
			want: Verified(),
		},
		{
			name: "above the ceiling",
			run: func(context.Context, string, ...string) ([]byte, error) {
				return []byte("99.0.0 (Claude Code)"), nil
			},
			want: "99.0.0",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			v := &versionChecker{run: tt.run}

			got, err := v.installedVersion(context.Background(), "claude")

			if tt.wantErrHas != "" {
				require.Error(t, err)
				assert.Contains(t, err.Error(), tt.wantErrHas)
				assert.Empty(t, got)
				return
			}
			require.NoError(t, err)
			assert.Equal(t, tt.want, got)
		})
	}
}

// ---------------------------------------------------------------------------------------
// CheckVersion: Installed is nil iff Status is unknown, and Floor/Verified are
// always populated with Floor <= Verified. CheckVersion itself has no run seam (only
// InstalledVersion, above, does) — TestVersionChecker_InstalledVersion already proves the
// exec-to-version-or-error mapping, and TestClassifyAgainst/TestClassify_UsesEmbeddedRecord
// already prove the classification math, so the one case here (a nonexistent path, which
// forks nothing — exec fails before any process starts) covers CheckVersion's own error
// wiring without adding back the per-row stub-script forking Minor 2 removed. The
// success-branch wiring (`Installed: &installed, Status: ClassifyAgainst(...)`) is a
// two-field struct literal with no branching of its own; re-proving it against a forked
// process would only re-test the two pieces above through an extra subprocess.

func assertVersionReportInvariants(t *testing.T, report VersionReport) {
	t.Helper()
	if report.Status == StatusUnknown {
		assert.Nil(t, report.Installed, "Installed must be nil when Status is unknown")
	} else {
		require.NotNil(t, report.Installed, "Installed must be non-nil when Status is %q", report.Status)
	}
	assert.NotEmpty(t, report.Floor, "Floor must always be populated")
	assert.NotEmpty(t, report.Verified, "Verified must always be populated")
	assert.Equal(t, Floor(), report.Floor)
	assert.Equal(t, Verified(), report.Verified)
}

func TestCheckVersion(t *testing.T) {
	t.Parallel()

	tests := []struct {
		name          string
		bin           func(t *testing.T) string
		wantStatus    VersionStatus
		wantInstalled string // "" means Installed must be nil
		wantErr       bool
	}{
		{
			name:       "missing binary is unknown",
			bin:        func(t *testing.T) string { return filepath.Join(t.TempDir(), "no-such-claude") },
			wantStatus: StatusUnknown,
			wantErr:    true,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()

			bin := tt.bin(t)
			report := CheckVersion(context.Background(), bin)

			assertVersionReportInvariants(t, report)
			assert.Equal(t, tt.wantStatus, report.Status)
			if tt.wantInstalled == "" {
				assert.Nil(t, report.Installed)
			} else if assert.NotNil(t, report.Installed) {
				assert.Equal(t, tt.wantInstalled, *report.Installed)
			}
			if tt.wantErr {
				assert.Error(t, report.Err)
			} else {
				assert.NoError(t, report.Err)
			}
		})
	}
}
