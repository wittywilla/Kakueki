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

// ---------- Places ----------
// The records room's big window by day and at dusk. The old one in anime-sets.js always has a moon in it.
const hour = (s, sky, hill, grass, weed, sun) => s.replaceAll('#26305C', sky).replaceAll('#1B2547', hill).replaceAll('#3A4630', grass).replaceAll('#7FA06A', weed).replaceAll('#FFF3C4', sun).replace(/<ellipse[^>]*rx="1\.5"[^>]*\/>/g, '');
SET_PLACES.n1lineday = () => hour(SET_PLACES.oldline(), '#CDEBF7', '#93B59B', '#B5D59A', '#5E9E5C', '#FFFFFF');
SET_PLACES.n1lineopen = () => hour(SET_PLACES.oldlineopen(), '#CDEBF7', '#93B59B', '#B5D59A', '#5E9E5C', '#FFFFFF').replaceAll('#F4FAFF', '#8A5A3C');
SET_PLACES.n1linedusk = () => hour(SET_PLACES.oldlineopen(), '#F7C48D', '#8A94B8', '#8FA878', '#5B7F58', '#FFF3C4').replaceAll('#F4FAFF', '#8A5A3C');
// The timetable office of fifty years ago, at night: wooden walls, a calendar, a big round clock and the moon.
SET_PLACES.n1nightoffice = wide => { const s = flat(-60, -60, 460, 320, '#8A7A86') + flat(-60, 96, 460, 64, '#6B5560') + L('M-60 96H400', 2.4) + many(16, i => L(`M${-50 + i * 30} 96V152`, 1, '#55424C'))
  + b(128, 2, 84, 84, '#26305C', 1, 3.4) + o(186, 26, 10, 10, '#FFF3C4', 0) + L('M170 2v84M128 44h84', 2.6, '#D9C7A6') + b(122, 84, 96, 7, '#B98050', 1, 2.2) + o(62, 26, 20, 20, '#F4EEE0', 2.8) + L('M62 26V12M62 26l9 5', 2.4) + b(14, 44, 26, 34, '#F4EEE0', 1, 1.8) + flat(15, 45, 24, 9, '#D2485A') + many(3, i => L(`M18 ${60 + i * 6}h18`, 1.2, M));
  return wide ? s + flat(-60, 152, 460, 110, '#7A5F4C') + L('M-60 152H400', 2.4) + L('M-60 170H400M-60 190H400', 1.1, '#5E4838') : `<g transform="translate(-59.500 -6) scale(1.350)">${s}</g>`; };
