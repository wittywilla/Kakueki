// Things drawn for "The Next Platform Over", the N4 anime. Same form as anime-sets.js, and added to the same lists. All original.
import { K, W, M, p, o, b } from './manga-props.js';
import { SET_PROPS, SET_GRIPS, SET_DIMS, SET_PLACES } from './anime-sets.js';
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
// Stripes of wet paint, for somebody's back.
add('n4stripes', [-9, 0, 9].map(y => p(`M-19 ${y}q19-3 38 0v5q-19-3-38 0z`, '#2F7FD0', 0, 'none')).join(''), [20, 14]);
// The radio that station staff talk into.
add('n4radio', L('M-5-16v-13', 3) + b(-9, -17, 18, 34, '#3B4A54', 3, 2.2) + b(-6, -13, 12, 8, '#A6DDF0', 1, 1.2) + L('M-5 0h10M-5 4h10M-5 8h10', 1.6, '#AEB9C4'), [12, 32], [0, 6, 80, 0]);

// ---------- Episode 4: Ken's jokes ----------
// A mandarin orange on an aluminum can: アルミ缶の上にあるみかん, the best-known pun of all.
add('n4canmikan', p('M-13-12q0-4 3-6h20q3 2 3 6v34q0 4-3 6h-20q-3-2-3-6z', '#C9D3DB', 2.4) + b(-13, -6, 26, 20, '#3FA37A', 0, 1.8) + say(0, 8, 9, 'アルミ', W) + o(0, -18, 10, 2.6, '#E6ECF0', 1.8) + o(0, -30, 14, 12, '#FFB04D', 2.4) + p('M0-41q5-6 11-3q-4 6-11 3z', '#6FB35F', 1.6) + o(-5, -34, 2.4, 1.6, '#FFD9A0', 0), [16, 46], [0, 8, 80, 0]);
// Ken's notebook, with his best material inside.
add('n4jokes', b(-20, -26, 40, 52, '#F4C24D', 2, 2.4) + L('M-13-26v52', 1.6) + b(-8, -17, 23, 15, CREAM, 1, 1.4) + say(3.5, -6.5, 7.5, '冗談', INK) + say(4, 15, 9, '⑫', INK), [22, 28], [0, 22, 70, 0]);

// ---------- Episode 5: the hat ----------
const sun = more => p('M-40 8q0-7 16-10h48q16 3 16 10q-16 8-40 8t-40-8z', '#F2D9A0', 2.6) + p('M-22 1q-2-30 22-30t22 30q-22 7-44 0z', '#F2D9A0', 2.6) + p('M-22 1q0-5 .5-9q21 7 43 0q.5 4 .5 9q-22 7-44 0z', '#3B3A55', 1.8) + more;
// Mei's hat with a tear in the brim, and its loose threads.
add('n4torn', sun(p('M14 15l5-10l4 4l5-6l2 9z', '#6E5A3A', 1.8) + L('M19 5l-3-4M28 3l4-3', 1.4, '#C9A24E')), [42, 31], [0, 10, 84, 0]);
// A hat upside down, with the end of a folded paper showing in the lining.
add('n4lining', o(0, 0, 74, 52, '#F2D9A0', 3) + o(0, 0, 46, 32, '#3B3A55', 2.4) + o(0, 3, 40, 26, '#FFF6E2', 2) + L('M-36 6q36 18 72 0', 1.6, '#C9B88E') + `<g transform="translate(12 -2) rotate(-14)">${b(-15, -14, 30, 24, W, 1, 2.2) + L('M-15-6h30', 1.4, '#B9B4C4')}</g>`, [76, 54]);
// A needle with its thread.
add('n4needle', L('M0 12V-22', 3.4) + L('M0 11V-21', 1.4, '#DCE3EA') + L('M0-19q14-6 12 8t10 14', 1.8, '#D2485A'), [22, 24], [0, 6, 60, 0]);
// The long grabber that station staff use to pick things up from the tracks, by itself and with a hat in it.
const grab = b(-20, -4, 24, 8, '#3B4A54', 3, 2.2) + L('M-6 4q-2 10-10 9', 3) + b(4, -2.5, 78, 5, '#F4C24D', 1, 2) + L('M84 0l10-9l8 3M84 0l10 9l8-3', 3);
add('n4grab', grab, [104, 14], [-8, 0, 100, 0]);
add('n4grabhat', grab + `<g transform="translate(118 8) scale(.62)">${sun('')}</g>`, [144, 24], [-8, 0, 100, 0]);
// Mimi's sketchbook held the wrong way round: only its cover shows.
add('n4bookback', b(-30, -22, 60, 44, '#8A6A4A', 2, 2.4) + b(-16, -8, 32, 16, CREAM, 1, 1.6) + L('M-9 0h18', 1.8, '#8C8B92') + many(7, i => L(`M${-24 + i * 8} -27v8`, 2)), [32, 28], [0, 18, 80, 0]);
// Mei's answer.
add('n4curry', b(-38, -26, 76, 52, W, 1, 2.4) + say(0, 8, 21, 'カレー！', RED), [40, 30], [0, 22, 80, 0]);
// The paper from the lining, unfolded.
add('n4mother', b(-50, -34, 100, 68, '#FFFBF0', 1, 2.4) + L('M0-34V34', 1.2, '#D9D2C0') + say(0, -12, 11, '寒いから、', INK) + say(0, 5, 11, '無理しないでね。', INK) + say(30, 25, 11, '母', INK), [52, 36], [0, 30, 60, 0]);

