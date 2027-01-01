// The house as a guide to Japanese homes: a card for every word built into it, walks through how each room is used, a hunt for things by name, and the floor plan.
import { h, fill, sheet, sayBtn, speak } from './core.js';
import { plain } from './text.js';
import { ROOMS, WALKS, roomOf } from './house.js';
import { thingOf } from './things.js';
import { ruby, mixed } from './collect.js';
import { closeUp, MATS } from './room-scene.js';
import { roomSound } from './room-sound.js';
import { effectsOn } from './sound.js';

const say = ([ja, en]) => h('div.example', h('p', ruby(ja)), h('p.muted', en), sayBtn(plain(ja), 'Play the sentence'));
// What something is called, how it's used, and a sentence with it.
export function wordSheet(room, id) {
  const f = roomOf(room).fixed.find(f => f.id === id), pic = closeUp(room, f.box);
  sheet(f.name, h('div.cl-one', pic, h('h2.cl-name', ruby(f.ja), sayBtn(plain(f.ja), `Hear ${f.name} in Japanese`)), h('p.cl-en', f.name), h('p', mixed(f.note)), say(f.ex), f.sound && h('div.cl-acts', h('button.btn.wide', { type: 'button', onclick: () => roomSound(f.sound) }, 'Hear what it sounds like'))));
}

// A walk: one step at a time, with a ring round what it's about. Gives back the card.
export function walkCard(walk, { show, done }) {
  let i = 0; const box = h('section.rm-card', { 'aria-label': walk.name, tabindex: -1 });
  const draw = focus => {
    const s = walk.steps[i], last = i === walk.steps.length - 1; show(s.at);
    fill(box, h('p.rm-count', `${walk.name}: step ${i + 1} of ${walk.steps.length}`), h('p', { role: 'status' }, mixed(s.text)), s.say && say(s.say),
      h('div.rm-bar', i > 0 && h('button.btn', { type: 'button', onclick: () => { i--; draw(true); } }, 'Back'), h('button.btn.main', { type: 'button', onclick: () => { if (last) return done(); i++; draw(true); } }, last ? 'Finish' : 'Next'), !last && h('button.btn.quiet', { type: 'button', onclick: done }, 'Stop')));
    if (focus) box.querySelector('.btn.main').focus({ preventScroll: true });
  };
  draw(); return box;
}

// A hunt: here's the word, where is it? A wrong tap just says what that was. Nothing is counted or kept.
export function huntCard(room, things, { show, done }) {
  const all = [...roomOf(room).fixed, ...things.map(s => thingOf(s[0]))], mix = list => list.map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]), todo = mix(all).slice(0, 6), total = todo.length, box = h('section.rm-card', { 'aria-label': 'Find it', tabindex: -1 }), note = h('p', { role: 'status' }); let it = null, found = false;
  const next = focus => {
    it = todo.shift(); found = false; show(null); if (!it) return done('You found everything. Nice going!'); note.textContent = 'Tap it in the picture.';
    const picks = mix([it, ...mix(all.filter(x => x !== it)).slice(0, 3)]), step = h('div.rm-bar', h('button.btn', { type: 'button', onclick: () => right(true) }, 'Show me'), h('button.btn.quiet', { type: 'button', onclick: () => done('') }, 'Stop'));
    fill(box, h('p.rm-count', `Find it: ${total - todo.length} of ${total}`), h('h2.cl-name', ruby(it.ja), sayBtn(plain(it.ja), 'Hear the word')), note, h('details', h('summary', 'Choose from a list instead'), h('div.rm-bar', picks.map(x => h('button.btn', { type: 'button', onclick: () => answer(x.id) }, x.name)))), step); box.step = step; if (effectsOn()) speak(plain(it.ja)); if (focus) box.focus({ preventScroll: true });
  };
  function right(shown) { found = true; show(it.id); fill(note, h('strong', shown ? 'Here it is: ' : 'That\'s it: '), it.name, '. ', mixed(it.note)); box.querySelector('details').hidden = true; fill(box.step, h('button.btn.main', { type: 'button', onclick: () => next(true) }, todo.length ? 'Next' : 'Finish')); box.step.firstChild.focus({ preventScroll: true }); }
  function answer(id) { if (found || !it) return; if (id === it.id) { if (effectsOn()) roomSound('ding'); return right(false); } const x = all.find(x => x.id === id); if (x) fill(note, 'That\'s ', ruby(x.ja), `, ${x.name.toLowerCase()}. Have another look.`); }
  box.answer = answer; next(); return box;
}
export const walksIn = room => WALKS.filter(w => w.room === room);

