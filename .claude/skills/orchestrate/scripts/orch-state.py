#!/usr/bin/env python3
"""Maintain plans/<plan>/orchestration-state.json for the orchestrate skill.

Usage (run from the project root):
  orch-state.py <plan> init [--step STEP]            create a fresh in-progress state
  orch-state.py <plan> start <step>                  stamp step_started_at[<step>] (every spawn, fix re-spawns too)
  orch-state.py <plan> finish <step>                 stamp step_finished_at[<step>] only — for a fix-mode re-spawn that
                                                     reports; leaves completed_steps/current_step alone. finish and
                                                     done refuse while an agent step's log is uncommitted or has no
                                                     commit since its open attempt started
  orch-state.py <plan> done <step> [--next STEP]     mark <step> completed, move on; e2e-specs is refused while an
                                                     authoring Tests row is marked neither run nor collection-only.
                                                     --next defaults to the pipeline's next step for the plan's Work
                                                     Type and E2E Scope; a different one needs --reason, which is
                                                     recorded under `overrides` (a small-track plan always names it)
  orch-state.py <plan> retry <step>                  bump retry_counts[<step>]; `retry review` is refused while an impl
                                                     fix since the last review has no later render-tests/e2e-specs
                                                     attempt, unless --no-new-behaviour REASON, and until this
                                                     cycle's review.md is archived as review.cycle<N>.md
  orch-state.py <plan> status <in-progress|blocked|completed> [--step STEP]
                                                     completed is refused unless review.md says **Verdict**: approved
                                                     and gates.sh's last full run on this tree had 0 failed
  orch-state.py <plan> archive <file>                rename plans/<plan>/<file> to <stem>.cycle<N><ext> before a
                                                     re-spawn overwrites it (N = existing archives + 1)
  orch-state.py <plan> merge-review [--gates-failed N]
                                                     merge review.code.md / review.browser.md / review.maintainability.md
                                                     into review.md with one computed **Verdict** (worst of parts + gates)
  orch-state.py <plan> reviewed <sha>                record the commit carrying this cycle's review.md (review_commits[N])
  orch-state.py <plan> findings                      print plans/<plan>/findings.jsonl, the ledger merge-review writes:
                                                     one numbered row per review finding
  orch-state.py <plan> finding <n> --cause C --earliest E
                                                     the retro's two fields on row <n>: what caused it
                                                     (plan|spec|impl|test|review|pipeline) and the earliest point it
                                                     could have been caught (plan-stop|agent-exit|gate|review|emergent)
  orch-state.py <plan> reopen <step>                 resume: status in-progress, retries kept (--reset-retries zeroes),
                                                     remove <step> from completed_steps
  orch-state.py <plan> closes [N ...]                set closes_issues (no N clears it)
  orch-state.py <plan> next                          read-only: what the state, the verdict files and the plan say to
                                                     do next — budgets left, the reviewers a delta cycle needs, the
                                                     fix waves a needs-changes review asks for, what completion waits on
  orch-state.py <plan> close-cycle                   after a needs-changes review's fix waves: archive review.md and
                                                     every part file, then `retry review` — one command, same refusals
  orch-state.py <plan> show                          print the state
  orch-state.py <plan> timings                       wall-clock table, one row per attempt (from step_attempts)

Every mutating command stamps updated_at and prints the resulting state. `done` and `finish`
stamp step_finished_at[<step>] so a retro can see where the wall-clock went. `timings` reports
finish − start, so a fix-mode re-spawn needs both `start` (at spawn) and `finish` (when it
reports): fix-auto-mode-select called only `start` for its web-impl fix wave and the row read
-41m21s. Without a start stamp the fallback is the gap since the previous finish, which is
wrong for parallel steps. Every `start` also opens an entry in `step_attempts[<step>]`
and the next `finish`/`done` closes it, so a re-spawned step keeps every attempt's timing —
`step_started_at`/`step_finished_at` hold only the last one (ui-text-and-focus: authoring's
~19 min and web-impl's ~44 min first pass were overwritten by their fix re-spawns).
"""
import argparse, datetime, json, os, pathlib, re, subprocess, sys

STEPS = ["e2e-specs", "daemon-impl", "web-impl", "daemon-tests", "web-tests", "render-tests",
         "e2e-validate", "review", "doc-reconcile", "decide"]
# "decide" is stamped with start/finish around each debate (decide skill Step 2): debaters are
# teammate-style agents whose notifications carry no usage, so this wall-clock and Δweekly% are the
# debate's only cost figure (grouped-tile-view retro, 2026-12-04).

def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

def parse(ts):
    return datetime.datetime.strptime(ts, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=datetime.timezone.utc)

def print_timings(s):
    """Wall-clock per attempt, in finish order. One row per entry of step_attempts[<step>]
    (attempt 2+ labelled), falling back to step_started_at/step_finished_at for a state that
    predates attempts. Duration = finish − start when a start stamp exists; otherwise the gap
    since the previous finish (started_at for the first), marked `~` because that fallback is
    wrong for parallel steps. Total is run start → last finish, not the column sum (parallel
    steps overlap). Prints a Markdown table the summary can paste."""
    rows = []   # (finish_ts, step, label, start_ts or None, Δusage or None)
    attempts = s.get("step_attempts") or {}
    for step, lst in attempts.items():
        for i, at in enumerate(lst):
            if not at.get("finish"):
                continue
            label = step if i == 0 else f"{step} (attempt {i + 1})"
            du = None
            if at.get("usage_start") is not None and at.get("usage_finish") is not None:
                du = at["usage_finish"] - at["usage_start"]
            rows.append((at["finish"], step, label, at.get("start"), du))
    if not rows:
        stamps = s.get("step_finished_at") or {}
        starts = s.get("step_started_at") or {}
        rows = [(ts, step, step, starts.get(step), None) for step, ts in stamps.items()]
    if not rows:
        print("no finish stamps (state predates timings, or no step is done yet)"); return
    rows.sort(key=lambda r: r[0])
    prev = parse(s["started_at"])
    fallback = False
    print("| Step | Started (UTC) | Finished (UTC) | Wall-clock | Δweekly % | Retries |")
    print("|---|---|---|---|---|---|")
    dsum = 0.0; any_du = False
    for ts, step, label, start, du in rows:
        t = parse(ts)
        if start:
            dur = fmt(t - parse(start)); started = start[11:16]
        else:
            dur = "~" + fmt(t - prev); started = "—"; fallback = True
        prev = t
        dcol = f"{du:+.0f}" if du is not None else "—"
        if du is not None: dsum += du; any_du = True
        print(f"| {label} | {started} | {ts[11:16]} | {dur} | {dcol} | {s['retry_counts'].get(step, 0)} |")
    total = parse(rows[-1][0]) - parse(s["started_at"])
    print(f"| **run** | {s['started_at'][11:16]} | {rows[-1][0][11:16]} | **{fmt(total)}** | {('**%+.0f**' % dsum) if any_du else '—'} | |")
    if fallback:
        print("\n`~` = no start stamp; gap since the previous finish (unreliable for parallel steps).")

