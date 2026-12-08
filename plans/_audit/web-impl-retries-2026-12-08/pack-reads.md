# How much of its pack each agent read

Measured 2026-12-08 from the subagent transcripts of the muster-plugin-harness run (Claude Code
2.1.337). "Pack" is the size of the role's `go tool kb pack` output on that branch. "Entered
context" is the text of every tool result of a command that touched the pack or a file it was
saved to; an output the Bash tool diverted to a file ("Output too large", a 2KB preview) counts
only if the agent later read that file. Approximate: it counts by command, not by byte range.

| role (first spawn) | pack | entered context | how it was read |
|---|---|---|---|
| e2e-specs | 390KB | about 5KB (1%) | redirected to a file, then partial reads |
| web-impl | 397KB | 0 | piped through head, diverted to a file, never read back |
| daemon-impl | 387KB | about 16KB (4%) | piped through head |
| web-tests | 235KB | about 11KB (5%) | piped through head |
| render-tests | 231KB | about 21KB (9%) | piped through head |
| daemon-tests | 303KB | about 28KB (9%) | piped through head |
| review-maintainability | 211KB | about 28KB (13%) | redirected to a file, then partial reads |
| review-browser | 107KB | about 26KB (24%) | tail, then partial reads |
| review-work | not measured | about 19KB | redirected to a file, then partial reads |

The Bash tool keeps about 30KB of one command's output inline; anything larger is saved to a
file and the agent is shown a preview. Checked by running web-impl's own command on 2026-12-08:
58.6KB, diverted, 2KB shown.

## web-impl's first attempt, every run whose transcript survives

| run (2026-) | Claude Code | pack text that entered context | largest context of the attempt |
|---|---|---|---|
| claude-tmp-files (11-12) | 2.1.322 | 0 | 188k tokens |
| diff-viewer (11-19) | 2.1.328 | about 3KB | 334k |
| better-terminal (11-19) | 2.1.328 | about 31KB (one read of the saved file) | 285k |
| global-terminal (12-01) | 2.1.333 | about 6KB | 253k |
| notifications (12-01) | 2.1.333 | about 48KB | 229k |
| grouped-tile-view (12-03) | 2.1.336 | about 47KB | 408k |
| muster-plugin-harness (12-08) | 2.1.337 | 0 | 195k |

Attempts for the three that read 30KB or more: 3, 4, 5 (mean 4.0). For the four that read under
6KB: 5, 6, 3, 4 at the time of reading (mean 4.5). Pack size and attempts do not track either:
docs-search-bar had an 18k-word pack and six attempts, global-terminal a 40k-word pack and three.

The lessons sit in the last 4% of the pack (lines 4740 to 4922 of 4924 for web-impl on this
branch), so no partial read from the top reached them.

## The pack by section, web-impl, muster-plugin-harness

53,638 words against a budget of 30,000: touched features 21,390 · decisions 10,882 · design
8,983 · features 7,356 · lessons 3,393 · rules 1,608 · facts 17 · runbooks 2. The touched part is
mostly protocol contracts of features the plan edits without owning (connection 6,284 words,
lifecycle 5,294, surfaces 2,638).
