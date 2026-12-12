package claudecode

import (
	"testing"

	"github.com/stretchr/testify/assert"

	"github.com/Zalaras/muster/internal/claudecode/claudecodetest"
)

func TestInterpretFiles_ScratchpadDirOnlyWhenWellFormedForItsOwnSession(t *testing.T) {
	t.Parallel()

	const good = "/private/tmp/claude-501/-proj/claude-1/scratchpad"
	const goodNew = "/private/tmp/claude-501/s/123456789012/scratchpad"

	tests := []struct {
		name string
		dir  string
		want string
	}{
		{"well formed", good, good},
		{"absent", "", ""},
		{"the shape today's E2E payloads send", "/tmp/scratchpad", ""},
		{"relative", "claude-1/scratchpad", ""},
		{"trailing slash is not clean", good + "/", ""},
		{"dot-dot segment is not clean", "/private/tmp/x/../claude-1/scratchpad", ""},
		{"parent names another session", "/private/tmp/claude-501/-proj/claude-2/scratchpad", ""},
		{"last element is not scratchpad", "/private/tmp/claude-501/-proj/claude-1/tasks", ""},
		{"a nested folder under the scratchpad", good + "/sub", ""},
		{"new shape", goodNew, goodNew},
		{"new shape, trailing slash", goodNew + "/", ""},
		{"new shape, dot-dot segment", "/private/tmp/claude-501/x/../s/123456789012/scratchpad", ""},
		{"new shape, relative", "s/123456789012/scratchpad", ""},
		{"new shape, nested under the scratchpad", goodNew + "/sub", ""},
		{"new shape, last element is not scratchpad", "/private/tmp/claude-501/s/123456789012/tasks", ""},
		{"new shape, 11 digits", "/private/tmp/claude-501/s/12345678901/scratchpad", ""},
		{"new shape, 13 digits", "/private/tmp/claude-501/s/1234567890123/scratchpad", ""},
		{"new shape, non-digit in the 12", "/private/tmp/claude-501/s/12345678901a/scratchpad", ""},
		{"new shape, unicode digits", "/private/tmp/claude-501/s/١٢٣٤٥٦٧٨٩٠١٢/scratchpad", ""},
		{"new shape, grandparent is not s", "/private/tmp/claude-501/t/123456789012/scratchpad", ""},
		{"new shape, no grandparent folder", "/123456789012/scratchpad", ""},
	}
	events := []struct {
		name    string
		typ     string
		payload func(dir string) []byte
	}{
		{"SessionStart", "SessionStart", func(dir string) []byte {
			return innerPayload(t, claudecodetest.EnvelopedSessionStartTranscript("claude-1", "/tmp/t.jsonl", claudecodetest.SessionStartOpts{ScratchpadDir: dir}))
		}},
		{"PostToolUse", "PostToolUse", func(dir string) []byte {
			return []byte(claudecodetest.RawPostToolUseFile("claude-1", "Write", "/x/a.md", claudecodetest.ToolFileOpts{ScratchpadDir: dir}))
		}},
		{"PreToolUse", "PreToolUse", func(dir string) []byte {
			return []byte(claudecodetest.RawPreToolUseTool("claude-1", "ExitPlanMode", claudecodetest.ToolFileOpts{ScratchpadDir: dir}))
		}},
	}

	for _, ev := range events {
		for _, tt := range tests {
			t.Run(ev.name+"/"+tt.name, func(t *testing.T) {
				t.Parallel()

				assert.Equal(t, tt.want, InterpretFiles(ev.typ, ev.payload(tt.dir)).ScratchpadDir)
			})
		}
	}

	t.Run("a payload with no session_id never qualifies", func(t *testing.T) {
		t.Parallel()

		assert.Empty(t, InterpretFiles("Stop", []byte(`{"scratchpad_dir":"/a/b/scratchpad"}`)).ScratchpadDir)
	})
	t.Run("a null scratchpad_dir yields none", func(t *testing.T) {
		t.Parallel()

		assert.Empty(t, InterpretFiles("Stop", []byte(`{"session_id":"claude-1","scratchpad_dir":null}`)).ScratchpadDir)
	})
	t.Run("malformed JSON yields none", func(t *testing.T) {
		t.Parallel()

		assert.Empty(t, InterpretFiles("Stop", []byte(`{`)).ScratchpadDir)
	})
	t.Run("the new shape names no session, so any session id accepts it", func(t *testing.T) {
		t.Parallel()

		for _, id := range []string{"claude-1", "claude-2", ""} {
			body := []byte(`{"session_id":"` + id + `","scratchpad_dir":"` + goodNew + `"}`)
			assert.Equal(t, goodNew, InterpretFiles("PostToolUse", body).ScratchpadDir, "session_id %q", id)
		}
	})
	t.Run("both shapes coexist per payload with no shared state", func(t *testing.T) {
		t.Parallel()

		oldBody := []byte(`{"session_id":"claude-1","scratchpad_dir":"` + good + `"}`)
		newBody := []byte(`{"session_id":"claude-9","scratchpad_dir":"` + goodNew + `"}`)
		assert.Equal(t, good, InterpretFiles("PostToolUse", oldBody).ScratchpadDir)
		assert.Equal(t, goodNew, InterpretFiles("PostToolUse", newBody).ScratchpadDir)
		assert.Equal(t, good, InterpretFiles("PostToolUse", oldBody).ScratchpadDir)
	})
}
