#!/usr/bin/env python3
"""The impact report for a plan: the existing tests and documents that reference what the plan
changes, computed from the tree — written to plans/<plan>/impact.md.

A plan used to carry a hand-written "Existing tests this breaks" list. No agent read it, and it was
incomplete in five runs since 2026-11-04 (notifications' two cycle-1 Criticals were E2E specs that
pinned the whole prefs object and were named nowhere). This computes the candidates instead: the
planner reads it before settling requirements, each tester reads its own section before writing a
test, and plan-lint fails a plan whose report is missing or older than the plan's inputs.

What counts as "what the plan changes" (all read from plan.md):
  files   existing files named by exact path under `## Affected Files`
  routes  `/api/…` and `/ws…` paths in `## Protocol Contract`
  types   WS message types in `## Protocol Contract` (`"type": "<name>"`, `### WS: … `<name>``)
A test file is a candidate when it is the Go test named after a changed file, imports a changed
web module, quotes a changed route or message type, or (render and E2E only, which reach code
through the page) uses a changed file's name as a word. A reference that more than a dozen of one
owner's files share says nothing about which of them breaks, so it is reported as one line, not
listed. The list is candidates, not a verdict: the owner of each file kind decides which ones the
new behaviour breaks.

The documents section names the feature specs and diagrams `kb for` returns for each changed file,
plus every Markdown file the dead-reference scan (`go tool kb refs`) reads that cites a changed
file's path in backticks: sweep-2026-12-13-b-4 deleted a module that `docs/conventions.md` and an
accepted ADR cited, which `kb for` does not return, and the implementer's hand-back blocked on
files it may not write. Listed here, the plan's Records section assigns them before anyone spawns.

Usage (from the tree's root):
  plan-impact.py <plan>           write plans/<plan>/impact.md and print a one-line summary
  plan-impact.py <plan> --check   exit 1 when impact.md is missing or was built from other inputs
"""
import hashlib, json, pathlib, re, subprocess, sys

OWNERS = [   # (owner, heading, git pathspecs)
    ("daemon-tests", "Go tests", [":(glob)cmd/**/*_test.go", ":(glob)internal/**/*_test.go"]),
    ("web-tests", "Web unit tests", [":(glob)web/src/**/*.test.ts"]),
    ("render-tests", "Render tests", [":(glob)web/render/**/*.ts"]),
    ("e2e-specs", "E2E specs and helpers", [":(glob)web/e2e/**/*.ts"]),
]
GENERIC = {"main", "index", "server", "style", "types", "util", "utils", "helpers", "state", "app", "test"}
TEST_FILE = re.compile(r"(_test\.go|\.test\.ts)$|^web/(e2e|render)/|(^|/)CLAUDE\.md$")
COMMON = 12   # a reference shared by more files than this is summarised, never listed
PATH = re.compile(r"`((?:cmd|internal|web)/[^`\s]+\.[a-z]+)(?::\d+)?`")
ROUTE = re.compile(r"(?<![\w./])/(?:api|ws)(?![A-Za-z0-9_-])(?:/[A-Za-z0-9_.-]+)*")
WS_TYPE = re.compile(r'"type":\s*"([A-Za-z_]+)"|^### WS:[^`\n]*`([A-Za-z_]+)`', re.M)


def section(text, name):
    m = re.search(rf"^## {re.escape(name)}[^\n]*\n(.*?)(?=^## |\Z)", text, re.S | re.M)
    return m.group(1) if m else ""


def inputs(plan_text):
    """What the plan changes: (existing files, routes, message types), each sorted."""
    files = sorted({p for p in PATH.findall(section(plan_text, "Affected Files"))
                    if pathlib.Path(p).is_file() and not TEST_FILE.search(p)})
    contract = section(plan_text, "Protocol Contract")
    routes = sorted({r.rstrip(".-") for r in ROUTE.findall(contract)} - {"/api"})
    types = sorted({a or b for a, b in WS_TYPE.findall(contract)})
    return files, routes, types


