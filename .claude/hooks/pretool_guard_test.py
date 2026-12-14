import importlib.util, json, io, os, sys, unittest, pathlib
spec = importlib.util.spec_from_file_location("guard", pathlib.Path(__file__).with_name("pretool-guard.py"))
guard = importlib.util.module_from_spec(spec); spec.loader.exec_module(guard)

def run(payload):
    sys.stdin = io.StringIO(json.dumps(payload)); out = io.StringIO(); sys.stdout = out
    try:
        guard.main()
    finally:
        sys.stdin = sys.__stdin__; sys.stdout = sys.__stdout__
    s = out.getvalue().strip()
    return json.loads(s)["hookSpecificOutput"]["permissionDecisionReason"] if s else None

class Bash(unittest.TestCase):
    def test_stash_denied_for_everyone(self):
        self.assertIn("stash", run({"tool_name": "Bash", "tool_input": {"command": "git stash push"}}))
    def test_local_identity_denied_global_allowed(self):
        self.assertIn("identity", run({"tool_name": "Bash", "tool_input": {"command": "git config user.email a@b"}}))
        self.assertIsNone(run({"tool_name": "Bash", "tool_input": {"command": "git config --global user.email a@b"}}))
        self.assertIsNone(run({"tool_name": "Bash", "tool_input": {"command": "git config --get user.email"}}))
        self.assertIsNone(run({"tool_name": "Bash", "tool_input": {"command": "git -c user.name=t -c user.email=t@x commit -m x"}}))
    def test_push_denied_for_agents_only(self):
        self.assertIn("push", run({"tool_name": "Bash", "agent_type": "daemon-impl", "tool_input": {"command": "git -C . push origin HEAD"}}))
        self.assertIsNone(run({"tool_name": "Bash", "tool_input": {"command": "git push"}}))
    def test_add_all_and_destructive_denied_for_agents(self):
        for c in ("git add -A", "git add .", "git add --all", "git reset --hard HEAD", "git clean -fd", "git checkout -- web/src/a.ts", "git rebase main"):
            self.assertIsNotNone(run({"tool_name": "Bash", "agent_type": "web-tests", "tool_input": {"command": c}}), c)
        self.assertIsNone(run({"tool_name": "Bash", "agent_type": "web-tests", "tool_input": {"command": "git add web/src/a.test.ts && git commit -m 'test(x): y' -- web/src/a.test.ts"}}))
        self.assertIsNone(run({"tool_name": "Bash", "agent_type": "web-tests", "tool_input": {"command": "git checkout plan/x"}}))

    def test_agents_reset_and_commit_only_named_paths(self):
        a = lambda c: run({"tool_name": "Bash", "agent_type": "web-tests", "tool_input": {"command": c}})
        for c in ("git reset", "git reset HEAD~2", "git reset --soft HEAD~1", "git reset --mixed", "git reset -q --hard -- a.ts",
                  "git commit -m 'test(x): y'", "git add a.ts && git commit -m 'test(x): y'", "git commit --amend --no-edit",
                  "git commit -am 'x'", "git commit -a -m 'x' -- a.ts", "git commit --all -m x -- a.ts", "git commit -i -m x -- a.ts"):
            self.assertIsNotNone(a(c), c)
        for c in ("git reset -- web/src/a.test.ts", "git reset -q HEAD -- a.ts b.ts",
                  "git add a.ts && git commit -m 'test(x): y' -- a.ts", "git commit -q -m x --author 'a <b>' -- a.ts b.ts",
                  "git commit --amend --no-edit -- a.ts", "git commit -m x --pathspec-from-file=paths.txt",
                  "git log --all --oneline", "git commit -m 'commit -a everything' -- a.ts"):
            self.assertIsNone(a(c), c)
        for c in ("git reset --hard HEAD", "git commit -m x", "git commit -am x"):
            self.assertIsNone(run({"tool_name": "Bash", "tool_input": {"command": c}}), c)   # the main session keeps them

    def test_proto_branch_never_merged(self):
        for c in ("git merge proto/x", "git -C ../muster merge --squash proto/x", "git cherry-pick proto/x~2"):
            self.assertIn("proto/", run({"tool_name": "Bash", "tool_input": {"command": c}}), c)
        for c in ("git merge main", "git checkout proto/x", "git diff main...proto/x", "git merge main && git log proto/x"):
            self.assertIsNone(run({"tool_name": "Bash", "tool_input": {"command": c}}), c)

    def test_literals_are_not_commands(self):
        banned = "git " + "stash"   # spelled apart so this file itself never trips the guard
        self.assertIsNone(run({"tool_name": "Bash", "tool_input": {"command": f"cat > x.md <<'EOF'\nnever run {banned} here\nEOF\necho done"}}))
        self.assertIsNone(run({"tool_name": "Bash", "agent_type": "web-impl", "tool_input": {"command": "git commit -m 'docs: why git push is the developer''s' -- a.md"}}))
        self.assertIsNone(run({"tool_name": "Bash", "tool_input": {"command": "echo \"git config user.email is never set here\""}}))
        self.assertIsNotNone(run({"tool_name": "Bash", "tool_input": {"command": f"echo start && {banned} && echo end"}}))

