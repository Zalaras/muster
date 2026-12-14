#!/usr/bin/env python3
"""Cross-feature imports a branch adds to the dashboard — warn-only, the import half of size-warn.sh.

Usage (from the repo root): xfeat-imports.py [--base <rev>]

Prints one line per import edge the branch adds (present at HEAD's working tree, absent at the merge
base) where a dashboard module starts depending on another feature's code:

  WARN  <file>:<line>: imports <target> (<owner>), another feature's code (xfeat)

then exits 0. Why (kb:adr/process-boundary-audit-and-import-warning): a capability with a second user
gets its own owner (docs/conventions.md § Design), and the moment a second feature imports the first
one's files is when that is cheapest to do. Only *added* edges are reported — the tree has hundreds
of old ones, and the audit (/boundary-audit) is where those are judged.

Who owns what:
- a root module (`web/src/*.ts`), `api/` and `protocol/` are the platform every feature may import;
- `features/` and `render/` hold several features' own UI, so an edge between two of their files is
  cross-feature when `go tool kb owners` names different owners;
- any other folder is a capability folder whose CLAUDE.md `**Features**:` line says who uses it; an
  importer whose owner is not on that line is reported. A folder with no CLAUDE.md is not judged.
"""
import argparse
import os
import re
import subprocess
import sys

IMPORT = re.compile(r"""^\s*(?:import|export)\b[^'"]*?from\s+["'](\.{1,2}/[^"']+)["']""", re.M)
PLATFORM_DIRS = ("api", "protocol")
MIXED_DIRS = ("features", "render")
FEATURES_LINE = re.compile(r"\*\*Features\*\*:\s*([^\n]+)")


def is_source(path):
    return path.startswith("web/src/") and path.endswith(".ts") and not path.endswith(".test.ts")


def edges_in(path, text, exists):
    """(importer, line, target) for each relative import in text that resolves to a source file."""
    out = []
    for m in IMPORT.finditer(text):
        base = os.path.normpath(os.path.join(os.path.dirname(path), m.group(1)))
        for cand in (base + ".ts", base + "/index.ts"):
            if exists(cand):
                out.append((path, text.count("\n", 0, m.start()) + 1, cand))
                break
    return out


def folder_of(path):
    rest = path[len("web/src/"):]
    return rest.split("/", 1)[0] if "/" in rest else ""


def verdict(importer, target, owners, folder_features):
    """The owner to name when importer → target crosses a feature boundary, else None."""
    folder = folder_of(target)
    if folder == "" or folder in PLATFORM_DIRS:
        return None
    a, b = split(owners.get(importer, "")), split(owners.get(target, ""))
    if folder in MIXED_DIRS:
        return ",".join(sorted(b)) if a and b and not a & b else None
    allowed = folder_features.get(folder)
    if allowed is None or not a:
        return None
    return None if a & allowed else (",".join(sorted(b)) or folder)


def split(owner):
    """kb owners prints one owner, or several comma-separated, per path."""
    return {w.strip() for w in owner.split(",") if w.strip()}


def added(head_edges, base_edges):
    seen = {(i, t) for i, _, t in base_edges}
    return [e for e in head_edges if (e[0], e[2]) not in seen]


def git(*args):
    return subprocess.run(["git", *args], capture_output=True, text=True).stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default=None)
    base = ap.parse_args().base or git("merge-base", "main", "HEAD").strip()
    if not base:
        return 0
    changed = sorted({p for p in (git("diff", "--name-only", base).split()
                                  + git("ls-files", "--others", "--exclude-standard", "web/src").split())
                      if is_source(p) and os.path.exists(p)})
    if not changed:
        return 0
    head_edges, base_edges = [], []
    for p in changed:
        head_edges += edges_in(p, open(p, encoding="utf-8").read(), os.path.exists)
        old = subprocess.run(["git", "show", f"{base}:{p}"], capture_output=True, text=True)
        if old.returncode == 0:
            base_edges += edges_in(p, old.stdout, os.path.exists)
    new = added(head_edges, base_edges)
    if not new:
        return 0
    paths = sorted({e[0] for e in new} | {e[2] for e in new})
    owners = dict(l.split("\t", 1) for l in subprocess.run(
        ["go", "tool", "kb", "owners", *paths], capture_output=True, text=True).stdout.splitlines() if "\t" in l)
    owners = {k: v.strip() for k, v in owners.items()}
    folder_features = {}
    for d in {folder_of(t) for _, _, t in new}:
        guide = f"web/src/{d}/CLAUDE.md"
        if d and os.path.exists(guide):
            m = FEATURES_LINE.search(open(guide, encoding="utf-8").read())
            if m:
                folder_features[d] = {w.strip(" .") for w in m.group(1).split(",")}
    for importer, line, target in new:
        who = verdict(importer, target, owners, folder_features)
        if who:
            print(f"WARN  {importer}:{line}: imports {target} ({who}), another feature's code (xfeat)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
