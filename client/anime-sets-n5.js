// Props and places for My First Local Train, the N5 anime. They join the ones in anime-sets.js, in the same form and already in color. All original.
import { SET_PROPS, SET_GRIPS, SET_DIMS, SET_PLACES } from './anime-sets.js';
import { K, W, M, p, o, b } from './manga-props.js';
const L = (d, w = 2, s = K) => p(d, 'none', w, s), many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const say = (x, y, size, s, fill = K, more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${fill}" font-family="Hiragino Maru Gothic ProN,Hiragino Sans,Noto Sans JP,Yu Gothic,sans-serif" ${more}>${s}</text>`;
const flat = (x, y, w, h, f, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${more}/>`, at = (x, y, k, s, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">${s}</g>`;
const INK = '#2A2433', RED = '#D2485A', WOOD = '#DDAA70', DARKWOOD = '#B98050', CREAM = '#FFF6E2', BLUE = '#2C4E86', OLD = '#A58A70', BROWN = '#7A5A3C';
const add = (name, art, [w, h], grip) => { SET_PROPS[name] = art; SET_DIMS[name] = [w, h]; if (grip) SET_GRIPS[name] = grip; };

// ---------- The old stamp book. Every station has two pages: notes on the left, the stamp on the right. ----------
const spread = (left, right) => p('M0 50q-32-10-88-3v6q56-7 88 4q32-11 88-4v-6q-56-7-88 3z', '#8C4A3A', 2.4) + p('M0-48q-30-11-82-4v98q52-7 82 4q30-11 82-4v-98q-52-7-82 4z', '#F6E7C8', 2.8) + L('M0-48v98', 2) + L('M-5-46v92M5-46v92', .8, '#C9AE82') + L('M-76 41q46-6 70 3M76 41q-46-6-70 3', 1, '#C9AE82') + left + right;
// Two children's handwriting, fifty years old: Chiyo's is small and neat, in blue ink. Kenzō's is big and crooked, in pencil.
const neat = (x, y, s, size = 8.5) => say(x, y, size, s, '#3F5F9A', 'letter-spacing=".4"');
const rough = (x, y, s, size = 10.5) => [...s].map((c, i) => say(0, 0, size, c, '#6A5A50', `transform="translate(${(x + (i - (s.length - 1) / 2) * size * .98).toFixed(1)} ${y + [0, 1.8, -1.2, 1, -.8][i % 5]}) rotate(${[-7, 5, -3, 9, -5][i % 5]})"`)).join('');
const MARKS = { // what's in the middle of each station's stamp, about 24 across
  book: 'M0-7q-5-3-11-1v14q6-2 11 1q5-3 11-1v-14q-6-2-11 1zM0-7v14M-8-3l5 1M-8 1l5 1M8-3l-5 1M8 1l-5 1',
};
const mark = (x, y, r, c, kind, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})" stroke="${c}" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle r="${r}" stroke-width="2"/><circle r="${r - 3}" stroke-width=".8"/><path transform="scale(${r / 17})" d="${MARKS[kind]}" stroke-width="1.700"/></g>`;
// Grandma's faded stamp, and the one Haru has just pressed beside it.
const page = (n, name, kind, notes) => add('n5page' + n, spread(notes, say(42, -36, 8.5, name, BROWN) + mark(25, 4, 17, OLD, kind, -8) + mark(61, 8, 17, INK, kind, 5)), [90, 60]);
page(2, '図書館前', 'book', neat(-44, -20, 'しずかに！', 10) + rough(-44, 2, 'はーい！！', 13) + neat(-44, 24, 'しーっ！', 10));

// ---------- Small things ----------
// A thought: put it beside a head, and the thing being thought of on top.
const puff = flip => o(flip * 30, 34, 4.5, 4, W, 2) + o(flip * 24, 24, 7, 5.5, W, 2) + p('M-34 12q-16-2-12-15q-6-15 10-18q6-14 22-9q12-10 24 1q16-3 17 11q13 6 5 19q-3 13-18 11q-10 9-22 3q-15 7-26-3z', W, 2.4);
add('n5thinkl', puff(-1), [48, 40]); add('n5thinkr', puff(1), [48, 40]);
add('n5pad', b(-25, -19, 50, 38, '#FFFDF2', 2, 2.4) + flat(-24, -18, 48, 7, '#4FA59C') + L('M-25-11h50', 1.6) + L('M-17-3h34M-17 5h26', 2.4, BLUE), [27, 21], [0, 18, 82, 0]);
add('n5fishbook', b(-24, -28, 48, 56, '#4FB0D0', 2, 2.6) + flat(-23, -27, 7, 54, '#2F7F9E') + say(3, -14, 9.5, 'さかな', W) + at(3, 6, 1, p('M-14 0q7-10 19-6l8-6q-2 6 0 12l-8-4q-12 4-19 4z', '#FFD15C', 2) + o(-7, -1, 1.3, 1.3, INK, 0)), [26, 30], [0, 26, 78, 0]);
add('n5books', [[0, 56], [-4, 48], [6, 52], [-2, 44], [3, 50], [-6, 40], [2, 46]].map(([x, w], i) => b(x - w, -14 - i * 14, w * 2, 14, ['#E8604C', '#5E93C9', '#F4C24D', '#4FA59C', '#C59AD6', '#E8776A', '#8CC084'][i], 2, 2.4) + b(x - w + 8, -11 - i * 14, 12, 8, CREAM, 1, 1)).join(''), [60, 100]);

// ---------- Signs and furniture. Everything that stands on the floor has the floor at y = 0. ----------
add('n5lunch', L('M-16-46L-22 0M16-46L22 0', 4.5) + b(-30, -74, 60, 44, W, 3, 2.6) + flat(-28.700, -72.700, 57.400, 9, '#F4C24D') + say(0, -44, 15, '昼休み', INK), [32, 76]);
// "The quiet room is upstairs." With the big plant in front, all anyone can read is "quiet".
add('n5quiet', L('M-52-40V0M52-40V0M-62 0h20M42 0h20', 4) + b(-76, -100, 152, 62, W, 4, 3) + flat(-74.500, -98.500, 149, 7, '#3FA37A') + [...'静かな部屋は'].map((c, i) => say(-62 + i * 22, -69, 20, c, INK)).join('') + say(20, -47, 15, '二階です。', INK) + L('M64-46v-11M59-52l5-5l5 5', 2.4, '#3FA37A'), [78, 102]);
add('n5bigplant', p('M-20-34h40l-5 34h-30z', '#D9805A', 2.6) + b(-23, -40, 46, 9, '#E8946C', 2, 2.4) + [[-62, .5], [62, .5], [-40, .78], [40, .78], [-20, .98], [20, .98], [0, 1.06]].map(([t, k]) => `<g transform="translate(0 -38) rotate(${t}) scale(${k})">${p('M0 0q-25-24-17-58q3-15 17-24q14 9 17 24q8 34-17 58z', '#7CBB6C', 2.4) + L('M0-4v-64M0-22l-10-9M0-22l10-9M0-40l-11-9M0-40l11-9', 1.3, '#4F8A54')}</g>`).join(''), [70, 128]);
