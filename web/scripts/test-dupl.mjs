// Duplicated blocks in the TypeScript tests — warn-only, the web half of size-warn.sh's `dupl`.
//
// Usage (from anywhere): node web/scripts/test-dupl.mjs
//   SIZE_WARN_SCOPE  newline-separated repo-relative paths; when set, only clones with a side in
//                    one of them are reported (size-warn.sh --changed sets it). Unset = whole tree.
//
// Scans web/src/**/*.test.ts, web/render/**/*.ts and web/e2e/**/*.ts with jscpd (pinned in
// package.json) at 100 tokens / 10 lines, and prints one
//   WARN  <file:line>: <n> lines are duplicate of <other file:start-end> (<tokens> tokens) (dupl)
// line per in-scope side of each clone, the shape golangci-lint's dupl prints for Go. Always exits
// 0: duplication is read, not obeyed (kb:adr/process-size-linters-warn-never-fail); a test-file
// hit is the tester's to collapse into a table row or explain (docs/conventions.md § Design).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const MIN_TOKENS = "100";
const MIN_LINES = "10";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(web, "..");

const files = execFileSync(
  "git",
  [
    "ls-files",
    "src/**/*.test.ts",
    "src/*.test.ts",
    "render/**/*.ts",
    "render/*.ts",
    "e2e/**/*.ts",
    "e2e/*.ts",
  ],
  { cwd: web, encoding: "utf8" },
)
  .split("\n")
  .filter(Boolean);
const unique = [...new Set(files)].sort();

const scopeEnv = process.env.SIZE_WARN_SCOPE;
const scope = scopeEnv === undefined ? null : new Set(scopeEnv.split("\n").filter(Boolean));
const inScope = (path) => scope === null || scope.has(path);

let hits = 0;
const out = mkdtempSync(join(tmpdir(), "test-dupl-"));
try {
  execFileSync(
    join(web, "node_modules", ".bin", "jscpd"),
    [
      "--min-tokens",
      MIN_TOKENS,
      "--min-lines",
      MIN_LINES,
      "--absolute",
      "-f",
      "typescript",
      "-r",
      "json,silent",
      "-o",
      out,
      ...unique,
    ],
    { cwd: web, stdio: ["ignore", "ignore", "pipe"] },
  );
  const report = JSON.parse(readFileSync(join(out, "jscpd-report.json"), "utf8"));
  for (const d of report.duplicates ?? []) {
    const sides = [d.firstFile, d.secondFile].map((f) => ({
      path: relative(root, f.name),
      start: f.startLoc?.line ?? f.start,
      end: f.endLoc?.line ?? f.end,
    }));
    for (const [i, side] of sides.entries()) {
      if (!inScope(side.path)) continue;
      const other = sides[1 - i];
      console.log(
        `WARN  ${side.path}:${side.start}: ${d.lines} lines are duplicate of \`${other.path}:${other.start}-${other.end}\` (${d.tokens} tokens) (dupl)`,
      );
      hits++;
    }
  }
} catch (err) {
  console.log(
    `NOTE  jscpd failed — TypeScript dupl skipped: ${String(err.message ?? err).split("\n")[0]}`,
  );
} finally {
  rmSync(out, { recursive: true, force: true });
}
console.error(`test-dupl: ${hits} hits`);
