import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DB_DIR, 'whiteboard.db');

if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS boards (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      thumbnail TEXT DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS elements (
      id TEXT PRIMARY KEY,
      board_id TEXT NOT NULL,
      type TEXT NOT NULL,
      data TEXT NOT NULL,
      z_index INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_elements_board_id ON elements(board_id);
    CREATE INDEX IF NOT EXISTS idx_elements_z_index ON elements(board_id, z_index);

    CREATE TABLE IF NOT EXISTS templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      category TEXT NOT NULL CHECK(category IN ('preset', 'custom')),
      thumbnail TEXT DEFAULT '',
      elements TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL,
      created_by TEXT
    );

    CREATE TABLE IF NOT EXISTS version_snapshots (
      id TEXT PRIMARY KEY,
      board_id TEXT NOT NULL,
      elements TEXT NOT NULL DEFAULT '[]',
      thumbnail TEXT DEFAULT '',
      created_at INTEGER NOT NULL,
      description TEXT DEFAULT '',
      FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      board_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      user_color TEXT NOT NULL,
      x REAL NOT NULL,
      y REAL NOT NULL,
      text TEXT NOT NULL,
      mentions TEXT DEFAULT '[]',
      parent_id TEXT,
      created_at INTEGER NOT NULL,
      resolved INTEGER DEFAULT 0,
      FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS share_links (
      id TEXT PRIMARY KEY,
      board_id TEXT NOT NULL,
      token TEXT UNIQUE NOT NULL,
      permission TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER,
      FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_version_snapshots_board_id ON version_snapshots(board_id);
    CREATE INDEX IF NOT EXISTS idx_comments_board_id ON comments(board_id);
    CREATE INDEX IF NOT EXISTS idx_share_links_board_id ON share_links(board_id);
    CREATE INDEX IF NOT EXISTS idx_share_links_token ON share_links(token);
  `);

  const stmt = db.prepare('SELECT COUNT(*) as count FROM boards');
  const result = stmt.get() as { count: number };
  if (result.count === 0) {
    const defaultBoardId = 'default-board-' + Date.now();
    const now = Date.now();
    const insertBoard = db.prepare(`
      INSERT INTO boards (id, name, thumbnail, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertBoard.run(defaultBoardId, '我的第一个白板', '', now, now);
  }
}
