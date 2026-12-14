"""Tests for gates.sh's result ledger and gate order, against a scratch repo whose `make`, `go`
and `rg` are stand-ins that only record their arguments — no suite runs and no gate lock is taken.
Run by `make hooks-test`."""
import os, pathlib, shutil, subprocess, tempfile, unittest

HERE = pathlib.Path(__file__).parent
SHIM = """#!/bin/sh
echo "$(basename "$0") $*" >> "$SHIM_LOG"
[ "$(basename "$0") $1 $2" = "go env GOPATH" ] && echo "$SHIM_GOPATH"
[ "$(basename "$0") $1" = "rg --version" ] && exit 0
[ "$(basename "$0")" = rg ] && exit 1
if [ -n "$SHIM_FAIL" ]; then case "$*" in *"$SHIM_FAIL"*) exit 1 ;; esac; fi
exit 0
"""
PLAN = "# Plan: t\n\n**Features**: none\n\n```checks\nA1 true\nA2 go test ./internal/x\n```\n"
FILES = {
    "plans/t/plan.md": PLAN,
    "README.md": "readme\n",
    "CLAUDE.md": "root guide\n",
    "docs/conventions.md": "conventions\n",
    "docs/note.md": "note\n",
    "internal/x/x.go": "package x\n",
    "internal/x/CLAUDE.md": "package guide\n",
    "internal/x/testdata/fixture.md": "fixture\n",
    "web/src/features/a.ts": "export {};\n",
    "web/src/features/CLAUDE.md": "`a.ts`\n",
    "web/e2e/a.spec.ts": 'import { x } from "./helpers/daemon";\nimport { y } from "./helpers/narrow";\n',
    "web/e2e/b.spec.ts": 'import { x } from "./helpers/daemon";\n',
    "web/e2e/helpers/daemon.ts": "export const x = 1;\n",
    "web/e2e/helpers/narrow.ts": "export const y = 1;\n",
    "web/package.json": "{}\n",
    "web/scripts/e2e-lint.sh": "exit 0\n",
    ".claude/skills/orchestrate/scripts/comment-checks.py": "",
    ".claude/skills/orchestrate/scripts/criteria-check.py": "",
    ".claude/skills/orchestrate/scripts/doc-checks.py": "import sys\nprint('doc-checks args', sys.argv[2:])\nsys.exit(1 if open('plans/t/plan.md').read().count('DOCFAIL') else 0)\n",
    ".claude/skills/orchestrate/scripts/affected-go-packages.py": "print('./...')\n",
    ".claude/skills/orchestrate/scripts/size-warn.sh": "#!/bin/sh\nexit 0\n",
    # Records that it ran, then fails: the cost signal must never turn a gate red.
    ".claude/skills/orchestrate/scripts/test-cost.py": "import os, sys\nopen(os.environ['SHIM_LOG'], 'a').write('test-cost\\n')\nsys.exit(1)\n",
}
SUITES = ["make test-race", "make check-render-fixtures", "make render-test", "make e2e", "go test ./internal/x"]
GO_SUITES = ["make test-race", "make check-render-fixtures", "go test ./internal/x", "make lint"]
WEB_SUITES = ["make render-test", "make e2e", "make web-test", "make web-build"]


class GatesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = pathlib.Path(tempfile.mkdtemp(prefix="gates-test-")).resolve()
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.repo = self.tmp / "repo"
        for rel, body in FILES.items():
            self.write(rel, body)
        scripts = self.repo / ".claude/skills/orchestrate/scripts"
        shutil.copy(HERE / "gates.sh", scripts / "gates.sh")
        shutil.copy(HERE / "handback-checks.py", scripts / "handback-checks.py")
        os.chmod(scripts / "size-warn.sh", 0o755)
        bin_dir = self.tmp / "bin"
        bin_dir.mkdir()
        for name in ("make", "go", "rg"):
            (bin_dir / name).write_text(SHIM)
            os.chmod(bin_dir / name, 0o755)
        self.log = self.tmp / "shim.log"
        (self.tmp / "t").mkdir()
        self.env = {
            "PATH": f"{bin_dir}:/usr/bin:/bin", "HOME": str(self.tmp), "TMPDIR": str(self.tmp / "t"),
            "NVM_DIR": str(self.tmp / "no-nvm"), "MUSTER_GATELOCK": "1",
            "SHIM_LOG": str(self.log), "SHIM_GOPATH": str(self.tmp / "gopath"), "SHIM_FAIL": "",
        }
        self.git("init", "-q", "-b", "main")
        self.commit()

    def write(self, rel, body):
        path = self.repo / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(body)

    def git(self, *args):
        subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", *args],
                       cwd=self.repo, check=True, capture_output=True)

    def commit(self):
        self.git("add", "-A")
        self.git("commit", "-q", "-m", "c")

    def gates(self, *flags, fail=""):
        """Runs gates.sh; returns (exit code, output, the commands the stand-ins were handed)."""
        self.log.write_text("")
        run = subprocess.run(["bash", ".claude/skills/orchestrate/scripts/gates.sh", "t", *flags], cwd=self.repo,
                             env={**self.env, "SHIM_FAIL": fail}, capture_output=True, text=True)
        return run.returncode, run.stdout + run.stderr, self.log.read_text().splitlines()

    def test_docs_commit_reuses_suites_and_reruns_docs_checks(self):
        code, out, ran = self.gates("--full-e2e")
        self.assertEqual(code, 0, out)
        for cmd in SUITES:
            self.assertIn(cmd, ran)
        for rel in ("docs/note.md", "plans/t/review.md", "CLAUDE.md", "internal/x/CLAUDE.md"):
            self.write(rel, "changed\n")
        self.commit()
        code, out, ran = self.gates("--full-e2e")
        self.assertEqual(code, 0, out)
        for cmd in GO_SUITES + WEB_SUITES:
            self.assertNotIn(cmd, ran, out)
        self.assertIn("make check-kb", ran)
        self.assertIn("proven against this code", out)

    def test_a_document_a_go_test_reads_reruns_the_go_suites_only(self):
        self.gates("--full-e2e")
        self.write("README.md", "changed\n")
        self.commit()
        code, out, ran = self.gates("--full-e2e")
        self.assertEqual(code, 0, out)
        for cmd in GO_SUITES:
            self.assertIn(cmd, ran)
        for cmd in WEB_SUITES:
            self.assertNotIn(cmd, ran, out)

    def test_code_and_markdown_fixtures_rerun_every_suite(self):
        for rel in ("internal/x/x.go", "internal/x/testdata/fixture.md"):
            self.gates("--full-e2e")
            self.write(rel, "changed\n")
            code, out, ran = self.gates("--full-e2e")
            self.assertEqual(code, 0, out)
            for cmd in GO_SUITES + WEB_SUITES:
                self.assertIn(cmd, ran, rel)

    def test_developer_tooling_commit_reuses_suites(self):
        self.gates("--full-e2e")
        for rel in (".claude/skills/x/run.sh", "scripts/x.py", "tools/versions/main.go", "spikes/s.html"):
            self.write(rel, "changed\n")
        self.commit()
        code, out, ran = self.gates("--full-e2e")
        self.assertEqual(code, 0, out)
        for cmd in GO_SUITES + WEB_SUITES:
            self.assertNotIn(cmd, ran, out)

    def test_a_renderfix_change_reruns_every_suite(self):
        self.gates("--full-e2e")
        self.write("tools/renderfix/gen.go", "changed\n")
        self.commit()
        code, out, ran = self.gates("--full-e2e")
        self.assertEqual(code, 0, out)
        for cmd in GO_SUITES + WEB_SUITES:
            self.assertIn(cmd, ran)

    def test_a_red_fast_check_stops_before_the_suites(self):
        code, out, ran = self.gates("--full-e2e", fail="check-kb")
        self.assertEqual(code, 1, out)
        self.assertIn("FAIL  kb-check", out)
        self.assertIn("slow suites not run: 1 fast check(s) failed", out)
        self.assertIn("PASS  A1", out)
        for cmd in SUITES:
            self.assertNotIn(cmd, ran, out)
        code, out, ran = self.gates("--full-e2e", "--all", fail="check-kb")
        self.assertEqual(code, 1, out)
        for cmd in SUITES:
            self.assertIn(cmd, ran, out)
        self.write("internal/x/x.go", "package x // fixed\n")
        code, out, ran = self.gates("--full-e2e")
        self.assertEqual(code, 0, out)
        for cmd in SUITES:
            self.assertIn(cmd, ran)

    def test_wave_two_runs_its_suites_only_after_its_fast_checks(self):
        self.git("checkout", "-q", "-b", "plan/t")
        self.write("internal/x/x.go", "package x // changed\n")
        self.write("web/src/features/a.ts", "export {}; // changed\n")
        self.commit()
        code, out, ran = self.gates("--wave", "2", fail="check-kb")
        self.assertEqual(code, 1, out)
        self.assertIn("make web-lint", ran)
        for cmd in ("make test", "make render-test", "make check-render-fixtures", "go test ./internal/x"):
            self.assertNotIn(cmd, ran, out)
        code, out, ran = self.gates("--wave", "2")
        self.assertEqual(code, 0, out)
        for cmd in ("make test", "make render-test", "make check-render-fixtures", "go test ./internal/x"):
            self.assertIn(cmd, ran, out)
        self.assertNotIn("make e2e", ran)

    def test_main_mode_skips_the_plan_bound_checks_and_reuses_the_branch_run(self):
        code, out, ran = self.gates("--full-e2e")
        self.assertEqual(code, 0, out)
        self.assertIn("go run ./tools/commentpass verify t", ran)
        code, out, ran = self.gates("--main")
        self.assertEqual(code, 0, out)
        for cmd in ("go tool kb scope --plan t --touch", "go run ./tools/commentpass verify t", "make e2e", "make test-race", "make render-test"):
            self.assertNotIn(cmd, ran, out)
        self.assertNotIn("A1", out)
        self.assertNotIn("doc-checks", out)
        self.write("internal/x/x.go", "package x // another land changed this\n")
        code, out, ran = self.gates("--main")
        self.assertEqual(code, 0, out)
        for cmd in ("make test-race", "make render-test", "make lint", "make e2e"):
            self.assertIn(cmd, ran, out)

    def test_the_cost_signal_reads_the_reports_after_the_sweeps_and_never_fails(self):
        code, out, ran = self.gates("--full-e2e")
        self.assertEqual(code, 0, out)
        self.assertIn("WARN  test-cost", out)
        self.assertGreater(ran.index("test-cost"), ran.index("make e2e"), ran)
        self.assertGreater(ran.index("test-cost"), ran.index("make render-test"), ran)
        code, out, ran = self.gates("--full-e2e", "--fresh", fail="check-kb")
        self.assertNotIn("test-cost", ran, out)

    def test_main_mode_runs_no_e2e_for_a_plan_whose_e2e_scope_is_none(self):
        self.write("plans/t/plan.md", PLAN.replace("**Features**: none", "**E2E Scope**: none\n**Features**: none"))
        self.commit()
        code, out, ran = self.gates("--main")
        self.assertEqual(code, 0, out)
        self.assertIn("make test-race", ran)
        self.assertNotIn("make e2e", ran, out)

    def test_no_e2e_is_refused_on_a_branch_that_changes_shipped_code(self):
        self.git("checkout", "-q", "-b", "plan/t")
        for rel in ("internal/x/x_test.go", "web/src/features/a.test.ts", "web/src/features/CLAUDE.md",
                    "internal/triage/t.go", "internal/x/xtest/h.go", "docs/note.md"):
            self.write(rel, (self.repo / rel).read_text() + "changed\n" if (self.repo / rel).exists() else "changed\n")
        self.commit()
        code, out, ran = self.gates("--no-e2e")
        self.assertEqual(code, 0, out)
        self.assertIn("SKIP  e2e", out)
        for rel in ("web/src/features/a.ts", "web/doc.html", "internal/x/x.go", "cmd/musterd/main.go"):
            self.write(rel, "changed\n")
            code, out, ran = self.gates("--no-e2e")
            self.assertEqual(code, 2, rel)
            self.assertIn("--no-e2e refused", out)
            self.assertIn(rel, out)
            self.assertEqual(ran, [], "refused before any gate ran")
            self.git("reset", "-q", "--hard")
            self.git("clean", "-fdq")

    def test_main_mode_runs_the_e2e_suite_when_the_push_changes_shipped_code(self):
        self.write("plans/t/plan.md", PLAN.replace("**Features**: none", "**E2E Scope**: none\n**Features**: none"))
        self.commit()
        self.git("update-ref", "refs/remotes/origin/main", "HEAD")
        self.write("web/src/features/a.ts", "export {}; // an earlier batch of the sweep\n")
        self.commit()
        self.write("docs/note.md", "the last batch changed only docs\n")
        self.commit()
        code, out, ran = self.gates("--main")
        self.assertEqual(code, 0, out)
        self.assertIn("make e2e", ran, out)
        self.assertIn("this push changes shipped code", out)
        self.git("update-ref", "refs/remotes/origin/main", "HEAD")
        code, out, ran = self.gates("--main")
        self.assertEqual(code, 0, out)
        self.assertNotIn("make e2e", ran, out)

    def test_every_run_leaves_one_record_of_its_mode_time_and_failures(self):
        self.gates("--full-e2e", fail="check-kb")
        self.git("checkout", "-q", "-b", "plan/t")
        self.write("internal/x/x.go", "package x // changed\n")
        self.commit()
        self.gates("--wave", "1")
        self.gates()
        rows = [ln.split("\t") for ln in (self.tmp / "t" / "muster-gates-runs-t.tsv").read_text().splitlines()]
        self.assertEqual([(r[3], r[4], r[5]) for r in rows], [("final", "1", "kb-check"), ("wave1", "0", ""), ("cycle", "0", "")])
        self.assertTrue(all(r[0].isdigit() and r[1] == "0" and r[2].isdigit() for r in rows), rows)

    def test_only_final_validation_holds_the_branch_to_its_diagrams(self):
        def doc_args(*flags):
            self.gates(*flags)
            log = next(p for p in (self.tmp / "t").rglob("*-doc-checks.log") if p.stat().st_size)
            text = log.read_text(); log.write_text("")
            return text
        self.assertIn("['--skip-diagrams']", doc_args())
        self.write("docs/note.md", "a docs change, so the next run is not a ledger reuse\n")
        self.assertIn("doc-checks args []", doc_args("--full-e2e"))

    def test_a_red_doc_check_is_a_fast_check(self):
        self.write("plans/t/plan.md", PLAN + "DOCFAIL\n")
        code, out, ran = self.gates("--full-e2e")
        self.assertEqual(code, 1, out)
        self.assertIn("FAIL  doc-checks", out)
        for cmd in SUITES:
            self.assertNotIn(cmd, ran, out)

    def test_a_cycle_gate_refuses_a_branch_behind_mains_code(self):
        self.git("checkout", "-q", "-b", "plan/t")
        self.write("web/src/features/a.ts", "export {}; // the plan's change\n")
        self.commit()
        self.git("checkout", "-q", "main")
        self.write("docs/note.md", "main changed a doc\n")
        self.commit()
        self.git("checkout", "-q", "plan/t")
        code, out, _ = self.gates()
        self.assertEqual(code, 0, out)
        self.git("checkout", "-q", "main")
        self.write("internal/x/x.go", "package x // main changed code\n")
        self.commit()
        self.git("checkout", "-q", "plan/t")
        code, out, ran = self.gates()
        self.assertEqual(code, 1, out)
        self.assertIn("FAIL  behind-main", out)
        self.assertIn("internal/x/x.go", out)
        self.assertNotIn("make render-test", ran, out)
        code, out, _ = self.gates("--full-e2e")
        self.assertNotIn("FAIL  behind-main", out)
        self.assertIn("NOTE  main has changed code", out)
        self.git("merge", "-q", "main", "-m", "merge main")
        code, out, _ = self.gates()
        self.assertEqual(code, 0, out)

    def scope(self, *changed):
        """The spec files a cycle gate would run on a branch that changed the given files."""
        self.git("checkout", "-q", "-b", "plan/t")
        for rel in changed:
            self.write(rel, (self.repo / rel).read_text() + "// changed\n")
        self.commit()
        return [ln for ln in self.gates("--e2e-scope")[1].splitlines() if ln.startswith("e2e/")]

    def test_a_harness_wide_change_does_not_widen_the_cycle_scope(self):
        self.assertEqual(self.scope("web/package.json", "web/e2e/b.spec.ts"), ["e2e/b.spec.ts"])

    def test_a_helper_every_spec_imports_adds_no_spec(self):
        out = self.scope("web/e2e/helpers/daemon.ts", "web/e2e/b.spec.ts")
        self.assertEqual(out, ["e2e/b.spec.ts"])

    def test_a_helper_one_spec_imports_adds_that_spec(self):
        self.assertEqual(self.scope("web/e2e/helpers/narrow.ts"), ["e2e/a.spec.ts"])

    def test_an_unlisted_document_read_by_a_go_test_fails_the_guard(self):
        self.write("internal/x/x_test.go", 'package x\nvar p = filepath.Join("..", "..", "docs", "protocol.md")\n')
        code, out, _ = self.gates("--full-e2e")
        self.assertEqual(code, 1, out)
        self.assertIn("FAIL  suite-docs", out)
        self.assertIn("protocol.md", out)


if __name__ == "__main__":
    unittest.main()
