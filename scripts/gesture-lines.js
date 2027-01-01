// Every line the symbol and gesture lessons say aloud: what people say, the words that go with a gesture, the counting, and each tapped word the course doesn't teach.
//   node scripts/gesture-lines.js > new-lines.tsv      the ones that aren't recorded with the course yet
import { parseTokens, plain, hasJapanese } from '../client/text.js';
import { ROLE } from '../client/cast.js';
import { FACTS, SIGNING } from '../client/gestures-facts.js';
import { SIGN_LESSONS } from '../client/gestures-signs.js';
import { HAND_LESSONS } from '../client/gestures-hands.js';
import { OK, FORMS, PEOPLE } from '../client/gestures-ok.js';
import { TELL, COUNT, ANSWER } from '../client/gestures-talk.js';
import { gestureHelp } from '../client/gestures-words.js';
const kana = src => parseTokens(src).filter(t => !t.punct).map(t => t.kana).join('');
export function gestureLines(put) {
  const line = (src, who) => put(plain(src), { src, read: kana(src), who: (who && ROLE[plain(who.ja)]) || 'n' });
  for (const x of [...Object.values(HAND_LESSONS).flat(), ...OK, ...TELL, ...ANSWER, ...Object.values(COUNT).flatMap(c => c.ask)]) if (x.line) line(x.line[0], x.who);
  for (const x of ANSWER) line(x.say[0]);
  // The speaking practice reads in the teacher's voice, whoever said the line first.
  for (const c of Object.values(HAND_LESSONS).flat()) if (c.aloud) line(c.line[0]);
  for (const c of Object.values(COUNT)) { for (const [w] of c.words) line(w); line(c.aloud[0]); for (const x of c.ask) line(x.options.find(o => o.ok).say[0]); }
  for (const f of Object.values(FORMS)) { const who = PEOPLE[f.who]; for (const [l] of f.lines) line(l, who); line(f.thanks[0], who); }
  const walk = x => { if (typeof x === 'string') { if (hasJapanese(x)) for (const t of parseTokens(x)) if (!t.punct && hasJapanese(t.surface) && gestureHelp(t)) put(t.surface, { src: t.surface, read: t.kana, who: 'n' }); } else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (!['en', 'src', 'id', 'kind'].includes(k)) walk(v); };
  walk([FACTS, SIGNING, SIGN_LESSONS, HAND_LESSONS, OK, FORMS, TELL, COUNT, ANSWER]);
}
if (import.meta.url === `file://${encodeURI(process.argv[1])}`) {
  const { voiceLines } = await import('./voice-lines.js'), { loadContent } = await import('../server/content.js'), { voiceKey } = await import('../server/recordings.js');
  const have = await voiceLines(loadContent('/nonexistent')), out = new Map(); gestureLines((text, { read, who }) => { const k = voiceKey(text, who); if (!have.has(k) && !out.has(k)) out.set(k, [k, who, text, read, '']); });
  console.log(['key\twho\ttext\tread\tkana', ...[...out.values()].map(r => r.join('\t'))].join('\n'));
}
