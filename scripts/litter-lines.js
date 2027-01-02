// Every line the town notices and the trash stories say out loud, for voice-lines.js.
import { PSAS, STORIES, VOICES } from '../client/psa-sets.js'; import { momentLines, momentAnswers } from '../client/litter-moments.js'; import { ROLE } from '../client/cast.js';
const voiceOf = who => VOICES[who] || ROLE[who];
export function litterLines({ marked }) {
  for (const [who, src] of momentLines()) marked(src, voiceOf(who)); for (const [src] of momentAnswers()) marked(src);
  for (const x of PSAS) for (const v of Object.values(x.levels)) for (const [who, src] of v.lines) marked(src, voiceOf(who));
  for (const q of STORIES) for (const n of Object.values(q.story.nodes)) for (const [who, src] of [...Object.values(n.lines).flat(), ...Object.values(n.mend?.reply || {}).flat(), ...(n.mend?.then ? [n.mend.then.line] : [])]) marked(src, voiceOf(who));
  for (const q of STORIES) for (const n of Object.values(q.story.nodes)) for (const o of (n.mend?.options || []).filter(o => o.ok)) for (const x of [o.say, o.full]) if (x) marked(x[0]);
}
