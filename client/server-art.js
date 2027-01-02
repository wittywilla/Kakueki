// The pictures in the server's pages: Mike's office behind the station, with its window, wall map and desk, and a corner of it for each page. All our own drawings.
// They're only ever decoration. Everything a picture shows is also written on the page, and the "Tidy desk" look hides what has the class "art".
import { h } from './core.js';
import { animal, crew } from './art.js';
import { diorama } from './diorama.js';
import { mike } from './mascot.js';
import { train } from './train.js';

const INK = '#4A353B', NAVY = '#2C4A86', RED = '#E4575A', GOLD = '#FFCB4D', CREAM = '#FFF8EC', WOOD = '#D9A06B', DEEP = '#B97C4B', MINT = '#8FD3B6', SKY = '#9CD3EE', PINK = '#FFB6C4';
const r = (x, y, w, tall, f, rx = 0, s = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${tall}" rx="${rx}" fill="${f}"${s ? ` stroke="${INK}" stroke-width="${s}"` : ''}/>`;
const c = (x, y, q, f, s = 3) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"${s ? ` stroke="${INK}" stroke-width="${s}"` : ''}/>`;
const p = (d, f = 'none', s = 3, col = INK) => `<path d="${d}" fill="${f}"${s ? ` stroke="${col}" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`;
const art = (cls, box, body, tag = 'span') => { const el = h(`${tag}.art${cls}`, { 'aria-hidden': 'true' }); el.innerHTML = `<svg viewBox="${box}" focusable="false">${body}</svg>`; return el; }; // only ever this file's own drawings
const shade = (...list) => list.map(([x, w]) => `<ellipse cx="${x}" cy="118" rx="${w}" ry="3.5" fill="#00000024"/>`).join(''), steam = (x, y) => `<g class="steam">${p(`M${x} ${y}q-4-5 0-10t0-9M${x + 9} ${y}q-4-5 0-10t0-9`, 'none', 2.5, '#C9BDB6')}</g>`;
const plant = x => p(`M${x} 92q-22-8-20-34q20 6 20 34zM${x} 92q22-8 20-34q-20 6-20 34zM${x} 92q-9-22 0-46q9 24 0 46z`, '#7CC492') + p(`M${x - 15} 92h30l-4 26h-22z`, '#F2938C');
const book = (x, w, tall, f) => r(x, 118 - tall, w, tall, f, 3) + p(`M${x + 4} ${128 - tall}h${w - 8}M${x + 4} 108h${w - 8}`, 'none', 2.5, '#ffffffc0');
const sheetOf = (x, y, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})">${r(-13, -9, 26, 18, CREAM, 3)}${p('M-12-7L0 3L12-7', 'none', 2.5)}</g>`;
const FEET = { shiba: '#C5873A', rabbit: '#DACFCB', bear: '#7C5236', penguin: '#F2A33A', tanuki: '#86694D', redpanda: '#5A2C1E' }, stand = (kind, x, k = .78) => animal(kind, x, 118 - 62.5 * k, k, '', FEET[kind]); // on their own feet, on the floor
const staff = (who, x, k) => `<g transform="translate(${x} ${118 - 62 * k}) scale(${k})">${crew(who, 1)}</g>`;
// The front of the cat train, for a corner. It's cut from the whole train, so it's always the same one.
const front = (x, w) => train(0, 1).replace(/<svg [^>]*>/, `<svg x="${x}" y="${(116 - w * .52).toFixed(1)}" width="${w}" height="${(w * .52).toFixed(1)}" viewBox="342 -14 318 165" style="--glass:#BFE6F5">`);
const LIFT = '#4A76C0', grip = (x, y) => p(`M${x} ${y}v-9q-6-4-6-9a11 9 0 0 1 22 0q0 5-6 9v9z`, DEEP);

// A corner of the office for each page, 220 wide and 120 tall. Everything stands on the floor at 118.
const CORNERS = {
  people: shade([22, 15], [158, 22], [200, 20]) + r(46, 20, 84, 56, WOOD, 8) + [0, 1, 2].map(i => c(64 + i * 24, 33, 3.5, GOLD, 2) + p(`M${64 + i * 24} 37v8`, 'none', 2.5) + r(55 + i * 24, 45, 18, 22, [PINK, MINT, SKY][i], 5, 2.5) + c(64 + i * 24, 56, 3.5, CREAM, 0)).join('') + plant(22) + stand('rabbit', 158) + stand('bear', 200, .74),
  devices: shade([52, 22], [126, 22], [176, 22]) + p('M40 117L52 34L64 117M44 92h16M47 66h10', 'none', 5, LIFT) + c(52, 26, 7, RED) + p('M34 12q-10 14 0 28M70 12q10 14 0 28M24 4q-18 22 0 44M80 4q18 22 0 44', 'none', 4, '#4DA3D8') + stand('shiba', 126) + `<g transform="rotate(8 176 86)">${r(158, 52, 38, 62, LIFT, 8)}${r(164, 60, 26, 42, SKY, 3, 0)}<g transform="translate(177 80) scale(.36)">${animal('penguin', 0, 0)}</g>${c(177, 108, 2.5, CREAM, 0)}</g>`,
  problems: shade([50, 32], [132, 28], [202, 20]) + p('M26 42q0-20 24-20t24 20z', '#F07A78') + r(28, 42, 44, 66, RED, 4) + r(35, 52, 30, 7, INK, 3, 0) + r(37, 68, 26, 20, CREAM, 3) + r(22, 106, 56, 12, '#C4454A', 4) + staff('penda', 132, .82) + sheetOf(203, 92, 9) + sheetOf(200, 98, -6) + r(184, 102, 36, 16, WOOD, 4),
  backups: shade([68, 62], [155, 22], [198, 22]) + r(12, 20, 112, 98, '#F4E3CB', 8) + [0, 1, 2].map(i => [0, 1].map(j => r(20 + i * 34, 28 + j * 44, 28, 38, [[MINT, '#FFD98A'], [PINK, SKY], ['#CDB7F0', MINT]][i][j], 5, 2.5) + c(42 + i * 34, 48 + j * 44, 2.5, INK, 0)).join('')).join('') + stand('bear', 153) + p('M190 90v-6q0-5 5-5h8q5 0 5 5v6', 'none', 4) + r(181, 90, 36, 28, DEEP, 5) + r(194, 97, 10, 8, GOLD, 2, 2),
  updates: shade([72, 66], [166, 22], [205, 15]) + p('M4 117h136', 'none', 5, '#A99C98') + front(6, 132) + stand('redpanda', 162) + `<g transform="rotate(14 206 100)">${p('M203 108V86q-8-3-7-12q1-6 5-7v9h8v-9q5 2 6 7q0 9-7 12v22z', '#C5CCD6', 2.5)}</g>` + r(190, 100, 30, 18, RED, 4) + r(200, 105, 10, 5, GOLD, 2, 2),
  lessons: shade([56, 48], [146, 22], [194, 24]) + book(12, 17, 74, '#E88A86') + book(29, 14, 62, '#8FC7E8') + book(43, 18, 80, '#F5C25B') + book(61, 15, 66, '#8FD3B6') + `<g transform="rotate(-12 91 118)">${book(91, 16, 70, '#B9A2E6')}</g>` + stand('tanuki', 146) + p('M172 116v-13q12-7 22 1q10-8 22-1v13q-12-6-22 1q-10-7-22-1z', CREAM) + p('M194 104v12', 'none', 2.5),
  options: shade([58, 52], [162, 30]) + [0, 1, 2, 3].map(i => `<g transform="rotate(${[-15, -5, 5, 15][i]} ${24 + i * 23} 88)">${p(`M${24 + i * 23} 88V46`, 'none', 5, '#A99C98')}${c(24 + i * 23, 42, 8, [RED, GOLD, MINT, SKY][i])}</g>`).join('') + r(10, 80, 96, 38, '#5E7FB8', 7) + p('M20 99h76', 'none', 3, '#ffffff90') + staff('ponkotsu', 164, .74),
  stamps: shade([60, 46], [142, 22], [194, 20]) + r(18, 88, 84, 30, WOOD, 7) + r(26, 77, 38, 11, NAVY, 4) + r(31, 71, 28, 7, RED, 3) + grip(79, 80) + r(74, 79, 22, 9, CREAM, 3) + stand('shiba', 142) + r(176, 78, 36, 40, CREAM, 5) + c(194, 98, 11, 'none', 3) + p('M189 98l4 4l7-8', 'none', 3, RED),
};
export const corner = id => art('.corner', '0 0 220 120', CORNERS[id] || CORNERS.options);

// A small picture for every stop in the menu, 48 square.
const PICS = {
  status: p('M5 22L24 8l19 14z', RED) + r(9, 22, 30, 20, CREAM, 3) + r(20, 29, 9, 13, DEEP, 2) + r(13, 28, 4.5, 6, '#6FB7DC', 1, 0) + r(31.5, 28, 4.5, 6, '#6FB7DC', 1, 0) + c(24, 17, 2.6, GOLD, 0), people: animal('bear', 34, 24, .36, '', FEET.bear) + animal('rabbit', 14, 24, .36, '', FEET.rabbit),
  devices: r(13, 4, 23, 40, LIFT, 6) + r(17, 10, 15, 25, SKY, 2, 0) + p('M20 27q4.500 5 9 0', 'none', 2.5) + c(21, 20, 1.700, INK, 0) + c(28, 20, 1.700, INK, 0), problems: p('M10 18q0-13 14-13t14 13z', '#F07A78') + r(12, 18, 24, 24, RED, 3) + r(16, 22, 16, 4, INK, 2, 0) + r(17, 30, 14, 9, CREAM, 2, 2),
  backups: p('M17 15v-5q0-4 4-4h6q4 0 4 4v5', 'none', 3.5) + r(5, 15, 38, 27, WOOD, 6) + p('M13.500 18.500v20M34.500 18.500v20', 'none', 3, DEEP) + r(19, 23, 10, 8, GOLD, 2, 2.5), updates: p('M7 20Q7 7 24 7t17 13v16q0 5-5 5H12q-5 0-5-5z', CREAM, 0) + p('M7 31h34v5q0 5-5 5H12q-5 0-5-5z', '#2F7FC1', 0) + p('M7 20Q7 7 24 7t17 13v16q0 5-5 5H12q-5 0-5-5z') + r(12, 13, 24, 11, SKY, 4, 2.5) + c(13.5, 35.5, 2.4, GOLD, 0) + c(34.5, 35.5, 2.4, GOLD, 0) + p('M20 27q4 3.500 8 0', 'none', 2.2),
  lessons: p('M24 13Q15 6 4 9v29q11-3 20 4q9-7 20-4V9q-11-3-20 4z', CREAM) + p('M24 15.500v23M10 17q5-1 9 1.500M10 25q5-1 9 1.500M38 17q-5-1-9 1.500M38 25q-5-1-9 1.500', 'none', 2.5, '#D88A86'), options: [12, 24, 36].map((x, i) => p(`M${x} 6v36`, 'none', 4, '#A99C98') + c(x, [30, 15, 26][i], 6, [RED, GOLD, MINT][i])).join(''),
  stamps: grip(19, 28) + r(9, 28, 30, 8, RED, 3) + r(6, 36, 36, 6, NAVY, 3),
};
export const pic = id => art('.pic', '0 0 48 48', PICS[id] || PICS.options);

// Everyone with an account has an animal. It goes by the account, so it's the same everywhere and never changes.
const KINDS = ['shiba', 'rabbit', 'bear', 'penguin', 'redpanda', 'tanuki'], kindOf = u => KINDS[(u.id - 1) % KINDS.length];
export const face = u => { const kind = kindOf(u); return art('.face', kind === 'rabbit' ? '-44 -69 88 80' : '-34 -42 68 62', animal(kind, 0, 0)); }; // room for the ears

// A shape for each signal, as in the menu: a disc, a diamond, a square or a ring.
const lamp = (x, y, tone) => (tone === 'look' ? `<rect class="l-look" x="${x - 9}" y="${y - 9}" width="18" height="18" rx="4" transform="rotate(45 ${x} ${y})"/>` : tone === 'bad' ? `<rect class="l-bad" x="${x - 10}" y="${y - 10}" width="20" height="20" rx="4"/>` : `<circle class="l-${tone}" cx="${x}" cy="${y}" r="10"/>`);
// The wall map: one loop, with a lamp for every part of the server.
function wallMap(parts) {
  const top = Math.ceil(parts.length / 2), spot = i => (i < top ? [60 + i * (400 / (top - 1)), 52] : [460 - (i - top) * (400 / Math.max(1, parts.length - top - 1)), 118]), name = t => (t === 'Disk space' ? 'Space' : t === 'Kakueki' ? 'App' : t);
  return art('.wallmap', '0 0 520 172', `<rect class="l-board" x="4" y="4" width="512" height="164" rx="18"/><rect class="l-loop" x="24" y="52" width="472" height="66" rx="33"/>` + parts.map((x, i) => { const [a, b] = spot(i); return `${lamp(a, b, x.tone)}<text x="${a}" y="${i < top ? b - 20 : b + 32}">${name(x.name)}</text>`; }).join(''));
}
const DESK = {
  left: '<g class="lampglow"><path d="M10 52h58l20 66H-8z" fill="#FFE9A6" opacity=".35"/></g>' + p('M39 116V60', 'none', 5) + p('M12 54q2-30 27-30t27 30z', '#5FB58C') + r(22, 112, 34, 7, DEEP, 3) + r(88, 90, 34, 29, CREAM, 6) + p('M122 97q12 0 12 8t-12 8', 'none', 4) + steam(99, 84) + p('M97 104l3-4l3 4M108 104l3-4l3 4', 'none', 2, '#E88A86'),
  right: p('M14 84q0-14 46-14t46 14v8H88v-8H32v8H14z', LIFT) + p('M30 92h60l10 27H20z', LIFT) + c(60, 104, 10, CREAM) + c(60, 104, 3, RED, 0) + `<g transform="translate(112 0)">${r(8, 96, 60, 23, WOOD, 5)}${[0, 1, 2].map(i => `<g class="lever" transform="rotate(${[-12, 0, 12][i]} ${20 + i * 18} 98)">${p(`M${20 + i * 18} 98V66`, 'none', 4.5, '#A99C98')}${c(20 + i * 18, 62, 7, [RED, GOLD, MINT][i])}</g>`).join('')}</g><g transform="translate(168 0)">${plant(44)}</g>`,
};
// Mike's mood follows the server's health. He's never cross about it.
export const moodOf = (todo, setup, waiting) => (todo.some(t => t.tone === 'bad') ? 'surprised' : todo.length ? 'think' : waiting ? 'conductor' : setup ? 'wave' : 'cheer');
const plainMike = (mood, size) => { const m = mike(mood, size, 'cap'); m.removeAttribute('role'); m.removeAttribute('aria-label'); m.setAttribute('aria-hidden', 'true'); return m; };
// The clouds are one picture as wide as a laptop, so a wide window needs more of them, side by side.
const sky = view => { const one = view.querySelector('.dio-clouds'); for (let i = 2; i > 0; i--) { const more = one.cloneNode(true); more.style.left = i * 1200 + 'px'; more.classList.add('more'); one.after(more); } return view; };
// The office on the Status page. board is the page's own heading, so the words are never part of a picture.
export function office(board) {
  const view = sky(diorama('N4', '.art.view', 4)), run = h('span.art.run', { 'aria-hidden': 'true' }), cat = h('div.cat'), map = h('div.art.mapat', { 'aria-hidden': 'true' }); view.setAttribute('aria-hidden', 'true'); run.innerHTML = train(5, 2); view.append(run);
  const el = h('section.office', { 'aria-label': 'How things are' }, view, h('i.art.glass', { 'aria-hidden': 'true' }), board, map, cat, h('i.art.desk', { 'aria-hidden': 'true' }), art('.deskleft', '-10 20 150 100', DESK.left), art('.deskright', '0 20 250 100', DESK.right)); let was = '';
  return { el, set(mood, parts) { if (mood !== was) cat.replaceChildren(plainMike(was = mood, 190)); el.dataset.mood = mood; map.replaceChildren(wallMap(parts)); } };
}
// The platform outside, along the bottom of every page. Everyone with an account is waiting on it.
export function outside() {
  const view = sky(diorama('N5', '.art.outside', 4)), folk = h('span.folk'), run = h('span.run'); view.setAttribute('aria-hidden', 'true'); run.innerHTML = train(0, 1); view.append(h('i.dio-plat'), run, plainMike('wave', 112), folk); let was = '';
  return { el: view, set(users) { const now = users.map(u => u.id).join(); if (now === was) return; was = now; folk.innerHTML = `<svg viewBox="0 0 ${Math.min(users.length, 9) * 74} 116">${users.slice(0, 9).map((u, i) => animal(kindOf(u), 37 + i * 74, 52, 1, '', FEET[kindOf(u)])).join('')}</svg>`; folk.style.width = Math.min(users.length, 9) * 42 + 'px'; } };
}
// A station clock for the foot of the menu, with the ticket robot beside it.
export function nook() {
  const el = h('div.art.nook', { 'aria-hidden': 'true' }), tell = () => { const t = new Date(), m = t.getMinutes(), hr = t.getHours() % 12 + m / 60; el.innerHTML = `<svg viewBox="0 0 220 150">${p('M62 74V142', 'none', 7, LIFT)}${r(40, 142, 44, 7, LIFT, 3, 0)}${c(62, 44, 38, LIFT)}${c(62, 44, 31, CREAM, 0)}${Array.from({ length: 12 }, (_, i) => `<path d="M62 17v${i % 3 ? 3 : 6}" stroke="${INK}" stroke-width="3" stroke-linecap="round" transform="rotate(${i * 30} 62 44)"/>`).join('')}<path d="M62 44V29" stroke="${INK}" stroke-width="5" stroke-linecap="round" transform="rotate(${hr * 30} 62 44)"/><path d="M62 44V22" stroke="${RED}" stroke-width="3.500" stroke-linecap="round" transform="rotate(${m * 6} 62 44)"/>${c(62, 44, 3.5, INK, 0)}<g transform="translate(156 92) scale(.94)">${crew('ponkotsu', 1)}</g></svg>`; };
  tell(); setInterval(tell, 30000); return el;
}
// For waiting: the cat train on its way, or Mike keeping watch. And Mike looking over the top of a question.
export const coming = () => { const s = h('span.art.coming', { 'aria-hidden': 'true' }); s.innerHTML = train(3, 1); return s; };
export const watching = (mood = 'conductor', cls = '') => h('span.art.watch' + cls, { 'aria-hidden': 'true' }, plainMike(mood, 96));

// The two looks. Kawaii is what you get until you choose, and "plain" is the other. Only styles and pictures differ.
export const LOOKS = [['kawaii', 'Station office', 'Mike, his office and the line outside, with round shapes and bright colours.'], ['plain', 'Tidy desk', 'Calm and compact, with more on the screen at once.']];
export function wear(look) {
  const plain = look === 'plain', root = document.documentElement; if (plain) root.dataset.look = 'plain'; else delete root.dataset.look; document.getElementById('kawaii').media = plain ? 'not all' : 'all';
}
// A small copy of the page you get, with the signals as they are now.
export const mini = (look, tones, mood) => h('span.mini', { 'data-as': look, 'aria-hidden': 'true' }, h('span.m-top', h('i'), h('b', 'Kakueki')), h('span.m-nav', tones.slice(0, 5).map(t => h('span', h('span.sig', { 'data-tone': t }), h('i')))), h('span.m-room', h('span.m-office', plainMike(mood, 54), h('span.m-board', h('i'), h('i'))), h('span.m-card', h('i'), h('i')), h('span.m-card', h('i'), h('i'))));
