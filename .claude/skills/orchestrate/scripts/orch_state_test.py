"""Unit tests for orch-state.py's review filtering (critic strikes, confidence thresholds).
Run by `make hooks-test`."""
import importlib.util, pathlib, tempfile, unittest
spec = importlib.util.spec_from_file_location("orch", pathlib.Path(__file__).with_name("orch-state.py"))
orch = importlib.util.module_from_spec(spec); spec.loader.exec_module(orch)

PART = """# Correctness review: x

**Verdict**: needs-changes

## Issues

### Critical
1. **[daemon-impl]** gate red `internal/a.go:10` — must be green
   id: internal/a.go:run:gate red | confidence: 95

### Major
1. **[web-impl]** second copy of setText `web/src/x.ts:40`
   id: web/src/x.ts:setText:duplicate helper | confidence: 90
2. **[web-impl]** maybe a race in the ticker `web/src/t.ts:12`
   id: web/src/t.ts:tick:possible race | confidence: 55
3. **[orchestrator]** TODO.md tick missing
   id: TODO.md:entry:tick missing | confidence: 40
4. **[daemon-impl]** old format issue without an id line

### Minor
1. **[web-impl]** naming nit `web/src/x.ts:3`
   id: web/src/x.ts:name:nit | confidence: 30

### Notes
1. **[note]** fine
"""

class Filter(unittest.TestCase):
    def test_strikes_and_thresholds(self):
        body, struck, below, docs = orch.filter_part(PART, {"web/src/x.ts:setText:duplicate helper"})
        self.assertEqual([s for s, _ in struck], ["Major"])
        self.assertEqual(sorted(s for s, _ in below), ["Major", "Minor"])        # 55 < 80, 30 < 60
        self.assertIn("gate red", body)                                           # Critical has no threshold
        self.assertIn("TODO.md tick missing", body)                               # orchestrator items are never demoted
        self.assertIn("old format issue", body)                                   # no id line: kept
        self.assertNotIn("second copy of setText", body)
        self.assertNotIn("possible race", body)
        self.assertTrue(orch.has_blocking_issue(body))                            # the Critical still blocks
    def test_no_strikes_keeps_high_confidence(self):
        body, struck, below, docs = orch.filter_part(PART, set())
        self.assertEqual(struck, [])
        self.assertIn("second copy of setText", body)
    def test_doc_issues_never_block(self):
        part = """# Correctness review: x

**Verdict**: needs-changes

## Issues

### Major
1. **[web-impl]** diagram count stale
   id: docs/diagrams/web-components.md:render-count:stale | confidence: 90
2. **[e2e-specs]** hand-written line false
   id: web/e2e/CLAUDE.md:22:strip-card | confidence: 85
"""
        body, struck, below, docs = orch.filter_part(part, set())
        self.assertEqual([s for s, _ in docs], ["Major", "Major"])
        self.assertFalse(orch.has_blocking_issue(body))
        self.assertTrue(orch.is_doc_issue("README.md:intro:stale"))
        self.assertFalse(orch.is_doc_issue("plans/x/plan.md:header:missing"))   # plan defects stay
        self.assertFalse(orch.is_doc_issue("web/src/x.ts:setText:duplicate helper"))
    def test_critic_table_parse(self):
        with tempfile.TemporaryDirectory() as d:
            p = pathlib.Path(d); (p / "review.critic.md").write_text(
                "# Review critic: x\n\n## Struck\n\n| id | part | reason | hunk |\n|---|---|---|---|\n| `web/src/x.ts:setText:duplicate helper` | code | imported, not copied | `x.ts:40` |\n\n## Kept\n3 findings stand.\n")
            self.assertEqual(orch.critic_strikes(p), {"web/src/x.ts:setText:duplicate helper"})
            self.assertEqual(orch.critic_strikes(pathlib.Path(d) / "nope"), set())

class RetryReview(unittest.TestCase):
    def test_refused_until_this_cycles_review_is_archived(self):
        with tempfile.TemporaryDirectory() as d:
            p = pathlib.Path(d); s = {"review_cycle": 2, "retry_counts": {"review": 1}}
            self.assertFalse(orch.review_archived(p, s))
            (p / "review.cycle1.md").write_text("old cycle")                     # an earlier cycle does not count
            self.assertFalse(orch.review_archived(p, s))
            (p / "review.cycle2.md").write_text("this cycle")
            self.assertTrue(orch.review_archived(p, s))

class Prototype(unittest.TestCase):
    def test_init_sees_a_surviving_prototype_branch(self):
        import subprocess
        with tempfile.TemporaryDirectory() as d:
            git = ["git", "-C", d, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "core.hooksPath=/dev/null"]
            subprocess.run(["git", "init", "-q", d], check=True)
            subprocess.run(git + ["commit", "-q", "--allow-empty", "-m", "chore: seed"], check=True)
            self.assertFalse(orch.prototype_branch("x", cwd=d))
            subprocess.run(git + ["branch", "proto/x"], check=True)
            self.assertTrue(orch.prototype_branch("x", cwd=d))
            self.assertFalse(orch.prototype_branch("y", cwd=d))

class StepLog(unittest.TestCase):
    def test_finish_refused_until_the_log_is_committed_this_attempt(self):
        import subprocess, time
        with tempfile.TemporaryDirectory() as d:
            git = ["git", "-C", d, "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "core.hooksPath=/dev/null"]
            subprocess.run(["git", "init", "-q", d], check=True)
            plan = pathlib.Path(d) / "plans" / "x"; plan.mkdir(parents=True)
            log = plan / "daemon-implementation.md"; log.write_text("first pass\n")
            subprocess.run(git + ["add", str(log)], check=True)
            subprocess.run(git + ["commit", "-q", "-m", "feat(x): first pass"], check=True)
            time.sleep(1.1)                                                       # commit times have one-second resolution
            s = {"step_attempts": {"daemon-impl": [{"start": "2000-01-01T00:00:00Z", "finish": "2000-01-01T00:01:00Z"},
                                                  {"start": orch.now(), "finish": None}]}}
            self.assertIn("no commit since", orch.log_unrecorded(plan, "daemon-impl", s, cwd=d))   # the fix attempt never logged
            log.write_text("first pass\n## Fix Attempt 1\n")
            self.assertIn("uncommitted", orch.log_unrecorded(plan, "daemon-impl", s, cwd=d))
            subprocess.run(git + ["commit", "-q", "-am", "fix(x): logged"], check=True)
            self.assertIsNone(orch.log_unrecorded(plan, "daemon-impl", s, cwd=d))
            self.assertIsNone(orch.log_unrecorded(plan, "review", s, cwd=d))     # steps without an agent log are not checked

if __name__ == "__main__":
    unittest.main()
