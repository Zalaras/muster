package claudecode

import (
	"embed"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

//go:embed all:plugin
var pluginFS embed.FS

const (
	pluginDirName      = "plugin"
	pluginSettingsName = "settings.json"
)

func PluginDir(dataDir string) string {
	return filepath.Join(dataDir, pluginDirName)
}

func PluginSettingsPath(dataDir string) string {
	return filepath.Join(PluginDir(dataDir), pluginSettingsName)
}

func WritePlugin(dataDir string) error {
	dest := PluginDir(dataDir)
	if err := os.RemoveAll(dest); err != nil {
		return fmt.Errorf("clearing %s: %w", dest, err)
	}
	return fs.WalkDir(pluginFS, pluginDirName, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		target := filepath.Join(dest, filepath.FromSlash(strings.TrimPrefix(p, pluginDirName)))
		if d.IsDir() {
			return os.MkdirAll(target, 0o700)
		}
		content, readErr := pluginFS.ReadFile(p)
		if readErr != nil {
			return readErr
		}
		return os.WriteFile(target, content, 0o600)
	})
}

func PluginPresent(dataDir string) bool {
	info, err := os.Stat(PluginSettingsPath(dataDir))
	return err == nil && info.Mode().IsRegular()
}
