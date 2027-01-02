// My Station: a place where everyone you meet in Kakueki gets on with their day. Look, wander along it, and talk to anybody.
import { h, fill, jp } from './core.js';
import { LEVELS } from './talks.js';
import { tutorNote } from './tutor.js';
import { stationScene, timeText, DEST, lightAt } from './station-scene.js';
import { PEOPLE } from './station-people.js';
import { PLACES, WHO, nextTrains, partOf } from './station-life.js';
import { stationDecor } from './station-goods.js';
import { onlyJa, setOnlyJa, chooseLevel, LEVEL_NAMES, WORDS, whenJa, trainsJa, awayJa, calledJa } from './station-ja.js';
import { talk, W, busy, faceOf, nameOf, memory, remember, levelNow, talksHere, moment } from './station-talk.js';
import { trainSound, hello, munch, walksOff, background, backgroundAt } from './station-sound.js';
import { KINDS } from './art.js';
import { here } from './where.js';

const KIND = { local: 'Local', semi: 'Semi-express', express: 'Express' }, PART = { morning: 'morning', day: 'afternoon', evening: 'evening', night: 'night' };
const back = { home: 'home', diner: 'in the diner', office: 'in the station office' };
const roomy = matchMedia('(min-width:1800px) and (min-aspect-ratio:3/1)');
const tutorJa = l => ['N2', 'N1'].includes(l) && h('details.tutor', { open: true }, h('summary', jp(WORDS.tutor)), h('p', jp(WORDS.tutor1)), h('p', jp(WORDS.tutor2)));
let lastCame = 0; // when somebody last came over, for as long as the app is open