DB = os.environ.get("MUSTER_DB") or os.path.expanduser("~/Library/Application Support/Muster/muster.db")

def usage_pct():
    """The latest seven-day usage percentage the daemon ingested, or None. Read-only through the
    sqlite3 CLI so the main session needs no token; absent daemon or table means None, never an
    error — the column is a cost figure, not a gate."""
    if not os.path.exists(DB):
        return None
    try:
        r = subprocess.run(["sqlite3", "-readonly", DB, "select seven_day_pct from usage_sample order by at desc limit 1"],
                           capture_output=True, text=True, timeout=5)
        v = r.stdout.strip()
        return float(v) if r.returncode == 0 and v else None
    except Exception:
        return None

def prototype_branch(plan, cwd=None):
    """True while the plan's throwaway prototype branch exists. init refuses then: an implementer
    that can read the prototype ports it, and the spec is what gets built
    (kb:adr/process-prototype-first-track)."""
    r = subprocess.run(["git", "rev-parse", "--verify", "--quiet", f"refs/heads/proto/{plan}"],
                       capture_output=True, text=True, cwd=cwd)
    return r.returncode == 0

def close_attempt(s, step):
    """Stamp step_finished_at[step] and close the step's open attempt (or record a finish-only
    attempt when no `start` was called — the fallback the timings table marks `~`).

    Idempotent: `finish` followed by `done` on the same attempt re-stamps the finish time and adds
    no row. It used to append a second `{"start": None}` row, and markdown-render-fixes' cost table
    carried four phantom ~0m00s attempts because of it — per-step wall-clock is the one number a
    retro cannot reconstruct afterwards, so this must not invent rows."""
    ts = now()
    s.setdefault("step_finished_at", {})[step] = ts
    lst = s.setdefault("step_attempts", {}).setdefault(step, [])
    if lst and lst[-1].get("finish") is None:
        lst[-1]["finish"] = ts
    elif not lst:
        lst.append({"start": None, "finish": ts})
    u = usage_pct()
    if u is not None and lst:
        lst[-1]["usage_finish"] = u

