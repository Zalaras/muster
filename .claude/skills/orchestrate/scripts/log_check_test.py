"""Tests for log-check.py, each in a scratch git repo (never this tree). Run: python3 log_check_test.py"""
import importlib.util, os, pathlib, subprocess, tempfile, unittest

spec = importlib.util.spec_from_file_location("logcheck", pathlib.Path(__file__).with_name("log-check.py"))
lc = importlib.util.module_from_spec(spec); spec.loader.exec_module(lc)

ID = ["-c", "user.name=bob", "-c", "user.email=bob@example.com"]


class LogCheck(unittest.TestCase):
    def setUp(self):
        self.old = os.getcwd()
        self.dir = tempfile.TemporaryDirectory()
        os.chdir(self.dir.name)
        self.git("init", "-q", "-b", "main")
        self.write("README.md", "x")
        self.commit("init")
        self.git("checkout", "-q", "-b", "plan/p")
        self.write("plans/p/plan.md", "plan")
        self.commit("plan")

    def tearDown(self):
        os.chdir(self.old)
        self.dir.cleanup()

    def git(self, *a):
        subprocess.run(["git", *ID, *a], check=True, capture_output=True)

    def write(self, path, text):
        p = pathlib.Path(path); p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text + str(len(text)) + str(os.urandom(2)))

    def commit(self, msg):
        self.git("add", "-A"); self.git("commit", "-q", "-m", msg)

    def test_code_after_log_blocks(self):
        self.write("plans/p/daemon-implementation.md", "log"); self.commit("log")
        self.write("internal/server/a.go", "fix"); self.commit("fix")
        self.assertIn("daemon-implementation.md", lc.check("daemon-impl"))

    def test_log_after_code_passes(self):
        self.write("internal/server/a.go", "code"); self.commit("code")
        self.write("plans/p/daemon-implementation.md", "log"); self.commit("log")
        self.assertIsNone(lc.check("daemon-impl"))

    def test_code_and_log_in_one_commit_passes(self):
        self.write("internal/server/a.go", "code")
        self.write("plans/p/daemon-implementation.md", "log"); self.commit("both")
        self.assertIsNone(lc.check("daemon-impl"))

    def test_no_log_at_all_blocks(self):
        self.write("web/src/a.ts", "code"); self.commit("code")
        self.assertIn("web-implementation.md", lc.check("web-impl"))

    def test_roles_own_their_files(self):
        # a daemon-tests commit after the impl log does not block daemon-impl, and vice versa
        self.write("internal/server/a.go", "code")
        self.write("plans/p/daemon-implementation.md", "log"); self.commit("impl")
        self.write("internal/server/a_test.go", "test"); self.commit("tests")
        self.assertIsNone(lc.check("daemon-impl"))
        self.assertIn("daemon-tests.md", lc.check("daemon-tests"))

    def test_nothing_committed_by_role_passes(self):
        self.assertIsNone(lc.check("e2e-specs"))

    def test_not_a_plan_branch_passes(self):
        self.git("checkout", "-q", "main")
        self.write("internal/server/a.go", "code"); self.commit("code")
        self.assertIsNone(lc.check("daemon-impl"))

    def test_plan_branch_without_plan_dir_passes(self):
        self.git("checkout", "-q", "-b", "plan/other")
        self.write("internal/server/a.go", "code"); self.commit("code")
        self.assertIsNone(lc.check("daemon-impl"))

    def test_other_roles_ignored(self):
        self.write("internal/server/a.go", "code"); self.commit("code")
        self.assertIsNone(lc.check("review-work"))

    def at(self, when, msg):
        env = dict(os.environ, GIT_COMMITTER_DATE=when, GIT_AUTHOR_DATE=when)
        subprocess.run(["git", *ID, "add", "-A"], check=True, capture_output=True)
        subprocess.run(["git", *ID, "commit", "-q", "-m", msg], check=True, capture_output=True, env=env)

    def fix_attempt_open(self, start="2026-12-08T09:00:00Z"):
        pathlib.Path("plans/p/orchestration-state.json").write_text(
            '{"step_attempts": {"daemon-impl": [{"start": "2026-12-08T08:00:00Z", "finish": "2026-12-08T08:30:00Z"},'
            ' {"start": "%s"}]}}' % start)

    def first_attempt(self):
        self.write("internal/server/a.go", "code")
        pathlib.Path("plans/p/daemon-implementation.md").write_text("# log\n\n## Changes\n")
        self.at("2026-12-08T08:10:00Z", "impl")

    def test_fix_attempt_without_new_heading_blocks(self):
        # the log was committed after the code, but with a stray paragraph, not a new section
        self.first_attempt(); self.fix_attempt_open()
        self.write("internal/server/a.go", "fix"); self.at("2026-12-08T09:10:00Z", "fix")
        pathlib.Path("plans/p/daemon-implementation.md").write_text("# log\n\n## Changes\n\nusage string\n")
        self.at("2026-12-08T09:20:00Z", "log line")
        self.assertIn("no new `## Fix Attempt` section", lc.check("daemon-impl"))

    def test_fix_attempt_with_new_heading_passes(self):
        self.first_attempt(); self.fix_attempt_open()
        self.write("internal/server/a.go", "fix")
        pathlib.Path("plans/p/daemon-implementation.md").write_text("# log\n\n## Fix Attempt 1 (review cycle 1)\n")
        self.at("2026-12-08T09:10:00Z", "fix and log")
        self.assertIsNone(lc.check("daemon-impl"))

    def test_first_attempt_needs_no_fix_heading(self):
        self.first_attempt()
        pathlib.Path("plans/p/orchestration-state.json").write_text(
            '{"step_attempts": {"daemon-impl": [{"start": "2026-12-08T08:00:00Z"}]}}')
        self.assertIsNone(lc.check("daemon-impl"))

    def test_tester_rerun_needs_no_fix_heading(self):
        self.write("internal/server/a_test.go", "t")
        pathlib.Path("plans/p/daemon-tests.md").write_text("# tests\n")
        self.at("2026-12-08T09:10:00Z", "tests")
        pathlib.Path("plans/p/orchestration-state.json").write_text(
            '{"step_attempts": {"daemon-tests": [{"start": "2026-12-08T08:00:00Z", "finish": "2026-12-08T08:30:00Z"},'
            ' {"start": "2026-12-08T09:00:00Z"}]}}')
        self.assertIsNone(lc.check("daemon-tests"))


if __name__ == "__main__":
    unittest.main()
