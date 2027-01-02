// The text editor and the friendly view work on the same lesson. Going back and forth, over every lesson file there is, has to change nothing.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
Object.assign(globalThis, { document: { addEventListener() {}, documentElement: { dataset: {} }, createElement: () => ({ style: {} }) }, localStorage: { getItem: () => null, setItem() {} }, Audio: class {}, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) });
const { Doc, kindOf } = await import('../client/maker-doc.js'), { faults } = await import('../client/maker-check.js'), { colours, kindsOf } = await import('../client/maker-text.js'), { STARTS, readShared, tail, untail } = await import('../client/maker-start.js'), { beatsOf, melody } = await import('../client/maker-voice.js'), { notesFor } = await import('../client/lesson-notes.js');
import { EDITABLE } from '../server/lessons.js';
const dir = new URL('../content/', import.meta.url), files = readdirSync(dir).filter(f => EDITABLE.test(f)), text = f => readFileSync(new URL(f, dir), 'utf8');

test('every built-in lesson comes back exactly the same from both views, with nothing to put right', () => {
  for (const f of files) { const t = text(f), k = kindOf(f), d = new Doc(k, t); assert.equal(d.text, t, f); assert.deepEqual(faults(d), [], f); const lines = t.split('\n'), ks = kindsOf(k, lines); assert.equal(lines.map((l, i) => colours(l, ks[i], false).map(x => x[1]).join('')).join('\n'), t, f + ' in colours');
    // Each value set to what it already is, as the boxes do when nobody changes anything.
    for (const n of d.all) if (n.def) for (const name of n.def[2]) { const v = d.get(n, name); if (v) d.set(n, name, n.def[4] && name === n.def[2].at(-1) ? d.list(n, name) : v); } assert.equal(new Doc(k, d.text).text, t, f + ' after a visit to every box'); }
});
test('every kind of own lesson goes back and forth, with comments kept', () => {
  for (const s of STARTS) for (const t0 of [s.full('abc234'), s.empty('abc234')]) { const t = t0 + '\n// a note to myself\n', d = new Doc('own', t); assert.equal(d.text, t); assert.deepEqual(faults(d, 'abc234'), [], s.id); d.setHead('stop', 'New name', '駅', 'eki'); const back = new Doc('own', d.text); assert.match(back.text, /\/\/ a note to myself/); assert.equal(back.head('stop')[0], 'New name'); assert.deepEqual(faults(back, 'abc234'), []); }
});
test('a mistake in the text is named with its line', () => {
  const t = STARTS[1].full('abc234'), line = (x, re) => x.split('\n').findIndex(l => re.test(l)) + 1, bad = (from, to, re, id = 'abc234') => { const x = t.replace(from, to); assert.notEqual(x, t); const f = faults(new Doc('own', x), id); assert.ok(f.length, String(to)); assert.match(f[0][1], re); return [f[0][0], x]; };
  let [n, x] = bad('帽子|ぼうし|n|hat', '帽子|ぼうし|n|hat|more|more', /too many \|/); assert.equal(n, line(x, /more\|more/)); [n, x] = bad('== talk', '== tlak', /no part called “tlak”/); assert.equal(n, line(x, /== tlak/)); assert.equal(faults(new Doc('own', x), 'abc234').length, 1); [n] = bad('== lesson\n', '', /starts with a line/); assert.ok(n <= 3); bad('id | abc234', 'id | zzz999', /has to stay abc234/); bad(/== words\n/, '== words\n\n== words\n', /is here twice/); bad(/^@ own-.*\n/m, '', /needs a line starting with @/);
});
test('recordings and stamps travel in the same file, and a damaged tail never stops the lesson', () => {
  const t = STARTS[0].full('abc234'), voice = { credit: 'VOICEVOX:四国めたん', lines: [{ text: 'くし', who: 'n', with: 'n', kana: '', data: 'AAAA' }] }, stamps = { lesson: 'abc234', stamps: [{ earn: { id: 'own:abc234' } }], pictures: {} }, file = t.replace(/\n*$/, '\n') + tail(voice, stamps); assert.match(file, /^\/\/ Voices: VOICEVOX:四国めたん$/m);
  const r = readShared(file); assert.equal(r.text, t); assert.equal(r.voice.lines.length, 1); assert.equal(r.voice.credit, voice.credit); assert.equal(r.stamps.stamps.length, 1); assert.equal(readShared(t).voice, null); assert.equal(readShared(file.replaceAll('\n', '\r\n')).text, t);
  const broken = readShared(t + '\n== voice\n{"lines":[{\n'); assert.equal(broken.voice, null); assert.equal(broken.text.trim(), t.trim()); assert.equal(untail(t + '\n== voice\n{"lines":[1,null,{"text":"a"}]}\n').voice.lines.length, 0); assert.throws(() => readShared(t + '// x'.repeat(60000) + tail(voice)), /too big/);
});
test('a reading becomes beats and a melody the voice understands', () => {
  assert.deepEqual(beatsOf('きょうとー'), ['キョ', 'ウ', 'ト', 'オ']); assert.equal(melody([{ beats: ['ア', 'メ'], drop: 1 }, { beats: ['デ', 'ス'], drop: 1 }]), 'ア\'メ/デ\'ス'); assert.equal(melody([{ beats: ['ハ', 'シ'], drop: 0, pause: true }, { beats: ['ガ'], drop: 9 }]), 'ハ\'シ、ガ\''); assert.equal(melody([{ beats: [], drop: 1 }]), '');
});
test('only people partway through a lesson hear that it changed', () => {
  const notices = [{ ts: 100, what: 'off', id: 'N5-3', name: 'Food', items: ['a', 'b'] }, { ts: 110, what: 'changed', id: 'N5-1', name: 'Hello', items: [] }], x = (n, done, has, since = 0, now = 200) => notesFor(notices, { stations: [{ id: 'N5-1' }], has: i => has.includes(i), state: () => ({ n, done }), since, now }).map(n => n.what);
  assert.deepEqual(x(2, false, ['a']), ['off', 'changed']); assert.deepEqual(x(0, false, []), []); assert.deepEqual(x(5, true, ['a', 'b']), []); assert.deepEqual(x(2, false, ['a'], 105), ['changed']); assert.deepEqual(x(2, false, ['a'], 0, 9e12), []);
});