// The floor plan, drawn the way an estate agent's is. Each room is a link.
const KANA = { genkan: 'げんかん', tatami: 'わしつ', bath: 'おふろ' }, mats = () => { const seen = new Set(), u = 25, t = 118 / 3; return MATS.flatMap((row, y) => [...row].map((m, x) => { if (seen.has(m)) return ''; seen.add(m); const long = row[x + 1] === m; return `M${20 + x * u} ${46 + y * t}h${long ? u * 2 : u}v${long ? t : t * 2}h${long ? -u * 2 : -u}z`; })).join(''); };
const PLAN = { balcony: [20, 12, 200, 34], tatami: [20, 46, 200, 118], kitchen: [20, 164, 130, 126], bath: [220, 46, 110, 104], toilet: [220, 150, 110, 54], genkan: [220, 232, 110, 58] };
export function planSheet(here, go) {
  const NS = 'http://www.w3.org/2000/svg', s = (t, a, ...k) => { const el = document.createElementNS(NS, t); for (const [n, v] of Object.entries(a)) n === 'onclick' ? el.addEventListener('click', v) : el.setAttribute(n, v); el.append(...k); return el; }; let close;
  const svg = s('svg', { viewBox: '0 0 350 302', class: 'rm-plan', role: 'group', 'aria-label': 'Floor plan' }, s('path', { d: 'M20 46H330V290H20z', class: 'wall' }), s('path', { d: 'M150 164H220V204H330V232H220V290H150z', class: 'hall' }),
    ...Object.entries(PLAN).map(([id, [x, y, w, t]]) => { const r = roomOf(id); return s('a', { href: '#/room/' + id, class: 'pl-' + id + (id === here ? ' on' : ''), 'aria-label': r.name + (id === here ? ', you\'re here' : ''), onclick: e => { e.preventDefault(); close(); go(id); } }, s('rect', { x, y, width: w, height: t }), ...(id === 'tatami' ? [s('path', { class: 'mats', d: mats() })] : []), s('text', { x: x + w / 2, y: y + t / 2 + (t < 40 ? 5 : 1), lang: 'ja' }, { genkan: '玄関', tatami: '和室', kitchen: 'DK', bath: 'お風呂', toilet: 'トイレ', balcony: 'ベランダ' }[id]), ...(KANA[id] ? [s('text', { x: x + w / 2, y: y + t / 2 - 13, class: 'kana' }, KANA[id])] : []), ...(t < 40 ? [] : [s('text', { x: x + w / 2, y: y + t / 2 + 15, class: 'en' }, r.name)])); }));
  close = sheet('Floor plan', h('h2', ruby('間取[まど]り'), ' Floor plan'), h('p', 'Homes are listed by what they have. L is living room, D is dining room, K is kitchen, and the number counts the other rooms. This one is a 1DK.'), svg,
    h('p', mixed('Room sizes are often given in tatami mats, 畳[じょう], even when the floor is wood. Six mats is roughly ten square metres, though mats differ a little by region. 南向[みなみむ]き, facing south, is popular for the sun.')), h('ul.rm-list', ROOMS.map(r => h('li', h('button.linkish', { type: 'button', 'aria-current': r.id === here ? 'true' : null, onclick: () => { close(); go(r.id); } }, ruby(r.ja), ' ', r.name), h('small', `. ${r.about}`)))));
}
