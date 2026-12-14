---
id: notes-request-bounded-by-own-cap
type: decision
status: accepted
date: 2026-12-14
summary: The note save route bounds its request body at 20 MiB with a constant of its own, no longer the ingest route's; a larger body is still answered 413.
features: [notes]
tags: [user-decision]
files: [internal/server/note*.go]
tests: [TestHandleSetNote_413OverTheBodyBound]
refs: [plan:sweep-2026-12-13-b-7, plans/sweep-2026-12-13-b/research/e11.md]
supersedes: [notes-request-bounded-at-ingest-ceiling]
---
**Context.** The superseded record bounded the note request body by reading it through the ingest
route's 20 MiB constant, so a change to ingest's ceiling would silently move the note route's
documented `413` threshold. Every other bounded route owns its cap beside its handler (diff
review, locate upload, open-path). The isolation audit of 2026-12 filed the borrowing as one
feature reading another's constant.

**Options.** (A) Keep 20 MiB and give the note route its own constant. (B) Size the cap down for
what a note is (1 MiB, like diff review), which moves the protocol's documented threshold.

**Decision.** A, the developer's choice: the note route declares its own body bound,
`maxNoteBodyBytes`, at 20 MiB. There is still no length rule on the note itself; the bound is a
transport guard, and a larger body gets `413 request_too_large` in the error envelope.

**Consequences.** Nothing a client observes changes. The note route's threshold and ingest's
ceiling now move independently; the protocol's sentence no longer names the ingest ceiling.
