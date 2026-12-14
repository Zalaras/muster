"""Tests for subagent-stop-hook.sh, run against a scratch git repo whose five check scripts are stubs
(never this tree). Run: python3 subagent_stop_hook_test.py"""
import json, os, pathlib, subprocess, tempfile, unittest

HOOK = str(pathlib.Path(__file__).with_name("subagent-stop-hook.sh"))
ID = ["-c", "user.name=bob", "-c", "user.email=bob@example.com"]
STUBS = ["comment-checks.py", "log-check.py", "handback-checks.py", "criteria-check.py", "decision-check.py"]
STUB = """import pathlib, sys
pathlib.Path("ran").open("a").write("x")
if pathlib.Path("red").exists() and __file__.endswith("handback-checks.py"):
    print("web/src/features/new.ts is not named in web/src/features/CLAUDE.md")
    sys.exit(1)
if pathlib.Path("nolog").exists() and __file__.endswith("log-check.py"):
    print("plans/p/doc-reconcile.md has no commit since your last change to the files you own")
    sys.exit(1)
"""


class HandbackHook(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.repo = pathlib.Path(self.dir.name, "repo"); self.repo.mkdir()
        self.tmp = pathlib.Path(self.dir.name, "tmp"); self.tmp.mkdir()
        scripts = self.repo / ".claude/skills/orchestrate/scripts"; scripts.mkdir(parents=True)
        for name in STUBS:
            (scripts / name).write_text(STUB)
        (self.repo / "plans/p").mkdir(parents=True)
        (self.repo / "plans/p/plan.md").write_text("plan")
        self.git("init", "-q", "-b", "plan/p"); self.git("add", "-A"); self.git("commit", "-q", "-m", "init")

    def tearDown(self):
        self.dir.cleanup()

    def git(self, *a):
        subprocess.run(["git", *ID, *a], check=True, capture_output=True, cwd=self.repo)

    def red(self, on=True):
        (self.repo / "red").write_text("x") if on else (self.repo / "red").unlink()

    def ran(self):
        """How many check scripts ran since the last call."""
        f = self.repo / "ran"
        n = len(f.read_text()) if f.exists() else 0
        f.unlink(missing_ok=True)
        return n

    def hook(self, event, role="web-impl", agent="a1", tool="SubagentHandback", active=False):
        payload = {"hook_event_name": event, "agent_type": role, "cwd": str(self.repo), "stop_hook_active": active}
        if agent:
            payload["agent_id"] = agent
        if event == "PreToolUse":
            payload["tool_name"] = tool
        env = dict(os.environ, HANDBACK_MARKERS=str(self.tmp), HOOK_BLOCKS=str(self.tmp / "blocks.tsv"),
                   CLAUDE_PROJECT_DIR=str(self.repo), NVM_DIR=str(self.tmp / "no-nvm"))
        return subprocess.run(["bash", HOOK], input=json.dumps(payload), capture_output=True, text=True, env=env)

    def denied(self, r):
        return json.loads(r.stdout)["hookSpecificOutput"] if r.stdout.strip() else None

    def test_handback_call_is_denied_once_with_the_lines_then_allowed(self):
        self.red()
        r = self.hook("PreToolUse")
        self.assertEqual(0, r.returncode, "a deny is the JSON, never the exit code")
        out = self.denied(r)
        self.assertEqual("deny", out["permissionDecision"])
        self.assertIn("new.ts is not named", out["permissionDecisionReason"])
        self.assertIn("web-impl\thandback", (self.tmp / "blocks.tsv").read_text())
        self.ran()
        again = self.hook("PreToolUse")
        self.assertEqual((0, None), (again.returncode, self.denied(again)), "the retry always passes")
        self.assertEqual(0, self.ran(), "and runs nothing")

    def test_stop_after_a_handback_call_does_not_check_again(self):
        self.assertIsNone(self.denied(self.hook("PreToolUse")))
        self.ran(); self.red()
        r = self.hook("SubagentStop")
        self.assertEqual((0, ""), (r.returncode, r.stderr))
        self.assertEqual(0, self.ran())

    def test_a_resumed_agent_is_checked_at_its_next_handback(self):
        self.hook("PreToolUse"); self.hook("SubagentStop")
        self.red()
        self.assertEqual("deny", self.denied(self.hook("PreToolUse"))["permissionDecision"])

    def test_plain_stop_blocks_on_stderr_and_its_retry_passes(self):
        self.red()
        r = self.hook("SubagentStop")
        self.assertEqual(2, r.returncode)
        self.assertIn("new.ts is not named", r.stderr)
        self.assertEqual(0, self.hook("SubagentStop", active=True).returncode)

    def test_agents_do_not_share_the_once(self):
        self.red()
        self.assertIsNotNone(self.denied(self.hook("PreToolUse", agent="a1")))
        self.assertIsNotNone(self.denied(self.hook("PreToolUse", agent="a2")))

    def test_never_refuses_what_it_could_not_remember_refusing(self):
        self.red()
        for r in (self.hook("PreToolUse", agent=None), self.hook("PreToolUse", tool="Bash"),
                  self.hook("PreToolUse", role="review-work"), self.hook("SubagentStop", role="general-purpose")):
            self.assertEqual((0, "", ""), (r.returncode, r.stdout.strip(), r.stderr))
        self.assertEqual(0, self.ran())


    def test_doc_reconcile_is_checked_for_its_log_only(self):
        self.red(); (self.repo / "nolog").write_text("x")
        out = self.denied(self.hook("PreToolUse", role="doc-reconcile"))
        self.assertEqual("deny", out["permissionDecision"])
        self.assertIn("run-log check for doc-reconcile", out["permissionDecisionReason"])
        self.assertNotIn("new.ts", out["permissionDecisionReason"], "the code checks are not its")
        self.assertEqual(1, self.ran(), "log-check.py alone ran")


if __name__ == "__main__":
    unittest.main()
