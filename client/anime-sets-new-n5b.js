// Props and places for five easy N5 series: Ten Little Umbrellas, My Left, Your Right, The Color Shop, My Family Is Big and Sunday Is Closed.
// Same form as anime-sets.js. Everything that stands on the floor has the floor at y = 0. All original.
import { K, W, p, o, b } from './manga-props.js';
import { SET_PROPS, SET_GRIPS, SET_DIMS, SET_PLACES } from './anime-sets.js';
const L = (d, w = 2, s = K) => p(d, 'none', w, s), many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const say = (x, y, size, s, fill = K) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${fill}" font-family="Hiragino Maru Gothic ProN,Hiragino Sans,Noto Sans JP,Yu Gothic,sans-serif">${s}</text>`;
const flat = (x, y, w, h, f, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${more}/>`;
const add = (name, art, [w, h], grip) => { SET_PROPS[name] = art; SET_DIMS[name] = [w, h]; if (grip) SET_GRIPS[name] = grip; };
const all = f => flat(-60, -260, 460, 520, f), near = f => `<g transform="translate(-59.500 -6) scale(1.350)">${f}</g>`, floor = (f, line = 152) => flat(-60, line, 460, 110, f) + L(`M-60 ${line}H400`, 2.4);
const INK = '#2A2433', RED = '#D8434E', WOOD = '#DDAA70', DARKWOOD = '#B98050', CREAM = '#FFF6E2';

// ---------- Ten Little Umbrellas ----------
const CLOTH = { yellow: '#FFD045', blue: '#4F8FD0', black: '#4A4658', green: '#58AE6E', pink: '#F59AB5', clear: '#DDF1F8', stripe: '#FFFFFF', purple: '#9B7CC8', red: RED, orange: '#F2934A', white: '#F7F3EA' };
// Shut, with the tip on the floor and the handle up. `thread` is the red thread somebody tied to a few of the handles.
const shut = (c, k = 1, thread) => `<g transform="scale(${k})">` + L('M0 0v-8', 3.4) + L('M0-62v-14q0-9 7-9t7 8', 4.6, K) + L('M0-62v-14q0-9 7-9t7 8', 1.9, DARKWOOD) + p('M-1.500-6Q-9-30-7-60q7-5 14 0Q9-30 1.500-6z', CLOTH[c], 2.2) + (c === 'stripe' ? many(4, i => L(`M${-6.500 + i * .6} ${-52 + i * 11}h${13 - i * 1.6}`, 3.4, '#4F8FD0')) : '') + L('M-2.500-58Q-4-32 0-10', 1, c === 'black' ? '#8C88A0' : '#00000044') + L('M-7.500-38q8 4 15 0', 1.8) + (thread ? L('M-3-69h6M-3-71.500h6', 2, RED) + L('M3-70q5 3 3 9', 1.6, RED) : '') + '</g>';
// Open. The long shaft keeps the canopy above whoever's holding it.
const DOME = 'M-48 0q4-42 48-42t48 42q-8-9-16 0q-8-9-16 0q-8-9-16 0q-8-9-16 0q-8-9-16 0q-8-9-16 0z';
const open = (c, thread) => L('M0-6v98q0 9 7 9t7-7', 4) + p(DOME, CLOTH[c], 2.8) + (c === 'stripe' ? L('M-41-16q41-22 82 0M-31-28q31-16 62 0', 4, '#4F8FD0') : '') + L('M-16-1q3-30 16-40q13 10 16 40', 1.2, '#00000040') + L('M0-42v-7', 3.6) + (thread ? L('M-3 80h6M-3 83h6', 2.2, RED) + L('M3 82q6 3 4 10', 1.8, RED) : '');
for (const c of Object.keys(CLOTH)) { add('xn5bshut' + c, `<g transform="translate(0 42)">${shut(c)}</g>`, [16, 44], [5, -42, 74, 0]); add('xn5bopen' + c, open(c), [50, 74], [0, 84, 82, -20]); }
add('xn5bshutsmall', `<g transform="translate(0 24)">${shut('yellow', .56)}</g>`, [10, 25], [3, -23, 100, 0]); add('xn5bopensmall', `<g transform="scale(.5)">${open('yellow')}</g>`, [25, 37], [0, 42, 100, -14]);
add('xn5bshutthread', `<g transform="translate(0 42)">${shut('white', 1, 1)}</g>`, [16, 44], [5, -42, 74, 0]); add('xn5bopenthread', open('white', 1), [50, 74], [0, 84, 82, -20]);
// The stand at the station, with a board that always says how many are left.
const ROW = ['small', 'blue', 'black', 'black', 'green', 'pink', 'clear', 'stripe', 'purple', 'red'];
const stand = (list, board, ja) => L('M-70-44h140M-70-8h140', 7) + L('M-70-44h140M-70-8h140', 3.4, '#8FA7B5') + list.map((c, i) => `<g transform="translate(${-63 + i * 14} -5) rotate(${[-3, 2, -2, 3, -1, 2, -3, 1, -2, 3][i % 10]})">${c === 'small' ? shut('yellow', .62) : c === 'thread' ? shut('white', 1, 1) : shut(c)}</g>`).join('') + L('M-71-44V0M71-44V0', 7) + L('M-71-44V-2M71-44V-2', 3.4, '#8FA7B5') + b(-71, -30, 142, 11, '#A9BFCC', 2, 2.2) + b(-34, -37, 68, 24, CREAM, 3, 2.2) + say(0, board.length > 2 ? -20.5 : -20, board.length > 2 ? 13 : 15, `${ja || 'かさ'} ${board}`, INK);
for (const [n, list] of Object.entries({ 10: ROW, 9: ROW.slice(1), 8: ROW.slice(2), 6: ROW.slice(4), 7: [...ROW.slice(4), 'thread'], 2: ['red', 'thread'], 1: ['red'] })) add('xn5bstand' + n, stand(list, n + '本'), [76, 92]);
add('xn5bstand0', stand([], '0本'), [76, 50]);
// The last day: ten again, each with a red thread, and a board that says "please take one".
add('xn5bstandgive', stand(ROW.map(c => (c === 'small' ? 'yellow' : c)), '', 'どうぞ') + ROW.map((c, i) => `<g transform="translate(${-63 + i * 14} -5)">${L('M-4-69h8M-4-72h8', 2, RED)}</g>`).join(''), [76, 92]);
add('xn5bthread', o(0, 0, 9, 11, RED, 2.2) + L('M-8-5q8 4 16 0M-9 0q9 4 18 0M-8 5q8 4 16 0', 1.2, '#8E2530') + L('M7 7q12 4 8 14', 2, RED) + b(-7, -14, 14, 4, WOOD, 1, 1.6) + b(-7, 10, 14, 4, WOOD, 1, 1.6), [14, 16], [0, 8, 90, 0]);
// A handle close up, with a name on it in a child's writing.
add('xn5bname', L('M-70 0h96q30 0 30 26t-26 26', 30) + L('M-70 0h96q30 0 30 26t-26 26', 25, '#C98A50') + b(-58, -11, 74, 22, W, 4, 2) + say(-21, 7, 18, 'のぞみ', INK), [88, 62]);
add('xn5bhandle', L('M-70 0h96q30 0 30 26t-26 26', 30) + L('M-70 0h96q30 0 30 26t-26 26', 25, '#C98A50') + many(3, i => L(`M${-34 + i * 7}-14v28`, 4.4, RED)) + L('M-17 12q10 10 4 30M-17 12q16 6 18 24', 3.4, RED), [88, 62]);
// A flower pot with one small flower in it, drooping or well.
add('xn5bnameume', SET_PROPS.xn5bname.replace('のぞみ', 'うめ'), [88, 62]);
// Looking up into an open umbrella: black cloth, the ribs, and a picture somebody small has painted on the inside.
const at = (r, deg) => `${(r * Math.cos(deg * Math.PI / 180)).toFixed(1)} ${(r * Math.sin(deg * Math.PI / 180)).toFixed(1)}`, inside = art => p(`M${at(92, -22.5)}` + many(8, i => `Q${at(76, i * 45)} ${at(92, i * 45 + 22.5)}`) + 'z', '#4A4658', 3) + many(8, i => { const a = i * Math.PI / 4 - Math.PI / 8; return L(`M0 0L${(90 * Math.cos(a)).toFixed(1)} ${(90 * Math.sin(a)).toFixed(1)}`, 2, '#A9A6B8'); }) + art + o(0, 0, 5, 5, '#C9C6D4', 2);
add('xn5binsidesun', inside(`<g transform="translate(0 -4)">` + many(10, i => `<g transform="rotate(${i * 36})">${L('M0-36v-14', 6, '#FFC93D')}</g>`) + o(0, 0, 28, 27, '#FFD75E', 0) + o(-9, -4, 3, 4, INK, 0) + o(10, -4, 3, 4, INK, 0) + L('M-10 8q10 9 21-1', 3.4, INK) + '</g>'), [94, 94]);
add('xn5binsidecat', inside(`<g transform="translate(0 4)">` + p('M-26-16l-3-24l19 12h20l19-12l-3 24q8 30-26 32q-34-2-26-32z', '#F9F3E4', 3, '#F9F3E4') + o(-10, -6, 3, 4, INK, 0) + o(10, -6, 3, 4, INK, 0) + L('M-5 4q5 4 10 0M-30 0l-14-3M-30 6l-14 3M30 0l14-3M30 6l14 3', 3, '#F59AB5') + '</g>'), [94, 94]);
add('xn5bglasses', o(-22, 0, 17, 16, '#F2FAFD', 4) + o(22, 0, 17, 16, '#F2FAFD', 4) + L('M-5-2q5-5 10 0M-39-3l-9-7M39-3l9-7', 3.6) + L('M-30-7l7 9M14-7l7 9', 2, '#BFDCE8'), [50, 18]);
add('xn5bflask', b(-9, -40, 18, 40, '#4FA59C', 4, 2.4) + b(-9, -26, 18, 7, '#FFF6E2', 0, 1.4) + b(-7, -50, 14, 11, '#D5DCE3', 3, 2.2), [12, 52], [0, -22, 90, 0]);
add('xn5bpaws', many(6, i => `<g transform="translate(${-75 + i * 30} ${i % 2 ? 5 : -5}) scale(.5 .3)" fill="#7FB4D4"><ellipse cx="0" cy="6" rx="12" ry="9"/><ellipse cx="-13" cy="-6" rx="4" ry="6"/><ellipse cx="-5" cy="-12" rx="4" ry="6"/><ellipse cx="5" cy="-12" rx="4" ry="6"/><ellipse cx="13" cy="-6" rx="4" ry="6"/></g>`), [90, 12]);
const pot = p('M-15-22h30l-4 22h-22z', '#D9805A', 2.4) + b(-18, -27, 36, 7, '#E89A74', 2, 2.2), bloom = (x, y, c) => many(6, i => `<g transform="translate(${x} ${y}) rotate(${i * 60})">${o(0, -6, 3.600, 5.400, c, 1.6)}</g>`) + o(x, y, 3.600, 3.600, '#F4B53D', 1.6);
add('xn5bflower', L('M0-27Q3-40 0-54', 3.4) + L('M0-27Q3-40 0-54', 1.6, '#58AE6E') + p('M1-38q10-8 14 0q-8 6-14 0z', '#7CC47F', 1.8) + pot + bloom(0, -58, '#FF9DB4'), [20, 70], [0, -10, 90, 0]);

add('xn5bwetflower', L('M0-27Q2-44 12-46', 3.4) + L('M0-27Q2-44 12-46', 1.6, '#58AE6E') + p('M1-36q9 0 12 8q-9 2-12-8z', '#7CC47F', 1.8) + pot + bloom(17, -41, '#F2A9B8'), [26, 60]);

// The lost-and-found corner of a small station: shelves, a window onto the platform, and a clock.
const corner = wet => all('#F7EFDC') + flat(-60, 104, 460, 50, '#E6D3AE') + L('M-60 104H400', 2) + b(18, 22, 96, 66, wet ? '#A9BCC9' : '#CDEBF7', 2, 3) + (wet ? many(26, i => L(`M${24 + (i * 37) % 86} ${27 + (i * 23) % 48}l-3 9`, 1.5, '#F4FAFF')) : o(92, 38, 8, 8, '#FFE08A', 0) + p('M30 52q2-9 10-7q8-8 14 1q8 0 7 7q-16 2-31-1z', W, 0, 'none')) + flat(20, 76, 92, 10, '#8FA7B5') + flat(20, 72, 92, 4, '#FFD15C') + L('M66 22v66', 2.4) + b(12, 88, 108, 6, WOOD, 1, 2.2)
  + b(146, 18, 92, 22, '#3F7E74', 3, 2.4) + say(192, 34, 14, 'わすれもの', W)
  + b(254, 14, 92, 138, DARKWOOD, 1, 2.6) + many(3, r => flat(258, 19 + r * 44, 84, 39, '#F0D2A2') + L(`M254 ${60 + r * 44}h92`, 3)) + b(262, 38, 28, 21, '#DDB07A', 1, 1.8) + say(276, 52, 9, 'くつ', INK) + b(306, 36, 30, 23, '#8FC1E0', 2, 1.8) + say(321, 51, 9, 'ほん', INK) + o(276, 99, 15, 4, '#F6E0B0', 1.8) + p('M268 98q0-12 8-12t8 12z', '#F6E0B0', 1.8) + p('M310 90q9-10 18 0', 'none', 2) + b(305, 89, 28, 14, '#E8806C', 3, 1.8) + b(264, 127, 66, 20, '#A9D0B4', 1, 1.8) + say(297, 141, 9, 'てぶくろ', INK);
SET_PLACES.xn5bcorner = wide => wide ? corner() + floor('#CDB48C') : near(corner()); SET_PLACES.xn5bcornerwet = wide => wide ? corner(1) + floor('#CDB48C') : near(corner(1));
// The same corner after the last train, with one lamp on, and the front of the station on a wet night.
const late = wet => corner(wet).replaceAll('#A9BCC9', '#2E3468').replaceAll('#CDEBF7', '#2E3468').replaceAll('#F7EFDC', '#C9BFD0').replaceAll('#E6D3AE', '#B5A2A6');
SET_PLACES.xn5bcornerlate = wide => wide ? late(1) + floor('#9C8888') : near(late(1));
const front = lit => all(lit ? '#D5E0E6' : '#2E3468') + b(40, 40, 260, 112, lit ? '#F3E3C4' : '#8F84A0', 0, 2.8) + p('M22 44L170-16L318 44z', lit ? '#4F7FA0' : '#3A4C78', 2.8) + b(118, 20, 104, 24, W, 3, 2.4) + say(170, 38, 16, 'えき', INK) + b(130, 66, 80, 86, lit ? '#FFF3D2' : '#FFE9A0', 0, 2.6) + L('M170 66v86', 2.2) + b(58, 72, 48, 38, lit ? '#CDEBF7' : '#FFE9A0', 2, 2.4) + b(234, 72, 48, 38, lit ? '#CDEBF7' : '#55527A', 2, 2.4) + L('M82 72v38M258 72v38', 1.8);
SET_PLACES.xn5bfront = wide => wide ? front(1) + floor('#C9C4BC') : near(front(1)); SET_PLACES.xn5bfrontnight = wide => wide ? front() + floor('#5A5878') : near(front());
