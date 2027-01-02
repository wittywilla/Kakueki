// Every line the food activities can say out loud, in the voice that says it. Nothing here records anything.
// `node scripts/food-lines.js` prints the ones the recording list doesn't have yet, as: key, who, text, read, kana.
import { pathToFileURL } from 'node:url';
import { ROLE } from '../client/cast.js';
import { LESSONS } from '../client/food-phrases.js';
import { DINNERS } from '../client/food-dinners.js';
import { CHECKS } from '../client/food-checks.js';
import { LABELS } from '../client/food-labels.js';
import { STORIES, VOICE } from '../client/food-stories.js';
/** Calls mark(text with readings, voice) for each line. */
export function foodLines(mark) {
  const by = who => (Object.hasOwn(VOICE, who || '') ? VOICE[who] : ROLE[who]), opts = (list = []) => { for (const o of list) { if (o.say) mark(o.say[0], by('ミケ')); steps(o.then); } };
  const steps = (list = []) => { for (const s of list) { if (s.say) mark(s.say[0], by(s.who)); if (s.hear) mark(s.hear.say[0], by(s.hear.who)); opts(s.opts); } };
  for (const l of Object.values(LESSONS)) for (const part of ['mine', 'theirs', 'back']) for (const x of l[part]) mark(x.say[0], by(x.who));
  for (const d of DINNERS) { for (const g of d.guests) mark(g.says[0], by(g.name)); for (const x of d.dishes) if (x.ask) mark(x.ask.say[0], by(d.cook)); }
  for (const c of CHECKS) if (c.hear) mark(c.hear.say[0], by(c.hear.who)); for (const l of LABELS) opts(l.then.opts); for (const s of STORIES) steps(s.steps);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { voiceLines } = await import('./voice-lines.js'), { loadContent } = await import('../server/content.js'), { voiceKey } = await import('../server/recordings.js'), { parseTokens, plain } = await import('../client/text.js');
  const have = await voiceLines(loadContent('/nonexistent')), out = new Map();
  foodLines((src, who = 'n') => { const text = plain(src), k = voiceKey(text, who); if (/[ぁ-ヶ一-龠]/.test(text) && !have.has(k)) out.set(k, [k, who, text, parseTokens(src).filter(t => !t.punct).map(t => t.kana).join(''), '']); });
  console.log([['key', 'who', 'text', 'read', 'kana'], ...out.values()].map(r => r.join('\t')).join('\n'));
}
