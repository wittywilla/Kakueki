// Props and places for The Moonlit Timetable (N1), drawn the same way as anime-sets.js. Every name starts with n1. All original.
import { K, W, M, p, o, b } from './manga-props.js';
import { SET_PROPS, SET_GRIPS, SET_DIMS, SET_PLACES } from './anime-sets.js';
const L = (d, w = 2, s = K) => p(d, 'none', w, s), many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const say = (x, y, size, s, fill = K, more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${fill}" font-family="Hiragino Maru Gothic ProN,Hiragino Sans,Noto Sans JP,Yu Gothic,sans-serif" ${more}>${s}</text>`;
const flat = (x, y, w, h, f, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${more}/>`, down = (x, y, size, s, fill = K) => [...s].map((c, i) => say(x, y + i * size * 1.12, size, c, fill)).join('');
const INK = '#2A2433', RED = '#D8323C', WOOD = '#DDAA70', DARKWOOD = '#B98050', CREAM = '#FFF6E2', OLD = '#F3E4C0', FADED = '#8A7355';
const add = (name, art, [w, h], grip) => { SET_PROPS[name] = art; SET_DIMS[name] = [w, h]; if (grip) SET_GRIPS[name] = grip; };

// ---------- Paper ----------
// A survey map from before the dam: the railway along the bottom, a tiny station, and a path that climbs past a dozen houses.
const roof = (x, y, k = 1) => p(`M${x - 6 * k} ${y}l${6 * k}-${5 * k}l${6 * k} ${5 * k}z`, '#8A7355', 1.2) + b(x - 4.5 * k, y, 9 * k, 5 * k, W, 0, 1.2);
add('n1oldmap', b(-84, -54, 168, 108, OLD, 1, 2.6) + many(4, i => L(`M-80 ${-38 + i * 13}q40-${14 - i * 2} 84-${6 - i}t76-${10 - i * 2}`, .9, '#C9AE82')) + L('M-28-53v106M28-53v106', .8, '#DCC79C')
  + L('M-83 38q70-10 166-2', 4.4) + `<path d="M-83 38q70-10 166-2" fill="none" stroke="${OLD}" stroke-width="2" stroke-dasharray="6 6"/>` + b(-60, 24, 18, 7, '#D9A06B', 1, 1.6) + say(-50, 50, 7, '月見沢駅', INK)
  + `<path d="M-50 24q18-16 40-14t36-18t40-26" fill="none" stroke="${FADED}" stroke-width="2.600" stroke-dasharray="5 3"/>` + [[-38, 4], [-22, -4], [-20, 20], [-4, 20], [2, -8], [14, 8], [24, -20], [36, 2], [44, -24], [50, -4]].map(([x, y]) => roof(x, y)).join('') + roof(68, -38, 1.35)
  + say(-60, -40, 8, '測量図', FADED) + L('M-78-34h36', 1, FADED) + L('M76 46v-12M76 34l-3 5M76 34l3 5', 1.4, FADED), [86, 56], [0, 40, 60, 0]);
// One line, drawn by a hand that wasn't holding its breath.
add('n1wobbly', b(-84, -52, 168, 104, W, 1, 2.6) + [-34, -17, 0, 17, 34].map(y => L(`M-76 ${y}h152`, .8, '#C9C8CC')).join('') + L('M-50-42L-36-8q2 5 5 9t2 8t7 8t2 9t8 8t3 9', 3.2, RED), [86, 54]);
// A blank train diagram: a pale line for each station, an hour for each tall one. The line of a train is drawn over it.
const grid = [[-36, '楢沢'], [-18, ''], [0, '月見沢'], [18, ''], [36, '柊']].map(([y, n]) => L(`M-58 ${y}h136`, 1, '#A9BCC6') + (n ? say(-71, y + 2.500, 7, n, INK) : '')).join('') + many(7, i => L(`M${-52 + i * 21}-44v88`, .8, '#CBD6DC'));
add('n1sheet', b(-84, -52, 168, 104, W, 1, 2.6) + grid, [86, 54]);
add('n1stroke', L('M-34-36L10 36', 2.8, INK), [30, 40]);
add('n1cross', SET_PROPS.n1sheet + L('M-34-36L10 36', 2.8, INK) + L('M-36 36L22-36', 2.8, INK), [86, 54]);
const print = (x, y, t) => `<g transform="translate(${x} ${y}) rotate(${t}) scale(.55)" fill="${INK}"><path d="M0-2q8 0 11 8q2 8-5 8q-3 0-6-2q-3 2-6 2q-7 0-5-8q3-8 11-8z"/><ellipse cx="-12" cy="-5" rx="3.800" ry="5.200"/><ellipse cx="-4.500" cy="-11.500" rx="3.900" ry="5.600"/><ellipse cx="4.500" cy="-11.500" rx="3.900" ry="5.600"/><ellipse cx="12" cy="-5" rx="3.800" ry="5.200"/></g>`;
add('n1pawsheet', SET_PROPS.n1cross + many(8, i => print(-50 + i * 17, (i % 2 ? 8 : -4) + i * 1.5, 84)), [86, 54]);
add('n1sheetflat', `<g transform="matrix(1 0 -.5 .3 0 0)">${SET_PROPS.n1sheet.replace(/<text.*?<\/text>/g, '')}</g>`, [100, 18]);
// The red line, very large: it trembles until the long stop, and then it's straight.
add('n1redline', b(-84, -52, 168, 104, OLD, 1, 2.6) + [-30, 0, 30].map(y => L(`M-82 ${y}h164`, 1, '#CDB88E')).join('') + [-56, -28, 0, 28, 56].map(x => L(`M${x}-50v100`, .8, '#DCC79C')).join('') + L('M-84-20L-62 50M58-50L84 30', 2.2, INK)
  + L('M-52-50q4 5 4 9t6 9t2 8t7 8t3 9t6 7', 4, RED) + L('M-24 0q12-1.500 24 .5t24-.5', 4, RED) + L('M24 0L48 50', 4, RED) + o(-24, 0, 4.4, 4.4, RED, 0) + o(24, 0, 4.4, 4.4, RED, 0), [86, 54]);
// A page of the night duty book. One seal can be read, and somebody has made sure the other can't.
add('n1roster', b(-84, -52, 168, 104, OLD, 1, 2.6) + say(0, -38, 10, '宿直簿', INK) + [-30, -10, 10, 30].map(y => L(`M-76 ${y}h152`, 1, '#B99A6A')).join('') + L('M-76-30v80M-34-30v80M20-30v80M76-30v80', 1, '#B99A6A') + [[-17, '十四日'], [3, '十五日'], [23, '十六日'], [43, '十七日']].map(([y, t]) => say(-55, y, 8, t, INK)).join('')
  + [[-8, -20, '森'], [48, -20, '林'], [-8, 0, '源'], [-8, 20, '林'], [48, 20, '森'], [-8, 40, '辻'], [48, 40, '源']].map(([x, y, t]) => o(x, y, 7, 7, 'none', 0) + `<circle cx="${x}" cy="${y}" r="7" fill="none" stroke="${RED}" stroke-width="1.600"/>` + say(x, y + 3.2, 8.5, t, RED)).join('')
  + `<g fill="${RED}"><ellipse cx="48" cy="0" rx="11" ry="7" opacity=".55"/><ellipse cx="53" cy="2" rx="12" ry="5" opacity=".4"/><ellipse cx="46" cy="-1" rx="7" ry="7.500" opacity=".5"/></g>`, [86, 54]);
add('n1rulerback', b(-60, -11, 120, 22, '#E3BE78', 2, 2.4) + L('M-56-5q40 3 112-1M-56 6q50-3 112 0', .9, '#C79E56') + ['佐', '々', '木'].map((c, i) => say(-16 + i * 16, 5, 13, c, '#6B4420')).join(''), [62, 13]);
add('n1staffonly', b(-34, -21, 68, 42, W, 2, 2.4) + flat(-32.5, -19.5, 65, 9, RED) + say(0, 3, 10, '関係者以外', INK) + say(0, 15, 10, '立入禁止', INK), [36, 23], [0, 16, 90, 0]);

// The agreement to close the stretch that the lake would cover, and the name at the bottom of it.
const consent = b(-62, -54, 124, 108, OLD, 1, 2.6) + say(0, -38, 9, '水没区間廃止同意書', INK) + many(5, i => L(`M-50 ${-24 + i * 9}h${i === 4 ? 62 : 100}`, 1.2, '#B9A684')) + say(-22, 36, 8, '鉄道側責任者', FADED) + say(-14, 48, 10, '佐々木誠一', INK) + L('M-48 51.500h72', 1, FADED) + `<circle cx="38" cy="43" r="8" fill="none" stroke="${RED}" stroke-width="1.800"/>` + down(38, 41, 6, '佐木', RED);
add('n1consent', consent, [64, 56]);
add('n1consentflat', `<g transform="matrix(1 0 -.5 .3 0 0)">${consent.replace(/<text.*?<\/text>/g, '')}</g>`, [90, 18]);
// One end of the ruler, with the corner that lost to a pillar.
add('n1rulerchip', p('M-70-20H44L52-10l-5 6 7 9v15H-70z', '#F2D27A', 2.6) + many(9, i => L(`M${-58 + i * 12}-20v${i % 5 === 0 ? 16 : 9}`, 1.6)) + say(-58, 12, 9, '25', INK) + say(2, 12, 9, '30', INK), [72, 22]);
add('n1boxlabel', b(-66, -34, 132, 68, '#C08F58', 1, 2.6) + L('M-64-12q60 4 128 0M-64 14q66-5 128 1', 1, '#9C6E3E') + b(-46, -22, 92, 44, W, 1, 2) + `<g transform="rotate(-2)">${say(0, -3, 13, '月見沢分校', INK)}${say(-6, 14, 9, '一のはこ', INK)}</g>`, [68, 36]);

// ---------- Things ----------
add('n1flask', b(-9, -14, 18, 34, '#3F8F8A', 4, 2.2) + b(-9, -4, 18, 8, '#F6E7C8', 0, 1.4) + b(-10, -25, 20, 13, '#E9E4D8', 3, 2.2) + L('M9-6q9 2 0 14', 2.4), [14, 27], [0, 6, 82, 0]);
add('n1frameback', b(-34, -25, 68, 50, '#C98F5A', 1, 2.6) + b(-28, -19, 56, 38, '#B98050', 0, 1.6) + [[-28, 0, 90], [28, 0, 90], [0, -19, 0], [0, 19, 0]].map(([x, y, t]) => `<g transform="translate(${x} ${y}) rotate(${t})">${b(-5, -2, 10, 4, '#C3CDD6', 2, 1.2)}</g>`).join('') + p('M-7-8h14l4 24h-22z', '#A06A40', 1.8) + L('M-5-5h10', 1.2), [36, 27]);
// Notes to himself, in a hand as straight as a timetable, and the newest of them.
const pin = (x, y, w, h, fill, lines, t = 0) => `<g transform="translate(${x} ${y}) rotate(${t})">` + b(-w / 2, -h / 2, w, h, fill, 1, 1.8) + lines.map((s, i) => say(0, -h / 2 + 11 + i * 10, 7.5, s, INK)).join('') + o(0, -h / 2 + 2, 2, 2, RED, 1) + '</g>';
add('n1notes', pin(-42, -42, 46, 26, CREAM, ['ガスを', '止める'], -2) + pin(14, -46, 50, 26, W, ['薬は', '朝と夜'], 2) + pin(-40, -6, 50, 26, W, ['ごみ', '火曜日'], 3) + pin(18, -8, 42, 26, '#FFF1B8', ['鍵は', '右の棚'], -3) + pin(-36, 30, 44, 26, '#FFF1B8', ['電気を', '消す'], -2) + pin(20, 32, 54, 36, '#FFD9DC', ['月島さん', '六時半', '線'], 1), [70, 62]);
add('n1notenew', pin(0, 0, 54, 36, '#FFD9DC', ['月島さん', '六時半', '線'], -2), [30, 20]);
// A photo frame on its face, so only the back and its stand can be seen.
add('n1framedown', p('M-26 0l6-9h40l6 9z', DARKWOOD, 2.2) + p('M-9-9l3-5h12l3 5z', '#8C5C3A', 1.8) + L('M-19-4h38', 1.2, '#8C5C3A'), [28, 15]);
// A country bus stop: a round sign, and a timetable with three buses on it.
add('n1busstop', b(-15, -8, 30, 8, '#B5AEA1', 2, 2.4) + L('M0-8V-96', 6) + L('M0-8V-96', 2.6, '#C3CDD6') + o(0, -108, 19, 19, '#F4F6F8', 2.4) + flat(-18, -113, 36, 10, '#3F6EA8') + say(0, -105, 8, '湖畔', W) + b(-17, -84, 34, 42, CREAM, 1, 2) + say(0, -75, 6, '時刻表', INK) + L('M-15-71h30', 1, M) + [[-62, '8 10'], [-54, '12 30'], [-46, '17 20']].map(([y, t]) => say(0, y, 6, t, INK)).join(''), [22, 128]);

// A kitchen clock at thirteen minutes past midnight.
add('n1clock013', o(0, 0, 30, 30, '#F4EEE0', 3) + many(12, i => `<path d="M0-26v5" stroke="${K}" stroke-width="2" transform="rotate(${i * 30})"/>`) + `<path d="M0 3V-14" stroke="${K}" stroke-width="3.600" stroke-linecap="round" transform="rotate(6.5)"/><path d="M0 4V-21" stroke="${K}" stroke-width="2.400" stroke-linecap="round" transform="rotate(78)"/>` + o(0, 0, 2.6, 2.6, K, 0), [32, 32]);
// Eleven wooden boxes along a wall: five, four and two. Each has a paper label.
const crate = (x, y) => b(x - 17, y - 24, 34, 24, '#C08F58', 1, 2.2) + L(`M${x - 16} ${y - 12}h32`, 1, '#9C6E3E') + b(x - 9, y - 20, 18, 9, W, 0, 1.3) + L(`M${x - 6} ${y - 15.500}h12`, 1, FADED);
add('n1boxes', many(5, i => crate(-72 + i * 36, 0)) + many(4, i => crate(-54 + i * 36, -24)) + crate(-36, -48) + crate(0, -48), [92, 74]);
// One of the boxes, shut and with its lid off, and what the children put in them.
add('n1crate', b(-44, -26, 88, 52, '#C08F58', 1, 2.6) + b(-47, -34, 94, 10, '#CFA06A', 1, 2.4) + L('M-43-4h86M-43 12h86', 1.2, '#9C6E3E') + b(-18, -14, 36, 18, W, 0, 1.6), [48, 36]);
add('n1crateopen', p('M-44-26h88l-7-12h-74z', '#7A5636', 2.4) + b(-44, -26, 88, 52, '#C08F58', 1, 2.6) + L('M-43-8h86M-43 10h86', 1.2, '#9C6E3E') + b(-18, -18, 36, 18, W, 0, 1.6) + L('M-11-11h22M-11-6h15', 1.1, FADED), [46, 40]);
add('n1stone', p('M-22 6q-4-15 10-20q16-7 28 2q12 9 6 19q-6 9-24 8q-16 0-20-9z', '#A9B2B8', 2.4) + L('M-12-5q8-6 18-4M4 8q7 0 11-4', 1.3, '#8A949B'), [25, 18], [0, 8, 62, 0]);
add('n1childnote', `<g transform="rotate(4)">` + b(-34, -30, 68, 60, W, 1, 2.2) + L('M-33 0h66', 1, '#CFCBC2') + say(0, -16, 8, '川の石', INK) + say(0, -5, 7, 'いちばん', INK) + say(0, 11, 7, '遠くまで', INK) + say(0, 22, 7, 'とんだ 七回', INK) + '</g>', [38, 34]);
add('n1jar', b(-17, -18, 34, 42, '#E4F3F6', 6, 2.4) + b(-15, -28, 30, 11, '#C3A15E', 2, 2.2) + L('M-11-10v24M-6-10v8', 2, W) + b(-9, 0, 20, 12, '#FFF6E2', 0, 1.3) + L('M-5 4h12M-5 8h8', 1, FADED), [20, 30], [0, 20, 62, 0]);
// Seven things out of seven boxes, in a row: a stone, three grasshoppers, a mailbox lid, a bell, a collar, a jar and a diary.
const hopper = (x, y) => p(`M${x - 6} ${y}q5-5 12 0q-5 3-12 0z`, '#8C7A3A', 1.2) + L(`M${x - 2} ${y}l-3-6-3 7`, 1.1);
add('n1finds', `<g transform="translate(-62 -7) scale(.42)">${SET_PROPS.n1stone}</g>` + hopper(-44, -2) + hopper(-38, -7) + hopper(-34, -1) + b(-25, -14, 18, 14, '#C4574A', 1, 1.6) + L('M-22-9h12', 1.6, '#F4D9B0') + p('M-2-2q0-10 6-10t6 10z', '#E9B44C', 1.6) + o(4, 0, 1.8, 1.8, K, 0) + L('M4-12v-5', 1.6, RED) + `<ellipse cx="23" cy="-5" rx="9" ry="4.500" fill="none" stroke="${K}" stroke-width="4.600"/><ellipse cx="23" cy="-5" rx="9" ry="4.500" fill="none" stroke="#B5543E" stroke-width="2.200"/>` + o(23, 0, 2, 2, '#E9B44C', 1) + `<g transform="translate(43 -12) scale(.5)">${SET_PROPS.n1jar}</g>` + b(54, -18, 15, 18, '#5D7FA8', 1, 1.6) + b(57, -15, 9, 5, W, 0, 1), [74, 20]);
// A quilt to lay over somebody in bed: the same shape as the one on the futon.
add('n1quilt', p('M-56-34q72-12 160 0q6 14 0 28h-160q-8-14 0-28z', '#7C9BD0', 2.6) + L('M-40-33q-6 14 0 27M-6-37q-5 16 0 31M30-38q-4 16 0 32M66-37q-2 16 0 31', 1.3, '#5F7DB3'), [100, 30, 24, -20]);
// The class of the branch school, in brown and cream: eleven children, their teacher, and a girl at the end of the back row who's looking at something else.
const pupil = (x, y, k, i, look = 0) => { const dark = ['#5B4636', '#4A3A2E', '#6B5340'][i % 3], top = ['#B79E7C', '#D9C7A2', '#9A8467', '#C9B38C'][i % 4], girl = i % 2; return `<g transform="translate(${x} ${y}) scale(${k})">` + p('M-8 22l2-14h12l2 14z', top, 1.5) + (girl ? p('M-9 5q-3-16 9-16t9 16z', dark, 1.5) : '') + o(0, 0, 7.4, 7.6, '#EBD6B4', 1.5) + (girl ? p('M-7.500 0q-1-9 7.500-9t7.500 9q-4-5-7.500-5t-7.500 5z', dark, 1.2) : p('M-7.600-1q0-8 7.600-8t7.600 8q-7-4-15.200 0z', dark, 1.2)) + o(-2.6 + look, 1, 1, 1.3, K, 0) + o(2.6 + look, 1, 1, 1.3, K, 0) + L(look ? 'M1 4.500h2.500' : 'M-2 4q2 2 4 0', 1) + '</g>'; };
add('n1schoolphoto', b(-84, -56, 168, 112, '#FFF9EC', 1, 2.6) + flat(-77, -49, 154, 98, '#E6D3AE') + p('M-58-20L0-44L58-20z', '#8A7F8C', 1.8) + b(-52, -20, 104, 32, '#F6ECD6', 0, 1.8) + [-14, -8, -2, 4].map(y => L(`M-51 ${y}h102`, .9, '#8A7F8C')).join('') + [-40, -16, 24].map(x => b(x, -14, 15, 14, '#8A7F8C', 0, 1.6)).join('') + flat(-77, 26, 154, 23, '#CDB995')
  + [0, 1, 2, 3, 4].map(i => pupil(-34 + i * 19, 6, .95, [1, 2, 0, 4, 3][i], i === 4 ? 2.6 : 0)).join('') + [0, 1, 2, 3, 4, 5].map(i => pupil(-44 + i * 18.5, 26, 1, [2, 5, 4, 7, 6, 8][i])).join('')
  + `<g transform="translate(-62 2) scale(1.250)">` + p('M-9 38l3-28h12l3 28z', '#7E684C', 1.5) + o(0, 0, 7.4, 7.8, '#EBD6B4', 1.5) + p('M-7.600 0q-1-9 7.600-9t7.600 9q-4-5-7.600-5t-7.600 5z', '#8F8272', 1.2) + o(0, -10, 4, 3.4, '#8F8272', 1.3) + o(-2.6, 1, 1, 1.3, K, 0) + o(2.6, 1, 1, 1.3, K, 0) + L('M-2 4q2 2 4 0', 1) + '</g>', [86, 58], [0, 52, 32, 0]);
// The back of it, in pencil.
add('n1photoback', b(-84, -56, 168, 112, '#F4E9CF', 1, 2.6) + say(0, -4, 20, 'フミ、', '#7B7480') + say(0, 24, 20, 'わらって。', '#7B7480') + L('M-70-44q60 5 140-2M-66 46q70-5 134 1', 1, '#DCCBA4'), [86, 58], [0, 52, 32, 0]);
add('n1photocorner', b(-84, -56, 168, 112, '#FFF9EC', 1, 2.6) + `<svg x="-77" y="-49" width="154" height="98" viewBox="-77 -49 154 98">` + flat(-77, -49, 154, 98, '#E6D3AE') + b(-120, -60, 130, 84, '#CDB48A', 0, 2.4) + b(-50, -44, 34, 40, '#F2E6CC', 0, 1.8) + flat(-77, 34, 154, 20, '#CDB995') + pupil(-44, 2, 3.2, 4) + pupil(26, 4, 3.4, 3, 3.2) + '</svg>', [86, 58]);
// A bag of flour, and a rail that's been dusted with it: smooth, and then with one set of paw prints that goes out and comes back.
add('n1flour', p('M-20-24q20-6 40 0l3 50h-46z', W, 2.4) + b(-16, -10, 32, 20, '#7FA9C4', 1, 1.6) + say(0, 4, 10, '小麦粉', W) + L('M-18-20q18-5 36 0', 1.4), [24, 30], [0, 22, 62, 0]);
const rail = flat(-85, -56, 170, 112, '#6E7A5A') + many(5, i => b(-84 + i * 38, -50, 20, 100, '#6B4F3A', 1, 1.6)) + b(-88, -18, 176, 36, '#A9776A', 0, 2.4) + b(-88, -10, 176, 20, '#FBF7EE', 0, 1.6);
const trot = (x, y, t) => `<g transform="translate(${x} ${y}) rotate(${t}) scale(.34)" fill="#8D7B6A"><path d="M0-2q8 0 11 8q2 8-5 8q-3 0-6-2q-3 2-6 2q-7 0-5-8q3-8 11-8z"/><ellipse cx="-12" cy="-5" rx="3.800" ry="5.200"/><ellipse cx="-4.500" cy="-11.500" rx="3.800" ry="5.200"/><ellipse cx="4.500" cy="-11.500" rx="3.800" ry="5.200"/><ellipse cx="12" cy="-5" rx="3.800" ry="5.200"/></g>`;
add('n1railflour', `<svg x="-84" y="-54" width="168" height="108" viewBox="-84 -54 168 108">${rail}</svg>`, [86, 56]);
add('n1railpaws', `<svg x="-84" y="-54" width="168" height="108" viewBox="-84 -54 168 108">${rail}${many(7, i => trot(-76 + i * 17, -5 + i % 2 * 3, 90))}${many(7, i => trot(-68 + i * 17, 4 + i % 2 * 3, -90))}${trot(40, -3, 90)}${trot(40, 5, 90)}</svg>`, [86, 56]);
// What the camera took: an empty track by night, and Mike with their face turned up to something that isn't there.
add('n1nightshot', b(-84, -56, 168, 112, '#FFF9EC', 1, 2.6) + `<svg x="-77" y="-49" width="154" height="98" viewBox="-77 -49 154 98">` + flat(-77, -49, 154, 98, '#2B335C') + p('M-77 2q40-20 80-6t76-8v60H-77z', '#20294A', 0) + flat(-77, 14, 154, 40, '#3B4733') + L('M-77 26H77M-77 36H77', 2.6, '#8A5A3C') + '</svg>' + `<g transform="translate(-6 24)">` + p('M-12 2q-3-20 10-22q14 0 14 22z', W, 2) + p('M12 0q12-2 10-12', 'none', 3.4) + `<g transform="rotate(-16 0 -24)">` + o(0, -26, 12, 10.500, W, 2) + p('M-10-32l-2-9 8 4zM10-32l2-9-8 4z', '#E9A35A', 1.6) + p('M-10-34q10-9 20 0z', '#2E5FA3', 1.8) + o(-4, -27, 1.6, 2.4, K, 0) + o(4, -27, 1.6, 2.4, K, 0) + '</g></g>', [86, 58], [0, 52, 32, 0]);
// The page somebody cut out of the crew's ledger: the people who got on, with a tick for each. One's been crossed out, and one can't be read.
add('n1crewlist', b(-52, -56, 104, 112, OLD, 0, 2.6) + L('M-50.500-54V54', 2, W) + say(0, -41, 10, '乗客名簿', INK) + L('M-42-34h84', 1, FADED) + ['谷 トメ', '小沢 ヨシオ', '水野 澄子', '水野 作造'].map((n, i) => say(-10, -20 + i * 16, 9.5, n, INK) + (i < 3 ? L(`M28 ${-25 + i * 16}l3.500 5 8-11`, 2, RED) : L(`M-40 ${-23.5 + i * 16}h60`, 2.4, RED))).join('') + `<g fill="#8A6A48"><ellipse cx="-16" cy="42" rx="27" ry="8" opacity=".6"/><ellipse cx="-10" cy="43" rx="18" ry="9.500" opacity=".5"/></g>` + say(21, 46, 8, '外一名', INK) + L('M36 38l3.500 5 8-11', 2, RED), [54, 58], [0, 52, 40, 0]);
// A pocket notebook full of full moons.
add('n1moonbook', b(-74, -50, 148, 100, '#FFF6E2', 2, 2.6) + L('M0-50v100', 1.8) + many(70, i => { const c = i % 14, r = Math.floor(i / 14); return i < 66 ? o((c < 7 ? -64 : -56) + c * 9.2, -38 + r * 15, 3.2, 3.2, '#F4D35E', 1.1) : ''; }) + L('M-68 44h60M8 44h60', .9, '#CDB995'), [76, 52]);
// A cassette recorder on its back, with its microphone.
add('n1recorder', b(-34, -14, 68, 30, '#4B5563', 3, 2.4) + b(-20, -9, 32, 16, '#C3CDD6', 1, 1.8) + o(-12, -1, 4, 4, W, 1.4) + o(4, -1, 4, 4, W, 1.4) + many(4, i => b(-28 + i * 10, 10, 8, 5, i ? '#E9E4D8' : RED, 1, 1.2)) + many(3, i => L(`M18 ${-7 + i * 5}h11`, 1.6, '#9DABB6')), [36, 18]);
// A family grave, with the name cut into the stone and flowers on both sides.
add('n1grave', b(-30, -10, 60, 10, '#B9BEC2', 0, 2.2) + b(-22, -24, 44, 14, '#C9CED2', 0, 2.2) + b(-14, -76, 28, 52, '#D6DADD', 1, 2.4) + down(0, -66, 9, '佐々木家', INK) + [-25, 25].map(x => b(x - 3, -24, 6, 14, '#A8AEB3', 1, 1.6) + L(`M${x}-24v-12M${x}-26l-5-9M${x}-26l5-9`, 1.6, '#5E9E5C') + o(x, -38, 3, 3, '#F4D35E', 1.2) + o(x - 5, -35, 3, 3, W, 1.2) + o(x + 5, -35, 3, 3, W, 1.2)).join(''), [34, 78]);

// ---------- Places ----------
// The records room's big window by day and at dusk. The old one in anime-sets.js always has a moon in it.
const hour = (s, sky, hill, grass, weed, sun) => s.replaceAll('#26305C', sky).replaceAll('#1B2547', hill).replaceAll('#3A4630', grass).replaceAll('#7FA06A', weed).replaceAll('#FFF3C4', sun).replace(/<ellipse[^>]*rx="1\.5"[^>]*\/>/g, '');
SET_PLACES.n1lineday = () => hour(SET_PLACES.oldline(), '#CDEBF7', '#93B59B', '#B5D59A', '#5E9E5C', '#FFFFFF');
SET_PLACES.n1lineopen = () => hour(SET_PLACES.oldlineopen(), '#CDEBF7', '#93B59B', '#B5D59A', '#5E9E5C', '#FFFFFF').replaceAll('#F4FAFF', '#8A5A3C');
SET_PLACES.n1linedusk = () => hour(SET_PLACES.oldlineopen(), '#F7C48D', '#8A94B8', '#8FA878', '#5B7F58', '#FFF3C4').replaceAll('#F4FAFF', '#8A5A3C');
// Four days before the full moon: the left edge of it is still missing, and the rails have nothing to shine with.
SET_PLACES.n1linewax = () => SET_PLACES.oldlineopen().replaceAll('#F4FAFF', '#8A5A3C').replace(/<ellipse[^>]*fill="#FFF3C4"[^>]*\/>/, o(238, 30, 13, 13, '#FFF3C4', 0) + '<path d="M238 17a13 13 0 0 0 0 26q-13-13 0-26z" fill="#26305C"/>');
// The timetable office of fifty years ago, at night: wooden walls, a calendar, a big round clock and the moon.
SET_PLACES.n1nightoffice = wide => { const s = flat(-60, -60, 460, 320, '#8A7A86') + flat(-60, 96, 460, 64, '#6B5560') + L('M-60 96H400', 2.4) + many(16, i => L(`M${-50 + i * 30} 96V152`, 1, '#55424C'))
  + b(128, 2, 84, 84, '#26305C', 1, 3.4) + o(186, 26, 10, 10, '#FFF3C4', 0) + L('M170 2v84M128 44h84', 2.6, '#D9C7A6') + b(122, 84, 96, 7, '#B98050', 1, 2.2) + o(62, 26, 20, 20, '#F4EEE0', 2.8) + L('M62 26V12M62 26l9 5', 2.4) + b(14, 44, 26, 34, '#F4EEE0', 1, 1.8) + flat(15, 45, 24, 9, '#D2485A') + many(3, i => L(`M18 ${60 + i * 6}h18`, 1.2, M));
  return wide ? s + flat(-60, 152, 460, 110, '#7A5F4C') + L('M-60 152H400', 2.4) + L('M-60 170H400M-60 190H400', 1.1, '#5E4838') : `<g transform="translate(-59.500 -6) scale(1.350)">${s}</g>`; };
// The Sasakis' old shed: boards, one bare bulb, and nothing else but what's been left there.
SET_PLACES.n1shed = wide => { const s = flat(-60, -60, 460, 320, '#9A7B5C') + many(20, i => L(`M${-56 + i * 24}-60V152`, 1.2, '#7A5E44')) + flat(-60, 20, 460, 7, '#7A5E44') + L('M170-60V22', 1.6) + o(170, 30, 6, 8, '#FFF3C4', 2) + b(166, 18, 8, 6, '#5E5148', 1, 1.6) + `<ellipse cx="170" cy="34" rx="90" ry="60" fill="#FFF3C4" opacity=".22"/>`;
  return wide ? s + flat(-60, 152, 460, 110, '#7F6A55') + L('M-60 152H400', 2.4) : s; };
// A graveyard on a hill above the town, with other families' stones a little way off.
SET_PLACES.n1graveyard = wide => { const stone = (x, y, k) => b(x - 9 * k, y - 34 * k, 18 * k, 26 * k, '#C6CCD0', 1, 1.8) + b(x - 14 * k, y - 8 * k, 28 * k, 8 * k, '#B4BBC0', 0, 1.8);
  return flat(-60, -60, 460, 320, '#CDEBF7') + p('M-60 96q70-50 150-26t140-10t170 20V160H-60z', '#93B59B', 2.2) + flat(-60, 128, 460, 140, '#B5D59A') + L('M-60 128H400', 2.2) + [40, 82, 262, 304].map(x => stone(x, 144, 1)).join('') + p('M140 200q20-40 24-72h14q4 32 24 72z', '#DCD3C2', 1.8); };
