// Whoever gets the recordings has to be told whose they are and on what terms: in the app, on the server page, and wherever the file is described.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import './lesson-kit.js';
import { CAST, CREDITS } from '../client/cast.js'; import { ENGINE, LINE, TERMS, missing, namesOf } from '../client/voice-terms.js'; import { plain } from '../client/text.js'; import { DOCS, fill } from '../scripts/people-docs.js';
const { voiceCredits, voiceTermsNote } = await import('../client/voice-credits.js'), { voiceBox } = await import('../client/getvoice.js');
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), kids = x => (x?.kids || x?.children || []).flat?.(9) ?? [...(x.children || [])], text = x => (typeof x === 'string' ? x : x?.nodeType === 3 ? x.textContent : kids(x).map(text).join('')), all = x => [x, ...kids(x).filter(k => k && typeof k === 'object').flatMap(all)], href = x => x.href ?? x.attrs?.href ?? x.getAttribute?.('href');
test('every voice in CAST has a link to its terms, and the day somebody read them', () => assert.deepEqual(missing(), []));
test('the check notices a voice with no terms, no link, no date or no Japanese', () => {
  const bad = (change, cast = CAST) => missing(cast, TERMS.map(t => (t.of === 'W' ? { ...t, ...change } : t))).join();
  assert.match(missing({ ...CAST, x: [999, '新しい声'] }).join(), /x \(新しい声\) has no terms/); assert.match(bad({ of: '' }), /W \(WhiteCUL\) has no terms/);
  assert.match(bad({ pages: [] }), /no link/); assert.match(bad({ pages: ['http://example.com/'] }), /no link/); for (const read of [undefined, '', 'January 1, 2027', '2027-02-31']) assert.match(bad({ read }), /no date/, String(read)); assert.match(bad({ says: ['English only'] }), /both languages/); assert.match(bad({ of: 'WT' }), /T .*more than one/);
});
test('every kanji in the Japanese has a reading', () => { for (const [, ja] of [LINE, ENGINE.says, ...TERMS.map(t => t.says)]) assert.doesNotMatch(ja.replace(/[\u4e00-\u9fff々]+\[[ぁ-ゖー]+\]/g, ''), /[\u4e00-\u9fff]/, ja); });
test('the docs, the credits and the release notes have the same terms, with a page and a date for every voice', () => {
  for (const [f, tables] of Object.entries(DOCS)) assert.equal(read(f), fill(read(f), tables), `${f} is out of date. Run: node scripts/people-docs.js`);
  for (const f of ['CREDITS.md', 'docs/VOICES.md', 'docs/RELEASE-NOTES.md', 'LICENSE-VOICES.md']) { const s = read(f); assert.ok(s.includes(LINE[0]) && s.includes(plain(LINE[1])), f); for (const t of TERMS) { for (const n of namesOf(t)) assert.ok(s.includes('VOICEVOX:' + n), `${f} ${n}`); for (const p of t.pages) assert.ok(s.includes(`](${p})`), `${f} ${p}`); } }
});
test('the recordings are never called CC BY-SA', () => {
  const files = ['README.md', 'CREDITS.md', 'LICENSE-VOICES.md', ...readdirSync(new URL('../docs/', import.meta.url)).filter(f => f.endsWith('.md')).map(f => 'docs/' + f), 'client/voice-terms.js', 'client/voice-credits.js', 'client/getvoice.js'];
  for (const f of files) for (const s of read(f).split(/\n|(?<=[.!?]\*{0,2}) /)) if (/CC BY-SA/.test(s) && /recorded (clip|voice)|recordings? of the voice|VOICEVOX|voice file/i.test(s)) assert.match(s, /\b(aren't|isn't|not|never)\b/, `${f}: ${s.slice(0, 160)}`);
});
test('Get the voice says whose the recordings are, shows the credits, and links to a page inside the app', () => {
  for (const box of [voiceBox(), voiceTermsNote()]) { const s = text(box); assert.ok(s.includes(LINE[0]), s); for (const c of CREDITS.split(', ')) assert.ok(s.includes(c), c); assert.ok(all(box).some(x => href(x) === '#/credits/voices')); }
  assert.match(read('client/app.js'), /b === 'voices' \? voiceCredits/); assert.match(read('client/app.js'), /voiceTermsNote\(/); assert.match(read('client/server-voice.js'), /voiceBox\(\)/); assert.match(read('client/getvoice.js'), /return h\('div\.getvoice', box, voiceTermsNote\(\)\)/);
  for (const f of ['voice-terms.js', 'voice-credits.js']) assert.ok(read('client/sw.js').includes(`'/${f}'`), f + ' has to work offline');
});
test('the page has every voice, its summary in both languages, its links and its date', () => {
  const page = document.createElement('div'); voiceCredits(page); const s = text(page), at = all(page).map(href);
  for (const t of [ENGINE, ...TERMS]) { assert.ok(s.includes(t.says[0]), t.by); for (const p of t.pages || [t.page]) assert.ok(at.includes(p), p); } for (const t of TERMS) for (const n of namesOf(t)) assert.ok(s.includes('VOICEVOX:' + n), n); assert.ok(s.includes('January 1, 2027'));
});
