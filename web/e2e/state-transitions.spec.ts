// State transitions (#65, #66, #70, #72, #78, #86, #87), driven
// end-to-end: Claude Code is faked by synthesized hook POSTs (shapes from kb:fact/compact-hook-sequence,
// kb:fact/local-command-orphan-idle-prompt, kb:fact/background-subagent-fresh-prompt-id,
// kb:fact/subagent-declared-mode-on-hooks, kb:fact/subagent-stopfailure-carries-agent-id,
// kb:fact/notification-types-observed, kb:fact/permission-wait-gets-no-idle-prompt) and the card's
// state badge is what is asserted, with the daemon's own `GET /api/state` as the oracle for the
// fields the card does not show (`attention`, `failure`, `lastActivity`, `backgroundTasks`,
// `permissionMode`, `stateSince`, the compaction counter).
//
// Fixture plan: one scratch daemon per file via fileDaemon(). Every test launches and drives its
// own title-scoped session (uniqueTitle) and asserts only on that card and that session's
// object; no rail order, count or other daemon-global state is read.
//
// Out of this file by design: the interrupted-compaction / early-Esc gap (#78) has no event to
// drive and is accepted on record (plan edge case 5); a legacy `needs_input`/`idle` row
// (edge case 11 and the legacy-row clauses) can only be persisted by an
// earlier daemon, so it is the unit tests'; `unread` follows the terminal registry, not
// a hook, and is the unit tests' too.
//
// This file keeps one seam journey per hook family (compaction, idle_prompt, mode latch, subagent
// StopFailure, SessionStart sources): each proves a raw hook reaches the card through ingest,
// interpretation and the machine. The edge cases of each family — lost, reordered and straggler
// hooks, every source state — are the machine's table tests in
// internal/session/machine_cardstate_test.go, and the raw-hook-to-input mapping is
// internal/claudecode/interpret_test.go.
//
// "Persisted" below is the HookFeed's wait for the daemon's event table to hold every hook sent
// (plus a 500 ms hold): every stays-unchanged assertion makes it first, so it cannot pass only
// because the event had not been applied yet.
import { expect, fileDaemon, test, uniqueTitle } from "./helpers/fixtures";
import {
  envelopedSessionStart,
  rawNotification,
  rawPostToolUse,
  rawPreCompact,
  rawPreToolUse,
  rawStop,
  rawStopFailure,
  rawUserPromptSubmit,
  runningSubagentTask,
  sessionStartResume,
} from "./helpers/payloads";
import { envelopeOpts, stateBadge } from "./helpers/session";
import { finishTurn, HookFeed, openBoundSession, snapshot } from "./helpers/state-transitions";

const daemon = fileDaemon();

// ---------------------------------------------------------------------------------------------
// Compaction (#65, #66)
// ---------------------------------------------------------------------------------------------

test("a compaction begun on an idle card reads working, and its SessionStart for the same prompt lands idle (E1, REQ-6, REQ-8)", async ({
  page,
  request,
}) => {
  const s = await openBoundSession(page, request, daemon(), uniqueTitle("st-e1"));
  try {
    await finishTurn(s.feed, "p1", { lastAssistantMessage: "first reply" });
    await expect(stateBadge(s.card)).toHaveText(/idle/i);

    // kb:fact/compact-hook-sequence step 1: PreCompact under a fresh prompt_id no
    // UserPromptSubmit opened.
    await s.feed.post(rawPreCompact(s.claudeId, "pc1", { trigger: "manual" }));
    await expect(stateBadge(s.card)).toHaveText(/working/i);
    const during = await snapshot(page, daemon(), s.session.id);
    expect(during.state).toBe("working");
    expect(during.attention).toBeNull();
    expect(during.failure).toBeNull();
    expect(during.context.compactions).toBe(1);

    // Step 3: SessionStart(source:"compact") with the same session_id and the same prompt_id.
    await s.feed.post(
      envelopedSessionStart(s.claudeId, {
        ...(await envelopeOpts(s.session, daemon())),
        source: "compact",
        promptId: "pc1",
        model: null,
      }),
    );
    await expect(stateBadge(s.card)).toHaveText(/idle/i);
    await s.feed.persisted(page);
    const after = await snapshot(page, daemon(), s.session.id);
    expect(after.state).toBe("idle");
    expect(after.attention).toBeNull();
    expect(after.failure).toBeNull();
    expect(after.lastActivity).toBe("first reply");
    expect(after.lastPrompt).toBe("do the thing");
    expect(after.context.compactions).toBe(1);
    expect(after.backgroundTasks).toBe(0);
  } finally {
    await s.cleanup();
  }
});

