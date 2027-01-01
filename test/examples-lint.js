// A strict read-through of content/examples-*.txt. The tests use it, and it can be run by itself while writing:
//   node test/examples-lint.js          every level
//   node test/examples-lint.js n3       one level, with the words that still have no example
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadContent, parseExamples, CONTENT } from '../server/content.js';
import { parseTokens, plain, hasKanji } from '../client/text.js';

const hira = s => s.replace(/[ァ-ヶ]/g, x => String.fromCharCode(x.charCodeAt(0) - 96));
const AMERICAN = /\b(colou?rs?(?<!colour)(?<!colours)|favorites?|centers?|theaters?|neighbors?|gray|mom|apologiz\w+|realiz\w+|recogniz\w+|organiz\w+|memoriz\w+|traveling|traveled|canceled|practicing(?= law)|apartment building|sidewalk|vacation|elevator|eraser|cell ?phone|gotten|fall semester|math)\b/i;
// The part of a word that stays put when it changes form.
function stems(w, pos) {
  if (w.endsWith('する')) return [w.slice(0, -2)]; if (w.endsWith('来る')) return [w.slice(0, -1)]; if (w.endsWith('くる')) return [w.slice(0, -2)];
  if (w === 'いい') return ['いい', 'よ']; if (w.endsWith('いい')) return [w, w.slice(0, -2) + 'よ'];
  if (['v1', 'v5', 'vk', 'adj-i'].includes(pos)) return [w.slice(0, -1)];
  return pos === 'exp' && /[うくぐすつぬぶむるい]$/.test(w) ? [w, w.slice(0, -1)] : [w];
}
// Counters change sound: 本 is ほん, ぼん or ぽん. So for those, only the written word is checked, and the same goes for words with letters in, like Tシャツ.
export function teaches(i, jp) {
  const g = /\{([^}]+)\}/.exec(jp)[1], t = parseTokens(g), surface = t.map(x => x.surface).join(''), kana = hira(t.map(x => x.kana).join(''));
  if (i.word === 'する') return /^(し|す|さ|せ)/.test(surface); if (i.word === '来る') return surface.startsWith('来') && /^[きくこ]/.test(kana);
  const inWord = stems(i.word, i.pos).some(s => surface.includes(s)), k = stems(i.kana, i.pos).map(hira);
  return inWord && (i.pos === 'ctr' || /[A-Za-z]/.test(i.word) || k.some(s => kana.includes(s)));
}
export function lint(content, files = readdirSync(CONTENT).filter(f => /^examples-/.test(f)).sort()) {
  const bad = [], seen = new Map(), notes = new Map(); for (const g of content.items) if (g.kind === 'grammar') for (const e of g.examples) seen.set(plain(e.jp), `grammar ${g.title}`);
  for (const f of files) for (const [id, e] of parseExamples(readFileSync(join(CONTENT, f), 'utf8'), f)) {
    const i = content.byId.get(id), at = `${f}:${e.line} ${id.slice(2)}`, say = m => bad.push(`${at}: ${m}`);
    if (!i) { say('is not a word in the course'); continue; } if (!f.startsWith(`examples-${i.level.toLowerCase()}`)) say(`belongs with ${i.level}`);
    if (e.examples.length > 3) say('has more than three examples');
    if (e.note) { if (notes.has(e.note)) say(`has the same note as ${notes.get(e.note)}`); notes.set(e.note, id); if (!/[.?!)]["']?$/.test(e.note)) say('the note should end like a sentence'); if (AMERICAN.test(e.note)) say(`American spelling in the note: ${AMERICAN.exec(e.note)[0]}`); if (e.note.length > 280) say('the note is too long'); }
    for (const { jp, en } of e.examples) {
      const p = plain(jp); if (seen.has(p)) say(`"${p}" is also used for ${seen.get(p)}`); seen.set(p, id.slice(2));
      if (!teaches(i, jp)) say(`{…} does not hold the word: ${jp}`);
      if (!/[。？！]」?$/.test(p)) say(`should end with 。, ？ or ！: ${p}`); if (!/[.?!…]['"”)]?$/.test(en)) say(`English should end like a sentence: ${en}`);
      if (AMERICAN.test(en)) say(`American spelling: ${AMERICAN.exec(en)[0]}`); if (/[^\x20-\x7E£é…]/.test(en)) say(`odd character in the English: ${en}`);
      if (/\S[、。？！「」]|[、。？！「」]\S/.test(jp.replace(/[。！？、] 」/g, '').replace(/[{}]/g, ''))) say(`needs spaces around punctuation: ${jp}`);
      for (const t of parseTokens(jp.replace(/[{}]/g, ''))) { if (!/^[ぁ-んァ-ヶーA-Za-z0-9０-９Ａ-Ｚａ-ｚ・、。？！「」〜…%％:：.]+$/.test(t.kana)) say(`odd token: ${t.surface}`); if (t.surface.length > 11) say(`needs more spaces: ${t.surface}`); for (const s of t.segs) if (s.r && !/^[ぁ-んァ-ヶー]+$/.test(s.r)) say(`reading should be kana: ${s.t}[${s.r}]`); }
      if (p.length > 45) say(`long for one example (${p.length}): ${p}`);
    }
  }
  return bad;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let c; try { c = loadContent('/nonexistent'); } catch (e) { console.error(e.message); process.exit(1); }
  const lv = process.argv[2]?.toLowerCase(), files = readdirSync(CONTENT).filter(f => new RegExp(`^examples-${lv || 'n'}`).test(f)).sort(), bad = lint(c, files);
  for (const b of bad) console.log(b);
  for (const l of lv ? [lv.toUpperCase()] : ['N5', 'N4', 'N3', 'N2', 'N1']) { const v = c.items.filter(i => i.kind === 'vocab' && i.level === l), none = v.filter(i => !i.examples); console.log(`${l}: ${v.length - none.length} of ${v.length} words, ${v.reduce((n, i) => n + (i.examples?.length || 0), 0)} sentences, ${v.filter(i => i.note).length} notes`); if (lv && none.length) console.log('Still to write: ' + none.map(i => `${i.word}|${i.kana}`).join(' ')); }
  process.exitCode = bad.length ? 1 : 0;
}
