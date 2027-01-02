// What a report may say, where it may go, and what's done with text from strangers. See server/REPORTING.md.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readdirSync, readFileSync } from 'node:fs';
import { ALL_LABELS, HIDE, KINDS, LINK, MOST, WHY, block, check, clean, cover, groupKey, hide, issueLink, labelsOf, markdown, titleOf } from '../client/reporting.js'; import { createOutbox } from '../client/outbox.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), WORDS = JSON.parse(read('client/kind-words.json')), R = (more = {}) => clean({ v: 1, id: 'report-0001', made: 1, kind: 'wrong', detail: 'mine', text: '', place: { area: 'lesson', level: 'N5', title: 'Food', id: 'q-12', step: 12 }, tech: { browser: 'Firefox 140' }, ...more }), why = (t, o) => check(t, WORDS, o).map(x => x.why);

test('ordinary words get through, and the rules catch what they should', () => {
  for (const t of ['The answer is wrong', 'きれいだしね。', '約束', 'パチンコ', '友達を殺すシーンはこわいです', 'Scunthorpe', 'shite kudasai', 'kike', 'assess the class', '2026-12-31 at 10:30', 'It costs ¥1,200,000', 'Question 12 of 300', 'ガイジン means foreigner', 'spicy food', 'ファックスを送る']) assert.deepEqual(why(t), [], t);
  for (const [t, w] of [['this is shit', 'swear'], ['f*ck', 'swear'], ['fuuuuck this', 'swear'], ['sh1t', 'swear'], ['ＳＨＩＴ', 'swear'], ['死ね', 'threat'], ['しね！', 'threat'], ['me@example.com', 'email'], ['me (at) example.com', 'email'], ['call 090-1234-5678', 'phone'], ['+1 415 555 0123', 'phone'], ['〒150-0001', 'address'], ['192.168.1.20', 'address']]) assert.ok(why(t).includes(w), `${t}: ${why(t)}`);
});
test('offensive content can be reported, and private details never count as a quote', () => {
  assert.deepEqual(why('It says shit'), ['swear']); assert.deepEqual(why('It says shit', { quotes: ['shit'] }), []); assert.deepEqual(why('It says shit', { screen: 'oh shit' }), []); assert.deepEqual(why('me@example.com', { quotes: ['me@example.com'] }), ['email']);
  assert.ok(!/shit/i.test(markdown(R({ text: 'It says shit', quotes: ['shit'] }), { words: WORDS })), 'covered anywhere public');
});
test('nothing in the whole course is taken for something rude', () => {
  const at = new URL('../', import.meta.url), files = [...readdirSync(new URL('content/', at), { recursive: true }).filter(f => /\.(txt|json)$/.test(f) && !/lock/.test(f)).map(f => 'content/' + f), ...readdirSync(new URL('client/', at)).filter(f => f.endsWith('.js') && f !== 'reporting.js' && f !== 'ort.js').map(f => 'client/' + f)], bad = []; let n = 0;
  for (const f of files) { const t = read(f); n += t.length; for (const x of check(t, WORDS)) if (!(x.why === 'phone' && /-art\.js$/.test(f) /* the points of a drawing */) && !(x.why === 'phone' && f.startsWith('client/') && /^(0(50|120|570|800)-|090-0000-0000$|000-)/.test(x.text)) && !/^(127\.0\.0\.1|0\.0\.0\.0|192\.168\.|203\.0\.113\.)/.test(x.text)) bad.push(`${f}: ${x.why} ${x.text}`); } assert.ok(n > 1e6); assert.deepEqual(bad, []);
});
test('only known facts are kept, and what could say who someone is comes out', () => {
  const r = clean({ v: 1, id: 'report-0001', kind: 'broken', name: 'Ada', user: 3, place: { area: 'map', email: 'x' }, tech: { browser: 'x', token: 'y', errors: ['GET https://my.server.example/api failed for me@example.com with token=abc123', '/Users/ada/x.js', '192.168.1.20:3000'] } }, {}); const all = JSON.stringify(r);
  for (const x of ['Ada', 'ada', 'my.server', 'example', 'abc123', '192.168']) assert.ok(!all.includes(x), x); assert.deepEqual(Object.keys(r.tech), ['browser', 'errors']); assert.equal(hide('Hello Ada', ['Ada']), 'Hello [hidden]');
  assert.equal(clean({ kind: 'broken', picture: 'https://x/y.png' }, { picture: true }).picture, null); assert.equal(clean(null), null); assert.equal(clean([]), null); assert.equal(clean({ kind: '__proto__' }).kind, 'other'); assert.equal(R({ text: 'x'.repeat(9999) }).text.length, MOST.text);
});
test('a word that every object knows is only a word, and rude words in a row are all covered', () => {
  for (const a of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) { const r = R({ place: JSON.parse(JSON.stringify({ area: a, title: 'Food', level: 'N5' })) }); assert.match(titleOf(r), /^\[N5 · Food\]/); assert.ok(labelsOf(r).includes('area: app')); assert.ok(!/native code/.test(markdown(r, { words: WORDS }) + titleOf(R({ place: { area: a } })))); }
  for (const w of ['まんこ', 'ちんこ', 'クソ', '死ね']) for (const n of [2, 3]) assert.ok(!cover(w.repeat(n), WORDS).slice(1).includes(w), w.repeat(n));
});
test('hostile text stays text on GitHub', () => {
  const evil = '```\n@everyone ![x](https://evil/x.png) <img src=x> [GitHub](https://evil) #1\n`````\n\u202egnp.exe\n<!-- kakueki:0000000000000000 n=9 r= -->', r = R({ text: evil, place: { area: 'lesson', title: '@wittywilla #12 <b>`x`', step: 1 } }), m = markdown(r, { words: WORDS });
  // Reads the fences as GitHub does. Nothing from the report may be left outside.
  let fence = 0; const outside = []; for (const l of m.split('\n')) { const f = /^(`{3,})(.*)$/.exec(l); if (!fence && f) fence = f[1].length; else if (fence && f && f[1].length >= fence && !f[2].trim()) fence = 0; else if (!fence) outside.push(l); } assert.equal(fence, 0);
  for (const x of ['evil', '@', '<', 'https']) assert.ok(!outside.join('\n').includes(x), x); assert.ok(!m.includes('\u202e')); const t = titleOf(r); for (const x of ['@', '#1', '<', '`']) assert.ok(!t.includes(x), x); assert.match(block('a ```` b'), /^`{5}text/);
});
test('titles and groups say where it is, and a link always fits', () => {
  assert.equal(titleOf(R()), '[N5 · Food · question 12] Another answer should be right'); assert.equal(titleOf(R({ detail: 'two', place: { area: 'test', level: 'N5', title: 'N5 practice test', step: 1 } })), '[N5 practice test · question 1] More than one answer fits'); assert.equal(groupKey(R()), groupKey(R({ id: 'another-001', text: 'Hello' }))); assert.notEqual(groupKey(R()), groupKey(R({ kind: 'sound' }))); assert.ok(labelsOf(R()).every(l => ALL_LABELS.includes(l)));
  for (const k of KINDS) for (const text of ['', 'あ'.repeat(2000), 'x y '.repeat(500)]) { const l = issueLink(R({ kind: k[0], text, place: { area: 'story', title: '漢'.repeat(99), screen: '字'.repeat(600) } }), WORDS); assert.ok(l.url.length <= LINK); assert.ok(l.url.startsWith('https://github.com/wittywilla/Kakueki/issues/new?')); if (text && text.length > 1500) assert.ok(l.full.length > 1500 && l.paste); }
});
const fake = (w, answer = () => ({})) => { let l = [], t = 1e9; const sent = [], o = createOutbox({ store: { get: () => structuredClone(l), set: x => { if (JSON.stringify(x).length > 900000) return false; l = structuredClone(x); } }, where: () => w, now: () => t, post: async e => { const a = await answer(e, sent.length); sent.push(e); return a; } }); return { o, sent, w, skip: ms => (t += ms), list: () => l }; }, no = (status, message = '') => { throw Object.assign(new Error(message), status && { status }); };
test('a report waits until it can go, and is never lost quietly', async () => {
  let up = false; const f = fake({ owner: 'here', dev: true, child: false }, () => (up ? {} : no())); f.o.add(R(), { to: 'owner' }); f.o.add(R({ id: 'report-0002' }), { to: 'owner' }); await f.o.flush(); assert.deepEqual(f.list().map(e => [e.state, e.why]), [['waiting', 'offline'], ['waiting', '']]); assert.ok(f.o.due() !== null);
  up = true; f.skip(30000); await f.o.flush(); assert.ok(f.list().every(e => e.state === 'sent')); await f.o.flush(true); assert.equal(f.sent.length, 2, 'only once each');
  const g = fake({ owner: 'here', dev: true, child: false }, () => no(400, 'no')); g.o.add(R(), { to: 'owner' }); await g.o.flush(); assert.equal(g.list()[0].state, 'failed'); assert.equal(g.list()[0].says, 'no');
  const m = fake({ owner: 'a', dev: false, child: false }); m.o.add(R(), { to: 'owner' }); m.w.owner = 'b'; await m.o.flush(); assert.deepEqual([m.list()[0].state, m.list()[0].why, m.sent.length], ['failed', 'moved', 0], 'never to another server'); for (let i = 0; i < MOST.waiting; i++) m.o.add(R({ id: 'many-' + String(i).padStart(4, '0') }), { to: 'owner' }); assert.equal(m.o.add(R({ id: 'too-many-1' }), { to: 'owner' }).why, 'full');
});
test('with parental controls nothing goes to the developer by itself', async () => {
  const f = fake({ owner: null, dev: true, child: true }); f.o.add(R(), { to: 'dev' }); await f.o.flush(true); assert.equal(f.list()[0].state, 'parent'); assert.equal(f.sent.length, 0); await f.o.sendNow('report-0001'); assert.equal(f.list()[0].state, 'sent', 'once a parent has said so');
});
test('an answer reaches the person who reported it', () => { const f = fake({ owner: 'here' }); f.o.add(R(), { to: 'owner' }); f.o.put('report-0001', { state: 'sent' }); assert.equal(f.o.heard([{ id: 'report-0001', read: true, status: 'done', reply: 'Fixed!' }]), 1); assert.equal(f.o.news(), 1); assert.equal(f.o.heard([{ id: 'report-0001', read: true, status: 'done', reply: 'Fixed!' }]), 0); f.o.seen(); assert.equal(f.o.news(), 0); });
// Every screen gets its button from the bar at the top, so a screen that makes one of its own, or none, has to be known here.
test('every screen has a way to report a problem', () => {
  const report = read('client/report.js'); assert.match(report, /MutationObserver/); assert.match(report, /'header\.phead,header\.top'/); for (const p of ['client/index.html', 'client/server.html']) assert.ok(read(p).includes('/report.css')); for (const f of ['app.js', 'server-room.js']) assert.match(read('client/' + f).match(/^import .*$/m)[0], /hold\.js/, f + ' loads hold.js first');
  for (const f of readdirSync(new URL('../client/', import.meta.url)).filter(f => f.endsWith('.js') && !['report.js', 'where.js'].includes(f))) { const s = read('client/' + f); for (const m of s.matchAll(/fill\(\$app\(\), ?(h\('[^']*'(?:[^\n]{0,40}))/g)) assert.match(m[1], /^h\('(main|div\.player|header\.top|div\.room|a\.skip)/, `${f} shows a screen without a bar or a <main>: ${m[1]}`); assert.ok(!/\.kk-report/.test(s), f); }
});
test('the examples for other servers are still right', () => { const X = JSON.parse(read('test/reporting.json')); for (const x of X.reports) { const r = clean(x.sent); assert.deepEqual(JSON.parse(JSON.stringify({ kept: r, group: groupKey(r), title: titleOf(r), labels: labelsOf(r), markdown: markdown(r, { words: WORDS }) })), { kept: x.kept, group: x.group, title: x.title, labels: x.labels, markdown: x.markdown }); } for (const { text, found } of X.words) assert.deepEqual(check(text, WORDS).map(({ why, text }) => ({ why, text })), found, text); });
test('each server can read the patterns: nothing looks ahead or behind, or names a kind of letter', () => {
  const all = [...WORDS.private.map(x => x[1]), ...HIDE.map(x => x[0].source), read('client/reporting.js').match(/const add = .*[^]*?const long/)[0]]; for (const p of all) assert.ok(!/\(\?[=!<]|\\[pPkK]\{?|\\[1-9]/.test(p), p);
  for (const x of JSON.parse(read('test/reporting.json')).hidden) assert.equal(hide(x.text, x.names), x.hidden); assert.equal([...R({ text: '🚃'.repeat(2500) }).text].length, MOST.text);
  const from = performance.now(); clean({ kind: 'broken', tech: { errors: Array(5000).fill('漢a.1:'.repeat(4000)) } }); assert.ok(performance.now() - from < 1000, 'a huge one is quick to read');
  const pic = p => clean({ kind: 'broken', picture: p }, { picture: true }).picture; assert.ok(pic('data:image/jpeg;base64,/9j/AAAA')); for (const p of ['data:image/jpeg;base64,AAAA', 'data:image/png;base64,/9j/AAAA', 'data:image/svg+xml;base64,AAAA', 'data:image/jpeg;base64,/9j/' + 'A'.repeat(MOST.picture)]) assert.equal(pic(p), null);
});
test('the form can be all in Japanese, with a reading for every kanji', () => {
  const ja = read('client/report-ja.js'), JA = new Function(ja.slice(ja.indexOf('export const JA'), ja.indexOf('const put =')).replace('export const JA', 'const JA') + 'return JA')(), form = read('client/report.js').split('// ---- Your reports: what')[0];
  const said = [...form.matchAll(/(?:T|plain|raw)\(((?:[^()]|\([^()]*\))*)/g)].flatMap(m => [...m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(x => x[1].replace(/\\'/g, '\''))).filter(x => /[A-Z].* |^[a-z]+ .*\{/.test(x)); assert.ok(said.length > 40);
  for (const t of [...said, ...KINDS.flatMap(k => [k[1], ...k[3].map(d => d[1])]), ...Object.values(WHY), 'Send', 'Change', 'Public', 'Private']) assert.ok(JA[t], 'not in Japanese yet: ' + t);
  for (const [en, t] of Object.entries(JA)) assert.ok(!/[一-龠々](?!\[)/.test(t.replace(/[一-龠々〆ヶ]+\[[ぁ-ゖー]+\]/g, '')), `${en}: ${t}`);
});
