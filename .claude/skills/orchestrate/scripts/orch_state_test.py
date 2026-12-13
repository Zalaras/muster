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

    def test_uncovered_impl_fix_reads_a_startless_attempt_by_its_finish(self):
        s = {"step_attempts": {"review": [{"start": "2000-01-01T00:00:00Z", "finish": "2000-01-01T00:01:00Z"}],
                               "web-impl": [{"start": None, "finish": "2000-01-01T00:05:00Z"}]}}
        self.assertEqual(orch.uncovered_impl_fix(s), "2000-01-01T00:05:00Z")
        s["step_attempts"]["render-tests"] = [{"start": None, "finish": "2000-01-01T00:06:00Z"}]
        self.assertIsNone(orch.uncovered_impl_fix(s))

PLAN = """# Plan: p

**Status**: approved
**Work Type**: full-stack
**E2E Scope**: new-specs

## Acceptance Criteria
- **D1**: a
- **R1**: b
- **E1**: c
"""
REVIEW = """# Review: p

**Verdict**: needs-changes
**Cycle**: 1

## Correctness review

### Critical
1. **[daemon-impl]** reading a diff rewrote the index
2. **[orchestrator:decision]** REQ-2 is silent on an emptied grid

### Major
1. **[daemon-tests] [web-tests]** D7 and W4 have no test
2. **[web-impl]** split view picks up a global rule

### Minor
1. **[web-impl]** a label

## For doc-reconcile

- code Major: 1. **[web-impl]** stale diagram count
"""


