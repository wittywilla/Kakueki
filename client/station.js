// My Station: a place where everyone you meet in Kakueki gets on with their day. Look, wander along it, and talk to anybody.
import { h, add, fill, S } from './core.js';
import { LEVELS } from './talks.js';
import { tutorNote } from './tutor.js';
import { stationScene, timeText, DEST } from './station-scene.js';
import { PEOPLE, doing } from './station-people.js';
import { WHO, nextTrains, partOf } from './station-life.js';
import { talk, faceOf, nameOf, memory, remember, levelNow, talksHere, moment } from './station-talk.js';
import { KINDS } from './art.js';

const KIND = { local: 'Local', semi: 'Semi-express', express: 'Express' }, PART = { morning: 'morning', day: 'afternoon', evening: 'evening', night: 'night' };
const back = { home: 'home', diner: 'in the diner', office: 'in the station office' };
const roomy = matchMedia('(min-width:1800px) and (min-aspect-ratio:3/1)');
let lastCame = 0; // when somebody last came over, for as long as the app is open

export function stationPage(page) {
  page.classList.add('stationpage'); document.body.classList.add('at-station');
  const people = h('ul.st-list'), away = h('ul.st-away'), awayBox = h('details.st-gone', h('summary', 'Out just now'), away), trains = h('p.st-trains'), when = h('p.muted.st-when'), visitor = h('div.st-visitor', { role: 'status' }), strip = h('div.st-strip', trains, visitor), desk = h('div.st-desk'), rows = new Map(); let talking = null, alive = true, timers = [];
  const scene = stationScene({ line: levelNow(), onTap: id => start(id), onChange: () => draw() });
  const nowFor = id => { const s = scene.now(id), d = scene.day(); return { seg: s, do: s.do, m: scene.minute(), season: d.season, key: d.key }; };

  // ---- the list ----
  // Rows stay where they are while people move about, so nothing jumps away from a finger or a screen reader.
  const row = id => { const what = h('span.st-what'), b = h('button.st-row', { type: 'button', onclick: () => { scene.see(id); start(id); } }, faceOf(id), h('span.st-words', h('strong', nameOf(id)), what)), li = h('li', b); rows.set(id, { li, what, b }); return li; };
  const gone = new Map(WHO.map(id => [id, h('li')]));
  function draw() {
    const here = scene.here(), m = scene.minute(), d = scene.day(), day = new Date();
    for (const id of WHO) { const r = rows.get(id) || (row(id), rows.get(id)), on = here.includes(id); if (on) { const s = doing(scene.now(id)); if (r.what.textContent !== s) r.what.textContent = s; if (!r.li.isConnected) people.append(r.li); gone.get(id).remove(); } else { if (r.li.isConnected && !r.b.matches(':focus')) r.li.remove(); const g = gone.get(id), s = scene.now(id), text = `${PEOPLE[id].en} is ${s.off === 'train' ? 'away on the train' : back[s.off]}${s.to < 1680 ? `, back ${s.to - m < 12 ? 'very soon' : 'around ' + timeText(Math.round(s.to / 30) * 30)}` : ' until tomorrow'}`; if (g.textContent !== text) g.textContent = text; if (!g.isConnected) away.append(g); } }
    awayBox.hidden = !away.children.length; if (roomy.matches) awayBox.open = true; const part = partOf(m); when.textContent = `${day.toLocaleDateString('en-GB', { weekday: 'long' })} ${part === 'day' && day.getHours() < 12 ? 'morning' : PART[part]}, ${day.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    const next = nextTrains(d, m, 2); fill(trains, next.length ? ['Next trains: ', next.map((T, i) => [i > 0 && ', then ', `${KIND[T.kind]} for ${DEST[T.dir][1]}, ${T.arr <= m ? 'here now' : timeText(T.arr)}`])] : 'The last train has gone. The first one is a little after five.');
    const T = scene.now('maimai'); if (T.onto !== undefined) moment('st-maimai');
  }

  // ---- talking ----
  const list = h('div.st-people', h('h2', 'Who’s here'), people, awayBox);
  function start(id, came = false) {
    if (talking === id) return; if (!talksHere().length) return void fill(visitor, h('p', 'Nobody has anything to say yet. Connect once to get the newest course.')); if (talking) stop(false); calling(null); const seg = scene.hold(id); if (!seg) return; talking = id;
    const ok = talk(desk, { id, now: { ...nowFor(id), seg, do: seg.do }, came, react: scene.react, done: () => stop() }); if (!ok) { stop(); return; } list.hidden = strip.hidden = true; page.classList.add('talking'); requestAnimationFrame(() => scene.see(id)); if (desk.getBoundingClientRect().top > innerHeight * .8) desk.scrollIntoView({ block: 'nearest' });
  }
  function stop(focus = true) { const id = talking; talking = null; scene.release(); desk.replaceChildren(); list.hidden = strip.hidden = false; page.classList.remove('talking'); draw(); if (focus) (rows.get(id)?.li.isConnected ? rows.get(id).b : scene.el).focus({ preventScroll: true }); }

  // ---- somebody comes over ----
  // Once in a while, and never twice close together. It sits in its own space under the picture, goes away by itself, and means nothing if it's ignored.
  let caller = null; const later = (f, ms) => { const t = setTimeout(() => alive && f(), ms); timers.push(t); return t; };
  function calling(id) {
    if (caller) scene.wave(caller, false); caller = id; trains.hidden = !!id; if (!id) return void visitor.replaceChildren(); scene.wave(id, true);
    fill(visitor, h('div.st-call', faceOf(id, 'wave'), h('p', h('b', PEOPLE[id].short || PEOPLE[id].en), ' says hello.'), h('button.btn', { type: 'button', onclick: () => start(id, true) }, 'Chat'), h('button.btn.quiet', { type: 'button', onclick: () => calling(null) }, 'Not now'))); later(() => caller === id && calling(null), 30000);
  }
  function come() { const l = scene.here().filter(id => scene.visible(id) && !['sleep', 'nap', 'sunbathe', 'charge', 'walk', 'chat', 'wait', 'serve', 'order'].includes(scene.now(id).do)); if (!talking && !caller && !document.hidden && l.length && Date.now() - lastCame > 6 * 60000 && talksHere().length) { lastCame = Date.now(); calling(l[Math.random() * l.length | 0]); } later(come, 45000); }
  later(come, 25000 + Math.random() * 20000);

  const level = h('label.st-level', 'Level ', h('select', { onchange: e => { const m = memory(); m.level = e.target.value; remember(m); fill(note, tutorNote(e.target.value)); } }, LEVELS.map(l => h('option', { value: l, selected: l === levelNow() }, l)))), note = h('div', tutorNote(levelNow()));
  fill(page, h('header.st-head', h('div', h('h1', 'My Station'), when), level), scene.el, h('div.st-under', strip, desk, list, note)); scene.start(); draw(); const clockTick = setInterval(() => !document.hidden && draw(), 20000);
  const leave = () => { alive = false; scene.stop(); timers.forEach(clearTimeout); clearInterval(clockTick); document.body.classList.remove('at-station'); removeEventListener('hashchange', leave); }; setTimeout(() => addEventListener('hashchange', leave));
}
// The way in from the map.
export const stationLink = () => h('a.tile.st-link', { href: '#/station-life' }, faceOf('mimi'), h('span', h('strong', 'My Station'), h('span', 'See what everyone’s up to, and stop for a chat')));
