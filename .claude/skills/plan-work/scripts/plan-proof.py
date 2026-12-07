#!/usr/bin/env python3
"""Two structural checks on a plan, and the table skeleton for the second.

  requirements    every `REQ-n` line under `## Requirements` ends `→ <criterion ids>` (or
                  `→ untested: <why>`), and each id it cites is a criterion the plan defines
  standing cases  the `## Standing Cases` table answers every standing case
                  (.claude/skills/plan-work/standing-cases.tsv) for every surface under
                  `### Views` and, when the plan has a daemon side, for the daemon: what happens,
                  and the criterion that checks it — or `n/a — <why>`. A row whose Surface is
                  `all` answers that case for every surface

Why (first-pass review, 2026-12-06): a requirement clause no criterion covered recurred in four
runs, and a state the plan was silent on was settled mid-run in seven — by debate, a question to
the developer or a plan amendment, about two hours each in claude-tmp-files and grouped-tile-view.
A missing answer is invisible in prose and an empty cell is not.

Usage (from the tree's root):
  plan-proof.py <plan>           print the `## Standing Cases` skeleton for the plan as it stands
  plan-proof.py <plan> --check   exit 1 with one line per gap
A small-track plan (a `**Shape**` header) is held to the requirements check only.
"""
import pathlib, re, sys

CASES_FILE = pathlib.Path(__file__).resolve().parent.parent / "standing-cases.tsv"
CRITERION = r"[DWREV]\d+"


def standing_cases(path=CASES_FILE):
    """[(group, key, question)] from the cases file."""
    rows = []
    for line in path.read_text().splitlines():
        if line.strip() and not line.startswith("#"):
            group, key, question = line.split("\t", 2)
            rows.append((group, key, question))
    return rows


def section(text, name, level="##"):
    m = re.search(rf"^{level} {re.escape(name)}[^\n]*\n(.*?)(?=^#{{2,{len(level)}}} |\Z)", text, re.S | re.M)
    return m.group(1) if m else ""


def header(text, name):
    m = re.search(rf"^\*\*{re.escape(name)}\*\*:\s*(.+)$", text, re.M)
    return m.group(1).strip() if m else ""


def criterion_ids(text):
    """Every id the plan defines: prose criteria and ```checks lines."""
    body = section(text, "Acceptance Criteria")
    return set(re.findall(rf"^- \*\*({CRITERION})\*\*", body, re.M)) | set(re.findall(rf"^({CRITERION}) ", body, re.M))


def items(body, start):
    """Bullet items opening with `start`, each joined with its continuation lines."""
    out, cur = [], None
    for line in body.splitlines():
        if re.match(start, line):
            if cur is not None:
                out.append(cur)
            cur = line.strip()
        elif cur is not None and line.strip() and not re.match(r"^(- |#)", line):
            cur += " " + line.strip()
        elif cur is not None:
            out.append(cur); cur = None
    if cur is not None:
        out.append(cur)
    return out


def check_requirements(text):
    fails, ids = [], criterion_ids(text)
    for item in items(section(text, "Requirements"), r"^- (\[.\] )?\**REQ-\d+"):
        req = re.search(r"REQ-\d+", item).group(0)
        arrow = item.rsplit("→", 1)[1] if "→" in item else None
        if arrow is None:
            fails.append(f"{req} names no criterion — end it `→ <D|W|R|E|V><n>[, …]`, or `→ untested: <why>`")
        elif re.match(r"\s*\**untested\**:\s*\S", arrow):
            continue
        else:
            cited = re.findall(CRITERION, arrow)
            if not cited:
                fails.append(f"{req}: nothing after its → is a criterion id")
            for c in cited:
                if c not in ids:
                    fails.append(f"{req} cites {c} but no such criterion exists")
    return fails


