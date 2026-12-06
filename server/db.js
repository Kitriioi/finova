import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.resolve(__dirname, '..', 'data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'finova.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    year INTEGER NOT NULL,
    month INTEGER NOT NULL,
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    amount REAL NOT NULL,
    original_amount REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'PLN',
    recurring INTEGER NOT NULL DEFAULT 0,
    paid INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_entries_user_period
    ON entries(user_id, year, month);

  CREATE TABLE IF NOT EXISTS templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    amount REAL NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, category, name),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS fx_rates (
    user_id TEXT PRIMARY KEY,
    eur REAL NOT NULL DEFAULT 4.30,
    usd REAL NOT NULL DEFAULT 4.00,
    chf REAL NOT NULL DEFAULT 4.55,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS networth_settings (
    user_id TEXT PRIMARY KEY,
    initial_balance REAL NOT NULL DEFAULT 0,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS networth_items (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    amount REAL NOT NULL,
    original_amount REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'PLN',
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS networth_history (
    user_id TEXT NOT NULL,
    period_key TEXT NOT NULL,
    assets REAL NOT NULL,
    liabilities REAL NOT NULL,
    net REAL NOT NULL,
    PRIMARY KEY (user_id, period_key),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Migracja wsteczna: połączenie dawnej kategorii 'bills' z 'fixed' (Wydatki stałe)
db.exec("UPDATE entries SET category = 'fixed' WHERE category = 'bills';");
db.exec(`
  INSERT OR IGNORE INTO templates (user_id, category, name, amount, updated_at)
  SELECT user_id, 'fixed', name, amount, updated_at FROM templates WHERE category = 'bills';
  DELETE FROM templates WHERE category = 'bills';
`);

export { db, dbPath };
