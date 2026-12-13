#!/usr/bin/env python3
"""Every acceptance criterion a plan gives a test level is named in that level's test log.

A plan's prose criteria carry their level in the id: `D*` daemon-tests, `W*` web-tests, `R*`
render-tests, `E*` e2e-specs. The tester names each id in its log — in the Tests table's Criterion
column against the test that proves it, or in a line saying why it wrote none (the existing test
that covers it, or the implementation bug that stops it). An id the log never names is a criterion
nobody accounted for.

Why (first-pass review, 2026-12-06): diff-viewer's daemon and web testers left D10 and W4 with no
test and only the reviewer noticed; a requirement clause with no proof recurred in four runs. This
finds the criterion that was skipped whole, not the one half-tested: the reviewer still reads the
tests.

Usage (from the tree's root):
  criteria-check.py <plan>            the gate: every level that has criteria
  criteria-check.py <plan> <role>     the hand-back hook: that role's level only
Exit 1 with one line per id; 0 when every id is named or nothing applies. `V*` criteria are the
reviewer's and a small-track plan (a `## Proof`, no prose criteria) has none.
"""
import pathlib, re, sys

LEVELS = {"D": ("daemon-tests", "daemon-tests.md"), "W": ("web-tests", "web-tests.md"),
          "R": ("render-tests", "render-tests.md"), "E": ("e2e-specs", "test-specs.md")}


def criteria(plan_text):
    """Prose criterion ids by level letter, in plan order, from `## Acceptance Criteria`."""
    m = re.search(r"^## Acceptance Criteria\n(.*?)(?=^## |\Z)", plan_text, re.S | re.M)
    found = {}
    for cid in re.findall(r"^- \*\*([DWRE]\d+)\*\*", m.group(1) if m else "", re.M):
        if cid not in found.setdefault(cid[0], []):
            found[cid[0]].append(cid)
    return found


def check(plan, role=None):
    plan_dir = pathlib.Path("plans", plan)
    plan_file = plan_dir / "plan.md"
    if not plan_file.exists():
        return []
    text = plan_file.read_text()
    harness_only = re.search(r"^\*\*E2E Scope\*\*:\s*(harness-only|none)", text, re.M)
    fails = []
    for level, ids in criteria(text).items():
        owner, log_name = LEVELS[level]
        if role and role != owner:
            continue
        if level == "E" and harness_only:
            continue   # no spec is authored; the orchestrator reads the E criteria against the sweep
        log = plan_dir / log_name
        body = log.read_text() if log.exists() else ""
        missing = [c for c in ids if not re.search(rf"(?<![A-Za-z0-9]){c}(?![0-9])", body)]
        if missing and not log.exists():
            fails.append(f"{log} does not exist, and the plan gives {owner} {', '.join(missing)}")
        elif missing:
            fails.append(f"{log} never names {', '.join(missing)} — put each id in the Tests table's Criterion "
                         f"column against the test, step or table row that proves it, or add a line saying why {owner} wrote none "
                         f"(the existing test that covers it, quoted; or the implementation bug that stops it)")
    return fails


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("usage: criteria-check.py <plan> [<role>]")
    lines = check(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
    if lines:
        print("\n".join(lines))
        sys.exit(1)