def surfaces(text):
    """The surfaces the plan adds or changes: the top-level bullets of `### Views`."""
    names = []
    for line in section(text, "Views", "###").splitlines():
        m = re.match(r"^- \*\*(.+?)\*\*", line) or re.match(r"^- `?(.+?)`?\s*(?:—|:| - )", line)
        if m and m.group(1).strip().lower() not in ("none", "no views"):
            names.append(m.group(1).strip(" *`:"))
    return names


def expected(text, cases):
    """[(surface, key, question)] the table must answer."""
    work = header(text, "Work Type")
    want = []
    if work in ("web", "full-stack"):
        want += [(s, k, q) for s in surfaces(text) for g, k, q in cases if g == "ui"]
    if work in ("daemon", "full-stack"):
        want += [("daemon", k, q) for g, k, q in cases if g == "daemon"]
    return want


def table_rows(text):
    """{(surface lower, case key): (what happens, checked by)} — a Case cell may list several keys."""
    rows = {}
    for line in section(text, "Standing Cases").splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 4 or set(cells[0]) <= set("-: ") or cells[0].lower() == "surface":
            continue
        for key in re.split(r"[,\s]+", cells[1].strip("` ")):
            if key:
                rows[(cells[0].strip("*` ").lower(), key.strip("`"))] = (cells[2], cells[3])
    return rows


def check_cases(text, cases):
    if header(text, "Shape"):
        return []
    fails, ids, rows = [], criterion_ids(text), table_rows(text)
    if header(text, "Work Type") in ("web", "full-stack") and not surfaces(text) \
            and not re.search(r"^- \**(none|no views)\b", section(text, "Views", "###"), re.I | re.M):
        fails.append("`### Views` names no surface — one `- <surface> — <what it shows>` bullet each, or `- none`")
    for surface, key, question in expected(text, cases):
        row = rows.get((surface.lower(), key)) or rows.get(("all", key))
        where = f"Standing Cases: {surface} / {key}"
        if row is None:
            fails.append(f"{where} has no row — {question}")
            continue
        what, by = row
        if re.match(r"n/a\b", what, re.I):
            if not re.match(r"n/a\s*[—-]\s*\S", what, re.I):
                fails.append(f"{where} says n/a with no reason — write `n/a — <why it cannot arise>`")
            continue
        if not what or what == "?":
            fails.append(f"{where} does not say what happens — {question}")
            continue
        if re.match(r"\**untested\**:\s*\S", by):
            continue
        cited = re.findall(CRITERION, by)
        if not cited:
            fails.append(f"{where} names no criterion — a criterion id, or `untested: <why>`")
        for c in cited:
            if c not in ids:
                fails.append(f"{where} cites {c} but no such criterion exists")
    return fails


def skeleton(text, cases):
    want = expected(text, cases)
    if not want:
        return "## Standing Cases\n\nNone: the plan names no surface under `### Views` and has no daemon side.\n"
    have = table_rows(text)
    out = ["## Standing Cases", "",
           "| Surface | Case | What happens | Checked by |", "|---|---|---|---|"]
    for surface, key, _ in want:
        what, by = have.get((surface.lower(), key), ("?", ""))
        out.append(f"| {surface} | {key} | {what} | {by} |")
    out += ["", "What each case asks (`n/a — <why>` when it cannot arise; several cases may share one row, "
            "`empty, emptied`; Surface `all` answers a case for every surface):", ""]
    seen = []
    for _, key, question in want:
        if key not in seen:
            seen.append(key); out.append(f"- `{key}` — {question}")
    return "\n".join(out) + "\n"


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit("usage: plan-proof.py <plan> [--check]")
    plan_file = pathlib.Path("plans", sys.argv[1], "plan.md")
    if not plan_file.exists():
        sys.exit(f"no such plan: {plan_file}")
    plan_text = plan_file.read_text()
    if "--check" in sys.argv:
        gaps = check_requirements(plan_text) + check_cases(plan_text, standing_cases())
        if gaps:
            print("\n".join(gaps))
            sys.exit(1)
        sys.exit(0)
    print(skeleton(plan_text, standing_cases()), end="")