class Flow(unittest.TestCase):
    def setUp(self):
        import contextlib, io, json, os, sys
        self.json, self.sys, self.io, self.ctx = json, sys, io, contextlib
        self.old = os.getcwd()
        self.dir = tempfile.TemporaryDirectory()
        os.chdir(self.dir.name)
        self.addCleanup(lambda: (os.chdir(self.old), self.dir.cleanup()))
        orch.DB = "/nonexistent/muster.db"
        self.plan = pathlib.Path("plans/p"); self.plan.mkdir(parents=True)
        (self.plan / "plan.md").write_text(PLAN)
        self.state({"plan_name": "p", "status": "in-progress", "current_step": "e2e-specs", "completed_steps": [],
                    "retry_counts": {k: 0 for k in orch.STEPS}, "step_attempts": {}, "step_started_at": {},
                    "step_finished_at": {}, "started_at": orch.now(), "updated_at": orch.now()})

    def state(self, s=None):
        f = self.plan / "orchestration-state.json"
        if s is not None:
            f.write_text(self.json.dumps(s))
        return self.json.loads(f.read_text())

    def run_cmd(self, *args):
        """Runs orch-state.py's main(); returns (output, exit message or None)."""
        buf, old = self.io.StringIO(), self.sys.argv
        self.sys.argv = ["orch-state.py", "p", *args]
        try:
            with self.ctx.redirect_stdout(buf):
                orch.main()
            return buf.getvalue(), None
        except SystemExit as e:
            return buf.getvalue(), str(e.code)
        finally:
            self.sys.argv = old

    def test_the_pipeline_follows_work_type_scope_and_criteria(self):
        self.assertEqual(orch.pipeline(PLAN), ["e2e-specs", "daemon-impl", "web-impl", "daemon-tests", "web-tests",
                                               "render-tests", "e2e-validate", "review", "doc-reconcile"])
        daemon = PLAN.replace("full-stack", "daemon").replace("new-specs", "none")
        self.assertEqual(orch.pipeline(daemon), ["daemon-impl", "daemon-tests", "review", "doc-reconcile"])
        self.assertNotIn("render-tests", orch.pipeline(PLAN.replace("- **R1**: b\n", "")))
        self.assertNotIn("e2e-validate", orch.pipeline(PLAN.replace("new-specs", "harness-only")))

    def test_done_moves_to_the_tracks_tester_then_the_first_step_left(self):
        s = self.state()
        self.assertEqual(orch.default_next("e2e-specs", s, PLAN), "daemon-impl")
        self.assertEqual(orch.default_next("web-impl", s, PLAN), "web-tests")
        s["completed_steps"] = ["e2e-specs", "daemon-impl", "web-impl", "daemon-tests", "web-tests"]
        self.assertEqual(orch.default_next("render-tests", s, PLAN), "e2e-validate")
        s["completed_steps"] += ["render-tests", "e2e-validate", "review"]
        self.assertEqual(orch.default_next("doc-reconcile", s, PLAN), "completed")

    def test_done_takes_the_default_and_an_override_needs_a_reason(self):
        (self.plan / "test-specs.md").write_text("**Mode**: authoring\n")
        self.run_cmd("done", "e2e-specs")
        self.assertEqual(self.state()["current_step"], "daemon-impl")
        out, err = self.run_cmd("done", "daemon-impl", "--next", "review")
        self.assertIn("next step after daemon-impl is daemon-tests", err)
        self.assertEqual(self.state()["current_step"], "daemon-impl")
        self.run_cmd("done", "daemon-impl", "--next", "web-impl", "--reason", "the daemon tester waits on a probe")
        s = self.state()
        self.assertEqual(s["current_step"], "web-impl")
        self.assertEqual((s["overrides"][0]["proposed"], s["overrides"][0]["chosen"]), ("daemon-tests", "web-impl"))

    def test_a_small_track_plan_always_names_its_next_step(self):
        (self.plan / "plan.md").write_text("**Shape**: fix\n" + PLAN)
        _, err = self.run_cmd("done", "daemon-tests")
        self.assertIn("done needs --next", err)
        self.run_cmd("done", "daemon-tests", "--next", "daemon-impl")
        self.assertEqual(self.state()["current_step"], "daemon-impl")

    def test_tagged_issues_ignore_orchestrator_items_and_doc_issues(self):
        self.assertEqual(orch.tagged_issues(REVIEW), {"daemon-impl": {"Critical": 1}, "daemon-tests": {"Major": 1},
                                                      "web-tests": {"Major": 1}, "web-impl": {"Major": 1, "Minor": 1}})

    def test_next_buckets_a_needs_changes_review_into_waves(self):
        s = self.state(); s["current_step"] = "review"; self.state(s)
        (self.plan / "review.md").write_text(REVIEW)
        out, _ = self.run_cmd("next")
        self.assertIn("1 decision item(s)", out)
        self.assertIn("wave 1 — daemon-impl (1 Critical), web-impl (1 Major, 1 Minor)", out)
        self.assertIn("wave 2 — daemon-tests (1 Major), web-tests (1 Major)", out)
        self.assertNotIn("wave 3", out)
        self.assertIn("`close-cycle`", out)

    def test_next_names_the_reviewers_a_delta_cycle_needs(self):
        s = self.state(); s["current_step"] = "review"; s["review_cycle"] = 2; self.state(s)
        (self.plan / "review.browser.cycle1.md").write_text("### Major\n1. **[web-impl]** clipped\n")
        (self.plan / "review.maintainability.cycle1.md").write_text("### Minor\n1. **[web-impl]** naming\n")
        out, _ = self.run_cmd("next")
        self.assertIn("spawn review-work, review-browser", out)
        self.assertIn("skipped (no Critical or agent-tagged Major in its cycle 1 part): maintainability", out)

    def test_next_counts_a_testers_budget(self):
        s = self.state(); s["current_step"] = "daemon-tests"; s["completed_steps"] = ["e2e-specs", "daemon-impl"]; self.state(s)
        (self.plan / "daemon-tests.md").write_text("**Verdict**: implementation-bug\n")
        self.assertIn("spawn daemon-impl in FIX MODE (fix attempt 1 of 3)", self.run_cmd("next")[0])
        s["retry_counts"]["daemon-tests"] = 3; self.state(s)
        self.assertIn("`status blocked --step daemon-tests`", self.run_cmd("next")[0])
        (self.plan / "daemon-tests.md").write_text("**Verdict**: pass\n")
        self.assertIn("daemon-tests: pass — `done daemon-tests` (next: web-impl)", self.run_cmd("next")[0])

    def test_close_cycle_archives_every_part_and_counts_the_cycle_once(self):
        s = self.state(); s["current_step"] = "review"; self.state(s)
        for name in ("review.md", "review.code.md", "review.critic.md"):
            (self.plan / name).write_text(REVIEW)
        out, err = self.run_cmd("close-cycle")
        self.assertIsNone(err, out)
        for name in ("review.cycle1.md", "review.code.cycle1.md", "review.critic.cycle1.md"):
            self.assertTrue((self.plan / name).exists(), name)
        s = self.state()
        self.assertEqual((s["review_cycle"], s["retry_counts"]["review"]), (2, 1))
        _, err = self.run_cmd("close-cycle")
        self.assertIn("follows a needs-changes review.md", err)
        self.assertEqual(self.state()["review_cycle"], 2)

    def test_merge_review_writes_one_ledger_row_per_finding(self):
        (self.plan / "review.code.md").write_text(PART)
        (self.plan / "review.critic.md").write_text("## Struck\n\n| id | why |\n|---|---|\n| `web/src/x.ts:setText:duplicate helper` | the diff removes it |\n")
        self.run_cmd("merge-review", "--gates-failed", "0")
        rows = orch.read_ledger(self.plan)
        self.assertEqual([(r["severity"], r["disposition"]) for r in rows],
                         [("Critical", "routed"), ("Major", "struck"), ("Major", "below-threshold"), ("Major", "orchestrator"),
                          ("Major", "routed"), ("Minor", "below-threshold")])
        self.assertEqual((rows[0]["cycle"], rows[0]["part"], rows[0]["tags"], rows[0]["confidence"]), (1, "code", ["daemon-impl"], 95))
        self.assertTrue((self.plan / "review.md").exists())

    def test_a_second_merge_of_a_cycle_keeps_the_retros_fields_and_adds_no_rows(self):
        (self.plan / "review.code.md").write_text(PART)
        self.run_cmd("merge-review")
        out, err = self.run_cmd("finding", "1", "--cause", "plan", "--earliest", "plan-stop")
        self.assertIsNone(err, out)
        self.assertIn("cause=plan", out.splitlines()[0])
        self.run_cmd("merge-review")
        rows = orch.read_ledger(self.plan)
        self.assertEqual(len(rows), 6)
        self.assertEqual((rows[0]["cause"], rows[0]["earliest"]), ("plan", "plan-stop"))
        _, err = self.run_cmd("finding", "9", "--cause", "impl")
        self.assertIn("row number from 1 to 6", err)

    def test_gate_runs_are_folded_into_the_state(self):
        import os, time
        runs = pathlib.Path(self.dir.name) / "gate-runs.tsv"
        start = int(time.time()) + 60
        runs.write_text(f"100\t0\t9\tcycle\t0\t\n{start}\t86\t912\tfinal\t2\tkb-check,e2e\n")
        os.environ["GATES_RUNS"] = str(runs)
        self.addCleanup(os.environ.pop, "GATES_RUNS")
        self.run_cmd("closes")
        got = self.state()["gate_runs"]
        self.assertEqual(len(got), 1)
        self.assertEqual((got[0]["lock_wait"], got[0]["seconds"], got[0]["mode"], got[0]["failed"]), (86, 912, "final", ["kb-check", "e2e"]))

    def test_hook_blocks_are_folded_into_the_state(self):
        import os, time
        blocks = pathlib.Path(self.dir.name) / "hook-blocks.tsv"
        blocks.write_text(f"100\tweb-impl\tlog\n{int(time.time()) + 60}\tdaemon-tests\tlog,criteria\n")
        os.environ["HOOK_BLOCKS"] = str(blocks)
        self.addCleanup(os.environ.pop, "HOOK_BLOCKS")
        self.run_cmd("closes")
        got = self.state()["hook_blocks"]
        self.assertEqual([(b["role"], b["checks"]) for b in got], [("daemon-tests", ["log", "criteria"])])
        self.assertNotIn("detail", got[0])

    def test_hook_block_detail_is_kept(self):
        import os, time
        blocks = pathlib.Path(self.dir.name) / "hook-blocks.tsv"
        blocks.write_text(f"{int(time.time()) + 60}\tweb-impl\tdecisions\tdecisions: note-append-separator is in force\n")
        os.environ["HOOK_BLOCKS"] = str(blocks)
        self.addCleanup(os.environ.pop, "HOOK_BLOCKS")
        self.run_cmd("closes")
        self.assertEqual(self.state()["hook_blocks"][0]["detail"], "decisions: note-append-separator is in force")

    def test_close_cycle_refuses_an_approved_review(self):
        (self.plan / "review.md").write_text(REVIEW.replace("needs-changes", "approved"))
        _, err = self.run_cmd("close-cycle")
        self.assertIn("nothing changed", err)
        self.assertTrue((self.plan / "review.md").exists())


if __name__ == "__main__":
    unittest.main()
