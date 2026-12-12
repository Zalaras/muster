package claudecode

import (
	"io/fs"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/Zalaras/muster/internal/atomicfile"
)

func listFiles(t *testing.T, root string) []string {
	t.Helper()
	var out []string
	require.NoError(t, filepath.WalkDir(root, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if !d.IsDir() {
			rel, relErr := filepath.Rel(root, p)
			require.NoError(t, relErr)
			out = append(out, filepath.ToSlash(rel))
		}
		return nil
	}))
	return out
}

func TestWritePlugin_WritesEmbeddedFilesByteForByte(t *testing.T) {
	t.Parallel()

	dataDir := t.TempDir()

	require.NoError(t, WritePlugin(dataDir))

	want := []string{".claude-plugin/plugin.json", "settings.json", "skills/cli/SKILL.md"}
	assert.ElementsMatch(t, want, listFiles(t, PluginDir(dataDir)))
	for _, name := range want {
		embedded, err := pluginFS.ReadFile("plugin/" + name)
		require.NoError(t, err)
		written, err := os.ReadFile(filepath.Join(PluginDir(dataDir), filepath.FromSlash(name)))
		require.NoError(t, err)
		assert.Equal(t, embedded, written, name)
	}
	assert.True(t, PluginPresent(dataDir))
}

func TestWritePlugin_LeavesOnlyTheEmbeddedFiles(t *testing.T) {
	t.Parallel()

	dataDir := t.TempDir()
	dir := PluginDir(dataDir)
	require.NoError(t, os.MkdirAll(filepath.Join(dir, "skills", "old"), 0o700))
	require.NoError(t, os.WriteFile(filepath.Join(dir, "settings.json"), []byte("stale"), 0o600))
	require.NoError(t, os.WriteFile(filepath.Join(dir, "extra.txt"), []byte("x"), 0o600))
	require.NoError(t, os.WriteFile(filepath.Join(dir, "skills", "old", "SKILL.md"), []byte("x"), 0o600))
	require.NoError(t, os.WriteFile(filepath.Join(dir, ".settings.json.tmp-123"), []byte("x"), 0o600))

	require.NoError(t, WritePlugin(dataDir))

	assert.ElementsMatch(t, []string{".claude-plugin/plugin.json", "settings.json", "skills/cli/SKILL.md"}, listFiles(t, dir))
	_, err := os.Stat(filepath.Join(dir, "skills", "old"))
	assert.True(t, os.IsNotExist(err), "the emptied skills/old directory is removed")
	embedded, err := pluginFS.ReadFile("plugin/settings.json")
	require.NoError(t, err)
	got, err := os.ReadFile(PluginSettingsPath(dataDir))
	require.NoError(t, err)
	assert.Equal(t, embedded, got, "an older settings.json is replaced")
}

func TestWritePlugin_ReplacesADirectoryOccupyingAFilePath(t *testing.T) {
	t.Parallel()

	dataDir := t.TempDir()
	dir := PluginDir(dataDir)
	require.NoError(t, os.MkdirAll(filepath.Join(dir, "settings.json"), 0o700))
	require.NoError(t, os.WriteFile(filepath.Join(dir, "settings.json", "inner"), []byte("x"), 0o600))

	require.NoError(t, WritePlugin(dataDir))

	assert.True(t, PluginPresent(dataDir))
	assert.ElementsMatch(t, []string{".claude-plugin/plugin.json", "settings.json", "skills/cli/SKILL.md"}, listFiles(t, dir))
}

func TestWritePlugin_LeavesAnUnchangedPluginUntouched(t *testing.T) {
	t.Parallel()

	dataDir := t.TempDir()
	require.NoError(t, WritePlugin(dataDir))
	old := time.Now().Add(-time.Hour).Truncate(time.Second)
	files := listFiles(t, PluginDir(dataDir))
	for _, name := range files {
		require.NoError(t, os.Chtimes(filepath.Join(PluginDir(dataDir), filepath.FromSlash(name)), old, old))
	}

	require.NoError(t, WritePlugin(dataDir))

	for _, name := range files {
		info, err := os.Stat(filepath.Join(PluginDir(dataDir), filepath.FromSlash(name)))
		require.NoError(t, err)
		assert.Equal(t, old, info.ModTime(), name)
	}
}

