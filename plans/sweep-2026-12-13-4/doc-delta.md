# Doc delta: sweep-2026-12-13-4

From the plan:

**docs/conventions.md § Writing tests, TypeScript unit** — becomes true: a hand-built DOM stand-in
fails `web/scripts/unit-lint.sh` (in `make web-lint`) in any test file, changed or not; a cast that is
a seam (a plain record into a pure helper, a mocked module's return) carries
`// unit-lint: seam <why>` on its line or the line above, and a bare `seam` with no reason still fails;
a `document`/`window` stub counts only in a file that builds elements, and a `location` stub is not
flagged. Stops being true: "Enforced as a warning: `web/scripts/unit-lint.sh` names a stand-in in a
changed test file". The decision is kb:adr/process-unit-lint-fails-on-dom-stand-ins (proposed).

No impl or test log carries a `doc-delta:` line.

## Diagrams

kb:diagram/web-components: unchanged — the branch changed only comment lines in four web/src test
files (dom.test.ts, features/notify.test.ts, features/readerscroll.test.ts, shortcuts.test.ts); no
production module, import edge or layer changed.