// ---------- Places. `wide` shows the floor, which meets the wall at 152. ----------
const flat = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`, all = f => flat(-60, -260, 460, 520, f), near = f => `<g transform="translate(-59.500 -6) scale(1.350)">${f}</g>`, floor = f => flat(-60, 152, 460, 110, f) + L('M-60 152H400', 2.4);
// The station's storeroom: one bare bulb, shelves, cones and a broom.
const store = () => all('#D9D3C4') + many(7, i => L(`M-60 ${-40 + i * 30}H400`, 1, '#C3BBA8')) + L('M170-60V14', 2) + o(170, 24, 9, 11, '#FFF0A8', 2) + b(165, 10, 10, 7, '#8C8B92', 1, 1.6)
  + b(236, 20, 104, 132, '#A9BFCC', 1, 2.4) + [56, 92, 128].map(y => L(`M236 ${y}H340`, 2.6)).join('') + b(244, 32, 26, 24, '#DDAA70', 1, 1.8) + b(276, 38, 20, 18, '#DDAA70', 1, 1.8) + b(304, 30, 12, 26, '#4FA59C', 2, 1.8) + b(320, 36, 12, 20, '#F0604E', 2, 1.8) + b(246, 72, 40, 20, '#C98F5A', 1, 1.8) + o(308, 84, 9, 8, '#F4C24D', 1.8) + b(248, 106, 18, 22, '#8C7BB8', 2, 1.8) + b(274, 100, 30, 28, '#DDAA70', 1, 1.8)
  + [14, 32].map((x, i) => p(`M${x - 11} 152l7-${40 + i * 3}h8l7 ${40 + i * 3}z`, '#F08C2E', 2) + flat(x - 6, 128, 12, 6, W)).join('') + L('M62 40V134', 4) + L('M62 40V134', 1.6, '#DDAA70') + p('M52 134h20l4 18h-28z', '#F2D27A', 2);
SET_PLACES.n4store = wide => wide ? store() + floor('#B9B2A4') : near(store());

// The workshop where Mimi mends hats: a shelf of hats, spools of thread and a lamp over the bench.
const hats = () => all('#F3E3C8') + b(-60, -200, 460, 262, '#E8D2AE', 0, 0) + L('M-60 62H400', 2) + L('M24 62H176', 5) + [[48, '#D2485A', '#8E2F3E'], [98, '#4F7FB0', '#2F4F73'], [150, '#6FA27A', '#3F6B4B']].map(([x, c, d]) => o(x, 57, 23, 4.5, c, 2) + p(`M${x - 13} 56q-1-22 13-22t13 22q-13 4-26 0z`, c, 2) + p(`M${x - 13} 56v-5q13 4 26 0v5q-13 4-26 0z`, d, 1)).join('')
  + b(220, 24, 96, 60, '#FFFDF6', 1, 2.4) + ['#F0604E', '#F4C24D', '#4FA59C', '#3F6EA8', '#F4A7B5', '#8C7AB8'].map((c, i) => { const x = 236 + (i % 3) * 32, y = 40 + (i > 2) * 28; return b(x - 8, y - 9, 16, 18, c, 1, 1.8) + b(x - 10, y - 11, 20, 4, '#DDAA70', 1, 1.4) + b(x - 10, y + 7, 20, 4, '#DDAA70', 1, 1.4); }).join('');
SET_PLACES.n4hats = wide => wide ? hats() + floor('#C99A6B') : near(hats());
