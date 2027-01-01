// The lines My Room says out loud: names, example sentences, and what's said on the walks. Prints them in the format the recordings are made from: key, speaker, text, and two empty columns.
// node scripts/room-lines.js > room-new-lines.tsv
import { pathToFileURL } from 'node:url';
import { SHOP } from '../client/shop.js';
import { ROOMS, WALKS } from '../client/house.js';
import { HOMES } from '../client/homes.js';
import { PANELS } from '../client/panels.js';
import { NOTES } from '../client/house-ja.js';
import { plain } from '../client/text.js';
import { voiceKey } from '../server/recordings.js';
export function roomLines() {
  const out = new Map(), put = src => { const text = plain(src || '').trim(); if (/[ぁ-ヶ一-龠]/.test(text)) out.set(voiceKey(text), text); };
  for (const x of SHOP) { put(x.ja); put(x.ex?.[0]); } for (const r of ROOMS) { put(r.ja); for (const f of r.fixed) { put(f.ja); put(f.ex?.[0]); } } for (const w of WALKS) for (const s of w.steps) put(s.say?.[0]);
  // A panel's buttons are read without their arrows, just as the page asks for them.
  for (const p of PANELS) for (const k of p.keys) put(plain(k.ja).replace(/[▲▼]/g, '').replace(/／/g, '、'));
  for (const x of HOMES.flatMap(o => o.items)) { put(x.ja); put(x.ex?.[0]); } for (const both of Object.values(NOTES)) for (const n of both) put(n);
  return out;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) for (const [k, text] of roomLines()) console.log([k, 'n', text, '', ''].join('\t'));
