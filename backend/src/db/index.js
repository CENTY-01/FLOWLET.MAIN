import Database from 'better-sqlite3';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data/flowlet.db');

const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT '#0070ba',
      balance_cents INTEGER NOT NULL DEFAULT 0,
      pin_hash TEXT,
      created_at INTEGER NOT NULL
    );

    -- Every money movement is one row here. Sends create a matched pair
    -- (one 'send' row debiting the sender, one 'receive' row crediting the
    -- recipient) sharing a transfer_id, so each user's history reads
    -- naturally from their own perspective while staying reconcilable.
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      transfer_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      counterparty_id TEXT,
      counterparty_name TEXT,
      type TEXT NOT NULL, -- send | receive | topup | withdraw
      category TEXT NOT NULL DEFAULT 'general',
      amount_cents INTEGER NOT NULL, -- positive = credit, negative = debit
      note TEXT,
      status TEXT NOT NULL DEFAULT 'completed', -- completed | reversed
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS money_requests (
      id TEXT PRIMARY KEY,
      requester_id TEXT NOT NULL,   -- who is asking to be paid
      payer_id TEXT NOT NULL,       -- who is being asked to pay
      amount_cents INTEGER NOT NULL,
      note TEXT,
      status TEXT NOT NULL DEFAULT 'pending', -- pending | accepted | declined
      created_at INTEGER NOT NULL,
      resolved_at INTEGER,
      FOREIGN KEY (requester_id) REFERENCES users(id),
      FOREIGN KEY (payer_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS cards (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      label TEXT NOT NULL,
      last_four TEXT NOT NULL,
      brand TEXT NOT NULL, -- visa | mastercard | flowlet
      expiry_month INTEGER NOT NULL,
      expiry_year INTEGER NOT NULL,
      theme TEXT NOT NULL DEFAULT 'midnight',
      created_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_user ON transactions(user_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_requests_payer ON money_requests(payer_id, status);
    CREATE INDEX IF NOT EXISTS idx_requests_requester ON money_requests(requester_id, status);
    CREATE INDEX IF NOT EXISTS idx_cards_user ON cards(user_id);
  `);
}
