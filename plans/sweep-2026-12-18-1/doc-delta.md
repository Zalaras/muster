# Doc delta: sweep-2026-12-18-1

Seeded from plan.md § Doc Delta; the implementation logs carry no `doc-delta:` line beyond it.


**diff** (`docs/features/diff/spec.md`) — becomes true: "Branch is the working tree against where
the branch left the default branch — the local one, or origin's only when there is no local one,
never the branch this one was made from; an ⓘ beside `Branch` says so and names the base used."
and "It opens on the scope last chosen for that session, kept across a reload, or before any choice
on `Uncommitted` when that has files, otherwise `Branch`". Stops being true: "It opens on
`Uncommitted` when that has files, otherwise `Branch`" as the whole rule.

**protocol** (`docs/protocol.md`, `kb:anchor/diff.summary` common prose and `kb:anchor/diff.read`
`base` comment) — becomes true: the default branch is the first that resolves of the local branch
origin/HEAD's target names, `main`, `master`, then origin/HEAD's target; `base` may read
`"origin/main @ <short sha>"`. Wire shape unchanged.


## Diagrams

kb:diagram/daemon-components: unchanged — it draws `internal/gitdiff` as "a checkout's diff, counts and fingerprint, read-only" with its server and gitutil edges; the change reorders which default branch it tries and keeps `origin/` in the base label, no new component or edge.
kb:diagram/web-components: unchanged — it names diffviewer as a diff sub-controller under features/; the scope memory sits in features/diff.ts beside the view memory and the ⓘ inside diffchrome's toolbar, no new module or edge.