def fingerprint(files, routes, types):
    return hashlib.sha256("\n".join(files + ["--"] + routes + ["--"] + types).encode()).hexdigest()[:16]


def stem(path):
    name = pathlib.Path(path).name
    return re.sub(r"(\.test)?\.[a-z]+$", "", name)


def reasons(test_path, text, owner, files, routes, types):
    """Why one test file is a candidate, as short phrases; empty when it is not."""
    why = []
    for f in files:
        s = stem(f)
        if s in GENERIC:
            continue
        if owner == "daemon-tests":
            if (f.endswith(".go") and pathlib.Path(f).parent == pathlib.Path(test_path).parent
                    and re.match(rf"{re.escape(s)}(_.*)?_test\.go$", pathlib.Path(test_path).name)):
                why.append(f"named after {pathlib.Path(f).name}")
        elif f.startswith("web/") and re.search(rf"""from\s+["'][^"']*/{re.escape(s)}(?:\.ts)?["']""", text):
            why.append(f"imports {s}")
        elif owner in ("render-tests", "e2e-specs") and len(s) >= 5:
            if re.search(rf"(?<![A-Za-z0-9_]){re.escape(s)}(?![A-Za-z0-9_])", text):
                why.append(f"says {s}")
    for r in routes:
        if r in text:
            why.append(f"route {r}")
    for t in types:
        if re.search(rf"""["'`]{re.escape(t)}["'`]""", text):
            why.append(f"message {t}")
    return list(dict.fromkeys(why))


def candidates(owner, paths, files, routes, types):
    """(rows, common): the files to list with their reasons, and the reasons too common to list."""
    found = {}
    for path in paths:
        if path in files:
            continue
        try:
            text = pathlib.Path(path).read_text()
        except (OSError, UnicodeDecodeError):
            continue
        if why := reasons(path, text, owner, files, routes, types):
            found[path] = why
    count = {}
    for why in found.values():
        for w in why:
            count[w] = count.get(w, 0) + 1
    common = {w: n for w, n in count.items() if n > COMMON}
    rows = [(p, [w for w in why if w not in common]) for p, why in found.items()]
    rows = sorted(((p, w) for p, w in rows if w), key=lambda r: (-len(r[1]), r[0]))
    return rows, common


def git_files(specs):
    r = subprocess.run(["git", "ls-files", "--", *specs], capture_output=True, text=True)
    return [p for p in r.stdout.split("\n") if p]


def kb_docs(path):
    """The feature specs and diagram records kb names for a path."""
    r = subprocess.run(["go", "tool", "kb", "for", path], capture_output=True, text=True)
    docs, in_features = [], False
    for line in r.stdout.splitlines():
        if not line.startswith(" "):
            in_features = line.strip() == "features:"
            continue
        if in_features and (m := re.search(r"\((docs/features/[^,)]+/spec\.md)", line)):
            docs.append(m.group(1))
        elif m := re.match(r"\s+diagram\s+kb:diagram/\S+\s.*\((docs/diagrams/[^)]+)\)", line):
            docs.append(m.group(1))
    return docs


def citation_excludes():
    """kb.yaml's `citations.exclude` globs, as regexes: the files no reference scan reads."""
    try:
        cfg = pathlib.Path("kb.yaml").read_text()
    except OSError:
        cfg = ""
    m = re.search(r"^citations:\n(?:[ \t]+#.*\n)*[ \t]+exclude:[ \t]*(\[.*\])", cfg, re.M)
    globs = json.loads(m.group(1)) if m else ["plans/**", "docs/history/**"]
    def rx(g):
        out, i = "", 0
        while i < len(g):
            if g.startswith("**/", i): out, i = out + "(?:.*/)?", i + 3
            elif g.startswith("**", i): out, i = out + ".*", i + 2
            elif g[i] == "*": out, i = out + "[^/]*", i + 1
            else: out, i = out + re.escape(g[i]), i + 1
        return re.compile(out + r"\Z")
    return [rx(g) for g in globs]


