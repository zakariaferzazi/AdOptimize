CREATE TABLE IF NOT EXISTS daily_reports (
  report_date TEXT PRIMARY KEY,
  state TEXT NOT NULL CHECK (state IN ('collecting', 'sending', 'sent', 'failed', 'uncertain')),
  attempt_id TEXT NOT NULL,
  lease_until INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  message_id INTEGER
);
