// Every line people say in "How are you, really?", and who says it.
import { TALES } from '../client/heart-tales.js';
export function heartLines(line) { for (const by of Object.values(TALES)) for (const steps of Object.values(by)) for (const [what, ...a] of steps) { if (what === 'say') line(a[1], a[0]); else if (what === 'ask') for (const o of a[1]) if (o.tone !== 'oops' && !o.ja.startsWith('（')) line(o.ja); } }