def citing_docs(files, list_files=git_files):
    """{document: [changed files it cites]} over the Markdown files the reference scan reads."""
    excluded = citation_excludes()
    cites = {f: re.compile(rf"`{re.escape(f)}(?::[0-9][0-9,-]*)?`") for f in files}
    found = {}
    for doc in list_files(["*.md"]):
        if any(x.match(doc) for x in excluded):
            continue
        try:
            text = pathlib.Path(doc).read_text()
        except (OSError, UnicodeDecodeError):
            continue
        for f, rx in cites.items():
            if rx.search(text):
                found.setdefault(doc, []).append(f)
    return found


def build(plan, lookup=kb_docs, list_files=git_files):
    plan_file = pathlib.Path("plans", plan, "plan.md")
    files, routes, types = inputs(plan_file.read_text())
    out = [f"# Impact report: {plan}", "",
           f"Generated by `.claude/skills/plan-work/scripts/plan-impact.py {plan}` — inputs `{fingerprint(files, routes, types)}`. "
           "Never edited by hand: change the plan and run it again.", "",
           "Candidates, not a verdict: each test file below references something this plan changes. The "
           "owning agent reads its section and decides which the new behaviour breaks.", "",
           "## What the plan changes", "",
           "- Files: " + (", ".join(f"`{f}`" for f in files) or "none named by exact path"),
           "- Routes: " + (", ".join(f"`{r}`" for r in routes) or "none"),
           "- Message types: " + (", ".join(f"`{t}`" for t in types) or "none"), ""]
    total = 0
    for owner, heading, specs in OWNERS:
        rows, common = candidates(owner, list_files(specs), files, routes, types)
        out += [f"## {heading} ({owner})", ""]
        out += [f"- `{p}` — {'; '.join(w)}" for p, w in rows] or ["- none"]
        out += [f"- not listed: {w} appears in {n} files" for w, n in sorted(common.items())]
        out.append("")
        total += len(rows)
    docs = {}
    for f in files:
        for d in lookup(f):
            docs.setdefault(d, []).append(f)
    for d, fs in citing_docs(files, list_files).items():
        named = docs.setdefault(d, [])
        named += [f for f in fs if f not in named]
    out += ["## Documents that describe the changed files", ""]
    out += [f"- `{d}` — {', '.join(pathlib.Path(f).name for f in fs)}" for d, fs in sorted(docs.items())] or ["- none"]
    out.append("")
    return "\n".join(out), total, len(docs)


def stale(plan):
    """None when impact.md matches the plan's inputs, else why not."""
    plan_dir = pathlib.Path("plans", plan)
    report = plan_dir / "impact.md"
    if not report.exists():
        return f"{report} does not exist"
    m = re.search(r"inputs `([0-9a-f]{16})`", report.read_text())
    if not m or m.group(1) != fingerprint(*inputs((plan_dir / "plan.md").read_text())):
        return f"{report} was built from different Affected Files or Protocol Contract than the plan now has"
    return None


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("usage: plan-impact.py <plan> [--check]")
    plan = sys.argv[1]
    if not pathlib.Path("plans", plan, "plan.md").exists():
        sys.exit(f"no such plan: plans/{plan}/plan.md")
    if "--check" in sys.argv:
        if why := stale(plan):
            print(f"{why} — run .claude/skills/plan-work/scripts/plan-impact.py {plan}, read it, commit it")
            sys.exit(1)
        sys.exit(0)
    text, tests, docs = build(plan)
    pathlib.Path("plans", plan, "impact.md").write_text(text)
    print(f"wrote plans/{plan}/impact.md: {tests} candidate test file(s), {docs} document(s)")
