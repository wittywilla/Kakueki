// What a report is, in one place for the app, the server and the relay, so they can't disagree. It touches no page and imports nothing. server/REPORTING.md describes it.
export const V = 1, MOST = { text: 2000, value: 120, screen: 600, error: 300, errors: 12, quotes: 8, quote: 80, picture: 400000, day: 30, waiting: 40 };

// [id, what people see, what it's for, [follow-ups]]. `tech` kinds are about the app working, so an owner can let them go on by themselves.
export const KINDS = [
  ['wrong', 'The Japanese or an answer is wrong', 'Accuracy', [['mine', 'My answer should be right'], ['marked', 'The answer marked right is wrong'], ['two', 'More than one answer fits'], ['japanese', 'The Japanese is wrong or unnatural'], ['reading', 'A reading is wrong']]],
  ['confusing', 'This is confusing', 'Clarity', [['todo', 'I can\'t tell what to do'], ['why', 'The explanation doesn\'t help'], ['hard', 'It\'s too hard for this level']]],
  ['broken', 'Something\'s broken', 'Glitch', [['stuck', 'I\'m stuck and can\'t go on'], ['nothing', 'A button does nothing'], ['odd', 'It looks wrong on my screen'], ['lost', 'My progress wasn\'t saved'], ['slow', 'It\'s slow']]],
  ['sound', 'Sound or voice', 'Sound', [['none', 'There\'s no sound'], ['said', 'It\'s said wrong'], ['other', 'The voice says something else'], ['level', 'Too loud or too quiet']]],
  ['picture', 'A picture looks wrong', 'Picture', [['match', 'It doesn\'t match the words'], ['cut', 'Part of it is missing'], ['life', 'It isn\'t like real life']]],
  ['access', 'Hard to read or use', 'Accessibility', [['see', 'Too small or too faint'], ['reader', 'My screen reader misses it'], ['keys', 'It doesn\'t work with a keyboard'], ['moves', 'Too much movement'], ['time', 'There isn\'t enough time']]],
  ['english', 'The English is wrong', 'English', [['means', 'The translation is wrong'], ['odd', 'It sounds unnatural'], ['typo', 'A spelling mistake']]],
  ['offensive', 'Offensive or disrespectful', 'Respect', []],
  ['idea', 'I have an idea', 'Idea', []],
  ['other', 'Something else', 'Other', []],
];
const TECH = new Set(['broken', 'sound', 'picture', 'access']), OLD = { problem: 'broken', lesson: 'wrong' };
export const kindOf = id => KINDS.find(k => k[0] === (OLD[id] || id)) || KINDS.at(-1), isTech = id => TECH.has(kindOf(id)[0]), detailOf = (kind, d) => kindOf(kind)[3].find(x => x[0] === d) || null;

// Only these facts are ever kept, and each has a name people can read.
export const PLACE = { area: 'Area', title: 'Name', level: 'Level', stop: 'Stop', id: 'Id', item: 'Word or item', type: 'Kind of question', step: 'Number', of: 'Out of', scene: 'Scene', seed: 'Draw', page: 'Page', card: 'Open card', score: 'Score', given: 'Your answer', want: 'Answer marked right', screen: 'Words on screen' };
export const TECHS = { version: 'Kakueki', edition: 'Edition', system: 'System', browser: 'Browser', screen: 'Screen', theme: 'Theme', language: 'Language', motion: 'Movement', text: 'Text size', sound: 'Sound', help: 'Reading help', online: 'Internet', server: 'Server', errors: 'Recent errors' };
export const AREAS = { map: 'Map', lesson: 'Lesson', game: 'Game', 'stop-game': 'Game at a stop', stop: 'Stop', test: 'Test', 'script-test': 'Kana test', placement: 'Placement quiz', story: 'Story', quest: 'Side quest', manga: 'Manga', anime: 'Anime', talk: 'Conversation', radio: 'Radio', news: 'News', writing: 'Writing', express: 'Express', words: 'Words', library: 'Read', games: 'Games', tests: 'Tests', progress: 'Progress', settings: 'Settings', owner: 'Server pages', card: 'IC card', tour: 'Tutorial', welcome: 'Welcome', parents: 'Parental controls', server: 'Connecting to a server', reports: 'Your reports', start: 'Signing in' };
export const areaName = a => AREAS[a] || (a ? String(a).replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()) : 'Kakueki');

