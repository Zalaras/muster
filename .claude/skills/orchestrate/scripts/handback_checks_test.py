"""Tests for handback-checks.py with a stand-in runner: no linter, compiler or kb runs.
Run: python3 handback_checks_test.py"""
import importlib.util, os, pathlib, tempfile, unittest

spec = importlib.util.spec_from_file_location("handback", pathlib.Path(__file__).with_name("handback-checks.py"))
hb = importlib.util.module_from_spec(spec); spec.loader.exec_module(hb)


def runner(changed, outputs, branch="plan/p"):
    """A run() stand-in: git answers from `changed`, every other command from `outputs` by its
    first two words, defaulting to a clean exit."""
    def run(cmd, cwd=None):
        key = " ".join(cmd[:2])
        if key == "git rev-parse":
            return 0, branch + "\n"
        if key == "git merge-base":
            return 0, "base\n"
        if key == "git diff":
            return 0, "\n".join(changed) + "\n"
        if key == "git status":
            return 0, ""
        return outputs.get(key, (0, ""))
    return run


class Handback(unittest.TestCase):
    def setUp(self):
        self.old = os.getcwd()
        self.dir = tempfile.TemporaryDirectory()
        os.chdir(self.dir.name)
        self.write("plans/p/plan.md", "plan")

    def tearDown(self):
        os.chdir(self.old)
        self.dir.cleanup()

    def write(self, path, text):
        p = pathlib.Path(path); p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)

    def test_a_lint_line_in_the_roles_own_file_blocks(self):
        out = "internal/server/a.go:12:3: unused variable (unused)\ninternal/server/a_test.go:4:1: typecheck\n"
        run = runner(["internal/server/a.go"], {"golangci-lint run": (1, out)})
        self.assertEqual(hb.check("daemon-impl", run), ["internal/server/a.go:12:3: unused variable (unused)"])
        run = runner(["internal/server/a_test.go"], {"golangci-lint run": (1, out)})
        self.assertEqual(hb.check("daemon-tests", run), ["internal/server/a_test.go:4:1: typecheck"])

    def test_a_parallel_agents_red_never_blocks_this_one(self):
        ts = "src/features/tiles.ts(3,1): error TS2304: Cannot find name 'x'.\n"
        run = runner(["internal/server/a.go", "web/src/features/tiles.ts"], {"npx tsc": (2, ts)})
        self.assertEqual(hb.check("daemon-impl", run), [])
        self.assertEqual(hb.check("web-impl", run), ["web/src/features/tiles.ts(3,1): error TS2304: Cannot find name 'x'."])

    def test_a_sanctioned_test_file_break_is_not_the_implementers(self):
        ts = "src/features/tiles.test.ts(9,2): error TS2554: Expected 2 arguments.\n"
        run = runner(["web/src/features/tiles.ts"], {"npx tsc": (2, ts)})
        self.assertEqual(hb.check("web-impl", run), [])
        self.assertEqual(len(hb.check("web-tests", runner(["web/src/features/tiles.test.ts"], {"npx tsc": (2, ts)}))), 1)

    def test_biome_runs_over_the_roles_changed_files_only(self):
        self.write("web/src/a.ts", "x"); self.write("web/src/a.test.ts", "x")
        seen = []
        def run(cmd, cwd=None):
            if cmd[:2] == ["npx", "biome"]:
                seen.append(cmd[3:]); return 1, "src/a.ts:1:1 lint/style/useConst\n"
            return runner(["web/src/a.ts", "web/src/a.test.ts", "web/src/gone.ts"], {})(cmd, cwd)
        lines = hb.check("web-impl", run)
        self.assertEqual(seen, [["src/a.ts"]])
        self.assertEqual(lines[0], "biome check failed:")

    def test_biome_skips_files_it_cannot_check(self):
        self.write("web/scripts/x.sh", "x")
        seen = []
        def run(cmd, cwd=None):
            if cmd[:2] == ["npx", "biome"]:
                seen.append(cmd); return 1, "no files were processed"
            return runner(["web/scripts/x.sh"], {})(cmd, cwd)
        hb.check("web-impl", run)
        self.assertEqual(seen, [])

    def test_a_features_module_missing_from_the_guide_blocks_web_impl(self):
        self.write("web/src/features/CLAUDE.md", "`a.ts` and **b**\n")
        for name in ("a.ts", "b.ts", "c.ts", "c.test.ts"):
            self.write("web/src/features/" + name, "x")
        lines = hb.check("web-impl", runner(["web/src/features/c.ts"], {}))
        self.assertEqual(lines, ["web/src/features/c.ts is not named in web/src/features/CLAUDE.md"])

    def test_the_route_guard_blocks_daemon_impl(self):
        run = runner(["internal/server/routes.go"], {"go test": (1, "--- FAIL: TestEveryMountedRouteHasACommandOrAReason\n")})
        lines = hb.check("daemon-impl", run)
        self.assertIn("the CLI route guard", lines[0])
        self.assertIn("TestEveryMountedRouteHasACommandOrAReason", lines[1])

    def test_a_kb_line_counts_only_for_a_changed_file_the_role_answers_for(self):
        out = ("README.md:40: dead flag -open-cmd\ndocs/INDEX.md: stale — regenerate with make gen-kb\n"
               "web/render/x.spec.ts: owned by no feature (add it to a docs/features/<name>/spec.md glob)\n"
               "web/render/x.spec.ts:7: dead path web/render/gone.ts\ninternal/old.go:3: dead path internal/gone.go\n")
        run = runner(["README.md", "internal/server/a.go", "web/render/x.spec.ts"], {"go tool": (1, out)})
        self.assertEqual(hb.check("daemon-impl", run), ["README.md:40: dead flag -open-cmd"])
        self.assertEqual(hb.check("render-tests", run), ["web/render/x.spec.ts:7: dead path web/render/gone.ts"])

    def test_nothing_applies_off_a_plan_branch_or_before_the_role_changed_a_file(self):
        red = {"golangci-lint run": (1, "internal/a.go:1:1: x\n")}
        self.assertEqual(hb.check("daemon-impl", runner(["internal/a.go"], red, branch="main")), [])
        self.assertEqual(hb.check("daemon-impl", runner(["web/src/a.ts"], red)), [])
        self.assertEqual(hb.check("review-work", runner(["internal/a.go"], red)), [])

    def test_a_tool_that_is_not_installed_is_skipped(self):
        run = runner(["internal/a.go"], {"golangci-lint run": (None, "")})
        self.assertEqual(hb.check("daemon-impl", run), [])


if __name__ == "__main__":
    unittest.main()
