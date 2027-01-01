// Every line the town notices and the trash stories say out loud, for voice-lines.js.
import { PSAS } from '../client/psa-list.js'; import { LITTER } from '../client/litter-bag.js'; import { ROLE } from '../client/cast.js';
export function litterLines({ marked }) {
  for (const x of PSAS) for (const v of Object.values(x.levels)) for (const [who, src] of v.lines) marked(src, who === 'モバイルバッテリー' ? 'P' : ROLE[who]);
  for (const q of LITTER) for (const n of Object.values(q.story.nodes)) for (const [who, src] of [...Object.values(n.lines).flat(), ...Object.values(n.mend?.reply || {}).flat(), ...(n.mend?.then ? [n.mend.then.line] : [])]) marked(src, ROLE[who]);
  for (const q of LITTER) for (const n of Object.values(q.story.nodes)) for (const o of (n.mend?.options || []).filter(o => o.ok)) for (const x of [o.say, o.full]) if (x) marked(x[0]);
}
