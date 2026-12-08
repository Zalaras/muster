package claudecode

import (
	"io/fs"
	"os"
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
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
	dataDir := t.TempDir()
	dir := PluginDir(dataDir)
	require.NoError(t, os.MkdirAll(filepath.Join(dir, "skills", "old"), 0o700))
	require.NoError(t, os.WriteFile(filepath.Join(dir, "settings.json"), []byte("stale"), 0o600))
	require.NoError(t, os.WriteFile(filepath.Join(dir, "extra.txt"), []byte("x"), 0o600))
	require.NoError(t, os.WriteFile(filepath.Join(dir, "skills", "old", "SKILL.md"), []byte("x"), 0o600))

	require.NoError(t, WritePlugin(dataDir))

	assert.ElementsMatch(t, []string{".claude-plugin/plugin.json", "settings.json", "skills/cli/SKILL.md"}, listFiles(t, dir))
	embedded, err := pluginFS.ReadFile("plugin/settings.json")
	require.NoError(t, err)
	got, err := os.ReadFile(PluginSettingsPath(dataDir))
	require.NoError(t, err)
	assert.Equal(t, embedded, got, "an older settings.json is replaced")
}

func TestWritePlugin_LeavesTheRestOfTheDataDirAlone(t *testing.T) {
	dataDir := t.TempDir()
	keep := filepath.Join(dataDir, "tokens.json")
	require.NoError(t, os.WriteFile(keep, []byte("t"), 0o600))

	require.NoError(t, WritePlugin(dataDir))

	_, err := os.Stat(keep)
	assert.NoError(t, err)
}

func TestPluginPresent_FalseWhenMissing(t *testing.T) {
	assert.False(t, PluginPresent(t.TempDir()))
}

func TestBuildArgv_Plugin(t *testing.T) {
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
