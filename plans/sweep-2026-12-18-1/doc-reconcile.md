# Doc Reconcile: sweep-2026-12-18-1

**Verdict**: reconciled
**Pack**: kb: pack 8123 words (budget 30000)
**Features derived**: diff (plan header: diff)

## Claims

| Feature | Claim | Verified against | Action |
|---------|-------|------------------|--------|
| diff | Branch base is the local default branch, origin's only when no local one; ⓘ names the base | `internal/gitdiff/gitdiff.go:defaultBranch,resolveBase`; `web/src/render/diffchrome.ts:buildBaseNote` | edited |
| diff | Opens on the scope last chosen, kept across reload, else Uncommitted/Branch rule | `web/src/features/diff.ts:scopeKey`, `diffviewer.ts` (`chosenScope ?? pickScope`) | edited |
| protocol | Default branch order: local name of origin/HEAD target, main, master, origin/HEAD target; base may read `origin/main @ sha` | `gitdiff.go:defaultBranch,resolveBase` | edited |

## Diagrams

Both candidates recorded unchanged in doc-delta.md; doc-checks prints no `kb:diagram/` line.

## Contradictions
None

## For the orchestrator
None. Spec trimmed to the 1000-word budget: dropped "added directories" from Does not and "an ended session shows it too" from the button paragraph (still true, cut for budget).

## Checks
`make gen-kb && make check-kb`: 0 problems, all checks pass.
