// Every line the vending machine games can say out loud, with who says it. Used by scripts/voice-lines.js.
import { EXACT, ORDERS, CANS } from '../client/vending-rounds.js';
import { HELP, TICKETS, LUCKY } from '../client/vending-talks.js';
import { WHICH } from '../client/vending-quiz.js';
import { PAY } from '../client/vending-pay.js';
import { DRINKS } from '../client/vending-goods.js';
import { ROLE } from '../client/cast.js';
import { plain } from '../client/text.js';
export function vendingLines(marked) {
  const by = who => ROLE[plain(who.ja)], all = x => Object.values(x).flat();
  for (const d of Object.values(DRINKS)) marked(d.name[0]);
  for (const x of [...all(EXACT), ...all(WHICH)]) marked(x.say[0]);
  for (const x of all(CANS)) for (const c of x.clues) marked(c[0]);
  for (const x of Object.values(ORDERS)) for (const o of x.list) { marked(o.say[0], by(o.who)); marked(o.thanks[0], by(o.who)); }
  for (const x of Object.values(LUCKY)) marked(x.lucky[0]);
  for (const x of all(PAY)) if (x.type === 'what') for (const o of x.opts) if (o.ok && /か 。$/.test(o.t[0])) marked(o.t[0]); // the one thing you say aloud
  // What you say back is read out once it's right. Wrong answers are only ever read, so they aren't recorded.
  for (const u of [...Object.values(HELP).flatMap(x => x.turns), ...Object.values(TICKETS).flatMap(x => x.ask), ...Object.values(LUCKY).flatMap(x => x.turns)]) { marked(u.say[0], by(u.who)); for (const o of u.opts || []) if (o.ok) marked(o.t[0]); }
}
