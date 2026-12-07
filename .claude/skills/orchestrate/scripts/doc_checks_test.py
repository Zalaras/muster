"""Tests for doc-checks.py, each in a scratch git repo (never this tree); kb is a stand-in.
Run: python3 doc_checks_test.py"""
import importlib.util, os, pathlib, subprocess, tempfile, unittest

spec = importlib.util.spec_from_file_location("docchecks", pathlib.Path(__file__).with_name("doc-checks.py"))
dc = importlib.util.module_from_spec(spec); spec.loader.exec_module(dc)

ID = ["-c", "user.name=bob", "-c", "user.email=bob@example.com"]
PLAN = pathlib.Path("plans/p")


class DocChecks(unittest.TestCase):
    def setUp(self):
        self.old = os.getcwd()
        self.dir = tempfile.TemporaryDirectory()
        os.chdir(self.dir.name)
        self.git("init", "-q", "-b", "main")
        self.write("docs/diagrams/web.md", "diagram")
        self.write("docs/adr/chip-word-on-hover.md", "adr")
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
        p.write_text(text + "\n")

    def commit(self, msg):
        self.git("add", "-A"); self.git("commit", "-q", "-m", msg)

    def test_a_pending_deviation_fails_and_a_recorded_one_passes(self):
        self.write("plans/p/web-implementation.md", "## Decisions\n- deviation: chip word is hover-only → ADR: pending")
        fails = dc.check_deviations(PLAN)
        self.assertEqual(len(fails), 1)
        self.assertIn("web-implementation.md:2", fails[0])
        self.write("plans/p/web-implementation.md", "- deviation: chip word is hover-only → ADR: kb:adr/chip-word-on-hover")
        self.assertEqual(dc.check_deviations(PLAN), [])

    def test_a_deviation_citing_a_missing_record_fails(self):
        self.write("plans/p/daemon-implementation.md", "deviation: second runner → kb:adr/not-written")
        self.assertIn("docs/adr/not-written.md does not exist", dc.check_deviations(PLAN)[0])

    def test_a_doc_delta_line_needs_a_disposition(self):
        self.write("plans/p/daemon-implementation.md",
                   "- doc-delta: none beyond the ADRs\n- doc-delta: the tab fills on its first visit\n"
                   "prose that mentions doc-delta: in passing")
        fails = dc.check_doc_delta(PLAN)
        self.assertEqual(len(fails), 1)
        self.assertIn("daemon-implementation.md:2", fails[0])

    def test_a_folded_line_needs_the_delta_file(self):
        self.write("plans/p/web-implementation.md",
                   "- doc-delta: the tab fills on its first visit → delta: folded\n"
                   "- doc-delta: ownership globs may want two files → delta: none — the lifecycle glob covers them")
        self.assertIn("doc-delta.md does not exist", dc.check_doc_delta(PLAN)[0])
        self.write("plans/p/doc-delta.md", "## Doc Delta")
        self.assertEqual(dc.check_doc_delta(PLAN), [])

    def test_a_named_diagram_is_changed_or_waived(self):
        lookup = lambda path: [("web", "docs/diagrams/web.md")] if path.startswith("web/") else []
        self.write("web/src/a.ts", "code"); self.write("internal/x.go", "code")
        self.commit("code")
        changed = dc.changed_files()
        fails = dc.check_diagrams(PLAN, changed, lookup)
        self.assertEqual(len(fails), 1)
        self.assertIn("kb:diagram/web depicts web/src/a.ts", fails[0])
        self.write("plans/p/doc-delta.md", "## Diagrams\n- kb:diagram/web: unchanged — no module was added")
        self.assertEqual(dc.check_diagrams(PLAN, dc.changed_files(), lookup), [])
        os.remove("plans/p/doc-delta.md")
        self.write("docs/diagrams/web.md", "diagram, updated")
        self.assertEqual(dc.check_diagrams(PLAN, dc.changed_files(), lookup), [])

    def test_a_waiver_without_a_reason_does_not_count(self):
        lookup = lambda path: [("web", "docs/diagrams/web.md")]
        self.write("web/src/a.ts", "code"); self.commit("code")
        self.write("plans/p/doc-delta.md", "- kb:diagram/web: unchanged")
        self.assertEqual(len(dc.check_diagrams(PLAN, dc.changed_files(), lookup)), 1)

    def test_docs_and_plan_files_ask_for_no_diagram(self):
        calls = []
        self.write("docs/note.md", "doc"); self.commit("doc")
        dc.check_diagrams(PLAN, dc.changed_files(), lambda p: calls.append(p) or [])
        self.assertEqual(calls, [])

    def test_main_reports_every_failure_and_skips_diagrams_on_request(self):
        self.write("plans/p/web-implementation.md", "- deviation: x → ADR: pending\n- doc-delta: y")
        self.assertEqual(dc.main(["p", "--skip-diagrams"]), 1)
        self.write("plans/p/web-implementation.md", "- deviation: x → kb:adr/chip-word-on-hover\n- doc-delta: none")
        self.assertEqual(dc.main(["p", "--skip-diagrams"]), 0)


if __name__ == "__main__":
    unittest.main()
