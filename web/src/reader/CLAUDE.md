# web/src/reader — pure reader logic, no DOM

**Owns**: everything the reader derives without touching the DOM — the nav tree (`tree.ts`), the freshness cue's text (`freshness.ts`), the
browser-side "last open file / which writes are acknowledged / expanded folders and nav
folds" memory (`memory.ts`),
the loading-cue status text (`paths.ts`, on `sessions/paths.ts`'s `basename`, kept below
`reader/` for acyclic imports), status-line text and `docChanged` classification
(`notice.ts`), the diagram modal's zoom/pan
arithmetic (`zoom.ts`), the find matcher (`find.ts`), the claude section's chips and re-scan (`claude.ts`). Markdown rendering lives in `markdown/`; `render/reader.ts`
draws the results; `features/reader.ts` owns the socket, the
fetches and which session gets a mounted instance. **Features**: reader.

**Invariants** (violations are review-Critical):
- Every module here is Vitest-testable with no DOM and no socket (docs/conventions.md); `zoom.ts` and `find.ts` are exemplars.
- `memory.ts` never throws: every storage access is try/caught, falling back to the caller's default.
- One memory per session id, shared by every host; each adopts another window's write live on a `storage` event (`features/reader.ts`).
- A write is acknowledged by its own `writtenAt`/`docChanged.at` value, not a boolean —
  the same path written again after being opened must re-dirty.

**Exemplar**: `freshness.ts` + `freshness.test.ts` — a small pure function; copy this shape for
a new derivation.

**Gotchas**:
- `tree.ts`'s `filterTree` doesn't remember anything across calls; "clearing restores the
  collapsed tree" is `features/reader.ts` clearing the memory's `expanded` list, not a tree
  property.
