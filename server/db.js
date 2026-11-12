'use strict';
// SQLite storage (node:sqlite, built into Node >= 22.13). The database file is created on first run
// and seeded once from js/data.js, the same fictional demo data the front end uses offline.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { DatabaseSync } = require('node:sqlite');

const file = process.env.DB_PATH || path.join(__dirname, 'data', 'atarate.db');
fs.mkdirSync(path.dirname(file), { recursive: true });
const db = new DatabaseSync(file);

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('buyer','seller')),
  company TEXT NOT NULL,
  pw_hash TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  consent_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS codes (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('verify','login')),
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS records (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  col TEXT NOT NULL,
  id TEXT NOT NULL,
  scope INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by INTEGER,
  UNIQUE (col, id, scope)
);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL,
  user_id INTEGER,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT
);
CREATE TABLE IF NOT EXISTS emails (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL,
  user_id INTEGER,
  to_addr TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL
);
`);

const now = () => new Date().toISOString();
const q = sql => db.prepare(sql);

// records: one row per item of a collection. scope 0 = shared organisation data, scope = user id for per-user lists.
// Rows are returned newest first (highest seq), which matches the order of the arrays in js/data.js.
function all(col, scope = 0) {
  return q('SELECT data FROM records WHERE col = ? AND scope = ? ORDER BY seq DESC').all(col, scope).map(r => JSON.parse(r.data));
}
function get(col, id, scope = 0) {
  const r = q('SELECT data FROM records WHERE col = ? AND id = ? AND scope = ?').get(col, String(id), scope);
  return r ? JSON.parse(r.data) : null;
}
// Returns 'create', 'update', or null when nothing changed.
function put(col, id, data, uid = null, scope = 0) {
  const s = JSON.stringify(data), ex = q('SELECT data FROM records WHERE col = ? AND id = ? AND scope = ?').get(col, String(id), scope);
  if (ex) {
    if (ex.data === s) return null;
    q('UPDATE records SET data = ?, updated_at = ?, updated_by = ? WHERE col = ? AND id = ? AND scope = ?').run(s, now(), uid, col, String(id), scope);
    return 'update';
  }
  q('INSERT INTO records (col, id, scope, data, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?)').run(col, String(id), scope, s, now(), uid);
  return 'create';
}
function replaceList(col, scope, ids, uid) {
  q('DELETE FROM records WHERE col = ? AND scope = ?').run(col, scope);
  [...ids].reverse().forEach(id => put(col, id, id, uid, scope));
}
function audit(uid, action, target, detail) {
  q('INSERT INTO audit (at, user_id, action, target, detail) VALUES (?, ?, ?, ?, ?)').run(now(), uid ?? null, action, target ?? null, detail == null ? null : JSON.stringify(detail));
}
function tx(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

const SHARED = ['reqs', 'orders', 'appr', 'grn', 'exc', 'quotes', 'inv', 'commits', 'progs', 'groups', 'supply', 'suppliers', 'chains', 'classes', 'waiting', 'activity'];

function seed() {
  if (q('SELECT COUNT(*) n FROM records WHERE scope = 0').get().n) return;
  const ctx = {}; ctx.window = ctx; // data.js uses both window.D and the bare global D, as in a browser
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'data.js'), 'utf8'), ctx);
  const D = ctx.D;
  // Quotes in data.js have no id or requirement link; they are all quotes on REQ-1042.
  D.quotes = D.quotes.map((x, i) => ({ id: 'Q-' + (i + 1), req: 'REQ-1042', ...x, status: 'Open' }));
  tx(() => SHARED.forEach(col => {
    const items = D[col] || [];
    [...items].reverse().forEach((it, i) => put(col, typeof it === 'string' ? 'A-' + (items.length - i) : it.id, JSON.parse(JSON.stringify(it))));
  }));
  audit(null, 'seed', 'records', { source: 'js/data.js' });
}
seed();

module.exports = { db, q, all, get, put, replaceList, audit, tx, now, SHARED };
