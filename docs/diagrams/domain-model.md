---
id: domain-model
type: diagram
status: active
date: 2026-12-01
kind: domain
summary: The logical model in plain terms — a Session, its Group, its Repo, Terminals, Tabs, Events, Context Usage and plan, beside Account Usage and User Settings.
features: []
tags: []
files: []
tests: []
refs: [kb:ref/data-model, kb:spec/rail, kb:spec/lifecycle, kb:spec/launch, kb:spec/surfaces, kb:spec/reader, kb:spec/ingest, kb:spec/usage, kb:spec/settings, kb:adr/lifecycle-session-identity-is-tmux-target, kb:adr/surfaces-one-live-client-per-attach-target, kb:adr/launch-hybrid-mru-directory-memory]
---
What Muster tracks and how the pieces relate, in the dashboard's words.

A **Session** is one Claude Code run Muster launched, identified by the Terminal it runs in;
its Claude session id is an attribute that `/clear` replaces. It is launched into a **Repo**, a
directory remembered by path with its last launch choices; branch and worktree flag are re-read
while alive; Claude's own location is display-only, and Muster never creates a worktree. Every session runs in a **Terminal** kept alive by tmux, and may have
shell Terminals too, which outlive its end; only the Claude terminal carries liveness and a
snapshot when dead. Claude Code reports back as **Events**, numbered per Claude
session id; hook events drive state, the status-line event refreshes readings and never touches
state, and an event whose envelope names no session stays unrouted.
**Context Usage** is the session's reading of its context window. **Account Usage** is the
account's rate-limit readings, fed by any session's status events and Muster's poll.
**Claude's Session Plan** is the document Claude writes in plan mode, at most one. The dashboard shows a session through three **Tabs** (not the diff viewer); the Claude and Shell tabs
attach to one Terminal at a time, live in one client at a time. **User Settings** are one set per install. A **Group** is a named, ordered, collapsible rail
section the developer made; a Session belongs to at most one (kb:spec/rail).

Rules the boxes cannot say: state comes only from events and launch actions, never terminal
text; a dead session keeps its last state; pinned sessions precede unpinned ones *within a
section*. Tab stays because it is the user's word.

```mermaid
%%{init: {"layout": "elk"}}%%
classDiagram
    direction LR
    class Session {
        identity: its Claude Terminal
        claude_session_id
        state: started, planning, working,
        needs_input, failed, idle
        alive
        permission_mode: default, acceptEdits, plan, auto
        title, title_override
        note: the developer's own text, Muster-owned
        diff review: comments and ticks, Muster-owned
        branch, is_worktree
        pane snapshot when dead
        pinned, position
        group, or none
        unread, last_prompt
        last notifying event, remembered across restarts
    }
    class Group {
        identity: id
        name
        position, collapsed
    }
    class Repo {
        identity: path
        is_git
        last_model, last_permission_mode
        launch_count, last_launched
        pinned
    }
    class Terminal {
        identity: tmux target
        kind: claude, shell
        live in one client at a time
    }
    class Tab {
        identity: session + kind
        kind: claude, shell, docs
    }
    class Event {
        identity: claude_session_id + sequence
        type: hook name, or status_line
        muster_session, null when unrouted
        prompt_id
        payload
    }
    class ContextUsage["Context Usage"] {
        identity: its Session
        percent_used
        tokens, window
        compactions
    }
    class CacheWarmth["Cache Warmth"] {
        identity: its Session
        expires_at
        ttl_seconds
    }
    class AccountUsage["Account Usage"] {
        identity: the one account
        five_hour_bucket
        seven_day_bucket
        per_model_weekly_window
    }
    class ClaudesSessionPlan["Claude's Session Plan"] {
        identity: file path
        exists
    }
    class UserSettings["User Settings"] {
        identity: the one install
        view: focus, tiles
        density: 2x2, 3x2
        rail_sort: manual, attention
        rail_density: compact, comfortable, expanded
        rail_activity: turn, prompt, reply, both
        usage_model
        theme: follow, instrument, dark, light
        update_check
    }
    Repo "1" --> "*" Session : is launched into by
    Group "0..1" --> "*" Session : holds
    Session "1" *-- "1..*" Terminal : runs in
    Session "1" *-- "*" Event : receives, in sequence
    Session "1" *-- "1" ContextUsage : reports
    Session "1" --> "0..1" CacheWarmth : cache
    Session "1" --> "0..1" ClaudesSessionPlan : writes in plan mode
    Session "1" *-- "3" Tab : is looked at through
    Tab "1" --> "0..1" Terminal : attaches to
    Tab --> ClaudesSessionPlan : Docs tab shows
    Event "*" ..> "1" AccountUsage : status events feed
```

Not shown: the rail and tiles, which only draw the list; the access tokens (containers diagram);
the transcript, which only locates the plan.
