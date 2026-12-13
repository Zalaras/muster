# Doc delta: sweep-2026-12-13-2

From the plan: **No doc change.** No behaviour changes; the extractions (`modelWeekOptions`,
`selectNeedsRebuild`, `modelWeekStale` in sessions/usage.ts; `restartImpactText` in
features/updateview.ts) sit in existing modules and no module moves directory.

No impl or test log carries a `doc-delta:` line.

## Diagrams

kb:diagram/web-components: unchanged — compared the import lines of every changed non-test web/src file against main: render/masthead.ts still imports sessions/ and protocol/; render/update.ts drops its api/ type import (render→api remains via other render modules); features/update.ts gains an import from its own sibling updateview; features/updateview.ts gains a type import from api/ (the features→api edge exists). No edge added or removed at directory granularity, no module added, moved or re-layered.
