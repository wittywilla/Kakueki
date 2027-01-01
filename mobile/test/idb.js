// Just enough of IndexedDB, in memory, to run mobile/inside/store.js in Node: transactions that take turns, roll back whole, and close by themselves.
const cmp = (a, b) => { if (Array.isArray(a)) { for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmp(a[i], b[i]); if (c) return c; } return a.length - b.length; } return a < b ? -1 : a > b ? 1 : 0; }, id = k => JSON.stringify(k);
class Range { constructor(lo, hi, lx, hx) { Object.assign(this, { lo, hi, lx, hx }); } has(k) { const a = this.lo === undefined ? 1 : cmp(k, this.lo), b = this.hi === undefined ? -1 : cmp(k, this.hi); return (this.lx ? a > 0 : a >= 0) && (this.hx ? b < 0 : b <= 0); } static lowerBound(l, x) { return new Range(l, undefined, x); } static bound(a, b, x, y) { return new Range(a, b, x, y); } }
globalThis.IDBKeyRange = Range;
// fail(op, store, value): throw here to pretend the disk is full.
export function fakeIdb() {
  const dbs = new Map(), me = { fail: null, commits: 0, open };
  function open(name, version) {
    const req = {}; setTimeout(() => {
      let d = dbs.get(name); if (d && d.version > version) { req.error = Object.assign(new Error('newer'), { name: 'VersionError' }); return req.onerror?.(); } const old = d?.version || 0; if (!d) dbs.set(name, d = { version: 0, stores: new Map(), line: [] });
      const con = { closed: false, objectStoreNames: { contains: n => d.stores.has(n) }, close() { this.closed = true; }, createObjectStore(n, { keyPath } = {}) { const s = { keyPath, rows: new Map(), idx: {} }; d.stores.set(n, s); return { createIndex: (i, p) => { s.idx[i] = p; } }; }, transaction(names, mode) { if (this.closed) throw Object.assign(new Error('closing'), { name: 'InvalidStateError' }); return begin(d, mode); } };
      me.last = con; req.result = con; if (old < version) { d.version = version; req.onupgradeneeded?.({ oldVersion: old }); } req.onsuccess?.();
    }); return req;
  }
  function begin(d, mode) {
    const t = { error: null }, jobs = [], undo = []; let over = false, mine = false;
    const end = ok => { over = true; if (!ok) { for (const f of undo.reverse()) f(); for (const j of jobs.splice(0)) { j.r.error = Object.assign(new Error('aborted'), { name: 'AbortError' }); j.r.onerror?.(); } } d.line.splice(d.line.indexOf(go), 1); d.line[0]?.(); if (ok) { me.commits += undo.length ? 1 : 0; t.oncomplete?.(); } else t.onabort?.(); };
    const step = () => { if (over) return; const j = jobs.shift(); if (!j) return end(true); let err; try { j.r.result = j.f(); } catch (e) { err = e; } if (err) { j.r.error = t.error = err; j.r.onerror?.(); setImmediate(() => over || end(false)); } else { j.r.onsuccess?.(); setImmediate(step); } };
    const go = () => { if (!mine) { mine = true; setImmediate(step); } }, ask = f => { if (over) throw Object.assign(new Error('finished'), { name: 'TransactionInactiveError' }); const r = {}; jobs.push({ f, r }); return r; };
    t.abort = () => { if (over) throw Object.assign(new Error('finished'), { name: 'InvalidStateError' }); end(false); };
    t.objectStore = n => {
      const s = d.stores.get(n), sorted = () => [...s.rows.values()].sort((a, b) => cmp(a.k, b.k)), copy = v => structuredClone(v), write = f => { if (mode !== 'readwrite') throw Object.assign(new Error('read only'), { name: 'ReadOnlyError' }); return ask(f); }, set = (k, x) => { const was = s.rows.get(k); undo.push(() => (was ? s.rows.set(k, was) : s.rows.delete(k))); x ? s.rows.set(k, x) : s.rows.delete(k); };
      return { get: k => ask(() => copy(s.rows.get(id(k))?.v)), getKey: k => ask(() => s.rows.get(id(k))?.k), count: () => ask(() => s.rows.size), getAll: () => ask(() => sorted().map(x => copy(x.v))), getAllKeys: () => ask(() => sorted().map(x => x.k)), delete: k => write(() => set(id(k))), clear: () => write(() => { for (const k of [...s.rows.keys()]) set(k); }),
        put: (v, k) => { const c = copy(v), key = s.keyPath ? (Array.isArray(s.keyPath) ? s.keyPath.map(p => c[p]) : c[s.keyPath]) : k; return write(() => { me.fail?.('put', n, c); set(id(key), { k: key, v: c }); }); },
        index: i => { const p = s.idx[i], hit = q => sorted().filter(x => (q instanceof Range ? q.has(x.v[p]) : x.v[p] === q)).sort((a, b) => cmp(a.v[p], b.v[p])); return { getAll: q => ask(() => hit(q).map(x => copy(x.v))), count: q => ask(() => hit(q).length) }; } };
    };
    d.line.push(go); if (d.line.length === 1) go(); return t;
  }
  return me;
}