func TestWritePlugin_ConcurrentReaderSeesACompleteFile(t *testing.T) {
	t.Parallel()

	dataDir := t.TempDir()
	dir := PluginDir(dataDir)
	require.NoError(t, WritePlugin(dataDir))
	files := listFiles(t, dir)
	embedded := map[string][]byte{}
	for _, name := range files {
		b, err := pluginFS.ReadFile("plugin/" + name)
		require.NoError(t, err)
		embedded[name] = b
	}
	stale := []byte("stale")

	stop := make(chan struct{})
	var wg sync.WaitGroup
	var missing, partial int
	wg.Add(1)
	go func() {
		defer wg.Done()
		for {
			select {
			case <-stop:
				return
			default:
			}
			for _, name := range files {
				got, err := os.ReadFile(filepath.Join(dir, filepath.FromSlash(name)))
				switch {
				case err != nil:
					missing++
				case string(got) != string(stale) && string(got) != string(embedded[name]):
					partial++
				}
			}
		}
	}()

	// 25 rounds: a writer that rewrites files in place was caught within 10 rounds in each of
	// 30 trials (median 2), and a delete-and-rewrite within 1, measured 2026-12-12.
	for range 25 {
		for _, name := range files {
			require.NoError(t, atomicfile.Write(filepath.Join(dir, filepath.FromSlash(name)), stale, 0o600))
		}
		require.NoError(t, WritePlugin(dataDir))
	}
	close(stop)
	wg.Wait()

	assert.Zero(t, missing+partial, "missing=%d partial=%d", missing, partial)
}

func skipUnlessCaseInsensitive(t *testing.T, dir string) {
	t.Helper()
	probe := filepath.Join(dir, "caseprobe")
	require.NoError(t, os.WriteFile(probe, []byte("x"), 0o600))
	if _, err := os.Stat(filepath.Join(dir, "CASEPROBE")); err != nil {
		t.Skip("the temp dir's volume is case-sensitive: a case variant is a different path")
	}
	require.NoError(t, os.Remove(probe))
}

func assertEmbeddedFilesReadable(t *testing.T, dataDir string) {
	t.Helper()
	for _, name := range []string{".claude-plugin/plugin.json", "settings.json", "skills/cli/SKILL.md"} {
		embedded, err := pluginFS.ReadFile("plugin/" + name)
		require.NoError(t, err)
		got, err := os.ReadFile(filepath.Join(PluginDir(dataDir), filepath.FromSlash(name)))
		if assert.NoError(t, err, name) {
			assert.Equal(t, embedded, got, name)
		}
	}
	assert.True(t, PluginPresent(dataDir))
}

func TestWritePlugin_CaseVariantOnDiskKeepsEmbeddedFilesReadable(t *testing.T) {
	t.Parallel()

	embeddedSettings, err := pluginFS.ReadFile("plugin/settings.json")
	require.NoError(t, err)
	tests := []struct {
		name  string
		setup func(t *testing.T, dir string)
	}{
		{"directory variant skills/CLI", func(t *testing.T, dir string) {
			require.NoError(t, os.MkdirAll(filepath.Join(dir, "skills", "CLI"), 0o700))
		}},
		{"same-content file variant Settings.json", func(t *testing.T, dir string) {
			require.NoError(t, os.MkdirAll(dir, 0o700))
			require.NoError(t, os.WriteFile(filepath.Join(dir, "Settings.json"), embeddedSettings, 0o600))
		}},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			dataDir := t.TempDir()
			skipUnlessCaseInsensitive(t, dataDir)
			tc.setup(t, PluginDir(dataDir))

			require.NoError(t, WritePlugin(dataDir))

			assertEmbeddedFilesReadable(t, dataDir)
		})
	}
}

func TestWritePlugin_LeavesTheRestOfTheDataDirAlone(t *testing.T) {
	t.Parallel()

	dataDir := t.TempDir()
	keep := filepath.Join(dataDir, "tokens.json")
	require.NoError(t, os.WriteFile(keep, []byte("t"), 0o600))

	require.NoError(t, WritePlugin(dataDir))

	_, err := os.Stat(keep)
	assert.NoError(t, err)
}

func TestPluginPresent_FalseWhenMissing(t *testing.T) {
	t.Parallel()

	assert.False(t, PluginPresent(t.TempDir()))
}

func TestBuildArgv_Plugin(t *testing.T) { //nolint:tparallel // Subtests serial: the subtests share the test's base.
	t.Parallel()

	dataDir := "/Users/x/Library/Application Support/Muster"
	base := LaunchParams{Model: "sonnet", PermissionMode: "default"}

	t.Run("on adds both flags with the data dir path, space included", func(t *testing.T) {
		p := base
		p.PluginDataDir = dataDir
		argv := BuildArgv("claude", p)
		assert.Equal(t, append(BuildArgv("claude", base),
			"--plugin-dir", dataDir+"/plugin", "--settings", dataDir+"/plugin/settings.json"), argv)
	})
	t.Run("off carries neither flag", func(t *testing.T) {
		argv := BuildArgv("claude", base)
		assert.NotContains(t, argv, "--plugin-dir")
		assert.NotContains(t, argv, "--settings")
	})
	t.Run("on with resume keeps the resume flag and both plugin flags", func(t *testing.T) {
		p := base
		p.PluginDataDir = dataDir
		p.ResumeSessionID = "abc"
		argv := BuildArgv("claude", p)
		assert.Contains(t, argv, "--resume")
		assert.Contains(t, argv, "--plugin-dir")
		assert.Contains(t, argv, "--settings")
	})
}