test("a compaction inside a working turn only counts: no transition, and its SessionStart under a fresh prompt id changes nothing (E1c, REQ-7, REQ-9)", async ({
  page,
  request,
}) => {
  const s = await openBoundSession(page, request, daemon(), uniqueTitle("st-e1c"));
  try {
    await s.feed.post(rawUserPromptSubmit(s.claudeId, { promptId: "p1" }));
    await expect(stateBadge(s.card)).toHaveText(/working/i);
    const before = await snapshot(page, daemon(), s.session.id);

    // An auto-compaction was not measured; its prompt_id here is the strictest choice for
    // the requirement ("the turn's current prompt is unchanged"): one the turn never used.
    await s.feed.post(rawPreCompact(s.claudeId, "pc-auto"));
    await expect(s.card.getByText(/⟳1\b/)).toBeVisible();
    await s.feed.post(
      envelopedSessionStart(s.claudeId, {
        ...(await envelopeOpts(s.session, daemon())),
        source: "compact",
        promptId: "pc-auto",
        model: null,
      }),
    );
    await s.feed.persisted(page);
    await expect(stateBadge(s.card)).toHaveText(/working/i);
    const after = await snapshot(page, daemon(), s.session.id);
    expect(after.state).toBe("working");
    expect(after.stateSince).toBe(before.stateSince);
    expect(after.context.compactions).toBe(1);

    // The turn's own Stop still ends it.
    await s.feed.post(rawStop(s.claudeId, { promptId: "p1" }));
    await expect(stateBadge(s.card)).toHaveText(/idle/i);
  } finally {
    await s.cleanup();
  }
});

// startup, clear and resume binds are untouched by the compact-bind change.
test("SessionStart with source startup, clear and resume still lands started, started and idle (REQ-10 regression)", async ({
  page,
  request,
}) => {
  const s = await openBoundSession(page, request, daemon(), uniqueTitle("st-sources"));
  try {
    await expect(stateBadge(s.card)).toHaveText(/started/i);
    await finishTurn(s.feed, "p1");
    await expect(stateBadge(s.card)).toHaveText(/idle/i);

    // /clear: a new session id in the same pane (kb:fact/clear-mints-new-session-id).
    const clearedId = `${s.claudeId}-cleared`;
    const clearedFeed = new HookFeed(request, daemon(), clearedId);
    await clearedFeed.post(
      envelopedSessionStart(clearedId, {
        ...(await envelopeOpts(s.session, daemon())),
        source: "clear",
        model: null,
      }),
    );
    await expect(stateBadge(s.card)).toHaveText(/started/i);

    // --resume: the same session id re-binds and lands idle (kb:fact/resume-keeps-session-identity).
    await clearedFeed.post(
      sessionStartResume(clearedId, {
        ...(await envelopeOpts(s.session, daemon())),
        model: null,
      }),
    );
    await expect(stateBadge(s.card)).toHaveText(/idle/i);
  } finally {
    await s.cleanup();
  }
});

// ---------------------------------------------------------------------------------------------
// idle_prompt (#72, #87)
// ---------------------------------------------------------------------------------------------

