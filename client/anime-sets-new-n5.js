// Props and places for the new N5 anime series. They join the ones in anime-sets.js, in the same form and already in color. All original.
import { SET_PROPS, SET_GRIPS, SET_DIMS, SET_PLACES } from './anime-sets.js';
import { K, W, M, p, o, b } from './manga-props.js';
const L = (d, w = 2, s = K) => p(d, 'none', w, s), many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const say = (x, y, size, s, fill = K, more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${fill}" font-family="Hiragino Maru Gothic ProN,Hiragino Sans,Noto Sans JP,Yu Gothic,sans-serif" ${more}>${s}</text>`;
const flat = (x, y, w, h, f, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${more}/>`, at = (x, y, k, s, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">${s}</g>`;
const INK = '#2A2433', WOOD = '#DDAA70', DARKWOOD = '#B98050', CREAM = '#FFF6E2';
const add = (name, art, [w, h], grip) => { SET_PROPS[name] = art; SET_DIMS[name] = [w, h]; if (grip) SET_GRIPS[name] = grip; };
const all = f => flat(-60, -260, 460, 520, f), near = f => `<g transform="translate(-59.500 -6) scale(1.350)">${f}</g>`, floor = (f, line = 152) => flat(-60, line, 460, 110, f) + L(`M-60 ${line}H400`, 2.4);

// ---------- Half Past Three ----------
// A round bun, as wide as 26. Plates of them, and what's left of one.
const bun = (x, y, k = 1) => at(x, y, k, p('M-13 5q-2-16 13-16t13 16q-13 5-26 0z', '#E9A552', 2) + L('M-7-4q3-4 8-4', 1.6, '#FFDCA0') + o(1, -7, 1, .8, '#FFF3D0', 0) + o(5, -5, 1, .8, '#FFF3D0', 0) + o(-3, -8, 1, .8, '#FFF3D0', 0));
const dish = p('M-40 6q40 12 80 0l-9 9q-31 6-62 0z', '#F4F8FA', 2.2) + o(0, 6, 40, 6, '#FFFFFF', 2.2) + o(0, 6, 28, 3.6, '#E6EEF2', 0);
const crumbs = [[-16, 5], [-6, 8], [4, 5], [13, 8], [20, 5], [-22, 7]].map(([x, y], i) => o(x, y, 1.5 + i % 2 * .6, 1.2, '#C98436', 0)).join('');
add('xn5plate', dish + crumbs, [42, 14]);
add('xn5bun', bun(0, 0), [14, 11], [0, 4, 100, 0]);
add('xn5bread1', dish + bun(0, 2, 1.15), [42, 20]);
add('xn5bread2', dish + bun(-15, 3, 1.05) + bun(15, 3, 1.05), [42, 20]);
add('xn5bread3', dish + bun(-17, 3) + bun(17, 3) + bun(0, -9), [42, 26]);
// A hill of bread: rows that get shorter towards the top.
const hill = (rows, k) => rows.map((n, r) => many(n, i => bun((i - (n - 1) / 2) * 23 * k + (r % 2 ? 2 : -1), -r * 14 * k, k))).join('');
add('xn5bread10', dish + at(0, 3, .82, hill([4, 3, 2, 1], 1)), [44, 46]);
add('xn5hill', hill([9, 8, 7, 6, 5, 4, 3, 2, 1], 1.15), [124, 140]);
add('xn5crumbs', [[0, 0], [5, 3], [1, 6], [8, -1]].map(([x, y]) => o(x, y, 1.8, 1.5, '#B8712A', .6)).join(''), [6, 5]);
// Notes, each in its writer's own hand: Natsumi's is round and orange, Tsutomu's is square and blue, and the third is thin and violet.
const note = (lines, c, paper, pin) => b(-44, -30, 88, 62, paper, 2, 2.4) + (pin ? o(0, -27, 3.4, 3.4, '#E8604C', 1.4) : '') + lines.map((s, i) => say(0, -8 + i * 19, 12.5, s, c)).join('');
add('xn5notea', note(['パンです。', 'どうぞ。'], '#C4581E', '#FFF6D8'), [46, 33]);
add('xn5noteb', note(['パンが', 'ありません。'], '#2C4E86', '#F4F8FA'), [46, 33]);
add('xn5notec', note(['いつも、', 'おいしいです。'], '#7A4FA0', '#F3ECFA').replaceAll('font-size="12.5"', 'font-size="11"'), [46, 33]);
add('xn5slip', b(-9, -6, 18, 12, '#FFFDF2', 1, 1.6) + L('M-5-2h10M-5 2h7', 1.2, '#C4581E'), [10, 7], [0, 5, 100, 0]);
add('xn5slipc', b(-9, -6, 18, 12, '#EADDF6', 1, 1.6) + L('M-5-2h10M-5 2h7', 1.2, '#7A4FA0'), [10, 7], [0, 5, 100, 0]);
// Aoi's notes, in thin violet letters. The long one is for both of them.
const violet = (lines, size = 11, w = 88, h = 62) => b(-w / 2, -h / 2 + 1, w, h, '#F3ECFA', 2, 2.4) + lines.map((s, i) => say(0, (i - (lines.length - 1) / 2) * (size + 7) + size * .4 + 1, size, s, '#7A4FA0')).join('');
add('xn5noteask', violet(['なつみさんは、', 'なんじに', 'おきますか。'], 10.5), [46, 33]);
add('xn5notehot', violet(['あついです。'], 12, 88, 40), [46, 22]);
add('xn5notenot', violet(['おばけじゃ', 'ありません！'], 12), [46, 33]);
add('xn5notehome', violet(['いってらっしゃい。', 'おかえりなさい。', 'あおい'], 10.5, 112, 70), [58, 37]);
// Shoes that haven't been anywhere for years, with a spider's web between them.
const shoe = x => p(`M${x - 13} 0v-9q0-5 5-5h7q2 7 14 8q4 2 3 6z`, '#8C8C9C', 2) + L(`M${x - 3}-11l5-2M${x}-8l5-2`, 1.2, '#E8E8EE') + L(`M${x - 13} 0h29`, 2.6);
add('xn5oldshoes', shoe(-18) + shoe(18) + L('M-26-14Q-4-20 10-14M-22-10Q-4-14 10-10M-20-17L-4-12L8-17M-4-20V-8', .9, '#B8B8C4') + [-20, 0, 14].map((x, i) => o(x, -4 - i % 2 * 3, 1, 1, '#D8D8E0', 0)).join(''), [36, 22]);
add('xn5noteunder', violet(['テーブルの', 'したは、', 'さむいですか。'], 11), [46, 33]);
add('xn5noteday', violet(['きょうは、', 'やすみですね。'], 11.5), [46, 33]);
add('xn5notelook', violet(['あしたも、', 'みますか。'], 12), [46, 33]);
add('xn5noteok', violet(['だいじょうぶ', 'ですか。'], 12), [46, 33]);
// The day, hour by hour: when Natsumi is out (orange), when Tsutomu is out (blue), and the half hour when both are.
const hour = (x, n) => L(`M${x} -34v66`, .8, '#C9B48E') + say(x, -38, 8, n);
add('xn5plan', b(-116, -58, 232, 116, '#FFFDF2', 3, 2.4) + hour(-40, '3:30') + hour(22, '17:00') + hour(40, '') + say(54, -38, 8, '17:30') + say(-88, -12, 9.5, 'なつみ', '#C4581E') + say(-88, 22, 9.5, 'つとむ', '#2C4E86') + b(-40, -24, 80, 18, '#F2A06C', 2, 1.6) + b(-64, 10, 24, 18, '#7FA6CC', 2, 1.6) + b(22, 10, 82, 18, '#7FA6CC', 2, 1.6) + `<rect x="21" y="-30" width="20" height="64" rx="3" fill="#FFE58A" opacity=".55"/>` + say(31, 50, 12, '！', '#E8604C'), [118, 60]);
// Clean washing, folded, and a plate of curry for each of them.
add('xn5laundry', b(-28, -14, 56, 14, '#F2A06C', 4, 2) + b(-26, -27, 52, 13, '#7FA6CC', 4, 2) + b(-24, -39, 48, 12, '#B79AD0', 4, 2) + b(-22, -50, 44, 11, '#FFFDF5', 4, 2) + L('M-10-7h30M-8-20h28M-6-33h24M-6-44h22', 1, '#5A4A5A'), [30, 51]);
add('xn5curry', p('M-32 2q32 12 64 0l-8 8q-24 6-48 0z', '#F4F8FA', 2.2) + o(0, 2, 32, 6, '#FFFFFF', 2.2) + p('M-26 1q2-15 17-14q10 1 9 14z', '#FFFDF5', 1.8) + p('M0 1q0-9 10-9q15 0 16 8q-10 6-26 1z', '#B8701F', 1.8) + o(10, -3, 3, 2.2, '#F08A3C', 1) + o(18, 0, 2.6, 2, '#E8C25A', 1) + `<g class="f-steam">${L('M-8-20q-4-5 0-9t0-9M8-18q-4-5 0-9t0-9', 1.4, '#B9AE9C')}</g>`, [34, 24]);
add('xn5sign', p('M-58 6l-8 26h132l-8-26z', '#E6DCF0', 2) + b(-62, -30, 124, 52, '#FFFDF2', 3, 2.4) + say(0, -12, 11, 'あおいさんの じかん', '#7A4FA0') + say(0, 9, 14, '5:00〜5:30', INK), [66, 33]);
// Aoi from the knees down: soft purple trousers, and socks that don't match. With a mop, in the second one.
const leg = (x, c) => p(`M${x - 13}-165h26l-2 145h-22z`, '#8C7AB0', 2.6) + p(`M${x - 11}-22h22v12q12 2 12 10h-34z`, c, 2.6) + L(`M${x - 11}-15h22`, 1.6, '#FFF');
add('xn5legs', leg(-20, '#F4C24D') + leg(22, '#6FA8D8'), [46, 172]);
add('xn5mop', L('M0-100V-16', 7) + L('M0-100V-16', 3.6, WOOD) + p('M-22 0q2-18 22-18t22 18z', '#E8F0F4', 2.4) + L('M-14-2l4-10M-4-2l2-12M6-2v-12M14-2l-2-9', 1.2, '#9FB4BE'), [24, 102]);
add('xn5shine', [[-22, 0, 9], [4, -8, 6], [22, 4, 8]].map(([x, y, k]) => `<path d="M${x} ${y - k}q1 ${k - 1} ${k} ${k}q-${k - 1} 1-${k} ${k}q-1-${k - 1}-${k}-${k}q${k - 1}-1 ${k}-${k}z" fill="#FFFBE0" stroke="#D9A93C" stroke-width="1.2"/>`).join(''), [32, 18]);
add('xn5legsmop', L('M-62-165V-16', 7) + L('M-62-165V-16', 3.6, WOOD) + p('M-84 0q2-18 22-18t22 18z', '#E8F0F4', 2.4) + L('M-76-2l4-10M-66-2l2-12M-56-2v-12M-48-2l-2-9', 1.2, '#9FB4BE') + leg(-16, '#F4C24D') + leg(28, '#6FA8D8'), [86, 172]);
add('xn5thermo', b(-70, -16, 140, 32, '#F4F8FA', 14, 2.6) + b(-44, -10, 62, 20, '#DDEBD2', 3, 1.8) + say(-13, 5.5, 15, '38.5', '#3A4A3A') + p('M69-9q22 2 24 9q-2 7-24 9z', '#C9D4DA', 2.2) + o(40, 0, 7, 7, '#F0806C', 1.8), [94, 17]);
add('xn5okayu', b(-26, -8, 52, 24, '#8C5A44', 8, 2.4) + o(0, -8, 27, 6, '#FFFDF5', 2.2) + o(3, -9, 3.6, 2.6, '#E8604C', 1.2) + b(-34, -2, 9, 7, '#8C5A44', 2, 2) + b(25, -2, 9, 7, '#8C5A44', 2, 2) + `<g class="f-steam">${L('M-8-20q-4-5 0-9t0-9M8-20q-4-5 0-9t0-9', 1.6, '#B9AE9C')}</g>`, [36, 40]);
add('xn5ice', p('M-44-52h88l-10 52h-68z', '#8FB8CC', 2.8) + L('M-42-40h84', 1.6, '#5E8CA4') + [[-26, -58, -12], [-4, -64, 10], [20, -58, -6], [8, -78, 14], [-16, -76, -8]].map(([x, y, a]) => at(x, y, 1, b(-10, -10, 20, 20, '#DDF2FA', 3, 2) + L('M-5-5h6', 1.6, '#FFF'), a)).join(''), [46, 92]);
// Aoi's drawing: a guard and a baker at the front door, under a clock.
add('xn5sketch', b(-62, -46, 124, 92, '#FFFDF5', 2, 2.4) + `<g opacity=".9">${o(0, -28, 8, 8, '#FFFDF5', 1.6, '#7A4FA0') + L('M0-28v6M0-28h4', 1.4, '#7A4FA0') + o(-30, -2, 13, 13, '#FFF3E6', 1.8, '#7A4FA0') + p('M-44-6q0-13 14-13t14 13z', '#8FB0D6', 1.8, '#7A4FA0') + L('M-35 0v2M-26 0v2M-34 6q4 3 8 0M-44 34q0-22 14-22t14 22', 1.8, '#7A4FA0') + p('M16 8q-2-24 14-24t14 24q-3-12-14-12t-14 12z', '#E9A88C', 1.8, '#7A4FA0') + L('M26-1v2M34-1v2M26 6q4 3 8 0M16 34q0-22 14-22t14 22M19 6q2 8 11 8t11-8', 1.8, '#7A4FA0')}</g>`, [64, 48]);
// A piece of bread in the shape of a very friendly ghost.
add('xn5ghostbun', p('M-15 10v-14q0-16 15-16t15 16v14l-5-4l-5 4l-5-4l-5 4l-5-4z', '#E9A552', 2) + o(-5, -6, 1.8, 2.6, INK, 0) + o(5, -6, 1.8, 2.6, INK, 0) + o(0, 0, 2.4, 2, INK, 0) + L('M-10-12q3-5 7-6', 1.6, '#FFDCA0'), [16, 21], [0, 4, 100, 0]);
// Somebody under a blanket, in a hurry. Only two odd socks show.
add('xn5blanket', L('M-12-8V-2M12-8V-2', 7) + L('M-12-8V-3M12-8V-3', 4, '#F0B8A0') + p('M-20 0q0-7 9-7t8 7z', '#F4C24D', 2) + p('M4 0q0-7 9-7t8 7z', '#6FA8D8', 2) + p('M-34-8q-6-60 8-92q6-20 26-20t26 20q14 32 8 92q-8 6-16 0q-10 6-18 0q-9 6-17 0q-9 6-17 0z', '#B79AD0', 2.6) + [[-16, -40], [10, -56], [-6, -84], [18, -26], [14, -92], [-22, -66]].map(([x, y]) => o(x, y, 4, 4, '#E7DAF3', 0)).join('') + L('M-6-112q-10 30-12 60M12-108q8 30 8 56', 1.4, '#8C6FAE'), [38, 122]);
add('xn5torch', `<path d="M14-7l84-34v82l-84-34z" fill="#FFF0A8" opacity=".55"/>` + b(-18, -5, 24, 10, '#4A5A78', 3, 2) + p('M6-5l9-4v18l-9-4z', '#F4C24D', 2) + o(-6, 0, 2, 2, '#F0554A', 1), [20, 9], [-8, 0, 90, 0]);
add('xn5tray', b(-46, 0, 92, 6, '#A9774A', 2, 2.2) + [-30, -10, 10, 30].map(x => bun(x, -4, .78)).join('') + [-20, 0, 20].map(x => bun(x, -14, .78)).join(''), [48, 20], [0, 4, 100, 0]);
// The dining table. The floor is at y = 0.
add('xn5table', L('M-72-50V0M72-50V0', 8) + L('M-72-50V-2M72-50V-2', 3.6, DARKWOOD) + b(-86, -62, 172, 12, WOOD, 3, 2.6) + L('M-78-57H40', 1.2, '#F3CFA0'), [88, 63]);
add('xn5worktop', b(-120, -56, 240, 56, '#EFE3CF', 0, 2.6) + b(-126, -66, 252, 12, '#D9DEE4', 2, 2.6) + L('M-60-54V0M0-54V0M60-54V0', 1.6, '#C9B48E') + [-30, 30, 90, -90].map(x => L(`M${x - 8}-40h16`, 2.4, '#A9774A')).join(''), [128, 67]);
add('xn5stool', L('M-13-24L-17 0M13-24L17 0', 6) + L('M-13-24L-17-2M13-24L17-2', 2.6, DARKWOOD) + b(-19, -30, 38, 8, '#F0806C', 3, 2.4), [20, 31]);
// Light from under a door (in the dining room, the one in the middle).
add('xn5glow', `<path d="M-26 0h52l16 22h-84z" fill="#FFE58A" opacity=".75"/>` + flat(-26, -3, 52, 4, '#FFF6C8'), [42, 24]);

// The dining room: three bedroom doors in a row. Two have a name on them.
const door = (x, c, name, ink) => b(x - 33, 14, 66, 138, '#C9955F', 0, 2.6) + b(x - 28, 20, 56, 132, c, 0, 2) + b(x - 19, 62, 38, 34, 'none', 1, 1.4) + b(x - 19, 104, 38, 38, 'none', 1, 1.4) + o(x + 21, 92, 2.8, 2.8, '#F4C24D', 1.4) + (name ? b(x - 20, 34, 40, 16, CREAM, 3, 1.6) + say(x, 46, 10.5, name, ink) : o(x - 16, 42, 1.4, 1.4, '#8C6A48', 0) + o(x + 16, 42, 1.4, 1.4, '#8C6A48', 0));
const dining = () => all('#F7EBD2') + many(20, i => flat(-60 + i * 24, -60, 8, 212, '#F2E2C2')) + L('M-60-4H400', 1.6, '#D9BE8C') + door(58, '#F2B48C', 'なつみ', '#C4581E') + door(170, '#C7B9A2', '', '') + door(282, '#9DB9D6', 'つとむ', '#2C4E86');
SET_PLACES.xn5dining = wide => wide ? dining() + floor('#D9B383') + L('M-60 170H400M-60 190H400M20 152v18M140 152v18M250 152v18M80 170v20M200 170v20M310 170v20', 1, '#B98E5E') : near(dining());
// The front door, open onto the small hours, and the stone floor where shoes come off. A clock says half past three.
const clockAt = (x, y, r, hh, mm) => { const h = (hh % 12 + mm / 60) * Math.PI / 6, m = mm * Math.PI / 30; return o(x, y, r, r, '#FFFDF5', 2.6) + many(12, i => { const a = i * Math.PI / 6; return L(`M${(x + Math.sin(a) * r * .8).toFixed(1)} ${(y - Math.cos(a) * r * .8).toFixed(1)}L${(x + Math.sin(a) * r * .9).toFixed(1)} ${(y - Math.cos(a) * r * .9).toFixed(1)}`, i % 3 ? 1 : 2); }) + L(`M${x} ${y}L${(x + Math.sin(h) * r * .5).toFixed(1)} ${(y - Math.cos(h) * r * .5).toFixed(1)}`, 3.2) + L(`M${x} ${y}L${(x + Math.sin(m) * r * .74).toFixed(1)} ${(y - Math.cos(m) * r * .74).toFixed(1)}`, 2.2) + o(x, y, 1.8, 1.8, INK, 0); };
const entry = () => all('#F3E6D0') + flat(-60, -60, 92, 212, '#26305C') + [[-20, 20], [6, 44], [-34, 70], [16, 10], [-6, 92]].map(([x, y]) => o(x, y, 1.4, 1.4, '#FFF', 0)).join('') + o(8, 66, 7, 7, '#FFF3C4', 0) + p('M-60 130q40-10 90 0v24H-60z', '#1B2547', 0) + b(26, -10, 12, 162, '#B98050', 0, 2.4) + p('M38-4l26 12v140l-26 4z', '#4F7F9E', 2.6) + o(57, 84, 2.6, 3.6, '#F4C24D', 1.4)
  + clockAt(170, 36, 20, 3, 30) + b(262, 84, 70, 68, WOOD, 1, 2.4) + L('M262 106H332M262 128H332M297 84V152', 1.6) + b(258, 78, 78, 8, '#E9BE86', 1, 2.2) + at(284, 77, .8, p('M-9 0l2-16h14l2 16z', '#4FA59C', 2) + L('M0-16q-4-12-10-14M0-16q2-12 8-16M0-16v-16', 1.8, '#5E9E5C') + o(0, -34, 4, 4, '#F5A3B8', 1.4) + o(-10, -31, 3.6, 3.6, '#F5A3B8', 1.4) + o(9, -33, 3.6, 3.6, '#F5A3B8', 1.4)) + L('M150 78h40', 3, DARKWOOD) + [158, 180].map(x => L(`M${x} 78v7q0 4 5 3`, 2)).join('');
// Aoi's gray shoes have stood in front of the cupboard since the first episode, and nobody has asked about them.
SET_PLACES.xn5entry = wide => wide ? entry() + floor('#C9C2B8') + L('M-60 174H400M40 152l-20 50M110 152l-10 50M180 152v50M250 152l10 50M320 152l20 50', 1, '#A9A196') + at(304, 172, .82, SET_PROPS.xn5oldshoes) : near(entry());
// The bakery where Natsumi works, before it opens.
const shelf = y => L(`M-60 ${y}H206`, 4) + L(`M-60 ${y}H206`, 1.6, WOOD) + many(9, i => bun(-44 + i * 29, y - 7, .9));
const bakery = () => all('#FBEBCF') + b(-60, -60, 268, 212, '#EAD0A2', 0, 2.2) + shelf(28) + shelf(70) + shelf(112) + b(226, 20, 96, 132, '#C4705A', 2, 2.6) + many(5, r => L(`M226 ${42 + r * 22}H322`, 1, '#8C4A3A') + L(`M${250 + r % 2 * 20} ${20 + r * 22}v22M${290 + r % 2 * 14} ${20 + r * 22}v22`, 1, '#8C4A3A')) + p('M242 108v-26q0-20 32-20t32 20v26z', '#3B2A2A', 2.6) + p('M252 106q4-16 10-10q4-16 12-4q6-12 12 2q8-4 10 12z', '#F29A3C', 1.6, '#D8582C') + p('M266 106q4-10 8-4q6-8 10 4z', '#FFD978', 0);
SET_PLACES.xn5bakery = wide => wide ? bakery() + floor('#D9C7A6') + L('M-60 172H400', 1, '#B9A67E') : near(bakery());

// Under the dining table: its top is the ceiling, and its legs are the walls.
const under = () => all('#CDB79A') + many(20, i => flat(-60 + i * 24, -60, 8, 212, '#C4AC8C')) + floor('#B48D60', 150) + L('M-60 170H400M30 150v20M150 150v20M270 150v20M90 170v30M210 170v30', 1, '#8C6A48') + b(-70, -70, 480, 100, '#A9774A', 0, 2.8) + L('M-60 18H400', 1.4, '#8C5C38') + b(-26, 30, 24, 172, DARKWOOD, 0, 2.8) + b(342, 30, 24, 172, DARKWOOD, 0, 2.8);
SET_PLACES.xn5under = () => under();

// ---------- What's This, Koko? ----------
// Gen, who isn't here any more, in a frame on the wall. And the same photo close up.
const gen = o(0, 2, 12, 13, '#F4CBA6', 1.8) + p('M-10 6q-1 18 10 20q11-2 10-20q-4 4-10 3q-6 1-10-3z', '#F4F1EC', 1.8) + L('M-7 0q2-3 4 0M3 0q2-3 4 0', 1.6) + L('M-3 9q3 2.500 6 0', 1.4) + o(-12, 3, 2.4, 3.4, '#F4CBA6', 1.4) + o(12, 3, 2.4, 3.4, '#F4CBA6', 1.4);
const frame = `<g>${b(-23, -25, 46, 54, '#8A5A3A', 2, 2.4) + b(-18, -20, 36, 44, '#DCE8E4', 1, 1.6)}<clipPath id="xn5gen"><rect x="-17" y="-19" width="34" height="42"/></clipPath><g clip-path="url(#xn5gen)">${p('M-20 30q2-14 20-14t20 14z', '#8C9460', 1.8) + gen}</g></g>`;
add('xn5photogen', frame, [24, 30]);
const living = () => all('#F6E6C8') + many(12, i => flat(-50 + i * 38, -260, 2, 412, '#EEDBB6')) + flat(-60, 140, 460, 12, '#E2C79A') + L('M-60 140H400', 1.6)
  + b(14, 22, 66, 62, '#FFFDF5', 2, 2.6) + flat(18, 26, 58, 54, '#BFE3F2') + p('M18 70q14-12 28-5t30-4v19h-58z', '#9CCB8A', 0) + L('M47 22v62M14 53h66', 2.2) + L('M10 86h74', 3.4)
  + at(170, 46, 1, frame) + o(236, 42, 17, 17, '#FFFDF5', 2.6) + L('M236 42V30M236 42h8', 2.2) + o(236, 42, 1.6, 1.6)
  + b(272, 74, 90, 78, WOOD, 3, 2.8) + b(278, 80, 78, 30, '#FFF6E2', 2, 2) + b(278, 114, 37, 32, '#E8BC84', 2, 1.8) + b(319, 114, 37, 32, '#E8BC84', 2, 1.8) + o(310, 130, 2, 2, '#FFE39A', 1.2) + o(324, 130, 2, 2, '#FFE39A', 1.2);
SET_PLACES.xn5living = wide => wide ? living() + floor('#D9B383') + L('M-60 170H400M-60 190H400M30 152v18M150 152v18M260 152v18M90 170v20M210 170v20M320 170v20', 1, '#B98E5E') : near(living());
// Koko's box: shut, and open. The open one is drawn in front of whoever is inside.
add('xn5parcel', b(-38, -50, 76, 50, '#D9A868', 2, 2.6) + flat(-7, -49, 14, 48, '#EFD3A0') + L('M-38-36h76', 1.4, '#A97A42') + b(14, -30, 18, 13, '#FFFDF5', 1, 1.4) + L('M17-26h12M17-22h8', 1, '#7A6A5A'), [40, 52], [0, -25, 90, 0]);
add('xn5openbox', p('M-38-42l-16 12 4 5 14-9zM38-42l16 12-4 5-14-9z', '#C89452', 2.2) + b(-38, -42, 76, 42, '#D9A868', 2, 2.6) + b(14, -28, 18, 13, '#FFFDF5', 1, 1.4) + L('M17-24h12M17-20h8', 1, '#7A6A5A'), [55, 44]);
// Names on paper, stuck on everything in the house.
const label = (word, w = word.length * 11 + 12) => b(-w / 2, -9, w, 18, '#FFF9D6', 2, 1.8) + say(0, 4, 10.5, word, '#33658A');
for (const [name, word] of Object.entries({ box: 'はこ', clock: 'とけい', phone: 'でんわ', photo: 'しゃしん', person: 'ひと', umbrella: 'かさ', window: 'まど', table: 'テーブル', koko: 'ココ', robot: 'ロボット', mirror: 'かがみ' })) add('xn5l' + name, label(word), [word.length * 5.5 + 7, 10], [0, 0, 100, 0]);
// An old telephone with a cord, and two teacups: hers is red, and his is blue.
add('xn5oldphone', p('M-22 0q2-16 10-20h24q8 4 10 20z', '#4F6F68', 2.4) + o(0, -9, 7, 7, '#FFFDF5', 1.8) + o(0, -9, 2, 2, '#4F6F68', 1) + p('M-25-20q0-10 12-10h26q12 0 12 10l-9 2q-2-5-6-5h-20q-4 0-6 5z', '#5E8279', 2.4), [26, 31]);
const yunomi = (c, c2) => p('M-10-20h20l-2 20h-16z', c, 2.2) + o(0, -20, 10, 2.6, '#FFFDF5', 1.8) + L('M-9-12h18M-8.500-7h17', 1.4, c2);
add('xn5bluecup', yunomi('#5E86B8', '#DCE8F4'), [11, 23], [0, -8, 100, 0]); add('xn5redcup', yunomi('#C8614F', '#F8E2D8'), [11, 23], [0, -8, 100, 0]);
add('xn5steam', `<g class="f-steam">${L('M-4 0q-4-5 0-9t0-9M4 0q-4-5 0-9t0-9', 1.5, '#B9AE9C')}</g>`, [8, 20]);
// A small brass key with a paper tag, and the letter Gen left on Koko's back.
const key = tag => at(0, 0, 1, o(-18, 0, 8, 8, '#E3B34C', 2.4) + o(-18, 0, 3, 3, '#FFF6E2', 1.6) + p('M-10-2.500h30v9h-4v-4h-4v6h-4v-6h-18z', '#E3B34C', 2.2) + (tag ? L('M-25 4q-6 6-4 12', 1.4) + b(-40, 15, 20, 16, '#FFFDF5', 2, 1.8) + say(-30, 27, 11, tag, '#33658A') : ''));
add('xn5key', key(''), [27, 9], [-16, 0, 60, 0]); add('xn5keytag', key('1'), [40, 32]);
add('xn5yone', b(-46, -28, 92, 56, '#FFFDF5', 2, 2.4) + say(0, 8, 21, 'よね へ', '#4B5A3A'), [47, 29]);
add('xn5repair', b(-60, -46, 120, 92, '#FFFDF5', 2, 2.4) + say(0, -24, 14, 'しゅうり') + L('M-48-14h96', 1.4) + say(-26, 6, 11, 'なまえ：') + say(22, 6, 12, 'げん', '#33658A') + say(-26, 28, 11, 'もの：') + say(22, 28, 12, 'ロボット', '#33658A'), [61, 47]);
// The heart on Koko's chest, close up, with a keyhole in it. Then with the key in, and open.
const heart = (c, more) => p('M0 46q-62-36-62-76q0-28 29-30q23 0 33 23q10-23 33-23q29 2 29 30q0 40-62 76z', c, 3.4) + more;
add('xn5heart', heart('#F0708A', o(0, -14, 7, 7, '#5A2436', 1.6) + p('M-4-10h8l4 20h-16z', '#5A2436', 1.6)), [64, 62]);
add('xn5heartopen', heart('#FFD98A', `<g class="f-steam">${L('M-78-40l-14-8M78-40l14-8M0-72v-14M-50-66l-8-12M50-66l8-12', 3, '#F0B53C')}</g>` + [[-22, -14], [22, -14], [0, 10]].map(([x, y]) => o(x, y, 5, 5, '#F0708A', 1.6)).join('')), [94, 88]);
// A tall mirror on a stand. What's in it is drawn by the scene, in front.
add('xn5mirror', b(-36, -112, 72, 108, '#A56F4B', 6, 2.8) + b(-30, -106, 60, 96, '#D6EAF0', 4, 1.8) + L('M-22-84l18-18M-22-70l30-30', 1.6, '#FFFFFF') + L('M-30-4l-8 6M30-4l8 6', 4), [40, 114]);
// Koko, as the mirror shows it: a leaf, a round face behind glass, and a heart.
const twin = (mouth) => p('M-7-46q-3 20 0 40M7-46q3 20 0 40', 'none', 5, '#C9D2D6') + p('M-9-44q9-4 18 0q5 9 4 18q-13 6-26 0q-1-9 4-18z', '#FFF4DC', 2) + at(0, -30, .55, p('M0 5q-7-4.500-7-9a3.500 3.500 0 0 1 7-1.500a3.500 3.500 0 0 1 7 1.500q0 4.500-7 9z', '#F0827A', 1.6)) + p('M-12-4h10v4h-10zM2-4h10v4h-10z', '#7CC6A4', 1.8) + L('M0-76v-5', 1.8) + p('M0-80q-6 0-7-5q5-2 7 5zM0-80q5 0 7-5q-5-2-7 5z', '#7CC6A4', 1.6) + b(-15, -76, 30, 27, '#FFF4DC', 9, 2.2) + b(-12, -72, 24, 19, '#FFFFFF', 7, 1.6) + mouth;
add('xn5mirrorkoko', SET_PROPS.xn5mirror + at(0, -18, .86, twin(o(-5, -65, 2.6, 3, '#FFF', 1.4) + o(5, -65, 2.6, 3, '#FFF', 1.4) + o(-5, -65, .9, .9) + o(5, -65, .9, .9) + o(0, -58, 2, 2.6, '#8C2F3C', 1.2))), [40, 114]);
add('xn5mirrorwave', SET_PROPS.xn5mirror + at(0, -18, .86, p('M-10-40L-20-54', 'none', 5) + p('M-10-40L-20-54', 'none', 3, '#C9D2D6') + twin(L('M-7-64q2-3 4 0M3-64q2-3 4 0', 1.6) + L('M-3-58q3 3 6 0', 1.5))), [40, 114]);
add('xn5heartlights', heart('#F0708A', o(0, -26, 7, 7, '#5A2436', 1.6) + p('M-4-22h8l4 20h-16z', '#5A2436', 1.6) + o(-20, 10, 6, 6, '#FFE58A', 2) + o(0, 14, 6, 6, '#8C3A52', 2) + o(20, 10, 6, 6, '#8C3A52', 2)), [64, 62]);
