"""Tests for decision-check.py, each in a scratch directory. Run: python3 decision_check_test.py"""
import importlib.util, os, pathlib, tempfile, unittest

spec = importlib.util.spec_from_file_location("decision", pathlib.Path(__file__).with_name("decision-check.py"))
dc = importlib.util.module_from_spec(spec); spec.loader.exec_module(dc)


class DecisionCheck(unittest.TestCase):
    def setUp(self):
        self.old = os.getcwd()
        self.dir = tempfile.TemporaryDirectory()
        os.chdir(self.dir.name)
        self.write("decisions/empty-grid-message/decision.md", "# Decision\n\n**Outcome**: B — point at the chips\n")
        self.write("decisions/aborted-debate/decision.md", "# Decision\n\naborted: an advocate broke protocol\n")

    def tearDown(self):
        os.chdir(self.old)
        self.dir.cleanup()

    def write(self, name, text):
        p = pathlib.Path("plans/p", name); p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)

    def test_a_log_that_leaves_a_decision_out_is_refused(self):
        self.write("web-tests.md", "# Web tests\n\n**Pack**: 12k words\n")
        lines = dc.check("p", "web-tests")
        self.assertEqual(len(lines), 1)
        self.assertIn("decisions/empty-grid-message/decision.md is in force", lines[0])

    def test_a_log_that_names_it_passes(self):
        self.write("web-tests.md", "**Decisions read**: empty-grid-message\n")
        self.assertEqual(dc.check("p", "web-tests"), [])

    def test_a_decision_binds_only_the_roles_it_names(self):
        self.write("decisions/note-append-separator/decision.md",
                   "# Decision\n\n**Outcome**: A\n**Roles**: daemon-impl, daemon-tests, e2e-specs\n")
        self.write("web-implementation.md", "**Decisions read**: empty-grid-message\n")
        self.assertEqual(dc.check("p", "web-impl"), [])
        self.write("daemon-implementation.md", "**Decisions read**: empty-grid-message\n")
        lines = dc.check("p", "daemon-impl")
        self.assertEqual(len(lines), 1)
        self.assertIn("note-append-separator", lines[0])

    def test_an_aborted_debate_is_not_in_force(self):
        self.assertEqual(dc.in_force(pathlib.Path("plans/p")), ["empty-grid-message"])

    def test_nothing_applies_without_a_log_a_decision_or_a_worker_role(self):
        self.assertEqual(dc.check("p", "daemon-impl"), [])
        self.assertEqual(dc.check("p", "review-work"), [])
        self.write("daemon-implementation.md", "log")
        self.assertEqual(dc.check("other-plan", "daemon-impl"), [])


if __name__ == "__main__":
    unittest.main()
