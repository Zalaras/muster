"""Tests for plan-proof.py on plan text held in the test. Run: python3 plan_proof_test.py"""
import importlib.util, pathlib, unittest

spec = importlib.util.spec_from_file_location("proof", pathlib.Path(__file__).with_name("plan-proof.py"))
pp = importlib.util.module_from_spec(spec); spec.loader.exec_module(pp)

CASES = [("ui", "no-data", "before data"), ("ui", "daemon-down", "daemon down"), ("daemon", "restart", "daemon restarts")]
PLAN = """# Plan: p

**Work Type**: full-stack

## Requirements

### Must Have
- [ ] REQ-1: the tab row shows General and Notifications → R1
- [ ] REQ-2: a partial prefs object changes only the named keys,
  echoed to every socket → D1, D2
- [ ] REQ-3: the chime plays once → untested: no audio device in the harness

## UI Specifications

### Views
- **Settings dialog** (now 920px) — gains a tab row
- Notifications tab: two columns

### User Flows
1. open settings

## Standing Cases

| Surface | Case | What happens | Checked by |
|---|---|---|---|
| Settings dialog | no-data | the dialog cannot open before the first snapshot | R2 |
| all | daemon-down | the dialog closes as today | R3 |
| Notifications tab | no-data | n/a — it sits inside the dialog, which cannot open | — |
| daemon | restart | the 10 s hold is dropped and rescanned | D2 |

## Acceptance Criteria

### Daemon
- **D1**: partial put
- **D2**: restart scan

### Render
- **R1**: tab row
- **R2**: no dialog before snapshot
- **R3**: dialog closes

### Automated Checks
```checks
D3 make lint
```
"""


class PlanProof(unittest.TestCase):
    def test_a_complete_plan_has_no_gap(self):
        self.assertEqual(pp.check_requirements(PLAN), [])
        self.assertEqual(pp.check_cases(PLAN, CASES), [])

    def test_surfaces_are_the_top_level_view_bullets(self):
        self.assertEqual(pp.surfaces(PLAN), ["Settings dialog", "Notifications tab"])

    def test_a_requirement_without_an_arrow_or_with_an_unknown_id_fails(self):
        text = PLAN.replace("General and Notifications → R1", "General and Notifications").replace("→ D1, D2", "→ D1, D9")
        fails = pp.check_requirements(text)
        self.assertEqual(len(fails), 2)
        self.assertIn("REQ-1 names no criterion", fails[0])
        self.assertIn("REQ-2 cites D9", fails[1])

    def test_a_checks_block_id_counts_as_a_criterion(self):
        self.assertEqual(pp.check_requirements(PLAN.replace("→ R1", "→ D3")), [])

    def test_a_missing_row_an_unanswered_cell_and_a_bare_na_each_fail(self):
        text = (PLAN.replace("| daemon | restart | the 10 s hold is dropped and rescanned | D2 |\n", "")
                    .replace("the dialog cannot open before the first snapshot | R2", "? | ")
                    .replace("n/a — it sits inside the dialog, which cannot open", "n/a"))
        fails = pp.check_cases(text, CASES)
        self.assertEqual(len(fails), 3)
        self.assertIn("Settings dialog / no-data does not say what happens", fails[0])
        self.assertIn("Notifications tab / no-data says n/a with no reason", fails[1])
        self.assertIn("daemon / restart has no row — daemon restarts", fails[2])

    def test_an_answer_needs_a_criterion_that_exists_or_an_untested_reason(self):
        self.assertIn("names no criterion", pp.check_cases(PLAN.replace("closes as today | R3", "closes as today | —"), CASES)[0])
        self.assertIn("cites R9", pp.check_cases(PLAN.replace("closes as today | R3", "closes as today | R9"), CASES)[0])
        self.assertEqual(pp.check_cases(PLAN.replace("closes as today | R3", "closes as today | untested: no fixture can drop the socket"), CASES), [])

    def test_one_row_may_answer_several_cases(self):
        text = PLAN.replace("| all | daemon-down | the dialog closes as today | R3 |\n", "").replace(
            "| Settings dialog | no-data |", "| Settings dialog | no-data, daemon-down |").replace(
            "| Notifications tab | no-data |", "| Notifications tab | no-data, daemon-down |")
        self.assertEqual(pp.check_cases(text, CASES), [])

    def test_a_web_plan_with_no_surface_says_none(self):
        text = PLAN.replace("**Work Type**: full-stack", "**Work Type**: web")
        text = text[:text.index("### Views")] + "### Views\n\n" + text[text.index("### User Flows"):]
        self.assertIn("names no surface", pp.check_cases(text, CASES)[0])
        self.assertEqual(pp.check_cases(text.replace("### Views\n\n", "### Views\n- none\n\n"), CASES), [])

    def test_a_small_track_plan_is_held_to_its_requirements_only(self):
        text = "**Shape**: fix\n**Work Type**: daemon\n\n## Requirements\n- **REQ-1**: stale list refreshes (#12)\n\n## Acceptance Criteria\n```checks\nD1 go test ./x\n```\n"
        self.assertEqual(pp.check_cases(text, CASES), [])
        self.assertIn("REQ-1 names no criterion", pp.check_requirements(text)[0])
        self.assertEqual(pp.check_requirements(text.replace("(#12)", "(#12) → D1")), [])

    def test_the_skeleton_keeps_answers_and_asks_for_the_rest(self):
        out = pp.skeleton(PLAN.replace("| daemon | restart | the 10 s hold is dropped and rescanned | D2 |\n", ""), CASES)
        self.assertIn("| Settings dialog | no-data | the dialog cannot open before the first snapshot | R2 |", out)
        self.assertIn("| daemon | restart | ? |  |", out)
        self.assertIn("- `restart` — daemon restarts", out)

    def test_the_shipped_cases_file_parses(self):
        cases = pp.standing_cases()
        self.assertEqual({g for g, _, _ in cases}, {"ui", "daemon"})
        self.assertEqual(len({k for g, k, _ in cases if g == "ui"}), len([1 for g, _, _ in cases if g == "ui"]))

    def test_a_ui_surface_is_asked_about_carry_over(self):
        # muster-plugin-harness: one switch on two tabs of the launch dialog, and the plan said
        # nothing about what New showed after a Resume visit; three review findings followed.
        cases = pp.standing_cases()
        self.assertIn(("ui", "carry-over"), {(g, k) for g, k, _ in cases})
        out = pp.skeleton(PLAN, cases)
        self.assertIn("| Settings dialog | carry-over | ? |  |", out)

    def test_a_ui_surface_is_asked_about_the_keys_that_close_it(self):
        # sweep-2026-12-13-b-2: a panel moved onto closeOnTab, and nobody asked where focus went
        # once Tab closed it or whether its Ignore button could still be reached; a review Major
        # and a keyboard regression followed.
        cases = pp.standing_cases()
        self.assertIn(("ui", "keys"), {(g, k) for g, k, _ in cases})
        out = pp.skeleton(PLAN, cases)
        self.assertIn("| Settings dialog | keys | ? |  |", out)


if __name__ == "__main__":
    unittest.main()
