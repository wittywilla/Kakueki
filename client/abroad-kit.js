// Short ways to write the quests about visiting and living in Japan. Each quest has several parts. A part has its own level, place and stamp, and can be opened on its own.
export const MADE_UP = 'Everything here is made up. Please don\'t use your own details.';
export const yes = (jp, en, v = 1) => ({ jp, en, v, tone: 'good' });
export const hmm = (jp, en, note, v = 1) => ({ jp, en, v, tone: 'okay', note });
export const no = (jp, en, note, v = 0) => ({ jp, en, v, tone: 'oops', note });
// A form is always filled in for somebody made up.
export const form = (s, prompt, facts, rows) => s.form({ prompt, facts: [MADE_UP, ...facts], rows });
// part: { about, level, room, npc, scene: what's going on, end: [Japanese, English, Mike's mood, text], how, art, play }
export function quest(id, icon, title, en, place, parts) {
  const keys = Object.keys(parts), first = parts[keys[0]];
  return { id, icon, title, en, place, scene: first.room, level: Math.min(...keys.map(k => 6 - +parts[k].level[1])), home: '#/abroad/' + id.slice(2), parts, endings: Object.fromEntries(keys.map(k => [k, parts[k].end])),
    async play(s) { const k = parts[s.theme] ? s.theme : keys.length > 1 ? s.vary(id, keys) : keys[0], p = parts[k]; await s.setup(p.scene, p.room, p.npc); await p.play(s); return k; } };
}
