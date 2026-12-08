# Doc delta: sweep-2026-12-08-1

Seeded from plan.md § Doc Delta; the impl log adds nothing beyond it.


**launch** — becomes true: every daemon start brings `<data-dir>/plugin/` up to date from the
binary file by file (each file replaced atomically, an unchanged file not rewritten, anything not
in the binary removed). Stops being true: `docs/features/launch/spec.md` "which the daemon rewrites
from the binary on every start" (reword to "brings up to date from").

**diagram** (`docs/diagrams/daemon-components.md`) — the `Rel(cc, atomicfile, "wrapper scripts")`
label becomes `"wrapper scripts, plugin"`.

