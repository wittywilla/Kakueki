import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { TABLES as STAMPS } from './stamps.js';

export function openDb(dir) {
  if (dir !== ':memory:') mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(dir === ':memory:' ? ':memory:' : join(dir, 'kakueki.db'));
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000; PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE NOT NULL, pass TEXT NOT NULL, settings TEXT NOT NULL DEFAULT '{}', created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS cards(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, item TEXT NOT NULL, skill TEXT NOT NULL, s REAL, d REAL, last INTEGER, due INTEGER, reps INTEGER, lapses INTEGER, rating INTEGER, PRIMARY KEY(user, item, skill)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS reviews(id TEXT NOT NULL, user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, item TEXT NOT NULL, skill TEXT NOT NULL, rating INTEGER NOT NULL, ts INTEGER NOT NULL, gap REAL, source TEXT, PRIMARY KEY(user, id)) WITHOUT ROWID;
    CREATE INDEX IF NOT EXISTS reviews_ts ON reviews(user, ts);
    CREATE TABLE IF NOT EXISTS journeys(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, id TEXT NOT NULL, best INTEGER, total INTEGER, times INTEGER, last INTEGER, PRIMARY KEY(user, id)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS writing(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, item TEXT NOT NULL, stage INTEGER NOT NULL, clean INTEGER NOT NULL, tries INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(user, item)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS scenes(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, id TEXT NOT NULL, ending TEXT NOT NULL, times INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY(user, id, ending)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS watched(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, id TEXT NOT NULL, what TEXT NOT NULL, v TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(user, id, what)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS wallet(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, key TEXT NOT NULL, amount INTEGER NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(user, key)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS brought(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, mark TEXT NOT NULL, PRIMARY KEY(user, mark)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS loads(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, id TEXT NOT NULL, ts INTEGER NOT NULL, note TEXT NOT NULL, PRIMARY KEY(user, id)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS exams(id INTEGER PRIMARY KEY, user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, level TEXT, ts INTEGER, seconds INTEGER, result TEXT);
    CREATE TABLE IF NOT EXISTS express(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, scope TEXT NOT NULL, tier INTEGER NOT NULL, even INTEGER, final INTEGER, par INTEGER, splits TEXT, board INTEGER, runs INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY(user, scope)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS express_runs(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, id TEXT NOT NULL, scope TEXT NOT NULL, started INTEGER NOT NULL, spec TEXT, result TEXT, PRIMARY KEY(user, id)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS rooms(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, place TEXT NOT NULL, name TEXT NOT NULL, look TEXT NOT NULL, things TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY(user, place)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS sittings(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, level TEXT NOT NULL, sitting TEXT NOT NULL, PRIMARY KEY(user, level)) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, user INTEGER REFERENCES users ON DELETE CASCADE, ts INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, logs TEXT, status TEXT NOT NULL);
  `);
  // Added after the first test builds. Copies of older databases gain them here.
  const has = new Set(db.prepare('PRAGMA table_info(users)').all().map(c => c.name)); for (const c of ['salt TEXT', 'recovery TEXT', 'reset TEXT', 'reset_until INTEGER', 'era TEXT', 'era_at INTEGER', 'era_why TEXT']) if (!has.has(c.split(' ')[0])) db.exec(`ALTER TABLE users ADD COLUMN ${c}`);
  db.exec('CREATE TABLE IF NOT EXISTS secrets(name TEXT PRIMARY KEY, value TEXT NOT NULL)');
  db.exec(STAMPS);
  return db;
}
