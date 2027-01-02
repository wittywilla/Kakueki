// Props for Section Chief Penda Works Late, in the same form as anime-sets.js. Their names start with n2. All original.
import { K, W, G, M, p, o, b } from './manga-props.js';
import { SET_HOLDS, SET_PROPS, SET_GRIPS, SET_DIMS } from './anime-sets.js';
const L = (d, w = 2, s = K) => p(d, 'none', w, s), many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const say = (x, y, size, s, fill = '#2A2433', more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${fill}" font-family="Hiragino Maru Gothic ProN,Hiragino Sans,Noto Sans JP,Yu Gothic,sans-serif" ${more}>${s}</text>`;
const flat = (x, y, w, h, f, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${more}/>`;
const INK = '#2A2433', RED = '#D8323C', WOOD = '#DDAA70', DARKWOOD = '#B98050', CREAM = '#FFF6E2', NAVY = '#33477A', BLUE = '#3F8FC4';
const add = (name, art, [w, h], grip) => { SET_PROPS[name] = art; SET_DIMS[name] = [w, h]; if (grip) SET_GRIPS[name] = grip; };
for (const n of ['n2shoebag']) SET_HOLDS[n] = 'level';

// ---------- Forms, and more forms ----------
const sheet = title => b(-30, -40, 60, 80, W, 1, 2.2) + say(0, -28, 8, title) + many(5, i => b(-24, -22 + i * 9, 48, 9, 'none', 0, 1) + L(`M-20 ${-17.5 + i * 9}h${[28, 22, 32, 18, 26][i]}`, 1.4, M)) + b(12, 26, 12, 11, 'none', 0, 1) + say(18, 34, 5, '印', M) + say(-10, 34, 4.5, '作成者 ペン田', M);
add('n2formview', sheet('閲覧申請書'), [32, 42], [0, 34, 62, 0]);
add('n2formflat', `<g transform="matrix(1 0 -.6 .36 0 0)">${sheet('閲覧申請書')}</g>`, [54, 15]);
// The bottom corner of a form, close up.
add('n2formcorner', p('M-96-60H60V44H-96z', W, 2.6) + L('M-96-34H46M-96-10H46', 1.6, M) + L('M-88-46h60M-88-20h84', 2.4, '#6B6478') + b(24, 6, 26, 26, 'none', 0, 1.6) + say(37, 24, 11, '印', M) + say(-34, 26, 13, '作成者　ペン田'), [96, 60]);
// A chart of which form needs which. It goes round in a circle.
const boxed = (x, y, s) => b(x - 31, y - 11, 62, 22, '#FFFDF2', 3, 2) + say(x, y + 4, 10.5, s), arrow = (d, x, y, turn) => L(d, 2.8, RED) + `<path d="M0 0l-9-5v10z" fill="${RED}" transform="translate(${x} ${y}) rotate(${turn})"/>`;
add('n2maze', b(-92, -58, 184, 116, '#E4F0F8', 2, 2.8) + b(-96, -64, 192, 9, DARKWOOD, 3, 2) + arrow('M36-28q24 8 20 34', 55, 10, 100) + arrow('M22 36h-40', -24, 34, 180) + arrow('M-58 12q-6-24 14-36', -37, -28, -25) + boxed(0, -32, '閲覧申請書') + boxed(52, 26, '用紙請求書') + boxed(-54, 26, '印刷許可願'), [96, 64]);
// The record from the slot: a long strip, and the same thing close up.
add('n2record', p('M-13-30h26v56l-5-4l-5 4l-5-4l-5 4l-6-4z', W, 2) + many(5, i => L(`M-8 ${-22 + i * 7}h${[16, 12, 15, 10, 14][i]}`, 1.8, '#6B6478')) + L('M-8 15h16', 2.4, RED), [14, 30], [0, 20, 80, 0]);
add('n2recordbig', p('M-84-60h168v118l-12-7l-12 7l-12-7l-12 7l-12-7l-12 7l-12-7l-12 7l-12-7l-12 7l-12-7l-12 7l-12-7l-12 7z', W, 2.6) + say(0, -42, 13, 'お預かり口　記録') + L('M-74-33H74', 1.6) + [['17:02', '手袋　一つ', '乗客'], ['17:15', 'ボタン　一つ', '乗務員']].map(([t, a, c], i) => say(-54, -14 + i * 20, 12, t, '#6B6478') + say(-4, -14 + i * 20, 11, a, '#6B6478') + say(52, -14 + i * 20, 12, c, '#6B6478')).join('') + b(-76, 14, 152, 26, '#FFF1B8', 3, 1.6) + say(-54, 32, 13, '17:29') + say(-4, 32, 12, '封筒　一通') + say(52, 32, 15, '社員', RED), [86, 62]);

// ---------- The blue button ----------
const button = (x, y, k, thread = '') => `<g transform="translate(${x} ${y}) scale(${k})">` + o(0, 0, 13, 13, BLUE, 2.2) + o(0, 0, 9, 9, '#5FA9DA', 1.2) + [[-3, -3], [3, -3], [-3, 3], [3, 3]].map(([a, c]) => o(a, c, 1.5, 1.5, INK, 0)).join('') + thread + '</g>';
add('n2button', L('M-9-8Q-34-34-52-20', 1.6, '#8C7358') + `<g transform="rotate(-8 -64 -14)">${b(-88, -28, 48, 30, CREAM, 2, 1.8) + o(-46, -20, 2, 2, INK, 0) + say(-67, -15, 6.5, '青。穴は四つ。') + say(-67, -5, 5.6, '上から二番目')}</g>` + button(0, 0, 1.25, L('M-3-3l6 6M3-3l-6 6M3 3q10 4 8 13', 1.1, '#F4F1EA')), [52, 30]);
const jacket = gap => p('M-15-34l-12 8l-6 44h12l3-24v38h36v-38l3 24h12l-6-44l-12-8l-15 12z', NAVY, 2.4) + p('M-15-34l15 30l15-30l-6-2h-18z', W, 1.8) + p('M-15-34l15 30l-7 1l-12-20zM15-34L0-4l7 1l12-20z', '#42588F', 1.6) + L('M0-4V32', 1.6) + [3, 12, 21].map((y, i) => (i === 1 && gap ? L(`M4 ${y}l3-3M4 ${y - 3}l4 4`, 1.1, '#DCE3F2') : button(5, y, .26))).join('') + L('M-14 16h9M12 24h5', 1.4);
add('n2jacket', jacket(1), [34, 36], [0, -26, 82, 0]); add('n2jacketok', jacket(0), [34, 36], [0, -26, 82, 0]);
// A drawer with a small box for each small thing.
add('n2drawer', p('M-44-8l10-18h68l10 18z', '#F3E3C2', 2.2) + L('M-22-8l4-18M0-8v-18M22-8l-4-18M-39-17h78', 1.4) + button(-26, -13, .3) + button(10, -21, .24) + o(-9, -13, 4, 2, '#F4C24D', 1) + o(13, -12, 3, 2, RED, 1) + o(30, -13, 4, 2, '#3FA37A', 1) + b(-46, -8, 92, 22, WOOD, 2, 2.4) + b(-14, -2, 28, 9, CREAM, 1, 1.4) + say(0, 5, 6, '小物') + o(0, 11, 3, 1.6, INK, 0), [48, 28]);
// Light behind the glass of a door in the corridor.
add('n2light', flat(-14, -16, 28, 32, '#FFE08A') + L('M0-16v32', 1.4), [15, 17]);

// ---------- Left shoes ----------
const shoe = (c = '#E8604C') => p('M-34-20q8 3 15-2q10 12 28 14q22 2 24 14q0 4-5 4h-60q-4 0-4-5z', c, 2.4) + p('M-37 5q0-2 3-2h66q3 0 3 3q0 6-6 6h-60q-6 0-6-7z', '#FFFFFF', 2.2) + L('M-12-17l8-5M-6-12l8-6M1-8l7-6', 2, '#FFFFFF') + p('M17 3q0-10 12-5', 'none', 1.6) + L('M-34-20l-1-5', 2);
const tagged = s => L('M-34-22q-10-2-12 10', 1.4, '#8C7358') + b(-56, -14, 19, 19, CREAM, 2, 1.6) + say(-46.5, 1, 13, s);
add('n2shoe', shoe() + tagged('左'), [56, 26]);
// Ten of them in two rows, and the bottom of one that has never been walked on.
add('n2tenshoes', L('M-92 13V-16M92 13V-16', 4) + b(-98, -16, 196, 6, DARKWOOD, 1, 2) + many(10, i => `<g transform="translate(${-76 + (i % 5) * 40 + (i > 4 ? 4 : 0)} ${i > 4 ? 4 : -20}) scale(.5)">${shoe(['#5E93C9', '#E8604C', '#4FA596', '#F4C24D', '#8C7BB8', '#E8604C', '#5E93C9', '#6B6478', '#F0A07E', '#E8604C'][i]) + b(-50, -12, 15, 15, CREAM, 2, 2) + say(-42.5, 0, 11, '左')}</g>`), [98, 30]);
add('n2sole', p('M-76 4q0-22 24-22q20 0 36 4q16 3 30-4q28-12 48 0q20 13 15 30q-7 20-34 20q-24 0-42-7q-18-6-34-2q-12 2-20 2q-23-2-23-21z', '#FFFFFF', 2.8) + p('M-69 4q0-15 17-15q19 0 35 4q18 4 34-4q23-9 40 0q14 10 11 22q-6 14-27 14q-22 0-40-7q-20-7-37-3q-10 2-17 2q-15-1-16-13z', '#F7B6A4', 1.6) + many(5, i => L(`M${20 + i * 11}-7q5 12 0 28`, 2, '#FFFFFF')) + many(3, i => L(`M${-58 + i * 11}-5q3 9 0 18`, 2, '#FFFFFF')) + L('M-20-14Q-26-38-44-40', 1.6, '#8C7358') + `<g transform="rotate(-5 -60 -42)">${b(-82, -52, 40, 24, CREAM, 2, 1.8) + say(-62, -36, 11, '25.0')}</g>`, [80, 50]);
add('n2label', b(-22, -13, 44, 26, CREAM, 3, 2) + o(-16, 0, 2.2, 2.2, INK, 0) + L('M-16 0q-12-4-16 6', 1.4, '#8C7358') + L('M-9-4h24M-9 3h18', 1.8, '#6B6478'), [30, 14], [0, 10, 90, 0]);
// Feet from the front: an everyday sneaker, and a tall shoe made to fit one particular foot. We face them, so their right foot is on our left.
const leg = (x, c) => p(`M${x - 17}-92h34v74h-34z`, c, 2.6), sneaker = (x, c) => p(`M${x - 24} 8q-4-36 24-37t24 37z`, c, 2.6) + p(`M${x - 11}-27q11-8 22 0l-4 22q-7 5-14 0z`, '#FFFFFF', 1.8) + L(`M${x - 9}-20h18M${x - 8}-13h16M${x - 6}-6h12`, 2) + b(x - 26, 4, 52, 10, '#FFFFFF', 4, 2.4);
const made = x => p(`M${x - 21}-64h42l3 40q6 14 4 32h-56q-2-18 4-32z`, '#3B3F4A', 2.8) + [-54, -38, -22].map((y, i) => b(x - 22 - i, y, 44 + i * 2, 10, '#5B6170', 3, 2) + flat(x + 9, y + 2, 9, 6, '#8A90A0')).join('') + b(x - 30, 2, 60, 16, '#22252C', 4, 2.4);
add('n2feetmei', leg(-38, '#FFDDC6') + leg(38, '#FFDDC6') + made(-38) + sneaker(38, '#8FC9E8'), [70, 92]);
add('n2feetjii', leg(-38, '#A98462') + leg(38, '#A98462') + made(38) + sneaker(-38, '#E8604C'), [70, 92]);
// A paper bag with the tops of some shoes in it.
add('n2shoebag', [[-16, '#8FC9E8'], [2, '#F4C24D'], [17, '#4FA596']].map(([x, c], i) => p(`M${x - 11}-24q-2-20 6-22t12 10l2 14z`, c, 2) + L(`M${x - 5}-38l8 5`, 1.6, '#FFFFFF')).join('') + p('M-30-26h60l-3 54h-54z', '#E9CFA4', 2.4) + L('M-10-26q0-16 10-16t10 16', 2.6, '#A9825A') + L('M-28-12h56', 1, '#B99A6A'), [32, 46], [0, -40, 84, 0]);
add('n2mixed', `<g transform="translate(-52 0) scale(1.15)">${shoe('#E8604C') + b(-58, -16, 19, 19, CREAM, 2, 1.6) + say(-48.5, -1, 13, '左')}</g><g transform="translate(58 0) scale(1.15)">${shoe('#8FC9E8') + b(-58, -16, 19, 19, CREAM, 2, 1.6) + say(-48.5, -1, 13, '右')}</g>`, [110, 30]);
// The slot from the passengers' side, with its sign.
add('n2slotwall', b(-50, -44, 100, 78, '#C9D5DC', 3, 2.6) + b(-42, -37, 84, 24, '#3F6EA8', 2, 1.8) + say(0, -20, 14, 'お忘れ物', '#FFFFFF') + b(-36, -5, 72, 32, '#8FA7B5', 3, 2.4) + b(-27, 11, 54, 8, INK, 2, 0) + say(0, 5, 8.5, 'お預かり口'), [52, 46]);
// A tall plant in a pot, good for hiding behind. The floor is at y = 0.
add('n2bush', p('M-16-22h32l-4 22h-24z', '#D9805A', 2.4) + b(-19, -27, 38, 7, '#E79A74', 2, 2.2) + p('M0-26q-34 4-32-16q-12-12 2-22q-4-18 14-18q6-14 20-8q18-4 18 12q14 8 4 20q8 18-10 20q-4 12-16 12z', '#7CBB6C', 2.6) + L('M0-28v-34M0-44l-12-10M0-36l13-10M0-56l8-10', 2, '#4F8F50'), [34, 92]);
// The same shoes on somebody's feet, for the pictures that show them from head to toe. The floor is at y = 0.
add('n2madeshoe', `<g transform="translate(0 -18)">${made(0)}</g>`, [30, 82]); add('n2redshoe', `<g transform="translate(0 -14)">${sneaker(0, '#E8604C')}</g>`, [28, 44]); add('n2blueshoe', `<g transform="translate(0 -14)">${sneaker(0, '#8FC9E8')}</g>`, [28, 44]);
