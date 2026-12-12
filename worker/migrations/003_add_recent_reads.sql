CREATE TABLE IF NOT EXISTS recent_reads (
  source_id TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  title TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_handle TEXT NOT NULL,
  word_count INTEGER NOT NULL DEFAULT 0,
  est_read_minutes INTEGER NOT NULL DEFAULT 1,
  thread_count INTEGER NOT NULL DEFAULT 1,
  read_count INTEGER NOT NULL DEFAULT 1,
  first_read_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_read_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_recent_reads_last
  ON recent_reads(last_read_at DESC);
