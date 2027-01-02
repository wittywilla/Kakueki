// Problem reports on a server: taking them in, putting the same ones together, answering, and passing them on. What a report may hold is in client/reporting.js, and REPORTING.md describes every route.
import { readFileSync } from 'node:fs';
import { RELAY } from '../client/relay.js';
import { check, clean, cover, groupKey, isTech, issueLink, markdown, needsWords, titleOf, hide, kindOf, MOST, REPO } from '../client/reporting.js';
import { scrub } from './log.js';

const WORDS = JSON.parse(readFileSync(new URL('../client/kind-words.json', import.meta.url), 'utf8')), DAY = 86400000, OLDEST = 20000;
export const relayOrigin = (relay = RELAY) => { try { const u = new URL(relay); return u.protocol === 'https:' || /^(127\.0\.0\.1|localhost)$/.test(u.hostname) ? u.origin : ''; } catch { return ''; } };
const COLUMNS = ['uid TEXT', 'detail TEXT', 'place TEXT', 'tech TEXT', 'quotes TEXT', 'picture TEXT', 'grp TEXT', 'reply TEXT', 'seen INTEGER', 'issue TEXT', 'pass INTEGER'];

export function createReports({ db, sql, Fail, conf, controls, relay = RELAY, fetch = globalThis.fetch }) {
  const has = new Set(db.prepare('PRAGMA table_info(reports)').all().map(c => c.name)); for (const c of COLUMNS) if (!has.has(c.split(' ')[0])) db.exec(`ALTER TABLE reports ADD COLUMN ${c}`);
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS reports_uid ON reports(user, uid) WHERE uid IS NOT NULL; CREATE INDEX IF NOT EXISTS reports_grp ON reports(grp)');
  const there = !!relayOrigin(relay), obj = t => { try { return JSON.parse(t) || {}; } catch { return {}; } };
  // A row as a report again. Older ones only had a kind, some words and a log.
  const whole = r => clean({ id: r.uid, kind: r.kind, detail: r.detail, text: r.text, quotes: Array.isArray(obj(r.quotes)) ? obj(r.quotes) : [], place: obj(r.place), tech: obj(r.tech), made: r.ts }), groupOf = r => r.grp || 'one|' + r.id;
  const get = id => { const r = sql('SELECT r.*, u.name FROM reports r LEFT JOIN users u ON u.id=r.user WHERE r.id=?').get(+id || 0); if (!r) throw new Fail(404, 'That report is gone.'); return r; };
  const same = r => (r.grp ? sql('SELECT r.*, u.name FROM reports r LEFT JOIN users u ON u.id=r.user WHERE r.grp=? ORDER BY r.ts DESC').all(r.grp) : [r]);

  function add({ user, body }) {
    const r = clean(body, { picture: true }); if (!r) throw new Fail(400, 'That report couldn\'t be read.'); const old = body.v === undefined; // from before reports said where they're about
    if (old && r.text.length < 5) throw new Fail(400, 'Tell us a little about what happened.'); if (needsWords(r)) throw new Fail(400, 'Write a few words first, so there\'s something to go on.');
    const again = r.id && sql('SELECT id FROM reports WHERE user=? AND uid=?').get(user.id, r.id); if (again) return { ok: true, id: again.id }; // it arrived before, and the answer got lost
    if (body.picture && !r.picture) throw new Fail(413, 'That picture is too big, or isn\'t a JPEG or PNG.'); const bad = check(r.text, WORDS, { quotes: r.quotes, screen: r.place.screen }); if (bad.length) throw Object.assign(new Fail(422, 'Something in it is against the rules. Change it, then send it again.'), { more: { found: bad.map(({ why, text }) => ({ why, text })) } });
    if (sql('SELECT count(*) n FROM reports WHERE user=? AND ts>?').get(user.id, Date.now() - DAY).n >= MOST.day) throw new Fail(429, 'That\'s a lot of reports for one day. Try again tomorrow.'); if (sql('SELECT count(*) n FROM reports').get().n >= OLDEST) throw new Fail(507, 'This server has no room for more reports. Its owner can clear some.');
    const nm = [user.name], tech = JSON.stringify(r.tech, (k, v) => (typeof v === 'string' ? hide(v, nm) : v)), place = JSON.stringify(r.place, (k, v) => (typeof v === 'string' ? hide(v, nm) : v)), pass = !old && !r.ownerOnly && conf().passOn && there && isTech(r.kind) && !controls.on(user.id) ? 1 : null;
    const { lastInsertRowid: id } = sql("INSERT INTO reports(user,ts,kind,text,logs,status,uid,detail,place,tech,quotes,picture,grp,pass) VALUES(?,?,?,?,?,'open',?,?,?,?,?,?,?,?)").run(user.id, Date.now(), r.kind, r.text, old ? scrub(String(body.logs || '').slice(0, 8000)) : null, r.id, r.detail, place, tech, JSON.stringify(r.quotes), r.picture, old ? null : groupKey(r), pass);
    if (pass) send(Number(id)).catch(() => {}); return { ok: true, id: Number(id) };
  }
  // What the person who sent them may know.
  const mine = user => ({ passOn: !!conf().passOn && there, reports: sql('SELECT uid id, status, seen, reply, issue FROM reports WHERE user=? AND uid IS NOT NULL ORDER BY ts DESC LIMIT 200').all(user.id).map(r => ({ id: r.id, status: r.status, read: !!r.seen, reply: r.reply || '', issue: r.issue || null })) });

  // Someone may have written their own name. It's taken out, unless the owner puts it back.
  const apart = row => hide(row.text, [row.name]);
  // To the relay, which makes the GitHub issue. Never a name, never a picture. Rude words stay covered even when they're quotes.
  let busy = new Set();
  async function send(id, more = {}) {
    if (!there) throw new Fail(400, 'There\'s no relay, so this opens GitHub instead.'); const row = get(id); if (row.issue) return { issue: row.issue }; if (busy.has(groupOf(row))) throw new Fail(409, 'This is already on its way.'); busy.add(groupOf(row));
    try {
      const r = { ...whole(row), text: cover(more.text ?? apart(row), WORDS), quotes: [] }; r.id ||= 'owner-' + row.id + '-' + row.ts.toString(36); let a, d = {};
      try { a = await fetch(relay, { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'Kakueki-server' }, body: JSON.stringify(r), redirect: 'error', signal: AbortSignal.timeout(20000) }); d = await a.json().catch(() => ({})); } catch { throw new Fail(502, 'Kakueki\'s relay can\'t be reached right now. Try again later.'); }
      if (!a.ok) { if (a.status === 422 || a.status === 400) sql('UPDATE reports SET pass=NULL WHERE id=?').run(row.id); throw new Fail(a.status === 429 || a.status === 503 ? 503 : 502, a.status === 422 ? 'The relay found something that can\'t be public. Change the words, then try again.' : a.status === 429 || a.status === 503 ? 'The relay is busy. Try again in a while.' : 'The relay couldn\'t post it. Try again later.'); }
      const issue = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+$/.test(d.issue) ? d.issue : null; for (const x of more.all ? same(row) : [row]) sql('UPDATE reports SET issue=?, pass=NULL WHERE id=?').run(issue, x.id); return { issue };
    } finally { busy.delete(groupOf(row)); }
  }
  const retry = async () => { if (there && conf().passOn) for (const { id, user } of sql('SELECT id, user FROM reports WHERE pass=1 ORDER BY ts LIMIT 20').all()) { if (controls.on(user)) { sql('UPDATE reports SET pass=NULL WHERE id=?').run(id); continue; } try { await send(id); } catch { break; } } }; // controls may have been turned on since

  // One entry for each place and kind, with how many people said so. Newest first.
  function groups() {
    const by = new Map(); for (const r of sql("SELECT r.id, r.user, r.ts, r.kind, r.text, r.logs, r.status, r.uid, r.detail, r.place, r.tech, r.quotes, r.picture IS NOT NULL picture, r.grp, r.reply, r.seen, r.issue, r.pass, u.name FROM reports r LEFT JOIN users u ON u.id=r.user ORDER BY r.ts DESC LIMIT 1000").all()) { const k = groupOf(r); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
    const one = r => { const w = whole(r); return { id: r.id, ts: r.ts, name: r.name, text: r.text, logs: r.logs, tech: w.tech, place: w.place, picture: !!r.picture, reply: r.reply, seen: !!r.seen, status: r.status, detail: w.detail, issue: r.issue }; };
    return [...by.values()].map(l => { const w = whole(l[0]), place = l[0].place; return { id: l[0].id, ts: l[0].ts, kind: w.kind, title: place ? titleOf(w) : null, count: l.length, people: new Set(l.map(r => r.user)).size, fresh: l.filter(r => !r.seen && r.status === 'open').length, status: l.some(r => r.status === 'open') ? 'open' : 'done', issue: l.find(r => r.issue)?.issue || null, waiting: l.some(r => r.pass), reports: l.slice(0, 50).map(one) }; });
  }
  return {
    add, mine, groups, retry, relay: there, send, get, count: () => sql("SELECT count(*) n FROM reports WHERE status='open'").get().n, fresh: () => sql("SELECT count(*) n FROM reports WHERE status='open' AND seen IS NULL").get().n,
    picture: id => ({ picture: get(id).picture || null }),
    // GitHub's own page, filled in, for when there's no relay.
    link: (id, text) => { const row = get(id), r = { ...whole(row), text: text ?? apart(row) }, l = same(row); return { ...issueLink(r, WORDS, { count: l.length }), title: titleOf(r), text: cover(r.text, WORDS), body: markdown(r, { words: WORDS, count: l.length }), page: REPO + '/issues/new', relay: there }; },
    change(body) {
      const r = get(body.id), all = body.all ? same(r) : [r], each = (q, ...v) => { for (const x of all) sql(q).run(...v, x.id); };
      if (body.remove) each('DELETE FROM reports WHERE id=?'); if (body.read) each('UPDATE reports SET seen=coalesce(seen,?) WHERE id=?', Date.now());
      if (typeof body.reply === 'string') each('UPDATE reports SET reply=?, seen=coalesce(seen,?) WHERE id=?', body.reply.trim().slice(0, 1000) || null, Date.now()); if (typeof body.done === 'boolean') each('UPDATE reports SET status=?, seen=coalesce(seen,?) WHERE id=?', body.done ? 'done' : 'open', Date.now()); return { ok: true };
    },
  };
}
