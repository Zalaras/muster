package claudecode

import (
	"embed"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	"github.com/Zalaras/muster/internal/atomicfile"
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
	keep := map[string]bool{dest: true}
	err := fs.WalkDir(pluginFS, pluginDirName, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		target := filepath.Join(dest, filepath.FromSlash(strings.TrimPrefix(p, pluginDirName)))
		keep[target] = true
		if d.IsDir() {
			return ensureDir(target)
		}
		content, readErr := pluginFS.ReadFile(p)
		if readErr != nil {
			return readErr
		}
		if info, statErr := os.Lstat(target); statErr == nil && !info.Mode().IsRegular() {
			if rmErr := os.RemoveAll(target); rmErr != nil {
				return fmt.Errorf("clearing %s: %w", target, rmErr)
			}
		}
		return atomicfile.Write(target, content, 0o600)
	})
	if err != nil {
		return err
	}
	return prunePlugin(dest, keep)
}

func ensureDir(target string) error {
	if info, err := os.Lstat(target); err == nil && !info.IsDir() {
		if rmErr := os.RemoveAll(target); rmErr != nil {
			return fmt.Errorf("clearing %s: %w", target, rmErr)
		}
	}
	return os.MkdirAll(target, 0o700)
}

func aliasesKept(p string, keepInfos []os.FileInfo) bool {
	info, err := os.Lstat(p)
	if err != nil {
		return false
	}
	for _, k := range keepInfos {
		if os.SameFile(info, k) {
			return true
		}
	}
	return false
}

func prunePlugin(dest string, keep map[string]bool) error {
	keepInfos := make([]os.FileInfo, 0, len(keep))
	for k := range keep {
		if info, err := os.Lstat(k); err == nil {
			keepInfos = append(keepInfos, info)
		}
	}
	return filepath.WalkDir(dest, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if keep[p] || aliasesKept(p, keepInfos) {
			return nil
		}
		if rmErr := os.RemoveAll(p); rmErr != nil {
			return fmt.Errorf("removing %s: %w", p, rmErr)
		}
		if d.IsDir() {
			return filepath.SkipDir
		}
		return nil
	})
}

func PluginPresent(dataDir string) bool {
	info, err := os.Stat(PluginSettingsPath(dataDir))
	return err == nil && info.Mode().IsRegular()
}