class Writes(unittest.TestCase):
    def w(self, agent, path, cwd="/repo"):
        return run({"tool_name": "Edit", "agent_type": agent, "cwd": cwd, "tool_input": {"file_path": path}})
    def test_impl_cannot_touch_tests_or_protocol(self):
        self.assertIsNotNone(self.w("daemon-impl", "/repo/internal/session/a_test.go"))
        self.assertIsNotNone(self.w("web-impl", "web/src/features/x.test.ts"))
        self.assertIsNotNone(self.w("web-impl", "web/e2e/x.spec.ts"))
        self.assertIsNotNone(self.w("daemon-impl", "docs/protocol.md"))
        self.assertIsNotNone(self.w("daemon-impl", "plans/x/plan.md"))
        self.assertIsNone(self.w("daemon-impl", "internal/session/a.go"))
        self.assertIsNone(self.w("daemon-impl", "plans/x/daemon-implementation.md"))
    def test_testers_write_only_their_tier(self):
        self.assertIsNone(self.w("daemon-tests", "internal/session/a_test.go"))
        self.assertIsNotNone(self.w("daemon-tests", "internal/session/a.go"))
        self.assertIsNone(self.w("web-tests", "web/src/features/x.test.ts"))
        self.assertIsNotNone(self.w("web-tests", "web/src/features/x.ts"))
        self.assertIsNone(self.w("web-tests", "web/src/sessions/testfixtures.ts"))
        self.assertIsNotNone(self.w("web-impl", "web/src/sessions/testfixtures.ts"))
        self.assertIsNone(self.w("render-tests", "web/render/x.spec.ts"))
        self.assertIsNotNone(self.w("render-tests", "web/e2e/x.spec.ts"))
        self.assertIsNone(self.w("e2e-specs", "web/e2e/helpers/fixtures.ts"))
        self.assertIsNotNone(self.w("e2e-specs", "web/src/main.ts"))
        self.assertIsNone(self.w("web-tests", "plans/x/web-tests.md"))
    def test_reviewers_write_only_their_part(self):
        self.assertIsNone(self.w("review-work", "plans/x/review.code.md"))
        self.assertIsNotNone(self.w("review-work", "internal/a.go"))
        self.assertIsNotNone(self.w("review-browser", "plans/x/review.code.md"))
        self.assertIsNone(self.w("review-browser", "plans/x/review.browser.md"))
        self.assertIsNone(self.w("review-browser", "web/e2e/zz-browser-review.spec.ts"))
        self.assertIsNotNone(self.w("review-browser", "web/e2e/diff.spec.ts"))
        self.assertIsNotNone(self.w("review-browser", "web/src/x.ts"))
        self.assertIsNone(self.w("review-maintainability", "plans/x/review.maintainability.md"))
        self.assertIsNotNone(self.w("review-maintainability", "web/src/x.ts"))
    def test_main_session_and_unknown_roles_unrestricted(self):
        self.assertIsNone(self.w("", "docs/protocol.md"))
        self.assertIsNone(self.w("Explore", "internal/a_test.go"))
    def test_outside_tree_ignored(self):
        self.assertIsNone(self.w("daemon-impl", "/tmp/scratch/a_test.go"))
    def test_cwd_in_a_subdirectory_resolves_from_the_repo_root(self):
        import tempfile
        with tempfile.TemporaryDirectory() as root:
            os.makedirs(os.path.join(root, "web", "e2e"))
            open(os.path.join(root, ".git"), "w").close()   # a worktree's .git is a file
            sub, helper = os.path.join(root, "web"), os.path.join(root, "web", "e2e", "helpers", "x.ts")
            self.assertIsNone(self.w("e2e-specs", helper, cwd=sub))
            self.assertIsNotNone(self.w("web-impl", helper, cwd=sub))

class ShellWrites(unittest.TestCase):
    def b(self, agent, cmd, cwd="/repo"):
        return run({"tool_name": "Bash", "agent_type": agent, "cwd": cwd, "tool_input": {"command": cmd}})
    def test_a_tester_cannot_rewrite_implementation_from_the_shell(self):
        for c in ("sed -i '' 's/a/b/' web/src/features/launch.ts",
                  "sed -i.bak -e 's/a/b/' web/src/features/launch.ts",
                  "perl -pi -e 's/a/b/' web/src/features/launch.ts",
                  "echo x > web/src/features/launch.ts",
                  "cat web/e2e/a.ts >> web/src/x.ts",
                  "printf x | tee -a web/src/features/launch.ts",
                  "cp /tmp/launch.ts web/src/features/launch.ts",
                  "git show HEAD:web/src/a.ts > web/src/a.ts && npm test"):
            self.assertIsNotNone(self.b("e2e-specs", c), c)
    def test_relative_to_a_subdirectory(self):
        self.assertIsNotNone(self.b("e2e-specs", "sed -i '' 's/a/b/' src/features/launch.ts", cwd="/repo/web"))
    def test_own_files_scratch_and_reads_allowed(self):
        for c in ("sed -i '' 's/a/b/' web/e2e/plugin-launch.spec.ts",
                  "npx playwright test > /tmp/run.log 2>&1",
                  "make e2e 2>&1 | tee /tmp/e.log",
                  "cp web/src/a.ts /tmp/scratch/a.ts",
                  "sed -n '1,5p' web/src/a.ts",
                  "go test ./... >/dev/null",
                  "echo '> web/src/a.ts'"):
            self.assertIsNone(self.b("e2e-specs", c), c)
    def test_impl_cannot_write_tests_from_the_shell_main_session_can(self):
        self.assertIsNotNone(self.b("web-impl", "sed -i '' 's/a/b/' web/src/a.test.ts"))
        self.assertIsNone(self.b("", "sed -i '' 's/a/b/' web/src/a.test.ts"))

if __name__ == "__main__":
    unittest.main()
