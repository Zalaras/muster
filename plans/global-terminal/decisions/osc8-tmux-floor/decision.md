# Decision: osc8-tmux-floor

**Reached by**: user decision
**Date**: 2026-12-01
**Review item**: cycle 2, code, Decision item 1 — OSC 8 needs tmux 3.4 against preflight's 3.2 floor

## Question

OSC 8 hyperlinks reach a Muster terminal only on tmux 3.4 or newer (the `hyperlinks` terminal
feature first exists there; 3.2/3.3 ignore the name, so links arrive as plain text). Muster's
preflight floor is tmux 3.2, and the terminal-links spec claims OSC 8 without a condition.

## Options

- (A) Keep the 3.2 floor and add one sentence to the spec and the README.
- (B) Raise `MinVersion` to 3.4 (outside this plan's scope).

## Outcome

**A.** The developer kept the tmux 3.2 floor. The README's requirements note that OSC 8 links
need tmux 3.4 or newer and show as plain text on 3.2/3.3 (orchestrator, this cycle); the same
condition is staged in `doc-delta.md` for doc-reconcile to state in the terminal-links spec.
No code changes, so cycle 2's approval stands. Recorded as kb:adr/terminal-links-osc8-needs-tmux-3-4.
