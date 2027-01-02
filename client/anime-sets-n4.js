// Things drawn for "The Next Platform Over", the N4 anime. Same form as anime-sets.js, and added to the same lists. All original.
import { K, W, M, p, o, b } from './manga-props.js';
import { SET_PROPS, SET_GRIPS, SET_DIMS } from './anime-sets.js';
const L = (d, w = 2, s = K) => p(d, 'none', w, s), many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const say = (x, y, size, s, fill = K, more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${fill}" font-family="Hiragino Maru Gothic ProN,Hiragino Sans,Noto Sans JP,Yu Gothic,sans-serif" ${more}>${s}</text>`;
const INK = '#2A2433', RED = '#D2485A', CREAM = '#FFF6E2', BLUE = '#3F6EA8';
const add = (name, art, [w, h], grip) => { SET_PROPS[name] = art; SET_DIMS[name] = [w, h]; if (grip) SET_GRIPS[name] = grip; };

// ---------- Episode 2: the bench, the boss and the blank space ----------
// The number on the back of a bench. It goes on top of the ordinary bench.
add('n4seven', b(-9, -9, 18, 18, W, 3, 2) + say(0, 6, 15, '7', BLUE), [10, 10]);
// A form for somebody looking for a job, with a place for a photo. Nothing is written beside 今の仕事.
add('n4resume', b(-27, -36, 54, 72, W, 1, 2.2) + say(-7, -24, 8, '履歴書', INK) + b(8, -31, 14, 18, '#DCEAF0', 0, 1.2) + o(15, -24, 3.2, 3.6, '#FFDDC6', 1) + p('M9.500-14q0-6 5.500-6t5.500 6z', BLUE, 1) + L('M-21-14h24M-21-7h40M-21 0h34', 2, '#6B6478') + b(-22, 7, 44, 22, '#FFF9E6', 0, 1.2) + say(-8, 15, 5.5, '今の仕事', M), [28, 38], [0, 30, 66, 0]);

// ---------- Episode 3: the bench that goes away ----------
// What a bench leaves behind: four bolt holes, and paving that hasn't seen the sun for years.
add('n4marks', p('M-62-2l10-16h108l8 16z', '#D0C6B4', 1.2, '#A99F8C') + [[-52, -5], [52, -5], [-44, -14], [48, -14]].map(([x, y]) => o(x, y, 3.4, 1.8, '#5B5348', 1.4)).join(''), [64, 20]);
// The notice on the bench: this bench, and the day.
add('n4poster', b(-40, -30, 80, 60, W, 2, 2.4) + b(-40, -30, 80, 15, BLUE, 2, 2.2) + say(0, -18.5, 10, 'お知らせ', W) + say(0, 0, 11, '７番ベンチ', INK) + say(0, 19, 15, '金曜日', RED), [42, 32], [0, 24, 66, 0]);
// Wet paint.
add('n4wet', L('M-26-20L0-36L26-20', 2) + b(-36, -20, 72, 30, '#FFE27A', 2, 2.4) + say(0, -7, 9.5, 'ペンキ', INK) + say(0, 5, 9.5, 'ぬりたて', INK), [38, 38]);
add('n4paint', L('M-15-16q15-18 30 0', 2) + p('M-16-16h32l-2 30h-28z', '#C3CDD6', 2.4) + o(0, -16, 16, 4.5, '#5E93C9', 2.2) + p('M-10-13q2 10-1 15q-3 2-4-2v-13z', '#5E93C9', 1.4) + `<g transform="translate(20 -18) rotate(28)">${b(-3, -20, 6, 20, '#DDAA70', 2, 1.8) + b(-6, 0, 12, 5, '#AEB9C4', 0, 1.6) + p('M-6 5h12l-1 11h-10z', '#5E93C9', 1.8)}</g>`, [30, 40]);
// The same bench, painted red, with a hook at the side for a bag.
add('n4redbench', SET_PROPS.n4redbench || '', [66, 40]);
