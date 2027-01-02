// Links to other parts of the app that teach the same thing in more depth, and the lines that have to work without a connection.
import { h, S, engine, muted } from './core.js';
import { ROLE } from './cast.js';
import { plain } from './text.js';
import { HELP_QUESTS } from './abroad-help.js';
// file: the page's own file. A link only shows once that file is part of the app.
export const LINKS = {
  movein: [['room', '#/room', 'Look around a Japanese home']], home: [['room', '#/room', 'Look around a Japanese home']], leaving: [['room', '#/room', 'Look around a Japanese home']],
  manners: [['manners', '#/manners', 'Photo rules and manners, with their sources']], sights: [['manners', '#/manners', 'Photo rules and manners, with their sources']], inn: [['manners', '#/manners', 'Photo rules and manners, with their sources']],
  arrival: [['ride-trips', '#/play/a-arrive', 'From the airport into town, and what to do when a bag is lost or damaged']], disaster: [['life-home', '#/play/l-drill', 'Join a neighborhood disaster drill']], weather: [['geo', '#/places/all', 'Places in Japan, region by region']],
  food: [['food', '#/food', 'More on allergies and diets'], ['food', '#/food/card', 'Make a card that says what you can\'t eat']], emergency: [['food', '#/food/guide/help', 'Signs of a severe allergic reaction']], neighbours: [['daily-trash', '#/play/d-gomi', 'Sorting trash in twelve real towns']],
};
let files; const inApp = () => (files ??= fetch('/sw.js').then(r => (r.ok ? r.text() : '')).catch(() => { files = null; return ''; }));
export const moreLinks = id => { const box = h('ul.vsee.vmore', { hidden: true }); if (LINKS[id]) inApp().then(text => { const have = LINKS[id].filter(([f]) => text.includes(`'/${f}.js'`)); have.forEach(([, href, name]) => box.append(h('li', h('a', { href }, name)))); box.hidden = !have.length; }); return box; };

// Emergency phrases and calls are fetched once and kept by the service worker, so they can be heard with no connection.
export async function emergencyLines() {
  const out = new Map(), add = (text, role) => /[ぁ-ヶ]/.test(text) && out.set(`${role || ''}|${text}`, [text, role]), st = S.content?.stations.find(s => s.line === 'VI' && s.name === 'Emergencies');
  for (const id of st?.items || []) add(S.items.get(id).phrase);
  const any = a => a[Math.random() * a.length | 0], s = { pick: any, vary: (_, l) => any(l), chance: p => Math.random() < p, shuffle: a => [...a].sort(() => Math.random() - .5), async setup() {}, async letter() {}, async steps() {}, async say(w, t) { add(plain(t), ROLE[w]); }, async choose(_, os) { os.filter(o => o.tone === 'good').forEach(o => add(plain(o.jp))); return 1; }, async blank(_, t, os, a) { add(plain(t.replace('＿＿', a))); return true; }, async number(o) { add(plain(o.line[1]), ROLE[o.line[0]]); return true; } };
  for (const part of Object.values(HELP_QUESTS[0].parts)) for (let i = 0; i < 12; i++) await part.play(s);
  return [...out.values()];
}
let kept = false;
export async function keepEmergencies() {
  const v = engine().voices.find(x => x.recorded); if (kept || !v || S.user?.inside || muted() || !navigator.onLine || navigator.connection?.saveData || !navigator.serviceWorker?.controller) return;
  kept = true;
  for (const [text, role] of await emergencyLines()) { const q = new URLSearchParams({ text, voice: v.id }); if (role) q.set('role', role); try { await fetch('/api/tts?' + q); } catch { kept = false; return; } }
}