def fold_gate_runs(s, plan):
    """Copy gates.sh's run records (one line per run in $TMPDIR) into the state, which is committed:
    where a run's time went — gates, and waiting for the gate lock — then outlives the temp dir.
    Rows from before this run started (an earlier run of the same plan name) are left out."""
    f = pathlib.Path(os.environ.get("GATES_RUNS") or pathlib.Path(os.environ.get("TMPDIR", "/tmp")) / f"muster-gates-runs-{plan}.tsv")
    if not f.exists():
        return
    since, runs = parse(s["started_at"]).timestamp(), []
    for line in f.read_text().splitlines():
        c = line.split("\t")
        if len(c) < 6 or not c[0].isdigit() or int(c[0]) < since:
            continue
        at = datetime.datetime.fromtimestamp(int(c[0]), datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        runs.append({"at": at, "lock_wait": int(c[1]), "seconds": int(c[2]), "mode": c[3],
                     "failed": [x for x in c[5].split(",") if x]})
    if runs:
        s["gate_runs"] = runs

def fold_hook_blocks(s, plan):
    """Copy the SubagentStop hook's block records (when, role, which checks) into the state, as
    fold_gate_runs does for the gates."""
    f = pathlib.Path(os.environ.get("HOOK_BLOCKS") or pathlib.Path(os.environ.get("TMPDIR", "/tmp")) / f"muster-hook-blocks-{plan}.tsv")
    if not f.exists():
        return
    since, blocks = parse(s["started_at"]).timestamp(), []
    for line in f.read_text().splitlines():
        c = line.split("\t")
        if len(c) < 3 or not c[0].isdigit() or int(c[0]) < since:
            continue
        at = datetime.datetime.fromtimestamp(int(c[0]), datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        blocks.append({"at": at, "role": c[1], "checks": [x for x in c[2].split(",") if x]}
                      | ({"detail": c[3]} if len(c) > 3 and c[3] else {}))
    if blocks:
        s["hook_blocks"] = blocks

def stamp_plan_status(plan_dir, value):
    """Set plan.md's **Status** line. The orchestrator used to do this by hand at pre-flight
    and completion and forgot it on v1-cleanup (found five steps in, by /work-status)."""
    f = plan_dir / "plan.md"
    if not f.exists():
        return
    out, hit = [], False
    for line in f.read_text().splitlines(True):
        if not hit and line.startswith("**Status**:"):
            line, hit = f"**Status**: {value}\n", True
        out.append(line)
    if hit:
        f.write_text("".join(out))


REVIEW_PARTS = [("code", "Correctness review"), ("browser", "Browser review"),
                ("maintainability", "Maintainability review")]
AGENT_TAG = re.compile(r"^\d+\. \*\*(?:\[[a-z:-]+\] ?)*\[(daemon-impl|web-impl|daemon-tests|web-tests|render-tests|e2e-specs)\]")  # dual tags too: "**[daemon-impl] [web-impl]**"
VERDICT_LINE = re.compile(r"^\*\*Verdict\*\*:\s*(\S+)", re.M)

def part_verdict(text):
    """A part's own verdict word, or 'unusable' when the header is missing."""
    m = VERDICT_LINE.search(text)
    return m.group(1).strip().lower() if m else "unusable"

def has_blocking_issue(text):
    """True iff a numbered issue under a Critical or Major heading carries a pipeline-agent tag.
    A Minor never blocks: it rides its agent's wave and the orchestrator verifies the diff
    (kb:adr/process-minors-verified-not-re-reviewed). A [note] or an [orchestrator] item never
    blocks; Notes sit under their own heading."""
    blocking = False
    for line in text.splitlines():
        if line.startswith("### "):
            blocking = line[4:].strip().split()[0] in ("Critical", "Major")
        elif line.startswith("## "):
            blocking = False
        elif blocking and AGENT_TAG.match(line):
            return True
    return False

ID_LINE = re.compile(r"^\s{2,}id:\s*(?P<id>[^|]+?)\s*\|\s*confidence:\s*(?P<conf>\d{1,3})\s*$")
THRESHOLD = {"Major": 80, "Minor": 60}   # review-scale.md § Identity and confidence; a Critical has none

def is_doc_issue(fid):
    """An issue anchored on a doc — under docs/, or any .md outside plans/ (a CLAUDE.md, README,
    diagram record). Docs are doc-reconcile's and the orchestrator's to keep true after approval, so
    such an issue never routes to a fix wave or counts toward the verdict (grouped-tile-view retro,
    2026-12-04: a stale diagram count was cycle 3's only Major and exhausted the review budget)."""
    path = fid.split(":", 1)[0].strip()
    return path.startswith("docs/") or (path.endswith(".md") and not path.startswith("plans/"))

def critic_strikes(plan_dir):
    """Ids the critic struck (review.critic.md, the `## Struck` table's first column), or empty."""
    f = plan_dir / "review.critic.md"
    if not f.exists():
        return set()
    ids, in_table = set(), False
    for line in f.read_text().splitlines():
        if line.startswith("## "):
            in_table = line.strip() == "## Struck"; continue
        if in_table and line.startswith("|") and not line.startswith("|---") and "| id |" not in line.replace(" ", " "):
            cell = line.split("|")[1].strip().strip("`")
            if cell and cell.lower() != "id":
                ids.add(cell)
    return ids

def filter_part(text, strikes):
    """Apply the critic's strikes and the confidence thresholds to one part. Returns the rewritten
    body and three lists of (severity, first line): struck, below-threshold and doc issues. An issue is a
    numbered line under a Critical/Major/Minor heading plus its indented continuation lines;
    the id line is read from them. An issue without an id line is kept as written (an old-format
    part costs nothing); one without a confidence is kept too."""
    out, struck, below, docs = [], [], [], []
    sev = None; block = []
    def flush():
        nonlocal block
        if not block:
            return
        first = block[0]; m = next((ID_LINE.match(l) for l in block[1:] if ID_LINE.match(l)), None)
        fid = m.group("id").strip() if m else None
        conf = int(m.group("conf")) if m else None
        if fid and fid in strikes:
            struck.append((sev, first.strip()))
        elif fid and is_doc_issue(fid) and AGENT_TAG.match(first):
            docs.append((sev, first.strip()))
        elif sev in THRESHOLD and conf is not None and conf < THRESHOLD[sev] and AGENT_TAG.match(first):
            below.append((sev, first.strip()))
        else:
            out.extend(block)
        block = []
    for line in text.splitlines():
        if line.startswith("### "):
            flush(); sev = line[4:].strip().split()[0]; out.append(line); continue
        if line.startswith("## "):
            flush(); sev = None; out.append(line); continue
        if sev in ("Critical", "Major", "Minor"):
            if re.match(r"^\d+\. ", line):
                flush(); block = [line]; continue
            if block and (line.startswith("  ") or line.strip() == ""):
                block.append(line); continue
            flush()
        out.append(line)
    flush()
    return "\n".join(out), struck, below, docs

CAUSES = ("plan", "spec", "impl", "test", "review", "pipeline")
EARLIEST = ("plan-stop", "agent-exit", "gate", "review", "emergent")

def ledger_rows(part, text, strikes, cycle):
    """One row per numbered Critical/Major/Minor issue of a part, with what merge-review did with it.
    Why (first-pass review, 2026-12-06): which findings a run produced, who raised them and what
    caused them had to be rebuilt from the review files of eighteen runs by hand; this keeps the
    rows as they are made, and the retro adds the two fields only a reader can judge."""
    rows, sev, block = [], None, []
    def flush():
        nonlocal block
        if not block:
            return
        first = block[0].strip()
        m = next((ID_LINE.match(l) for l in block[1:] if ID_LINE.match(l)), None)
        fid = m.group("id").strip() if m else None
        conf = int(m.group("conf")) if m else None
        head = first.split("**")[1] if first.count("**") >= 2 else ""
        tags = re.findall(r"\[([a-z:-]+)\]", head)
        agent = bool(AGENT_TAG.match(first))
        if fid and fid in strikes:
            how = "struck"
        elif fid and is_doc_issue(fid) and agent:
            how = "doc"
        elif sev in THRESHOLD and conf is not None and conf < THRESHOLD[sev] and agent:
            how = "below-threshold"
        elif agent:
            how = "routed"
        else:
            how = "orchestrator" if any(t.startswith("orchestrator") for t in tags) else "note"
        rows.append({"cycle": cycle, "part": part, "severity": sev, "tags": tags, "id": fid, "confidence": conf,
                     "disposition": how, "summary": re.sub(r"^\d+\.\s*", "", first)[:200], "cause": None, "earliest": None})
        block = []
    for line in text.splitlines():
        if line.startswith("### "):
            flush(); sev = line[4:].strip().split()[0]; continue
        if line.startswith("## "):
            flush(); sev = None; continue
        if sev in ("Critical", "Major", "Minor"):
            if re.match(r"^\d+\. ", line):
                flush(); block = [line]; continue
            if block and (line.startswith("  ") or line.strip() == ""):
                block.append(line); continue
            flush()
    flush()
    return rows

def read_ledger(plan_dir):
    f = plan_dir / "findings.jsonl"
    return [json.loads(l) for l in f.read_text().splitlines() if l.strip()] if f.exists() else []

def write_ledger(plan_dir, rows):
    (plan_dir / "findings.jsonl").write_text("".join(json.dumps(r, sort_keys=True) + "\n" for r in rows))

def record_findings(plan_dir, cycle, new):
    """Replace this cycle's rows, so a second merge of the same cycle never doubles them; a row the
    retro already classified keeps its two fields."""
    old = read_ledger(plan_dir)
    key = lambda r: (r["part"], r.get("id") or r["summary"])
    kept = {key(r): r for r in old if r["cycle"] == cycle}
    for r in new:
        if (prev := kept.get(key(r))):
            r["cause"], r["earliest"] = prev.get("cause"), prev.get("earliest")
    write_ledger(plan_dir, [r for r in old if r["cycle"] != cycle] + new)

def scope_warnings(plan_dir, parts):
    """WARN lines for agent-tagged issues naming a source path owned by a feature outside the plan's
    **Features** and **Touches** — the wave gate's `kb scope --touch` would widen **Touches**
    itself, but a fix that changes that feature's *behaviour* needs it under **Features** (the
    orchestrator's promotion rule), so the orchestrator decides before the wave rather than after
    (settings-update-failures retro: a maintainability Minor's required fix reached a
    surfaces-owned test and stopped wave 2)."""
    text = (plan_dir / "plan.md").read_text()
    header = set()
    for h in ("Features", "Touches"):
        m = re.search(rf"^\*\*{h}\*\*:\s*(.+)$", text, re.M)
        if m:
            header |= set(re.split(r"[,\s]+", m.group(1).strip()))
    tracked = subprocess.run(["git", "ls-files", "cmd", "internal", "web/src", "web/e2e"],
                             capture_output=True, text=True).stdout.split()
    def resolve(tok):   # a bare `name.go` counts when exactly one tracked file has that name
        if "/" in tok:
            return tok if tok.startswith(("cmd/", "internal/", "web/src/", "web/e2e/")) else None
        hits = [t for t in tracked if t.rsplit("/", 1)[-1] == tok]
        return hits[0] if len(hits) == 1 else None
    found = []   # (part, severity, number, path) — paths in an issue's fix text only, not its evidence
    for key, _, f in parts:
        sev, cur, in_fix = None, None, False
        for line in f.read_text().splitlines():
            if line.startswith("### "):
                sev, cur = line[4:].strip().split()[0], None
            elif line.startswith("## "):
                sev, cur = None, None
            elif sev in ("Critical", "Major", "Minor") and re.match(r"^\d+\. ", line):
                cur, in_fix = (line.split(".")[0] if AGENT_TAG.match(line) else None), False
            in_fix = in_fix or bool(re.search(r"\bfix must make true|\*\*Fix\*\*|\bFix:", line, re.I))
            if cur and in_fix:
                for tok in re.findall(r"`([\w./-]+\.(?:go|ts|css|html))(?::[\d-]+)?`", line):
                    path = resolve(tok)
                    if path:
                        found.append((key, sev, cur, path))
    if not found or not header:
        return []
    r = subprocess.run(["go", "tool", "kb", "owners", *sorted({p for *_, p in found})], capture_output=True, text=True)
    if r.returncode:
        return ["WARN scope: could not run kb owners — check issue paths against **Features** by hand"]
    owners = {}
    for line in r.stdout.splitlines():   # path<TAB>owner[,owner], `-` for none
        path, _, names = line.partition("\t")
        owners[path] = [] if names == "-" else names.split(",")
    out = []
    for key, sev, n, path in found:
        for owner in owners.get(path, []):
            if owner not in header:
                out.append(f"WARN scope: {key} {sev} {n} names {path} (feature {owner}, in neither **Features** nor **Touches**) "
                           "— touch or promote it before the fix wave")
    return sorted(set(out))

def merge_review(plan_dir, plan, cycle, gates_failed):
    """Write review.md from whichever parts exist. The verdict is computed, not opined: blocked if
    any part is blocked or unusable; else needs-changes if a gate failed, a part said so, or any
    part carries an agent-tagged Critical or Major (the Verdict Rules every reviewer already
    states — a Minor never blocks); else approved. Each part's own verdict line is demoted to **Part verdict** so the file
    holds exactly one **Verdict**: line — approved() and /land are substring tests over the whole
    file and would otherwise pass a needs-changes review whose browser part said approved."""
    parts, skipped = [], []
    for key, heading in REVIEW_PARTS:
        f = plan_dir / f"review.{key}.md"
        (parts if f.exists() else skipped).append((key, heading, f))
    if not any(k == "code" for k, _, _ in parts):
        sys.exit("merge-review needs plans/<plan>/review.code.md — the correctness reviewer's part is never optional")
    strikes = critic_strikes(plan_dir)
    verdicts, blocking, bodies, struck_all, below_all, docs_all = [], False, [], [], [], []
    ledger = []
    for key, heading, f in parts:
        text = f.read_text()
        ledger += ledger_rows(key, text, strikes, cycle)
        v = part_verdict(text)
        text, struck, below, docs = filter_part(text, strikes)
        if v == "needs-changes" and docs and not has_blocking_issue(text):
            v = "approved"   # its only blockers were doc issues, which never count
        verdicts.append((key, v))
        struck_all += [(key, sv, ln) for sv, ln in struck]
        below_all += [(key, sv, ln) for sv, ln in below]
        docs_all += [(key, sv, ln) for sv, ln in docs]
        blocking = blocking or has_blocking_issue(text)
        bodies.append(f"\n## {heading}\n\n" + VERDICT_LINE.sub(lambda m: f"**Part verdict**: {m.group(1)}", text.strip()) + "\n")
    if struck_all:
        bodies.append("\n## Struck by critic\n\n" + "".join(f"- {k} {sv}: {ln}\n" for k, sv, ln in struck_all))
    if below_all:
        bodies.append("\n## Below threshold\n\n_Confidence under review-scale.md's bar; not routed. The orchestrator carries each to proposed-backlog.md._\n\n"
                      + "".join(f"- {k} {sv}: {ln}\n" for k, sv, ln in below_all))
    if docs_all:
        bodies.append("\n## For doc-reconcile\n\n_Doc issues never route to a fix wave or count toward the verdict; the orchestrator folds each into doc-delta.md or fixes it at Completion._\n\n"
                      + "".join(f"- {k} {sv}: {ln}\n" for k, sv, ln in docs_all))
    if any(v in ("blocked", "unusable") for _, v in verdicts):
        verdict = "blocked"
    elif gates_failed > 0 or blocking or any(v == "needs-changes" for _, v in verdicts):
        verdict = "needs-changes"
    else:
        verdict = "approved"
    header = (f"# Review: {plan}\n\n**Plan**: {plan}\n**Verdict**: {verdict}\n**Cycle**: {cycle}\n"
              f"**Gates**: {gates_failed} failed\n"
              f"**Parts**: {', '.join(k for k, _ in verdicts)}"
              + (f" | skipped: {', '.join(k for k, _, _ in skipped)}" if skipped else "") + "\n"
              + "**Part verdicts**: " + ", ".join(f"{k} {v}" for k, v in verdicts) + "\n"
              "\n_Merged by orch-state.py merge-review; the verdict is computed from the parts and the gate run, never edited by hand._\n")
    (plan_dir / "review.md").write_text(header + "".join(bodies))
    record_findings(plan_dir, cycle, ledger)
    print(f"merged {len(parts)} part(s) -> review.md: **Verdict**: {verdict}"
          + (f"; struck {len(struck_all)}" if struck_all else "") + (f"; below threshold {len(below_all)}" if below_all else ""))
    for w in scope_warnings(plan_dir, parts):
        print(w)
    return verdict, [k for k, _ in verdicts]

def review_cycle(s):
    """The review cycle number: a counter `retry review` increments and `reopen --reset-retries` never
    touches. Before the counter existed it was derived from the retry count, which a reset zeroed:
    groups' fourth cycle merged as "Cycle 2" and overwrote cycle 2's verdict (retro, 2026-10-05)."""
    return s.get("review_cycle") or s["retry_counts"].get("review", 0) + 1

def review_archived(plan_dir, s):
    """`retry review` closes the current cycle, so this cycle's merged review must already be archived
    (Review Retry Logic step 5). An inspecting call made before the merge bumped the cycle once
    (diff-viewer retro, 2026-11-20)."""
    return (plan_dir / f"review.cycle{review_cycle(s)}.md").exists()

def approved(plan_dir):
    r = plan_dir / "review.md"
    return r.exists() and "**Verdict**: approved" in r.read_text()

def gates_green(plan):
    """None when gates.sh's last full run had 0 failures on this tree outside plans/, else why not.
    Why (rail-card-organise retro, 2026-10-14): the run was stamped completed over a red Final
    Validation, and the cleanup then deleted the logs that would have named the failure."""
    gates = pathlib.Path(__file__).with_name("gates.sh")
    fp = subprocess.run(["bash", str(gates), plan, "--code-fingerprint"], capture_output=True, text=True).stdout.strip()
    last = pathlib.Path(os.environ.get("TMPDIR", "/tmp")) / f"muster-gates-last-{plan}.tsv"
    if not last.exists():
        return f"no full gates.sh run recorded ({last})"
    got, fails, _ = (last.read_text().strip().split("\t") + ["", "", ""])[:3]
    if got != fp:
        return "the tree outside plans/ changed since the last full gates.sh run — run it again"
    if fails != "0":
        return f"the last full gates.sh run had {fails} failed line(s)"
    return None

def unmarked_authoring_rows(plan_dir):
    """Rows of test-specs.md's ## Tests table carrying neither authoring status, while the file is
    in authoring mode. Why (frontmatter retro, 2026-09-23): "mark each row" had been reworded twice
    and a run still shipped a table with no status column, costing a send-back."""
    t = plan_dir / "test-specs.md"
    if not t.exists() or "**Mode**: authoring" not in t.read_text():
        return []
    rows, on = [], False
    for line in t.read_text().splitlines():
        if line.startswith("## "):
            on = line.strip() == "## Tests"
            continue
        if on and line.startswith("|") and not re.match(r"^\|[\s:|-]+\|$", line) and "Test Name" not in line:
            if not any(m in line for m in ("ran-green-at-authoring", "collection-only", "ran-green at validate")):
                rows.append(line[:90])
    return rows

def uncovered_impl_fix(s):
    """An impl fix attempt since the last review reported, with no render-tests or e2e-specs attempt
    started after it. Why (usage-bar-consistency retro, 2026-10-26): the Fix Wave Ordering rule that
    a fix wave's new user-facing behaviour gets coverage in the same cycle had two edits and was
    still skipped, costing a red gates run and a late wave."""
    att = s.get("step_attempts") or {}
    # An attempt closed by `done` without a `start` has start None (close_attempt); its finish
    # stands in for it (sweep-2026-12-13-3 retro: a None start crashed close-cycle).
    began = lambda a: a.get("start") or a.get("finish")
    since = max((a.get("finish") or began(a) for a in att.get("review", [])), default=None)
    if since is None:
        return None
    fixes = [a.get("finish") or began(a) for k in ("daemon-impl", "web-impl")
             for a in att.get(k, []) if began(a) > since]
    if not fixes:
        return None
    last = max(fixes)
    if any(began(a) >= last for k in ("render-tests", "e2e-specs") for a in att.get(k, [])):
        return None
    return last

STEP_LOGS = {"daemon-impl": "daemon-implementation.md", "web-impl": "web-implementation.md",
             "daemon-tests": "daemon-tests.md", "web-tests": "web-tests.md",
             "render-tests": "render-tests.md", "e2e-specs": "test-specs.md"}

def log_unrecorded(plan_dir, step, s, cwd=None):
    """The step's log is uncommitted, or has no commit since its open attempt started. Why
    (global-terminal retro, 2026-12-01): daemon-impl reported a Fix Attempt section its commit never
    carried and daemon-tests logged nothing; a log-only fix was reported done while absent, and
    review cycle 2 spent two Minors on it."""
    name = STEP_LOGS.get(step)
    lst = (s.get("step_attempts") or {}).get(step) or []
    if not name or not lst or lst[-1].get("finish") is not None or not lst[-1].get("start"):
        return None
    log = pathlib.Path(plan_dir) / name
    git = ["git"] + (["-C", cwd] if cwd else [])
    if subprocess.run(git + ["status", "--porcelain", "--", str(log)], capture_output=True, text=True).stdout.strip():
        return f"{log} has uncommitted edits"
    ct = subprocess.run(git + ["log", "-1", "--format=%ct", "--", str(log)], capture_output=True, text=True).stdout.strip()
    if not ct or datetime.datetime.fromtimestamp(int(ct), datetime.timezone.utc) < parse(lst[-1]["start"]):
        return f"{log} has no commit since this {step} attempt started"
    return None

TESTERS = {"daemon": ["daemon-tests"], "web": ["web-tests", "render-tests"]}
IMPL_OF = {"daemon-tests": "daemon-impl", "web-tests": "web-impl", "render-tests": "web-impl"}
BUDGET = {"daemon-tests": 3, "web-tests": 3, "render-tests": 3, "e2e-validate": 2, "review": 3}
ROLE_TAG = re.compile(r"\[(daemon-impl|web-impl|daemon-tests|web-tests|render-tests|e2e-specs)\]")
WAVES = [("1", ["daemon-impl", "web-impl"]), ("2", ["daemon-tests", "web-tests", "render-tests"]), ("3", ["e2e-specs"])]

def plan_header(plan_text, name):
    m = re.search(rf"^\*\*{re.escape(name)}\*\*:\s*(\S+)", plan_text, re.M)
    return m.group(1).strip() if m else ""

def pipeline(plan_text):
    """The steps an /orchestrate run of this plan takes, in order (SKILL.md § Pre-flight 3, 3a)."""
    work, scope = plan_header(plan_text, "Work Type"), plan_header(plan_text, "E2E Scope")
    sides = [x for x in ("daemon", "web") if work in (x, "full-stack")] or ["daemon", "web"]
    has = lambda letter: bool(re.search(rf"^- \*\*{letter}\d+\*\*", plan_text, re.M))
    e2e = scope != "none" and (work != "daemon" or has("E"))
    steps = ["e2e-specs"] if e2e else []
    steps += [f"{side}-impl" for side in sides]
    for side in sides:
        steps += [t for t in TESTERS[side] if t != "render-tests" or has("R")]
    if e2e and scope != "harness-only":
        steps.append("e2e-validate")
    return steps + ["review", "doc-reconcile"]

def default_next(step, s, plan_text):
    """The step `done <step>` moves to: the track's tester after an implementer, else the first
    step of the pipeline not yet completed, else `completed`."""
    steps = pipeline(plan_text)
    done = set(s["completed_steps"]) | {step}
    if step.endswith("-impl"):
        for t in TESTERS[step.split("-")[0]]:
            if t in steps and t not in done:
                return t
    return next((x for x in steps if x not in done), "completed")

def tagged_issues(text):
    """{role: {severity: count}} for the agent-tagged issues of a merged review.md."""
    found, sev = {}, None
    for line in text.splitlines():
        if line.startswith("### "):
            sev = line[4:].strip().split()[0]
        elif line.startswith("## "):
            sev = None if line[3:].strip() in ("Struck by critic", "Below threshold", "For doc-reconcile") else sev
            if sev is None:
                continue
        elif sev in ("Critical", "Major", "Minor") and re.match(r"^\d+\. \*\*", line):
            head = line.split("**")[1] if line.count("**") >= 2 else ""
            for role in dict.fromkeys(ROLE_TAG.findall(head)):
                found.setdefault(role, {}).setdefault(sev, 0)
                found[role][sev] += 1
    return found

def advise(plan_dir, s, plan_text):
    """What to do next, as lines: read-only, and never the last word — the orchestrator decides.
    Why (first-pass review, 2026-12-06): which reviewers a delta cycle needs, which wave an issue
    belongs to and what budget is left were each worked out by reading, and each was got wrong in
    some run."""
    out = []
    att = s.get("step_attempts") or {}
    for step, lst in att.items():
        if lst and lst[-1].get("finish") is None and lst[-1].get("start"):
            out.append(f"running: {step} since {lst[-1]['start'][11:16]} UTC — when it reports, read its verdict, then `finish {step}` (a fix re-spawn) or `done {step}`")
    if s["status"] == "completed":
        return out + ["completed — /retro in this session, then /land"]
    if s["status"] == "blocked":
        return out + [f"blocked at {s['current_step']} — report to the developer; `reopen {s['current_step']}` resumes"]
    cur, small = s["current_step"], bool(plan_header(plan_text, "Shape"))
    retries = s["retry_counts"].get(cur, 0)
    log = plan_dir / STEP_LOGS.get(cur, "-")
    verdict = part_verdict(log.read_text()) if log.is_file() else None
    nxt = "<step>" if small else default_next(cur, s, plan_text)
    if cur in IMPL_OF or cur == "e2e-validate":
        fixer = IMPL_OF.get(cur, "the agent in each E2E Implementation Bugs row's Route")
        if verdict == "pass":
            out.append(f"{cur}: pass — `done {cur}`" + ("" if small else f" (next: {nxt})"))
        elif verdict == "implementation-bug" and retries + 1 < BUDGET[cur] + (cur != "e2e-validate"):
            n = f"validate attempt {retries + 2} of {BUDGET[cur]}" if cur == "e2e-validate" else f"fix attempt {retries + 1} of {BUDGET[cur]}"
            out.append(f"{cur}: implementation-bug — spawn {fixer} in FIX MODE ({n}), its gate, `retry {cur}`, then {cur} again")
        elif verdict == "implementation-bug":
            out.append(f"{cur}: implementation-bug with its budget of {BUDGET[cur]} used — `status blocked --step {cur}`")
        elif verdict:
            out.append(f"{cur}: verdict `{verdict}` — see SKILL.md § Verdicts and budgets")
        elif not any(l.startswith("running: " + cur) for l in out):
            out.append(f"{cur}: no verdict yet — spawn it (`start {cur}`)")
    elif cur.endswith("-impl") or cur == "e2e-specs":
        if not any(l.startswith("running: " + cur) for l in out):
            state = f"verdict `{verdict}`" if verdict else "no log yet"
            out.append(f"{cur}: {state} — spawn it, or when its log and wave-1 gate are good `done {cur}`" + ("" if small else f" (next: {nxt})"))
    elif cur == "review":
        out += advise_review(plan_dir, s)
    elif cur == "doc-reconcile":
        f = plan_dir / "doc-reconcile.md"
        v = part_verdict(f.read_text()) if f.is_file() else None
        if v == "reconciled":
            out.append("doc-reconcile: reconciled — Completion steps 1 to 6, Final Validation, then `done doc-reconcile` and `status completed`")
        elif v == "contradiction":
            out.append("doc-reconcile: contradiction — `reopen review` and a fix wave; it counts as a review cycle")
        else:
            out.append(f"doc-reconcile: {'verdict `' + v + '`' if v else 'not run'} — amend doc-delta.md, `start doc-reconcile`, spawn it")
    return out or [f"{cur}: nothing to suggest — `show` prints the state"]

def advise_review(plan_dir, s):
    cycle = review_cycle(s)
    review = plan_dir / "review.md"
    if not review.exists():
        skip = []
        if cycle > 1:   # the delta rule (kb:adr/process-minors-verified-not-re-reviewed)
            for key in ("browser", "maintainability"):
                prev = plan_dir / f"review.{key}.cycle{cycle - 1}.md"
                if not prev.exists() or not has_blocking_issue(prev.read_text()):
                    skip.append(key)
        who = ["review-work"] + [f"review-{k}" for k in ("browser", "maintainability") if k not in skip]
        return [f"review cycle {cycle}: `start review`, the comment pass, the gates, then spawn {', '.join(who)}"
                + (f" — a delta re-review; skipped (no Critical or agent-tagged Major in its cycle {cycle - 1} part): {', '.join(skip)}" if cycle > 1 else "")
                + "; then the critic and `merge-review`"]
    text = review.read_text()
    verdict = part_verdict(text)
    issues = tagged_issues(text)
    decisions = len(re.findall(r"\[orchestrator:(?:user-)?decision\]", text))
    out = []
    if decisions:
        out.append(f"review cycle {cycle}: {decisions} decision item(s) — settle each first (Step 6 item 1a); a question holds only the work its answer decides")
    count = lambda role: ", ".join(f"{n} {sev}" for sev, n in issues[role].items())
    if verdict == "needs-changes":
        for wave, roles in WAVES:
            mine = [f"{r} ({count(r)})" for r in roles if r in issues]
            if mine:
                out.append(f"review cycle {cycle}: wave {wave} — {', '.join(mine)}; then `gates.sh <plan> --wave {wave}`")
        if not issues:
            out.append(f"review cycle {cycle}: needs-changes with no agent-tagged issue — a red gate or an `[orchestrator]` item; read the header")
        out.append(f"review cycle {cycle}: after the waves, `close-cycle`" + (" — this was the third cycle: Review Cycle Exhaustion if it is not approved" if cycle >= BUDGET["review"] else ""))
    elif verdict == "approved":
        minors = {r: c["Minor"] for r, c in issues.items() if c.get("Minor")}
        rows = 0
        if (plan_dir / "minor-check.md").exists():
            rows = len(re.findall(r"^\|[^|\n]*Minor \d+", (plan_dir / "minor-check.md").read_text(), re.M))
        if minors and rows < sum(minors.values()):
            out.append(f"review cycle {cycle}: approved with {sum(minors.values())} agent-tagged Minor(s), {rows} checked — the Minor wave and check, never a re-review")
        out.append(f"review cycle {cycle}: approved — start the full sweep in the background, `done review`, then Step 7")
    else:
        out.append(f"review cycle {cycle}: verdict `{verdict}` — a part is blocked or unusable; see SKILL.md § Verdicts and budgets")
    return out

def fmt(td):
    m, sec = divmod(int(td.total_seconds()), 60)
    return f"{m}m{sec:02d}s"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("plan")
    ap.add_argument("cmd", choices=["init", "start", "finish", "done", "retry", "status", "reopen",
                                   "show", "closes", "timings", "archive", "merge-review", "reviewed",
                                   "next", "close-cycle", "findings", "finding"])
    ap.add_argument("arg", nargs="?")
    ap.add_argument("rest", nargs="*", help="closes: any further issue numbers")
    ap.add_argument("--step")
    ap.add_argument("--next")
    ap.add_argument("--cause", choices=CAUSES, help="finding only: what caused the finding")
    ap.add_argument("--earliest", choices=EARLIEST, help="finding only: the earliest point it could have been caught")
    ap.add_argument("--reason", help="done only: why --next differs from the pipeline's next step; recorded under overrides")
    ap.add_argument("--reset-retries", action="store_true",
                    help="reopen only: zero the step's retry count (a fresh budget the user granted)")
    ap.add_argument("--no-new-behaviour", metavar="REASON",
                    help="retry review only: this cycle's impl fixes added no user-facing behaviour, so no "
                         "render-tests/e2e-specs wave followed them; the reason is recorded in the state")
    ap.add_argument("--gates-failed", type=int, default=0,
                    help="merge-review only: failed lines in the orchestrator's gate run (any > 0 forces needs-changes)")
    a = ap.parse_args()

    path = pathlib.Path("plans") / a.plan / "orchestration-state.json"
    if a.cmd == "init":
        if path.exists():
            sys.exit(f"{path} already exists — use reopen/status, not init")
        if prototype_branch(a.plan):
            sys.exit(f"proto/{a.plan} still exists — no pipeline agent may read the prototype's code; "
                     f"drop it first: make worktree-rm NAME={a.plan} KIND=proto")
        s = {"plan_name": a.plan, "status": "in-progress",
             "current_step": a.step or STEPS[0],
             "retry_counts": {k: 0 for k in STEPS},
             "completed_steps": [],
             "step_started_at": {}, "step_finished_at": {}, "step_attempts": {},
             "started_at": now(), "updated_at": now()}
        stamp_plan_status(path.parent, "in-progress")
    else:
        if not path.exists():
            sys.exit(f"{path} not found — run init first")
        s = json.loads(path.read_text())
        if a.cmd == "show":
            print(json.dumps(s, indent=2)); return
        if a.cmd == "timings":
            print_timings(s); return
        plan_file = path.parent / "plan.md"
        plan_text = plan_file.read_text() if plan_file.exists() else ""
        if a.cmd == "next":
            print("\n".join(advise(path.parent, s, plan_text))); return
        if a.cmd in ("findings", "finding"):
            rows = read_ledger(path.parent)
            if a.cmd == "finding":
                if not (a.arg or "").isdigit() or not 1 <= int(a.arg) <= len(rows):
                    sys.exit(f"finding takes a row number from 1 to {len(rows)} (see `findings`)")
                if not a.cause and not a.earliest:
                    sys.exit("finding needs --cause and/or --earliest")
                row = rows[int(a.arg) - 1]
                row["cause"], row["earliest"] = a.cause or row.get("cause"), a.earliest or row.get("earliest")
                write_ledger(path.parent, rows)
            for i, r in enumerate(rows, 1):
                print(f"{i:>3}  c{r['cycle']} {r['part']:<15} {r['severity']:<8} {r['disposition']:<15} "
                      f"cause={r.get('cause') or '-':<8} earliest={r.get('earliest') or '-':<10} {r['summary'][:90]}")
            if not rows:
                print("no findings recorded (merge-review writes the ledger)")
            return
        if a.cmd == "close-cycle":   # Review Retry Logic step 5 as one command
            review = path.parent / "review.md"
            if not review.exists() or part_verdict(review.read_text()) != "needs-changes":
                sys.exit("close-cycle follows a needs-changes review.md and its fix waves — nothing changed")
            if at := uncovered_impl_fix(s):
                if not a.no_new_behaviour:
                    sys.exit(f"an impl fix reported at {at} and no render-tests or e2e-specs attempt followed it — "
                             "run that coverage wave (SKILL.md § Fix Wave Ordering › Rules), or pass "
                             "--no-new-behaviour '<why the fix added no user-facing behaviour>'; nothing changed")
            cycle = review_cycle(s)
            for name in ["review.md"] + [f"review.{k}.md" for k in ("code", "browser", "maintainability", "critic")]:
                src = path.parent / name
                if src.exists():
                    dst = src.with_name(f"{src.stem}.cycle{cycle}{src.suffix}")
                    if dst.exists():
                        sys.exit(f"{dst} already exists — this cycle was archived by hand; use `retry review`")
                    src.rename(dst)
                    print(f"archived {src.name} -> {dst.name}")
            a.cmd, a.arg = "retry", "review"
        need = a.cmd in ("start", "finish", "done", "retry", "reopen", "status", "archive", "reviewed")
        if need and not a.arg:
            sys.exit(f"{a.cmd} needs an argument")
        if a.cmd in ("start", "finish", "done", "retry", "reopen") and a.arg not in STEPS:
            sys.exit(f"unknown step {a.arg!r}; one of {STEPS}")
        if a.cmd == "start":
            ts = now()
            s.setdefault("step_started_at", {})[a.arg] = ts
            att = {"start": ts, "finish": None}
            u = usage_pct()
            if u is not None:
                att["usage_start"] = u
            s.setdefault("step_attempts", {}).setdefault(a.arg, []).append(att)
        elif a.cmd == "finish":
            if why := log_unrecorded(path.parent, a.arg, s):
                sys.exit(f"{why} — send {a.arg} back to write and commit its log before its report is read")
            close_attempt(s, a.arg)
        elif a.cmd == "done":
            if plan_header(plan_text, "Shape") or not plan_text:   # a small-track plan orders its own steps
                if not a.next:
                    sys.exit("done needs --next STEP (use 'completed' after review)")
            else:
                proposed = default_next(a.arg, s, plan_text)
                if not a.next:
                    a.next = proposed
                elif a.next != proposed:
                    if not a.reason:
                        sys.exit(f"the pipeline's next step after {a.arg} is {proposed}, not {a.next} — "
                                 f"omit --next, or pass --reason '<why>' to record the override; nothing changed")
                    s.setdefault("overrides", []).append({"at": now(), "step": a.arg, "proposed": proposed,
                                                          "chosen": a.next, "reason": a.reason})
            if why := log_unrecorded(path.parent, a.arg, s):
                sys.exit(f"{why} — send {a.arg} back to write and commit its log before its report is read")
            if (a.arg == "review" or a.next == "completed") and not approved(path.parent):
                sys.exit("review.md does not say '**Verdict**: approved' — the pipeline is not completed")
            if a.next == "completed" and (why := gates_green(a.plan)):
                sys.exit(f"{why} — the pipeline is not completed")
            if a.arg == "e2e-specs" and (rows := unmarked_authoring_rows(path.parent)):
                sys.exit("test-specs.md Tests rows marked neither ran-green-at-authoring, collection-only nor ran-green at validate "
                         "— send e2e-specs back:\n  " + "\n  ".join(rows))
            if a.arg not in s["completed_steps"]:
                s["completed_steps"].append(a.arg)
            close_attempt(s, a.arg)
            s["current_step"] = a.next
        elif a.cmd == "retry":
            if a.arg == "review" and not review_archived(path.parent, s):
                sys.exit(f"review.cycle{review_cycle(s)}.md does not exist — archive this cycle's review.md "
                         "first (SKILL.md § Review Retry Logic step 5); nothing changed")
            if (s.get("step_attempts") or {}).get(a.arg, [{}])[-1].get("finish", 0) is None:
                close_attempt(s, a.arg)  # a retry means the step just reported
            if a.arg == "review" and (at := uncovered_impl_fix(s)):
                if not a.no_new_behaviour:
                    sys.exit(f"an impl fix reported at {at} and no render-tests or e2e-specs attempt followed it — "
                             "run that coverage wave (SKILL.md § Fix Wave Ordering › Rules), or pass "
                             "--no-new-behaviour '<why the fix added no user-facing behaviour>'")
                s.setdefault("no_new_behaviour", {})[str(review_cycle(s))] = a.no_new_behaviour
            if a.arg == "review":  # the cycle number survives --reset-retries (groups retro, 2026-10-05)
                # Read the cycle before the retry count moves: with no counter yet, review_cycle()
                # derives it from that count, and the first retry landed on 3 (launch-inflight-guard, 2026-10-06).
                s["review_cycle"] = review_cycle(s) + 1
            s["retry_counts"][a.arg] = s["retry_counts"].get(a.arg, 0) + 1
        elif a.cmd == "archive":
            src = path.parent / a.arg
            if not src.exists():
                sys.exit(f"{src} not found")
            n = 1 + len(list(path.parent.glob(f"{src.stem}.cycle*{src.suffix}")))
            dst = src.with_name(f"{src.stem}.cycle{n}{src.suffix}")
            if dst.exists():
                sys.exit(f"{dst} already exists")
            src.rename(dst)
            print(f"archived {src.name} -> {dst.name}")
        elif a.cmd == "merge-review":
            cycle = review_cycle(s)
            verdict, used = merge_review(path.parent, a.plan, cycle, a.gates_failed)
            s.setdefault("review_parts", {})[str(cycle)] = used
            s.setdefault("review_verdicts", {})[str(cycle)] = verdict
        elif a.cmd == "reviewed":
            if subprocess.run(["git", "cat-file", "-e", f"{a.arg}^{{commit}}"], capture_output=True).returncode != 0:
                sys.exit(f"{a.arg} is not a commit in this repository")
            cycle = review_cycle(s)
            s.setdefault("review_commits", {})[str(cycle)] = a.arg
        elif a.cmd == "status":
            if a.arg not in ("in-progress", "blocked", "completed"):
                sys.exit("status must be in-progress|blocked|completed")
            if a.arg == "completed" and not approved(path.parent):
                sys.exit("review.md does not say '**Verdict**: approved' — the pipeline is not completed")
            if a.arg == "completed" and (why := gates_green(a.plan)):
                sys.exit(f"{why} — the pipeline is not completed")
            s["status"] = a.arg
            if a.step:
                s["current_step"] = a.step
            if a.arg == "completed":
                s["current_step"] = "completed"
            stamp_plan_status(path.parent, a.arg)
        elif a.cmd == "closes":
            nums = ([a.arg] if a.arg else []) + list(a.rest)
            issues = []
            for n in nums:
                n = n.lstrip("#")
                if not n.isdigit():
                    sys.exit(f"closes takes issue numbers, got {n!r}")
                if int(n) not in issues:
                    issues.append(int(n))
            s["closes_issues"] = issues
        elif a.cmd == "reopen":
            s["status"] = "in-progress"
            s["current_step"] = a.arg
            if a.reset_retries:
                s["retry_counts"][a.arg] = 0
            s["completed_steps"] = [x for x in s["completed_steps"] if x != a.arg]
            stamp_plan_status(path.parent, "in-progress")
        s["updated_at"] = now()
    fold_gate_runs(s, a.plan)
    fold_hook_blocks(s, a.plan)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(s, indent=2) + "\n")
    print(json.dumps(s, indent=2))

if __name__ == "__main__":
    main()
