package store

import (
	"context"
	"fmt"
	"time"
)

type NotifySession struct {
	Event string
	At    time.Time
}

func (s *Store) NotifySessions(ctx context.Context) (map[int64]NotifySession, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT session_id, event, at FROM notify_session`)
	if err != nil {
		return nil, fmt.Errorf("querying notify sessions: %w", err)
	}
	defer func() { _ = rows.Close() }()

	out := make(map[int64]NotifySession)
	for rows.Next() {
		var (
			id    int64
			event string
			at    string
		)
		if err := rows.Scan(&id, &event, &at); err != nil {
			return nil, fmt.Errorf("scanning notify session: %w", err)
		}
		parsed, err := decodeTime(at)
		if err != nil {
			return nil, fmt.Errorf("decoding notify session %d time: %w", id, err)
		}
		out[id] = NotifySession{Event: event, At: parsed}
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("reading notify sessions: %w", err)
	}
	return out, nil
}

// SetNotifySession records event as the session's last notifying event, replacing any
// earlier row. A session that no longer exists is ignored: only a removal racing the
// write causes that, and the foreign key would refuse the insert.
func (s *Store) SetNotifySession(ctx context.Context, sessionID int64, event string, at time.Time) error {
	_, err := s.db.ExecContext(ctx, `
		INSERT INTO notify_session (session_id, event, at)
		SELECT id, ?, ? FROM session WHERE id = ?
		ON CONFLICT(session_id) DO UPDATE SET event = excluded.event, at = excluded.at
	`, event, encodeTime(at), sessionID)
	if err != nil {
		return fmt.Errorf("recording notify event for session %d: %w", sessionID, err)
	}
	return nil
}