// ---- text that came from someone else ----
// Characters that can't be seen, or that turn text around, are taken out. They're only ever useful for hiding something.
export const tidy = (t, most, lines = false) => String(t ?? '').replace(/\r\n?/g, '\n').replace(lines ? /[^\P{C}\n]/gu : /\p{C}|[\u2028\u2029]/gu, lines ? '' : ' ').trim().slice(0, most).replace(/[\ud800-\udbff]$/, '');
// Takes out what could say who or where someone is: addresses, folders, sign-ins, and any names given. For text the app wrote, such as an error.
export function hide(text, names = []) {
  let t = String(text ?? '');
  for (const n of names) if (n && String(n).trim().length > 1) t = t.replace(new RegExp(String(n).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'), '[hidden]');
  return t.replace(/[\p{L}\d._%+-]+@[\p{L}\d-]+(\.[\p{L}\d-]+)+/gu, '[email]').replace(/\b(?:https?|wss?|file|blob|capacitor|kakueki-app):\/*[^\s/"')]+/gi, '[address]').replace(/\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, '[address]').replace(/(^|[^\w:])(?:[\da-f]{1,4}:){3,7}[\da-f]{0,4}(?![\w:])/gi, '$1[address]').replace(/\b[\w-]+(?:\.[\w-]+)*\.(?:local|lan|home|internal|ts\.net)\b(?::\d+)?/gi, '[address]')
    .replace(/((?:\/Users|\/home|[A-Z]:\\Users)[\\/])[^\\/\s:"']+/gi, '$1[name]').replace(/\b[\da-f]{24,}\b/gi, '[secret]').replace(/\b(?:gh[a-z]_|github_pat_|sk-|eyJ)[\w.-]{16,}/g, '[secret]').replace(/\b(token|password|key|secret|cookie|code)(["']?\s*[:=]\s*["']?)[^\s"',;&]+/gi, '$1$2[secret]');
}

// Only the shape described here gets through, whatever was sent.
const ID = /^[A-Za-z0-9_-]{8,64}$/;
export function clean(r, { picture = false } = {}) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null; const kind = kindOf(String(r.kind))[0], pickFrom = (keys, from) => { const out = {}; if (from && typeof from === 'object') for (const k of Object.keys(keys)) { if (!Object.hasOwn(from, k) || from[k] === null || from[k] === '') continue;
    const v = k === 'errors' ? (Array.isArray(from[k]) ? from[k] : []).slice(-MOST.errors).map(x => tidy(hide(x), MOST.error)).filter(Boolean) : ['string', 'number', 'boolean'].includes(typeof from[k]) ? tidy(from[k], k === 'screen' && keys === PLACE ? MOST.screen : MOST.value, k === 'screen' && keys === PLACE) : ''; if (v.length) out[k] = v; } return out; };
  const pic = picture && typeof r.picture === 'string' && r.picture.length <= MOST.picture && /^data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(r.picture) ? r.picture : null;
  return { v: V, id: typeof r.id === 'string' && ID.test(r.id) ? r.id : null, made: Number.isFinite(r.made) ? r.made : null, kind, detail: detailOf(kind, r.detail)?.[0] || null, text: tidy(r.text, MOST.text, true), quotes: (Array.isArray(r.quotes) ? r.quotes : []).filter(x => typeof x === 'string').slice(0, MOST.quotes).map(x => tidy(x, MOST.quote)).filter(Boolean), place: pickFrom(PLACE, r.place), tech: pickFrom(TECHS, r.tech), ...(picture && { picture: pic }) };
}
// Something has to be said. One tap is enough for anything that has an exact place, but an idea without words says nothing.
export const needsWords = r => !r.text && ['idea', 'other'].includes(r.kind);

// ---- the language rules ----
// Widths, capitals and stretched letters don't matter, and each character remembers where it was, so the right words can be pointed at.
function level(text) { let s = ''; const at = []; let i = 0; for (const c of String(text)) { const n = c.normalize('NFKC').toLowerCase(); for (const x of n) { s += x; for (let k = 0; k < x.length; k++) at.push(i); } i += c.length; } at.push(i); return { s: s.replace(/[’‘]/g, '\''), at }; }
const LEET = { 1: 'i', '!': 'i', 3: 'e', 0: 'o', '@': 'a', $: 's', 5: 's', 4: 'a', 7: 't' }, unleet = w => w.replace(/[!13045@$7]/g, c => LEET[c]), squeeze = w => w.replace(/(.)\1+/g, '$1');
const ENDS = ['', 's', 'ed', 'er', 'ers', 'ing'], ends = why => (why === 'swear' ? ENDS : ENDS.slice(0, 2)), made = new WeakMap(); // only swearing takes endings: "spiced" is about food
function ready(words) {
  if (made.has(words)) return made.get(words); const en = new Map(), stars = [], ja = [];
  for (const [why, list] of Object.entries(words.en)) for (const w of list) { for (const e of ends(why)) if (!en.has(w + e)) en.set(w + e, why); stars.push([w, why]); }
  // In every pattern, group 1 is the word itself and always comes last. Older iPhones can't look behind, and other languages can't look ahead either, so the list only says what a word may not touch.
  const beside = s => (s || '').replace(/[a-z]+/g, k => words.sets[k]).replace(/ /g, '');
  for (const [why, list] of Object.entries(words.ja)) for (const [w, before, after] of list) ja.push([new RegExp(`${before ? `(?:^|[^${beside(before)}])` : ''}(${w})${after ? `(?![${beside(after)}])` : ''}`, 'gu'), why, w]);
  for (const [why, list] of Object.entries(words.jaAlone)) ja.push([new RegExp(`(?:^|[\\n。!?])\\s*((?:${list.join('|')})[ーっッ]*)(?=[\\s。!]*(?:$|[\\n。!?]))`, 'gu'), why]);
  for (const [why, list] of Object.entries(words.enPhrases)) for (const parts of list) ja.push([new RegExp(`(?:^|[^a-z'])(${parts.map(p => `(?:${p.join('|')})`).join(' +')})(?![a-z'])`, 'gu'), why]);
  const long = new Map([...en].filter(([w]) => w.length > 3).map(([w, why]) => [squeeze(w), [w, why]])), out = { en, stars, long, ja }; made.set(words, out); return out;
}
const DIGITS = t => t.replace(/\D/g, '').length, PRIVATE = [
  ['email', /([\p{L}\d._%+-]{1,64} ?(?:@|\(at\)|\[at\]) ?[\p{L}\d-]+(?:\.[\p{L}\d-]+)+)/gu, () => true],
  ['phone', /(?:^|[^\d.,¥$€\-/:])((?:\+\d{1,3}[\s.-]?)?\(?\d{2,5}\)?[\s.-]\d{1,4}[\s.-]\d{3,4})(?![\d,:/-])/gu, t => { const n = DIGITS(t); return n >= 9 && n <= 15 && (/^(?:\+|\(?0)/.test(t) || /^\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}$/.test(t)); }],
  ['phone', /(?:^|[^\d.,¥$€\-/:])(\+\d{9,14}|0[5789]0\d{8})(?!\d)/gu, () => true],
  ['address', /(〒\s?\d{3}-?\d{4})/gu, () => true],
  ['address', /([一-龠ヶァ-ヴー]{1,6}[都道府県][一-龠ぁ-ヿヶ]{1,8}[市区町村郡][一-龠ぁ-ヿヶ]{0,10}\d+(?:丁目|番地?|-)\d*(?:番地?|号|-\d+)*)/gu, () => true, /[都道府県][^]*[市区町村郡][^]*\d/],
  ['address', /(\b\d{1,5} (?:[nsew]\.? )?[a-z]+(?: [a-z]+)? (?:street|avenue|ave|road|rd|lane|boulevard|blvd|drive)\b)(?=[\s,.]*(?:$|\n|[a-z]+,? [a-z]{2}\b|apt|unit|#|\d{5}|[a-z]{1,2}\d))/gu, () => true],
  ['address', /(?:^|[^\d.])((?:\d{1,3}\.){3}\d{1,3})(?![\d.])/g, t => t.split('.').every(x => +x < 256)],
];
export const WHY = { swear: 'sounds like swearing', slur: 'is a slur', sexual: 'is sexual', threat: 'sounds like a threat', email: 'looks like an email address', phone: 'looks like a phone number', address: 'looks like an address' }, isPrivate = why => ['email', 'phone', 'address'].includes(why);
// What in a text goes against the rules: [{ why, text, from, to }], in order. `words` is kind-words.json. Nothing on screen, and nothing marked as a quote, counts: it's what the report is about.
export function check(text, words, { quotes = [], screen = '' } = {}) {
  const { s, at } = level(text), W = ready(words), found = [], put = (why, a, b) => { while (a < b && /\s/.test(s[a])) a++; while (b > a && /\s/.test(s[b - 1])) b--; if (b > a && !found.some(f => a < f.b && b > f.a)) found.push({ why, a, b }); };
  for (const [why, re, ok, needs] of PRIVATE) if (!needs || needs.test(s)) for (const m of s.matchAll(re)) { const end = m.index + m[0].length; if (ok(m[1])) put(why, end - m[1].length, end); }
  for (const [re, why, w] of W.ja) if (!w || s.includes(w)) for (const m of s.matchAll(re)) { const end = m.index + m[0].length; put(why, end - m[1].length, end); }
  for (const m of s.matchAll(/[a-z@$*!0-9]*[a-z@$*][a-z@$*!0-9]*/g)) {
    const raw = m[0].replace(/!+$/, ''), w = unleet(raw); if (raw.length < 3) continue;
    const star = raw.includes('*') && /^[a-z][a-z*]*[a-z]$/.test(raw) && W.stars.find(([x]) => x.length === raw.length && x.length > 3 && [...raw].every((c, i) => c === '*' || c === x[i]) && raw.replace(/\*/g, '').length > 1);
    const hit = W.en.get(w) || star?.[1] || (/(.)\1\1/.test(w) && W.long.get(squeeze(w))?.[1]) || (/(.)\1\1/.test(w) && ENDS.map(e => w.endsWith(e) && W.long.get(squeeze(w.slice(0, w.length - e.length || undefined)))?.[1]).find(Boolean)); if (hit && !(w === 'jap' && s[m.index + 3] === '.')) put(hit, m.index, m.index + raw.length);
  }
  const fine = [...quotes, screen].map(x => level(x).s).filter(Boolean);
  return found.sort((x, y) => x.a - y.a).map(f => ({ why: f.why, text: String(text).slice(at[f.a], at[f.b]), from: at[f.a], to: at[f.b] })).filter(f => { const t = level(f.text).s; return !(isPrivate(f.why) ? fine.at(-1)?.includes(t) && screen : fine.some(q => q.includes(t))); });
}
// For anywhere public: what the rules would stop is covered, quote or not.
export function cover(text, words) { let out = '', from = 0; for (const f of check(text, words)) { out += text.slice(from, f.from) + (isPrivate(f.why) ? `[${f.why}]` : [...f.text][0] + '●●●'); from = f.to; } return out + text.slice(from); }

// ---- the same thing, reported twice ----
export const groupKey = r => { const p = r.place || {}, spot = p.id || p.item ? [p.id, p.item] : [p.title || p.page, p.type]; return [r.kind, p.area, p.level, ...spot, p.card].map(x => tidy(x, 60).toLowerCase().replace(/\|/g, '/')).join('|').replace(/\|+$/, ''); };
const ASKS = new Set(['lesson', 'game', 'stop-game', 'test', 'script-test', 'placement', 'express']);
// [N5 · Food · question 12]
export function spotName(r) { const p = r.place || {}, a = areaName(p.area), name = p.title && p.title.toLowerCase() !== a.toLowerCase() ? p.title : ''; return [p.level === 'KANA' ? 'Kana' : p.level, name || p.stop || a, p.step ? `${ASKS.has(p.area) ? 'question' : 'part'} ${p.step}` : p.scene, p.card].filter(Boolean).join(' · '); }
export const sayKind = r => detailOf(r.kind, r.detail)?.[1] || ({ wrong: 'Something is wrong here', offensive: 'This is offensive or disrespectful', idea: 'An idea', other: 'A report' })[r.kind] || kindOf(r.kind)[1];
// In a title, @ can't call anyone and # can't point at another issue.
const flat = t => tidy(t, 200).replace(/@/g, '＠').replace(/#(?=\d)/g, '＃').replace(/[<>`]/g, '');
export const titleOf = r => `[${flat(spotName(r))}] ${flat(r.detail === 'mine' ? 'Another answer should be right' : sayKind(r).replace(/^I'm stuck/, 'Stuck').replace(/^I can't/, 'Can\'t').replace(/ my (?=screen)/, ' the '))}`.slice(0, 180);
export const LABELS = Object.fromEntries(KINDS.map(k => [k[0], 'report: ' + k[2].toLowerCase()])), AREA_LABEL = { lesson: 'lessons', placement: 'lessons', stop: 'lessons', words: 'lessons', writing: 'lessons', game: 'games', games: 'games', 'stop-game': 'games', express: 'games', quest: 'games', test: 'tests', tests: 'tests', 'script-test': 'tests', story: 'stories', manga: 'stories', anime: 'stories', talk: 'stories', radio: 'stories', news: 'stories', library: 'stories' };
export const labelsOf = r => ['from the app', LABELS[r.kind], 'area: ' + (AREA_LABEL[r.place?.area] || 'app')];
export const ALL_LABELS = ['from the app', ...Object.values(LABELS), ...new Set(['area: app', ...Object.values(AREA_LABEL).map(x => 'area: ' + x)])];

// ---- on GitHub ----
// Everything that came from a person or a page goes inside a code block, where nothing is a link, a picture, a mention or a command. The fence is always longer than any inside it.
export function block(text, width = 92) {
  const lines = String(text).split('\n').flatMap(l => { const out = []; while ([...l].length > width) { const c = [...l]; let n = c.slice(0, width).lastIndexOf(' '); if (n < width / 2) n = width; out.push(c.slice(0, n).join('')); l = c.slice(n).join('').trimStart(); } return [...out, l]; }).join('\n');
  const fence = '`'.repeat(Math.max(3, ...[...lines.matchAll(/`+/g)].map(m => m[0].length + 1))); return `${fence}text\n${lines}\n${fence}`;
}
const facts = (o, names) => Object.entries(names).filter(([k]) => o[k]?.length && !['screen', 'errors'].includes(k) || (k === 'screen' && names === TECHS && o[k])).map(([k, n]) => `${n}: ${k === 'area' ? areaName(o[k]) : o[k]}`).join('\n');
// parts: what to leave out when there isn't room. The text a person wrote always stays.
export function markdown(r, { words, count = 1, without = [], note = '' } = {}) {
  const c = t => (words ? cover(t, words) : t), p = r.place, t = r.tech, has = k => !without.includes(k);
  return [`**${sayKind(r)}** in ${flat(areaName(p.area))}`, count > 1 && `Reported ${count} times.`, r.text ? block(c(r.text)) : '_No message was written._', `### Where\n${block(c(facts(p, PLACE)))}`, has('screen') && p.screen && `### Words on screen\n${block(c(p.screen))}`, has('tech') && Object.keys(t).length > 0 && `### Device\n${block(c(facts(t, TECHS)))}`, has('errors') && t.errors?.length > 0 && `### Recent errors\n${block(c(t.errors.join('\n')))}`, note, '_Sent from Kakueki. Names and addresses are left out._'].filter(Boolean).join('\n\n');
}
export const REPO = 'https://github.com/wittywilla/Kakueki', LINK = 6000; // signed out, GitHub answers with an error from about 6,500
// A GitHub page with everything filled in. If it's too long, details go first, and then the rest is copied for pasting: { url, paste }.
export function issueLink(r, words, more = {}) {
  const make = body => `${REPO}/issues/new?title=${encodeURIComponent(titleOf(r))}&body=${encodeURIComponent(body)}`, full = markdown(r, { words, ...more });
  for (const without of [[], ['screen'], ['screen', 'errors'], ['screen', 'errors', 'tech']]) { const url = make(markdown(r, { words, ...more, without, note: without.length ? '_Some details were left out to fit. Paste here to add them._' : more.note })); if (url.length <= LINK) return { url, full, paste: without.length > 0 }; }
  return { url: make('Press paste here. Your report was too long for the address, so Kakueki copied it for you.'), full, paste: true };
}
