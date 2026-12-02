-- Notifications (2026-12-01): the last notifying event recorded for a session, so a restart
-- sends only what changed while the daemon was down. One row per session, removed with it.
CREATE TABLE notify_session (
  session_id INTEGER PRIMARY KEY REFERENCES session(id) ON DELETE CASCADE,
  event      TEXT NOT NULL,
  at         TEXT NOT NULL
);
