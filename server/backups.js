// Copies of the database: accounts and everyone's progress.
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { putControls, readControls } from './parental.js';

const NAME = /^[\w-]+\.db$/, DAY = 86400000, NEXT = 'restore-next.db';
export function createBackups(db, dataDir) {
  const dir = join(dataDir, 'backups');
  const list = () => (existsSync(dir) ? readdirSync(dir).filter(f => NAME.test(f)) : []).map(name => { const s = statSync(join(dir, name)); return { name, bytes: s.size, ts: Math.round(s.mtimeMs) }; }).sort((a, b) => b.ts - a.ts);
  const path = name => (NAME.test(name || '') && existsSync(join(dir, name)) ? join(dir, name) : null);
  function make(kind = 'manual') {
    mkdirSync(dir, { recursive: true }); const name = `${kind}-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}-${Math.random().toString(36).slice(2, 5)}.db`;
    db.prepare('VACUUM INTO ?').run(join(dir, name)); return name;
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
  // Parental controls that were on stay on, whatever the copy says.
  const db = join(dataDir, 'kakueki.db'), kept = existsSync(db) ? readControls(DatabaseSync, db) : []; try { putControls(DatabaseSync, next, kept); } catch (e) { console.error('Parental controls couldn\'t be carried over to the restored copy: ' + e.message); } for (const x of ['-wal', '-shm']) rmSync(next + x, { force: true });
  for (const x of ['', '-wal', '-shm']) rmSync(db + x, { force: true }); renameSync(next, db); return true;
}
