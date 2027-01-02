// Copies of the database: accounts and everyone's progress. The owner's own lessons, changes and recordings travel inside the same file, in a table called files.
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { putControls, readControls } from './parental.js';
import { LAYER } from './lessons.js';

const NAME = /^[\w-]+\.db$/, DAY = 86400000, NEXT = 'restore-next.db';
// Only these can come out of a backup, whatever it says: a lesson file, or a recording one folder down.
const PATH = /^(lessons(-own|-base|-history|-kept)?\/[\w-]+(\.[\w-]+){1,3}|lessons-voice\/[a-z0-9]{6}\/[\w-]+\.(mp3|wav|json)|lessons\.json)$/, STAGE = 'restore-files';
function pack(at, dataDir) {
  const t = new DatabaseSync(at), put = (t.exec('PRAGMA journal_mode = DELETE; CREATE TABLE IF NOT EXISTS files(path TEXT PRIMARY KEY, data BLOB NOT NULL) WITHOUT ROWID; BEGIN'), t.prepare('INSERT OR REPLACE INTO files VALUES(?,?)'));
  const walk = p => { const full = join(dataDir, p); if (!existsSync(full)) return; if (statSync(full).isDirectory()) return readdirSync(full).forEach(f => walk(`${p}/${f}`)); if (PATH.test(p)) put.run(p, readFileSync(full)); };
  try { LAYER.forEach(walk); t.exec('COMMIT'); } finally { t.close(); }
}
// Puts the lessons back from a restored database. Everything is written beside the old ones first, so a power cut halfway only means doing it again.
function unpack(at, dataDir) {
  const t = new DatabaseSync(at), stage = join(dataDir, STAGE); try {
    if (!t.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='files'").get()) return; // an older backup, which says nothing about lessons
    rmSync(stage, { recursive: true, force: true }); mkdirSync(stage, { recursive: true }); for (const { path, data } of t.prepare('SELECT path, data FROM files').iterate()) if (PATH.test(path)) { const to = join(stage, path); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, data); }
    for (const p of LAYER) { rmSync(join(dataDir, p), { recursive: true, force: true }); if (existsSync(join(stage, p))) renameSync(join(stage, p), join(dataDir, p)); } t.exec('DROP TABLE files'); rmSync(stage, { recursive: true, force: true });
  } finally { t.close(); }
}
export function createBackups(db, dataDir) {
  const dir = join(dataDir, 'backups');
  const list = () => (existsSync(dir) ? readdirSync(dir).filter(f => NAME.test(f)) : []).map(name => { const s = statSync(join(dir, name)); return { name, bytes: s.size, ts: Math.round(s.mtimeMs) }; }).sort((a, b) => b.ts - a.ts);
  const path = name => (NAME.test(name || '') && existsSync(join(dir, name)) ? join(dir, name) : null);
  function make(kind = 'manual') {
    mkdirSync(dir, { recursive: true }); const name = `${kind}-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}-${Math.random().toString(36).slice(2, 5)}.db`;
    const part = join(dir, name + '.part'); try { db.prepare('VACUUM INTO ?').run(part); pack(part, dataDir); renameSync(part, join(dir, name)); } catch (e) { rmSync(part, { force: true }); throw e; } return name;
  }
  return {
    list, path, make, remove: name => { const p = path(name); if (p) rmSync(p); return !!p; },
    daily(keep = 7) { const auto = list().filter(b => b.name.startsWith('auto-')); if (auto[0] && Date.now() - auto[0].ts < DAY) return; make('auto'); for (const b of auto.slice(keep - 1)) rmSync(join(dir, b.name)); },
    // The swap happens at the next start, before anything opens the database.
    restore(name) {
      const p = path(name); if (!p) return false; const next = join(dataDir, NEXT); copyFileSync(p, next); let ok = false;
      try { const t = new DatabaseSync(next, { readOnly: true }); try { ok = t.prepare('PRAGMA integrity_check').get().integrity_check === 'ok' && t.prepare('SELECT count(*) n FROM users').get().n > 0; } finally { t.close(); } } catch {}
      if (!ok) { rmSync(next, { force: true }); return false; } make('before-restore'); return true;
    },
  };
}
export function finishRestore(dataDir) {
  const next = join(dataDir, NEXT); if (!existsSync(next)) return false;
  unpack(next, dataDir);
  // Parental controls that were on stay on, whatever the copy says.
  const db = join(dataDir, 'kakueki.db'), kept = existsSync(db) ? readControls(DatabaseSync, db) : []; try { putControls(DatabaseSync, next, kept); } catch (e) { console.error('Parental controls couldn\'t be carried over to the restored copy: ' + e.message); } for (const x of ['-wal', '-shm']) rmSync(next + x, { force: true });
  for (const x of ['', '-wal', '-shm']) rmSync(db + x, { force: true }); renameSync(next, db); return true;
}