export function stationPage(page) {
  const ja = onlyJa(), decor = stationDecor(PLACES, ja), { extras } = decor, noteFor = l => (ja ? tutorJa(l) : tutorNote(l)), put = (el, text) => { if (el.dataset.now === text) return; el.dataset.now = text; fill(el, ja ? jp(text) : text); };
  page.classList.add('stationpage'); page.classList.toggle('only-ja', ja); document.body.classList.add('at-station');
  const people = h('ul.st-list'), away = h('ul.st-away'), awayBox = h('details.st-gone', h('summary', W('out', 'Out just now')), away), trains = h('p.st-trains'), when = h('p.muted.st-when'), visitor = h('div.st-visitor', { role: 'status' }), strip = h('div.st-strip', trains, visitor), desk = h('div.st-desk'), rows = new Map(); let talking = null, alive = true, timers = [];
  const scene = stationScene({ line: levelNow(), things: decor.things, extras, onTap: id => start(id), onChange: () => draw(), onTrain: what => !talking && trainSound(what) });
  const nowFor = id => { const s = scene.now(id), d = scene.day(); return { seg: s, do: s.do, m: scene.minute(), season: d.season, key: d.key }; };

  // For a problem report: the season and light, and which conversation. Only the app's own names for things, never what somebody told anyone here.
  const spot = (more = {}) => { const d = new Date(), { season } = scene.day(); here(null); here({ area: 'my-station', title: 'My Station', level: levelNow(), scene: `${season}, ${lightAt(season, d.getHours() + d.getMinutes() / 60)}`, ...more }); };

  // ---- the list ----
  // Rows stay where they are while people move about, so nothing jumps away from a finger or a screen reader.
  const row = id => { const what = h('span.st-what'), b = h('button.st-row', { type: 'button', onclick: () => { scene.see(id); start(id); } }, faceOf(id), h('span.st-words', h('strong', nameOf(id)), what)), li = h('li', b); rows.set(id, { li, what, b }); return li; };
  const gone = new Map(WHO.map(id => [id, h('li')]));
  function draw() {
    const here = scene.here(), m = scene.minute(), d = scene.day(), day = new Date(); background(backgroundAt(extras, m));
    for (const id of WHO) { const r = rows.get(id) || (row(id), rows.get(id)), on = here.includes(id); if (on) { put(r.what, busy(scene.now(id))); if (!r.li.isConnected) people.append(r.li); gone.get(id).remove(); } else { if (r.li.isConnected && !r.b.matches(':focus')) r.li.remove(); const g = gone.get(id), s = scene.now(id), soon = s.to - m < 12, round = timeText(Math.round(s.to / 30) * 30), text = ja ? awayJa(PEOPLE[id].ja, s.off, s.to >= 1680 ? '' : soon ? 'soon' : round) : `${PEOPLE[id].en} is ${s.off === 'train' ? 'away on the train' : back[s.off]}${s.to < 1680 ? `, back ${soon ? 'very soon' : 'around ' + round}` : ' until tomorrow'}`; put(g, text); if (!g.isConnected) away.append(g); } }
    awayBox.hidden = !away.children.length; if (roomy.matches) awayBox.open = true; const part = partOf(m); const time = day.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); put(when, ja ? whenJa(day, time) : `${day.toLocaleDateString('en-GB', { weekday: 'long' })} ${part === 'day' && day.getHours() < 12 ? 'morning' : PART[part]}, ${time}`);
    const next = nextTrains(d, m, 2); if (ja) put(trains, next.length ? trainsJa(next.map(T => [T.kind, DEST[T.dir][0], T.arr > m && timeText(T.arr)])) : WORDS.last); else fill(trains, next.length ? ['Next trains: ', next.map((T, i) => [i > 0 && ', then ', `${KIND[T.kind]} for ${DEST[T.dir][1]}, ${T.arr <= m ? 'here now' : timeText(T.arr)}`])] : 'The last train has gone. The first one is a little after five.');
    const T = scene.now('maimai'); if (T.onto !== undefined) moment('st-maimai');
  }

  // ---- talking ----
  const list = h('div.st-people', h('h2', W('here', 'Who’s here')), people, awayBox);
  function start(id, came = false) {
    if (talking === id) return; if (!talksHere().length) return void fill(visitor, h('p', W('none', 'Nobody has anything to say yet. Connect once to get the newest course.'))); if (talking) stop(false); calling(null); const seg = scene.hold(id); if (!seg) return; talking = id;
    const ok = talk(desk, { id, now: { ...nowFor(id), seg, do: seg.do }, came, where: (talk, step, of) => spot({ id: talk, type: 'conversation', step, of }), react: scene.react, done: () => stop() }); if (!ok) { stop(); return; } hello(id); if (seg.do === 'eat') later(() => talking === id && munch(), 700); list.hidden = strip.hidden = true; page.classList.add('talking'); requestAnimationFrame(() => scene.see(id)); if (desk.getBoundingClientRect().top > innerHeight * .8) desk.scrollIntoView({ block: 'nearest' });
  }
  function stop(focus = true) { const id = talking; talking = null; scene.release(); desk.replaceChildren(); list.hidden = strip.hidden = false; page.classList.remove('talking'); spot(); draw(); if (focus) (rows.get(id)?.li.isConnected ? rows.get(id).b : scene.el).focus({ preventScroll: true }); if (id && focus) later(() => !talking && scene.now(id).do === 'walk' && walksOff(id), 2200); }

  // ---- somebody comes over ----
  // Once in a while, and never twice close together. It sits in its own space under the picture, goes away by itself, and means nothing if it's ignored.
  let caller = null; const later = (f, ms) => { const t = setTimeout(() => alive && f(), ms); timers.push(t); return t; };
  function calling(id) {
    if (caller) scene.wave(caller, false); caller = id; trains.hidden = !!id; if (!id) return void visitor.replaceChildren(); scene.wave(id, true); hello(id);
    fill(visitor, h('div.st-call', faceOf(id, 'wave'), h('p', ja ? jp(calledJa(PEOPLE[id].ja)) : [h('b', PEOPLE[id].short || PEOPLE[id].en), ' says hello.']), h('button.btn', { type: 'button', onclick: () => start(id, true) }, W('chat', 'Chat')), h('button.btn.quiet', { type: 'button', onclick: () => calling(null) }, W('later', 'Not now')))); later(() => caller === id && calling(null), 30000);
  }
  function come() { const l = scene.here().filter(id => scene.visible(id) && !['sleep', 'nap', 'sunbathe', 'charge', 'walk', 'chat', 'wait', 'serve', 'order'].includes(scene.now(id).do)); if (!talking && !caller && !document.hidden && l.length && Date.now() - lastCame > 6 * 60000 && talksHere().length) { lastCame = Date.now(); calling(l[Math.random() * l.length | 0]); } later(come, 45000); }
  later(come, 25000 + Math.random() * 20000);

  const level = h('label.st-level', W('level', 'Level'), ' ', h('select', { onchange: e => { const m = memory(); m.level = e.target.value; remember(m); chooseLevel(m.level); fill(note, noteFor(m.level)); spot(); } }, ['NEW', ...LEVELS].map(l => h('option', { value: l, selected: l === levelNow() }, LEVEL_NAMES[l]?.[ja ? 0 : 1] || l)))), note = h('div', noteFor(levelNow()));
  // Turning English off or on draws the page again in the other language.
  const only = h('button.st-only', { type: 'button', role: 'switch', 'aria-checked': String(ja), onclick: () => { setOnlyJa(!ja); leave(); stationPage(page); page.querySelector('.st-only').focus({ preventScroll: true }); } }, h('i', { 'aria-hidden': 'true' }), h('span', h('b', { lang: 'ja' }, jp('日本語[にほんご] だけ')), !ja && h('small', 'Japanese only')));
  if (ja) { scene.el.setAttribute('aria-label', '駅の絵。矢印キーで左右に動きます。'); scene.el.lang = 'ja'; }
  fill(page, h('header.st-head', h('div', h('h1', W('title', 'My Station')), when), h('div.st-opts', level, only)), scene.el, h('div.st-under', strip, desk, list, decor.button, note)); scene.start(); draw(); spot(); const clockTick = setInterval(() => !document.hidden && draw(), 20000);
  const leave = () => { alive = false; background(null); scene.stop(); timers.forEach(clearTimeout); clearInterval(clockTick); document.body.classList.remove('at-station'); removeEventListener('hashchange', leave); }; setTimeout(() => alive && addEventListener('hashchange', leave));
}
// The way in from the map.
export const stationLink = () => h('a.tile.st-link', { href: '#/station-life' }, faceOf('mimi'), h('span', h('strong', 'My Station'), h('span', 'See what everyone’s up to, and stop for a chat')));
