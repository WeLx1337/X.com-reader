import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'cadence.db');
const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    theme TEXT NOT NULL DEFAULT 'midnight-moss',
    font_family TEXT NOT NULL DEFAULT 'sans',
    font_size TEXT NOT NULL DEFAULT 'md',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS articles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'x',
    source_id TEXT NOT NULL,
    url TEXT NOT NULL,
    title TEXT NOT NULL,
    author_name TEXT NOT NULL,
    author_handle TEXT NOT NULL,
    author_avatar TEXT,
    published_at TEXT,
    cover_image TEXT,
    blocks_json TEXT NOT NULL,
    word_count INTEGER NOT NULL DEFAULT 0,
    est_read_minutes INTEGER NOT NULL DEFAULT 1,
    current_block_index INTEGER NOT NULL DEFAULT 0,
    max_block_index INTEGER NOT NULL DEFAULT 0,
    progress_percent INTEGER NOT NULL DEFAULT 0,
    completed INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    time_spent_seconds INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE (user_id, source, source_id)
  );

  CREATE INDEX IF NOT EXISTS idx_articles_user_updated
    ON articles(user_id, updated_at DESC);

  CREATE TABLE IF NOT EXISTS daily_trending (
    day_key TEXT PRIMARY KEY,
    payload_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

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
`);

// Safe migration for existing local databases to support Sign in with X
const userColumns = new Set(
  db.prepare('PRAGMA table_info(users)').all().map((col) => col.name)
);
if (!userColumns.has('x_id')) {
  db.exec('ALTER TABLE users ADD COLUMN x_id TEXT');
}
if (!userColumns.has('x_username')) {
  db.exec('ALTER TABLE users ADD COLUMN x_username TEXT');
}
if (!userColumns.has('x_avatar')) {
  db.exec('ALTER TABLE users ADD COLUMN x_avatar TEXT');
}
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_x_id ON users(x_id)');

export default db;
