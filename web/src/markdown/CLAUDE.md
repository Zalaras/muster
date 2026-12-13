# web/src/markdown — the markdown owner

**Owns**: rendering markdown for every host — the reader (Focus, tile, pop-out page) and the session note. `render.ts` is the one entry (`renderMarkdownInto`, `rerenderMarkdownDiagrams`, `replaceHostContent`), and owns the per-host diagram pass bookkeeping (instance ids, supersession, the theme pass waiting for the pass in flight). Behind it: sanitized parse and outline (`markdown.ts`), the frontmatter split (`frontmatter.ts`) and its DOM node (`frontmatternode.ts`), heading slugs (`slug.ts`), mermaid fence/theme/error-text/id helpers (`mermaid.ts`), the diagram pass (`diagrams.ts`) and the lazily loaded engine (`mermaidengine.ts`). How a link opens is the caller's, never an option here. The diagram enlarge dialog and its zoom arithmetic stay the reader's. **Features**: reader, notes.

**Invariants** (violations are review-Critical):
- Callers import `render.ts` only; nothing outside this folder imports `marked` or `dompurify` or calls the pieces.
- `markdown.ts` and `mermaidengine.ts` need a real `window` (DOMPurify's default export throws `default.sanitize is not a function` under this project's jsdom-less Vitest, measured 2026-09-13), so they are not Vitest-importable; their coverage is Playwright's. `frontmatter.ts`, `slug.ts` and `mermaid.ts` are pure.
- The sanitized fragment from `markdown.ts` is the only markdown content inserted into a host, via `replaceChildren` — never `innerHTML` with interpolated data; `replaceHostContent` also swaps in a caller's own line (the empty-note line, the reader placeholder).

**Gotchas**:
- `markdown.ts` assigns heading `id`s during the same walk that builds the outline, so the two never name different headings; the frontmatter node is prepended after that walk.
