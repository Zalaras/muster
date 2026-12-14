package claudecodetest

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func WriteTranscript(t testing.TB, path string, lines ...string) {
	t.Helper()

	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		t.Fatalf("claudecodetest.WriteTranscript: mkdir %s: %v", filepath.Dir(path), err)
	}
	if err := os.WriteFile(path, []byte(strings.Join(lines, "\n")+"\n"), 0o600); err != nil {
		t.Fatalf("claudecodetest.WriteTranscript: write %s: %v", path, err)
	}
}

// CwdLine returns one transcript JSONL line naming cwd — every transcript fixture needs
// at least one, since PastSessions treats a transcript with no recorded cwd at all as a
// stub and never lists it.
func CwdLine(cwd string) string {
	return marshal(map[string]any{"cwd": cwd})
}

// CustomTitleLine, AiTitleLine, LastPromptTranscriptLine, PermissionModeTranscriptLine and
// AssistantModelLine return the other transcript JSONL line shapes
// kb:fact/transcript-session-lines measured — a custom-title beats an ai-title as PastSessions'
// title, and the neutral last-prompt/permission-mode/model fields it also extracts.
func CustomTitleLine(title string) string {
	return marshal(map[string]any{"type": "custom-title", "customTitle": title})
}

func AiTitleLine(title string) string {
	return marshal(map[string]any{"type": "ai-title", "aiTitle": title})
}

func LastPromptTranscriptLine(text string) string {
	return marshal(map[string]any{"type": "last-prompt", "lastPrompt": text})
}

func PermissionModeTranscriptLine(mode string) string {
	return marshal(map[string]any{"type": "permission-mode", "permissionMode": mode})
}

func AssistantModelLine(model string) string {
	return marshal(map[string]any{"type": "assistant", "message": map[string]any{"model": model}})
}

func AssistantEffortLine(model, effort string) string {
	return marshal(map[string]any{"type": "assistant", "effort": effort, "message": map[string]any{"model": model}})
}