test("an idle_prompt for a prompt no hook opened leaves an idle card idle, and one naming the open turn's prompt ends that turn (E2, E3, REQ-1, REQ-2, REQ-3, #87)", async ({
  page,
  request,
}) => {
  const s = await openBoundSession(page, request, daemon(), uniqueTitle("st-idle-prompt"));
  try {
    await test.step("an idle_prompt naming a prompt no hook opened leaves an idle card idle, then closes that prompt (E2, REQ-1, REQ-3, #87)", async () => {
      await finishTurn(s.feed, "p1", {
        lastAssistantMessage: "first reply",
        backgroundTasks: [runningSubagentTask()],
      });
      await expect(stateBadge(s.card)).toHaveText(/idle/i);
      const before = await snapshot(page, daemon(), s.session.id);

      // A local slash command such as /context mints a prompt_id with no hook; the idle_prompt
      // ~60 s later carries that never-opened id (kb:fact/local-command-orphan-idle-prompt).
      await s.feed.post(rawNotification(s.claudeId, "local-cmd-1", "idle_prompt"));
      await s.feed.persisted(page);
      await expect(stateBadge(s.card)).toHaveText(/idle/i);
      await expect(s.card.getByText(/needs input/i)).toHaveCount(0);
      const after = await snapshot(page, daemon(), s.session.id);
      expect(after.state).toBe("idle");
      expect(after.attention).toBeNull();
      expect(after.stateSince).toBe(before.stateSince);
      expect(after.lastActivity).toBe("first reply");

      // The idle_prompt closed that prompt, so an unmarked event still carrying it is a
      // straggler that cannot start a turn (an unseen id would).
      await s.feed.post(rawPostToolUse(s.claudeId, { promptId: "local-cmd-1" }));
      await s.feed.persisted(page);
      await expect(stateBadge(s.card)).toHaveText(/idle/i);
      expect((await snapshot(page, daemon(), s.session.id)).stateSince).toBe(before.stateSince);
    });

    await test.step("an idle_prompt naming the open turn's prompt ends the turn: a working card lands idle with its earlier fields intact (E3, REQ-2)", async () => {
      await s.feed.post(rawUserPromptSubmit(s.claudeId, { promptId: "p2" }));
      await expect(stateBadge(s.card)).toHaveText(/working/i);

      await s.feed.post(rawNotification(s.claudeId, "p2", "idle_prompt"));
      await expect(stateBadge(s.card)).toHaveText(/idle/i);
      await s.feed.persisted(page);
      await expect(stateBadge(s.card)).toHaveText(/idle/i);
      await expect(s.card.getByText(/needs input/i)).toHaveCount(0);
      const after = await snapshot(page, daemon(), s.session.id);
      expect(after.state).toBe("idle");
      expect(after.attention).toBeNull();
      expect(after.failure).toBeNull();
      // LastActivity and backgroundTasks are not the idle_prompt's to change.
      expect(after.lastActivity).toBe("first reply");
      expect(after.backgroundTasks).toBe(1);

      // The turn's prompt is closed: a late unmarked tool event for it cannot reopen it.
      await s.feed.post(rawPostToolUse(s.claudeId, { promptId: "p2" }));
      await s.feed.persisted(page);
      await expect(stateBadge(s.card)).toHaveText(/idle/i);
    });
  } finally {
    await s.cleanup();
  }
});

// ---------------------------------------------------------------------------------------------
// Mode latch (#70)
// ---------------------------------------------------------------------------------------------

