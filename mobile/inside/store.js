// Everything the learner has done, in IndexedDB. One record a card, an answer and so on, so years of study stay quick to save.
// Requests take turns, and each has one transaction, so an answer is either saved whole or not at all. Nobody is told "saved" before it is.
const NAME = 'kakueki-inside', VERSION = 9, KEYS = { cards: ['item', 'skill'], reviews: 'id', journeys: 'id', scenes: ['id', 'ending'], watched: ['id', 'what'], writing: 'item', wallet: 'key', exams: 'id', express: 'scope', rooms: 'place', runs: 'id', out: 'n', met: 'item', stamps: 'id', stampPictures: 'id', sittings: 'level' }, ALL = ['about', ...Object.keys(KEYS)];
export const TABLES = Object.keys(KEYS), SYNCED = TABLES.filter(t => !['runs', 'out', 'met', 'stamps', 'stampPictures'].includes(t));
const ask = r => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
const keyOf = (table, row) => [KEYS[table]].flat().map(k => row[k]).join('\n'), nameOf = (table, row) => (table === 'exams' ? [row.level, row.ts, row.seconds].join('\n') : keyOf(table, row)); // a test's id is only for this device

export function createStore(idb = globalThis.indexedDB) {
  let opening = null, last = Promise.resolve(), M = null; // M: what's in the database, apart from the answers, which are only counted
  const open = () => opening ??= new Promise((yes, no) => {
    const o = idb.open(NAME, VERSION);
    // Whatever number it comes from, anything that's missing is made. met is when each thing was first answered, which stamps are worked out from.
    o.onupgradeneeded = () => { const d = o.result, make = (t, more) => !d.objectStoreNames.contains(t) && d.createObjectStore(t, more); make('about'); for (const [t, keyPath] of Object.entries(KEYS)) { const s = make(t, { keyPath }); if (s && t === 'reviews') { s.createIndex('ts', 'ts'); s.createIndex('item', 'item'); } } };
    o.onsuccess = () => { const d = o.result, forget = () => { opening = null; d.close(); }; d.onversionchange = d.onclose = forget; yes(d); };
    o.onerror = () => no(o.error);
  }).catch(e => { opening = null; throw e; });
  async function begin(mode) {
    const t = (await open()).transaction(ALL, mode, { durability: 'strict' }), over = new Promise((yes, no) => { t.oncomplete = yes; t.onabort = () => no(t.error || new Error('Stopped')); }); over.catch(() => {});
    return { t, over, rev: await ask(t.objectStore('about').get('rev')) || 0 };
  }
  async function turn(mode, work) {
    // Phones close the database behind a sleeping app. Nothing has been written yet at this point, so it's safe to open it again.
    let b; try { b = await begin(mode); } catch (e) { if (e?.name === 'VersionError') throw e; (await opening?.catch(() => null))?.close(); opening = null; b = await begin(mode); }
    const { t, over, rev } = b, at = n => t.objectStore(n); let changed = false;
    try {
      if (M?.rev !== rev) { // the first time, or another tab has saved something
        const [settings, course, brought, controls, era, link, count, ...rows] = await Promise.all([ask(at('about').get('settings')), ask(at('about').get('course')), ask(at('about').get('brought')), ask(at('about').get('controls')), ask(at('about').get('era')), ask(at('about').get('link')), ask(at('reviews').count()), ...TABLES.map(n => (n === 'reviews' ? [] : ask(at(n).getAll())))]);
        M = { rev, settings, course, brought, controls, era, link, count, rows: Object.fromEntries(TABLES.map((n, i) => [n, new Map(rows[i].map(r => [keyOf(n, r), r]))])) };
      }
      const touched = new Map(), mark = (n, key) => { if (SYNCED.includes(n) || n === 'settings') touched.set(n + '\n' + key, [n, key]); };
      const touch = () => { if (!changed) { changed = true; at('about').put(++M.rev, 'rev'); } };
      const out = await work({
        get settings() { return M.settings; }, get course() { return M.course; }, get controls() { return M.controls || null; }, get era() { return M.era; }, get count() { return M.count; }, get link() { return M.link || null; }, get rev() { return M.rev; }, touched: () => [...touched.values()], // controls: parental controls, which nothing that clears or replaces progress touches
        set: (k, v) => { touch(); if (k === 'settings') mark(k, ''); M[k] = v; at('about').put(v, k); }, get brought() { return M.brought || []; },
        loads: async () => await ask(at('about').get('loads')) || [], keepLoads(list) { touch(); at('about').put(list, 'loads'); }, // what's needed to take a progress file back
        kept: async () => await ask(at('about').get('kept')) || [], keep(list) { touch(); at('about').put(list, 'kept'); }, more: k => ask(at('about').get(k)), putMore(k, v) { touch(); at('about').put(v, k); }, // big things that aren't held in mind // copies from before something was brought in
        rows: n => [...M.rows[n].values()], get: (n, ...k) => M.rows[n].get(k.join('\n')),
        forget() { touch(); at('about').clear(); at('about').put(M.rev, 'rev'); for (const k of ['settings', 'course', 'controls', 'era', 'link']) M[k] = undefined; }, // everything that isn't in a table: backups, the server, its lessons and its recordings
        put(n, row) { touch(); mark(n, nameOf(n, row)); if (n === 'reviews') M.count++; else M.rows[n].set(keyOf(n, row), row); at(n).put(row); }, // for answers, only ever new ones
        again(row) { touch(); at('reviews').put(row); }, lose(id) { touch(); M.count--; at('reviews').delete(id); }, // an answer that's already counted
        drop(n, row) { touch(); mark(n, nameOf(n, row)); M.rows[n].delete(keyOf(n, row)); at(n).delete([KEYS[n]].flat().length > 1 ? KEYS[n].map(k => row[k]) : row[KEYS[n]]); },
        clear(list = TABLES) { touch(); if (list.includes('reviews')) M.count = 0; for (const n of list) { M.rows[n].clear(); at(n).clear(); } },
        answered: async id => await ask(at('reviews').getKey(id)) !== undefined, answer: id => ask(at('reviews').get(id)), answers: () => ask(at('reviews').getAll()),
        since: async ts => ask(at('reviews').index('ts').getAll(globalThis.IDBKeyRange.lowerBound(ts, true))), between: (a, b) => ask(at('reviews').index('ts').count(globalThis.IDBKeyRange.bound(a, b, false, true))),
        async moveAnswers(a, b) { const rs = await ask(at('reviews').index('item').getAll(a)); if (rs.length) touch(); for (const r of rs) at('reviews').put({ ...r, item: b }); },
      });
      await over; return out;
    } catch (e) { const why = t.error || e; if (changed || !M) M = null; try { t.abort(); } catch {} throw why; } // when space runs out, every request reports "aborted" and only the transaction knows the reason
  }
  const queue = (mode, work) => { const p = last.then(() => turn(mode, work)); last = p.catch(() => {}); return p; };
  return { read: work => queue('readonly', work), write: work => queue('readwrite', work) };
}
