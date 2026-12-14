"""Tests for plan-impact.py, each in a scratch git repo; kb is a stand-in.
Run: python3 plan_impact_test.py"""
import importlib.util, os, pathlib, subprocess, tempfile, unittest

spec = importlib.util.spec_from_file_location("impact", pathlib.Path(__file__).with_name("plan-impact.py"))
pi = importlib.util.module_from_spec(spec); spec.loader.exec_module(pi)

PLAN = """# Plan: p

## Protocol Contract

### HTTP: PUT /api/prefs
```json
{ "density": "string" }
```
### WS: daemon→UI `notify`
```json
{ "type": "notify", "id": "string" }
```
The `/ws` upgrade accepts `tab`. See `docs/protocol.md`.

## Affected Files

### Daemon (daemon-impl)
- `internal/server/prefs.go` — REQ-1: the notifications field
- `internal/server/server.go` — one-line registration
- new under `internal/server/notify*.go` — REQ-2
- `internal/server/prefs_test.go` — a test, never an input

### Web (web-impl)
- `web/src/protocol/prefs.ts` — REQ-3: decoding

## Edge Cases
None.
"""
FILES = {
    "internal/server/prefs.go": "package server",
    "internal/server/server.go": "package server",
    "internal/server/prefs_test.go": "package server",
    "internal/server/prefs_rail_test.go": "package server",
    "internal/server/browse_test.go": "package server // prefs.go is next door",
    "internal/cli/commands_test.go": 'var route = "/api/prefs"',
    "web/src/protocol/prefs.ts": "export {}",
    "web/src/protocol/prefs.test.ts": 'import { decode } from "./prefs";',
    "web/src/sessions/sort.test.ts": 'import { x } from "../other";',
    "web/render/notify.spec.ts": 'send({ type: "notify" })',
    "web/e2e/views.spec.ts": 'await page.request.put("/api/prefs")',
    "web/e2e/rail.spec.ts": "// nothing the plan changes",
}


class PlanImpact(unittest.TestCase):
    def setUp(self):
        self.old = os.getcwd()
        self.dir = tempfile.TemporaryDirectory()
        os.chdir(self.dir.name)
        subprocess.run(["git", "init", "-q", "-b", "main"], check=True)
        for path, text in {**FILES, "plans/p/plan.md": PLAN}.items():
            self.write(path, text)
        subprocess.run(["git", "add", "-A"], check=True)

    def tearDown(self):
        os.chdir(self.old)
        self.dir.cleanup()

    def write(self, path, text):
        p = pathlib.Path(path); p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text + "\n")

    def build(self):
        return pi.build("p", lookup=lambda path: ["docs/features/settings/spec.md"] if "prefs" in path else [])

    def test_inputs_are_existing_source_files_routes_and_message_types(self):
        files, routes, types = pi.inputs(PLAN)
        self.assertEqual(files, ["internal/server/prefs.go", "internal/server/server.go", "web/src/protocol/prefs.ts"])
        self.assertEqual(routes, ["/api/prefs", "/ws"])
        self.assertEqual(types, ["notify"])

    def test_each_owner_gets_the_tests_that_reference_a_change(self):
        text, total, docs = self.build()
        for hit in ("`internal/server/prefs_test.go` — named after prefs.go", "`internal/server/prefs_rail_test.go`",
                    "`internal/cli/commands_test.go` — route /api/prefs", "`web/src/protocol/prefs.test.ts` — imports prefs",
                    "`web/render/notify.spec.ts` — message notify", "`web/e2e/views.spec.ts` — says prefs; route /api/prefs",
                    "`docs/features/settings/spec.md` — prefs.go, prefs.ts"):
            self.assertIn(hit, text)
        for miss in ("browse_test.go", "sort.test.ts", "rail.spec.ts"):
            self.assertNotIn(miss, text)
        self.assertEqual((total, docs), (6, 1))

    def test_a_reference_most_files_share_is_summarised_not_listed(self):
        for i in range(pi.COMMON + 1):
            self.write(f"web/e2e/s{i}.spec.ts", 'await page.goto("/ws")')
        subprocess.run(["git", "add", "-A"], check=True)
        text, _, _ = self.build()
        self.assertIn(f"- not listed: route /ws appears in {pi.COMMON + 1} files", text)
        self.assertNotIn("s3.spec.ts", text)
        self.assertIn("`web/e2e/views.spec.ts` — says prefs; route /api/prefs", text)

    def test_a_document_the_reference_scan_reads_that_cites_a_changed_path_is_listed(self):
        self.write("kb.yaml", 'citations:\n  exclude: ["plans/**", "docs/history/**"]\n')
        self.write("docs/conventions.md", "The helper lives in `internal/server/server.go:12`.")
        self.write("docs/adr/x.md", "Context: `web/src/protocol/prefs.ts` decodes it.")
        self.write("docs/other.md", "`internal/server/server.gone` and internal/server/server.go unquoted")
        self.write("docs/history/old.md", "`internal/server/server.go`")
        self.write("plans/q/plan.md", "`internal/server/server.go`")
        subprocess.run(["git", "add", "-A"], check=True)
        text, _, docs = self.build()
        self.assertIn("`docs/conventions.md` — server.go", text)
        self.assertIn("`docs/adr/x.md` — prefs.ts", text)
        self.assertIn("`docs/features/settings/spec.md` — prefs.go, prefs.ts", text)
        for miss in ("docs/other.md", "docs/history/old.md", "plans/q/plan.md"):
            self.assertNotIn(miss, text)
        self.assertEqual(docs, 3)

    def test_the_report_goes_stale_when_the_plans_inputs_change(self):
        self.assertIn("does not exist", pi.stale("p"))
        pathlib.Path("plans/p/impact.md").write_text(self.build()[0])
        self.assertIsNone(pi.stale("p"))
        self.write("plans/p/plan.md", PLAN.replace("## Edge Cases", "prose only\n\n## Edge Cases"))
        self.assertIsNone(pi.stale("p"))
        self.write("plans/p/plan.md", PLAN.replace("PUT /api/prefs", "PUT /api/settings"))
        self.assertIn("different Affected Files or Protocol Contract", pi.stale("p"))


if __name__ == "__main__":
    unittest.main()
