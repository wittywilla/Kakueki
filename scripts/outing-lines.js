// Every line the karaoke place and the drugstore can say, and who says it.
import { TALES } from '../client/karaoke-tales.js';
import { DRUG_TALES } from '../client/drug-tales.js';
import { REQUESTS } from '../client/karaoke-requests.js';
import { SINGABLE } from '../client/karaoke-songs.js';
import { gaps } from '../client/karaoke-tune.js';
import { TROUBLES, LOOKS } from '../client/drug-guide-data.js';
import { looks } from '../client/drug-looks.js';
import { LISTS, GOODS, aisleOf } from '../client/drug-goods.js';
import { askStaff, atTill } from '../client/drug-shelf-talk.js';
export function outingLines(line) {
  const walk = steps => { for (const [what, ...a] of steps) { if (what === 'say') line(a[1], a[0]); else if (what === 'ask') for (const o of a[1]) { if (o.tone !== 'oops') line(o.ja); if (o.reply) line(o.reply[1], o.reply[0]); } else if (what === 'if') walk(a[1]); else if (what === 'number') line(`${a[0].answer.toLocaleString('en')}円[えん]`); } };
  for (const by of [...Object.values(TALES), ...Object.values(DRUG_TALES)]) for (const s of Object.values(by)) walk(s);
  for (const [lv, l] of Object.entries(LISTS)) { for (const x of l) walk(askStaff(lv, x, aisleOf(x.id))); walk(atTill(lv)); }
  for (const t of ['現金[げんきん]で お願[ねが]いします 。', 'ICカードで お願[ねが]いします 。']) line(t); line('ちょうど お預[あず]かりします 。 ありがとう ございました 。', '店員');
  for (const l of Object.values(REQUESTS)) for (const x of l) line(x.ja, x.who);
  for (const x of SINGABLE) for (let i = 0; i < 2; i++) line(gaps(x)[i].word);
  for (const x of TROUBLES) line(x.say[0]); for (const lv of Object.keys(LOOKS)) for (const ja of [false, true]) for (const q of looks(lv, ja)) line(q.opts.find(o => o.tone === 'good').ja);
}
