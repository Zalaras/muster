"""Tests for criteria-check.py, each in a scratch directory. Run: python3 criteria_check_test.py"""
import importlib.util, os, pathlib, tempfile, unittest

spec = importlib.util.spec_from_file_location("criteria", pathlib.Path(__file__).with_name("criteria-check.py"))
cc = importlib.util.module_from_spec(spec); spec.loader.exec_module(cc)

PLAN = """# Plan: p

**E2E Scope**: new-specs

## Edge Cases
1. a late hook → D2

## Acceptance Criteria

### Daemon
- **D1**: a stop from working lands idle
- **D2**: a late hook is dropped
- **D10**: the batch never writes the index

### Web
- **W4**: polling pauses on a hidden page

### E2E
- **E1**: launching a session shows its card

### Automated Checks
```checks
D1 make test
D3 make lint
```

### Reviewer-Verified
- **V1**: no any types

## Doc Delta
- **D99**: not a criterion, wrong section
"""


class CriteriaCheck(unittest.TestCase):
    def setUp(self):
        self.old = os.getcwd()
        self.dir = tempfile.TemporaryDirectory()
        os.chdir(self.dir.name)
        self.write("plan.md", PLAN)

    def tearDown(self):
        os.chdir(self.old)
        self.dir.cleanup()

    def write(self, name, text):
        p = pathlib.Path("plans/p", name); p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)

    def test_only_prose_criteria_of_the_four_levels_count(self):
        self.assertEqual(cc.criteria(PLAN), {"D": ["D1", "D2", "D10"], "W": ["W4"], "E": ["E1"]})

    def test_an_id_the_log_never_names_fails_for_its_owner(self):
        self.write("daemon-tests.md", "| `a_test.go` | TestStop | D1 | idle | pass |\n| `a_test.go` | TestLate | D2 | dropped | pass |\n")
        fails = cc.check("p", "daemon-tests")
        self.assertEqual(len(fails), 1)
        self.assertIn("never names D10", fails[0])
        self.assertNotIn("D1,", fails[0])

    def test_d1_is_not_satisfied_by_d10(self):
        self.write("daemon-tests.md", "| TestIndex | D10 |\n| TestLate | D2 |\n")
        self.assertIn("never names D1 ", cc.check("p", "daemon-tests")[0])

    def test_a_line_accounting_for_an_untested_id_passes(self):
        self.write("daemon-tests.md", "| TestStop | D1 |\n| TestLate | D2 |\nD10: not tested here — implementation-bug, see Bugs row 1\n")
        self.assertEqual(cc.check("p", "daemon-tests"), [])

    def test_the_gate_checks_every_level_and_names_a_missing_log(self):
        self.write("daemon-tests.md", "D1 D2 D10")
        self.write("test-specs.md", "| launch.spec.ts | shows the card | E1, REQ-1 |")
        fails = cc.check("p")
        self.assertEqual(len(fails), 1)
        self.assertIn("web-tests.md does not exist", fails[0])
        self.assertIn("W4", fails[0])

    def test_a_role_is_held_to_its_own_level_only(self):
        self.write("web-tests.md", "| polls.test.ts | pauses when hidden | W4 |")
        self.assertEqual(cc.check("p", "web-tests"), [])
        self.assertEqual(cc.check("p", "render-tests"), [])

    def test_a_harness_only_plan_authors_no_e2e_test(self):
        self.write("plan.md", PLAN.replace("new-specs", "harness-only"))
        self.assertEqual(cc.check("p", "e2e-specs"), [])

    def test_a_small_track_plan_has_no_prose_criteria(self):
        self.write("plan.md", "## Proof\nTestX\n\n## Acceptance Criteria\n### Automated Checks\n```checks\nD1 go test ./x\n```\n")
        self.assertEqual(cc.check("p"), [])


if __name__ == "__main__":
    unittest.main()