test("on a planning card a subagent's declared mode moves neither the state nor the latch, while the main agent's own mode change still does (E5, REQ-12, #70)", async ({
  page,
  request,
}) => {
  const s = await openBoundSession(page, request, daemon(), uniqueTitle("st-latch"), {
    permissionMode: "plan",
  });
  try {
    await test.step("a subagent-marked event carrying dontAsk leaves a planning card planning and the latch on plan (E5, REQ-12, #70)", async () => {
      await s.feed.post(
        rawUserPromptSubmit(s.claudeId, { promptId: "p1", permissionMode: "plan" }),
      );
      await expect(stateBadge(s.card)).toHaveText(/planning/i);

      // kb:fact/subagent-declared-mode-on-hooks: the built-in claude-code-guide declares dontAsk
      // and its tool hooks carry it with their agent_id, under a plan-mode parent.
      await s.feed.post(
        rawPreToolUse(s.claudeId, {
          promptId: "p1",
          permissionMode: "dontAsk",
          agentId: "agent-guide",
          agentType: "claude-code-guide",
          toolName: "Read",
          filePath: "/tmp/x.txt",
        }),
      );
      await s.feed.persisted(page);
      await expect(stateBadge(s.card)).toHaveText(/planning/i);
      const afterSubagent = await snapshot(page, daemon(), s.session.id);
      expect(afterSubagent.state).toBe("planning");
      expect(afterSubagent.permissionMode).toEqual({ value: "plan", source: "hook" });
    });

    // Approving the plan mid-turn is still a real mode change, and still reads working.
    await test.step("a main-agent event carrying acceptEdits still moves a planning card to working and the latch to acceptEdits (REQ-12 regression)", async () => {
      // kb:fact/subagent-hooks-carry-parent-permission-mode: approving the plan fires
      // PostToolUse{ExitPlanMode, permission_mode:"acceptEdits"} and the rest of the turn runs so.
      await s.feed.post(
        rawPostToolUse(s.claudeId, {
          promptId: "p1",
          permissionMode: "acceptEdits",
          toolName: "ExitPlanMode",
        }),
      );
      await expect(stateBadge(s.card)).toHaveText(/working/i);
      const after = await snapshot(page, daemon(), s.session.id);
      expect(after.state).toBe("working");
      expect(after.permissionMode).toEqual({ value: "acceptEdits", source: "hook" });
    });
  } finally {
    await s.cleanup();
  }
});

// ---------------------------------------------------------------------------------------------
// Subagent StopFailure (#86)
// ---------------------------------------------------------------------------------------------

test("a subagent's StopFailure on the closed prompt leaves an idle card idle, and the main agent's background-completion turn failing then reads failed (E6, edge case 18, REQ-13, #86)", async ({
  page,
  request,
}) => {
  const s = await openBoundSession(page, request, daemon(), uniqueTitle("st-stopfailure"));
  try {
    await test.step("a subagent-marked StopFailure for the closed prompt leaves an idle card idle, never failed (E6, REQ-13, #86)", async () => {
      await finishTurn(s.feed, "p1", {
        lastAssistantMessage: "first reply",
        backgroundTasks: [runningSubagentTask("agent-bg")],
      });
      await expect(stateBadge(s.card)).toHaveText(/idle/i);
      const before = await snapshot(page, daemon(), s.session.id);

      // kb:fact/subagent-stopfailure-carries-agent-id: a background subagent's API failure,
      // on the parent's already-closed prompt.
      await s.feed.post(rawStopFailure(s.claudeId, { promptId: "p1", agentId: "agent-bg" }));
      await s.feed.persisted(page);
      await expect(stateBadge(s.card)).toHaveText(/idle/i);
      await expect(s.card.getByText(/failed/i)).toHaveCount(0);
      const after = await snapshot(page, daemon(), s.session.id);
      expect(after.state).toBe("idle");
      expect(after.failure).toBeNull();
      expect(after.stateSince).toBe(before.stateSince);
      expect(after.lastActivity).toBe("first reply");
    });

    await test.step("a subagent's failure leaves the card idle, and the main agent's own background-completion turn failing then reads failed (edge case 18, REQ-13)", async () => {
      // The main agent's background-completion turn: a fresh prompt id whose prompt begins
      // <task-notification> (kb:fact/background-completion-new-prompt-id), failing with an
      // unmarked StopFailure.
      await s.feed.post(
        rawUserPromptSubmit(s.claudeId, {
          promptId: "p2",
          prompt: "<task-notification>agent-bg failed</task-notification>",
        }),
      );
      await expect(stateBadge(s.card)).toHaveText(/working/i);
      await s.feed.post(rawStopFailure(s.claudeId, { promptId: "p2", error: "server_error" }));
      await expect(stateBadge(s.card)).toHaveText(/failed/i);
      const afterFail = await snapshot(page, daemon(), s.session.id);
      expect(afterFail.state).toBe("failed");
      expect(afterFail.failure?.error).toBe("server_error");
    });
  } finally {
    await s.cleanup();
  }
});
