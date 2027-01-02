// Props and places for the new N2 series, such as a goat with a name tag and a small office by the sea. Joined to the rest in anime-sets.js.
// Everything that stands on the floor has the floor at y = 0. All original.
import { K, W, p, o, b } from './manga-props.js';
const L = (d, w = 2, s = K) => p(d, 'none', w, s), many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const say = (x, y, size, s, fill = K, more = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${fill}" font-family="Hiragino Maru Gothic ProN,Hiragino Sans,Noto Sans JP,Yu Gothic,sans-serif" ${more}>${s}</text>`;
const down = (x, y, size, s, fill = K) => [...s].map((c, i) => say(x, y + i * size * 1.15, size, c, fill)).join('');
const flat = (x, y, w, h, f, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${more}/>`;
const INK = '#2A2433', RED = '#D2485A', WOOD = '#DDAA70', DARKWOOD = '#B98050', CREAM = '#FFF6E2', GRASS = '#A9D08A', SEA = '#5FB3D4';
export const N2_TURNED = {}, N2_PROPS = {}, N2_GRIPS = {}, N2_DIMS = {}, N2_PLACES = {};
const add = (name, art, size, grip) => { N2_PROPS[name] = art; N2_DIMS[name] = size; if (grip) N2_GRIPS[name] = grip; };
const all = f => `<rect x="-60" y="-260" width="460" height="520" fill="${f}"/>`, near = f => `<g transform="translate(-59.500 -6) scale(1.350)">${f}</g>`, floor = (f, line = 152) => flat(-60, line, 460, 110, f) + L(`M-60 ${line}H400`, 2.4);

// ---------- The New Transfer ----------
// The boss as Miura imagines them: nobody in particular, a huge shape in a suit with burning eyes.
add('xn2bossdark', p('M-120 90q-6-84 70-96l20-12q-24-16-22-58q2-46 52-46t52 46q2 42-22 58l20 12q76 12 70 96z', '#2F2A45', 3.4) + p('M-26-10L0 26L26-10L8-18H-8z', '#FFFDF8', 2.4) + p('M-7 0h14l-3 10l9 50l-13 16l-13-16l9-50z', '#B3352B', 2.4) + p('M-26-10L-44 4L-14 90H0V26zM26-10L44 4L14 90H0V26z', '#443D63', 2.4) + p('M-36-88l30 16M36-88l-30 16', 'none', 7, '#171326') + p('M-32-70l24 9q-14 10-24-9zM32-70l-24 9q14 10 24-9z', '#FFD15C', 2) + p('M-18-36q18-13 36 0', 'none', 4.5, '#FFD15C') + p('M-82-118q-8-10 0-20t0-20M82-118q8-10 0-20t0-20', 'none', 4, RED), [124, 160]);
// A white goat with a beard, short horns and a name tag that says "department head". It faces left, or right with `s` = -1. The tag always reads the right way round.
const goat = s => `<g transform="scale(${s} 1)">` + [[-20, 0], [24, 0]].map(([x]) => p(`M${x + 7}-34v28h8v-28z`, '#DCD6CB', 2.2) + p(`M${x + 6.500}-7h9v7h-9z`, '#5A5260', 2)).join('')
  + p('M44-58q12-8 13-1q-2 9-13 12z', W, 2.4) + p('M-34-44q-2-22 20-24h40q22 0 22 20q0 20-20 20h-40q-20 0-22-16z', '#FFFDF8', 2.6) + L('M-4-34q6 5 12 0M14-32q6 5 12 0M28-46q6 5 11 0', 1.4, '#CFC8BC')
  + [[-32], [14]].map(([x]) => p(`M${x + 7}-34v28h9v-28z`, '#FFFDF8', 2.2) + p(`M${x + 6.500}-7h10v7h-10z`, '#5A5260', 2)).join('')
  + `<g class="tvfig"><g class="f-head">` + p('M-36-50q-10-14-12-28h22q0 18 12 24q-8 12-22 4z', '#FFFDF8', 2.4)
  + p('M-34-92q2-16 14-18q-5 8-6 20zM-44-92q-2-15 7-20q-2 9 0 20z', '#C9B48C', 2.2) + p('M-26-88q14-6 20 2q-8 8-20 4z', '#F5C9C0', 2.2)
  + p('M-24-92q2 16-8 22q-6 10-18 11q-12 0-11-9q2-6 9-8q3-14 12-17q10-4 16 1z', '#FFFDF8', 2.6) + p('M-50-60q0 11-6 15q-5-6-3-15z', '#EFE9DD', 2) + L('M-58-66q5 2 9-1', 1.8) + o(-58, -71, 1.200, 1, INK, 0)
  + o(-38, -82, 4.800, 4.300, '#F2C65A', 1.8) + `<rect x="-41.500" y="-83.200" width="7" height="2.400" rx="1" fill="${INK}"/><g class="f-lids" style="display:none">${o(-38, -82, 4.8, 4.3, '#EFE9DD', 1.8)}</g></g></g>` + L('M-37-50q10 5 20-6', 3.4, RED) + '</g>'
  + `<g transform="translate(${s * -26} -38)">${b(-13, -6, 26, 13, '#FFF', 1.5, 1.8)}${say(0, 4, 9, '部長', INK)}</g>`;
add('xn2goat', goat(1), [64, 112]); add('xn2goatr', goat(-1), [64, 112]);
// Its face from the front, for a close look. Something can stick out of its mouth.
const goatface = more => p('M-34-44q-26-10-44 4q16 18 42 12zM34-44q26-10 44 4q-16 18-42 12z', '#FFFDF8', 3) + p('M-40-40q-14-2-24 2q10 6 24 4zM40-40q14-2 24 2q-10 6-24 4z', '#F5C9C0', 0, 'none') + p('M-24-66q-16-20-10-42q12 14 22 34zM24-66q16-20 10-42q-12 14-22 34z', '#C9B48C', 3)
  + p('M-38-44q0-30 38-30t38 30q-2 22-12 36q-2 30-26 32q-24-2-26-32q-10-14-12-36z', '#FFFDF8', 3) + p('M-12 22q12 6 24 0q-2 26-12 32q-10-6-12-32z', '#EFE9DD', 2.6) + p('M-10-72q10 10 20 0q-2 16-10 20q-8-4-10-20z', '#EFE9DD', 2)
  + [-22, 22].map(x => o(x, -32, 9.500, 8.500, '#F2C65A', 2.6) + `<rect x="${x - 7}" y="-34.500" width="14" height="4.800" rx="2" fill="${INK}"/>`).join('') + p('M-9-2q9-5 18 0q-2 8-9 9q-7-1-9-9z', '#E9A6A0', 2.2) + more;
add('xn2goatface', goatface(L('M0 7v5M-12 13q12 7 24 0', 2.6)), [80, 110]);
// A brown envelope for papers, stamped "confidential": whole, and with the corner bitten off.
const env = (edge, tx) => p(edge, '#DDB983', 2.4) + L('M-24-30h32', 1.4, '#A98250') + down(6.500, -20, 7.2, '報告書', INK) + `<g transform="translate(${tx} 14) rotate(-8)">${b(-16, -8, 32, 15, 'none', 1, 1.8).replaceAll(`stroke="${K}"`, 'stroke="#D8323C"')}${say(0, 4, 9.500, '社外秘', '#D8323C')}</g>`;
add('xn2sealed', env('M-28-38h56v76h-56z', -6), [30, 40], [0, 26, 74, 0]);
add('xn2sealedbit', env('M-28-38h40q-2 7 4 8q-1 7 6 7q-1 6 6 7v54h-56z', -6), [30, 40], [0, 26, 74, 0]);
add('xn2order', b(-26, -36, 52, 72, W, 1, 2.2) + say(0, -22, 12, '辞令', INK) + many(3, i => L(`M-18 ${-11 + i * 9}h${[34, 28, 32][i]}`, 1.6, '#8A8494')) + say(0, 17, 8.5, '潮見支店', INK) + say(0, 24.500, 4.6, '令和九年四月一日', INK) + b(13, 27, 8, 7, 'none', 0, 1.4).replaceAll(`stroke="${K}"`, 'stroke="#D8323C"'), [28, 38], [0, 30, 72, 0]);
// A name plate for a desk. The sun has faded one side of it.
add('xn2plate', p('M-40-4h80l7 14h-94z', DARKWOOD, 2.4) + b(-38, -22, 76, 20, CREAM, 2, 2.4) + flat(8, -20.500, 28, 17, '#E9D3A4', 'opacity=".8"') + say(0, -7, 14, '三 浦', INK), [48, 24]);
// A request on paper: "we would like Miura". Whoever signed it has been eaten.
add('xn2request', p('M-52-50h104v66q-9-1-10 7q-10-2-11 7q-10-2-12 8q-9-3-12 6q-8-2-10 6h-49z', '#FFFDF4', 2.6) + say(0, -34, 9.8, '人員の希望について', INK) + L('M-40-26h80', 1.2, '#8A8494') + say(0, -8, 12.5, '三浦さんを', INK) + say(0, 8, 12.5, '希望します', INK) + say(-18, 27, 7.5, '令和八年四月一日', '#6B6478') + say(-30, 42, 7.5, '支店より', '#6B6478'), [54, 54]);
add('xn2rules', b(-46, -34, 92, 68, W, 2, 2.6) + say(0, -20, 10, 'お願い', RED) + say(0, -4, 9, '一、紙を置かない', INK) + say(0, 10, 9, '二、戸を閉める', INK) + say(0, 24, 9, '三、挨拶をする', INK), [48, 36]);
add('xn2hay', p('M-30 0q-6-22 8-30q10-8 22-6q16-2 24 10q12 8 6 26z', '#CFE08A', 2.4) + L('M-18-6q4-14 12-18M-4-4q2-16 10-22M12-6q0-10 8-16M-24-8l-8-10M24-10l10-10M4-34l4-8', 1.800, '#7FA050'), [38, 42]);
add('xn2lunch', b(-20, -14, 40, 24, '#4FA59C', 4, 2.4) + b(-23, -18, 46, 9, '#3C847D', 3, 2.4) + b(-12, -4, 24, 9, W, 1, 1.4) + say(0, 3, 7, '三浦', INK), [24, 20]);
add('xn2fence', many(6, i => b(-130 + i * 50, -52, 9, 52, '#C9A06A', 1, 2.2)).replace(/$/, '') + b(-150, -44, 300, 8, '#DDB983', 1, 2.2) + b(-150, -24, 300, 8, '#DDB983', 1, 2.2), [150, 54]);

add('xn2bento', N2_PROPS.xn2lunch.replace(/<rect x="-12"[^>]*>|<text.*?<\/text>/g, '') + o(0, 1, 4, 4, '#F4C24D', 1.4), [24, 20]);
// A tote bag with the envelope sticking out of it.
add('xn2bagenv', `<g transform="translate(6 -12) rotate(8) scale(.62)">${N2_PROPS.xn2sealed}</g>` + p('M-9-4Q0-34 9-4', 'none', 3) + p('M-22-4h44l3 36h-50z', '#E8604C', 2.4) + L('M-22 6h45', 1.4, '#B8402F'), [26, 36], [0, -18, 80, 0]);
// A fridge with its door open, for looking inside. The shelf is at y = -66.
add('xn2fridge', b(-52, -176, 104, 176, '#EEF3F5', 5, 2.8) + b(-44, -168, 88, 160, '#FFF8DC', 3, 2.2) + [-118, -66].map(y => b(-44, y, 88, 5, '#BFE0EA', 0, 1.6)).join('') + b(-44, -46, 88, 38, '#DDF0F4', 2, 2) + L('M-10-38h20', 2.4) + p('M52-174l40 14V12l-40-12z', '#DCE6EA', 2.6) + p('M60-120l24 8v20l-24-8zM60-70l24 8v20l-24-8z', '#FFF8DC', 1.8), [94, 178]);
// A small white van with the branch's name on the door, seen from the side. It faces right.
add('xn2van', p('M-96-14v-58q0-12 12-12h104q12 0 20 12l20 28q30 2 34 14v18z', '#FFFDF8', 2.8) + p('M28-74h-24v32h50l-16-24q-4-8-10-8z', '#CDE9F3', 2.2) + b(-84, -74, 34, 30, '#CDE9F3', 3, 2.2) + b(-42, -74, 38, 30, '#CDE9F3', 3, 2.2) + L('M0-82V-14M-46-82V-14', 1.6) + flat(-95, -32, 189, 6, '#4FA59C') + say(-2, -17, 9.5, '潮見支店', INK) + b(8, -36, 9, 3.5, '#5A5260', 1, 1) + o(91, -24, 4, 5, '#FFE08A', 1.8)
  + [-60, 56].map(x => o(x, -12, 15, 15, '#3B3346', 2.4) + o(x, -12, 6.500, 6.500, '#C9CDD2', 1.8)).join(''), [100, 86]);

const sky = '#DDF1FA', hills = (y, c) => p(`M-60 ${y}q50-34 104-14t88-16t96 12t112-8t60 6v120H-60z`, c, 2), water = (y, h) => flat(-60, y, 460, h, SEA) + L(`M-60 ${y}H400`, 2) + many(14, i => L(`M${(i * 71) % 400 - 40} ${y + 7 + (i * 13) % Math.max(6, h - 10)}h${12 + i % 3 * 7}`, 1.600, '#CBE9F4'));
// The front of a tiny station by the sea, with one bench and a name board.
const stop = () => all(sky) + hills(84, '#9CC48F') + water(106, 30) + flat(-60, 134, 460, 20, '#E9DDBB') + b(150, 40, 172, 114, '#F1DDB4', 0, 2.6) + many(8, i => L(`M${171 + i * 21.5} 62V152`, 1, '#CFAE78')) + p('M132 44l20-36h168l20 36z', '#4F7FA6', 2.8) + many(7, i => L(`M${166 + i * 24} 10l${-8 + i * 3} 32`, 1.4, '#3B6285'))
  + b(200, 70, 56, 84, '#FFF8E4', 0, 2.4) + b(204, 74, 48, 42, '#CDE9F3', 0, 1.8) + b(266, 76, 42, 34, '#CDE9F3', 1, 2.2) + L('M287 76v34', 1.8) + b(174, 47, 108, 19, W, 2, 2.2) + say(228, 61, 13, '潮 見 駅', INK);
N2_PLACES.xn2stop = wide => wide ? stop() + floor('#CFC9BD') : near(stop());
// The branch office: three old desks' worth of room, a wide window on the sea, and not one sheet of paper in sight.
const branch = () => all('#F7EBD0') + flat(-60, 104, 460, 50, '#DDB983') + L('M-60 104H400', 2) + many(20, i => L(`M${-50 + i * 24} 104V152`, 1, '#BE9560')) + b(34, 4, 178, 84, sky, 0, 3) + flat(35.5, 52, 175, 35, SEA) + L('M36 52H211', 1.8) + p('M150 51q14-14 30-10t30 6v5h-60z', '#9CC48F', 1.8) + many(5, i => L(`M${50 + i * 32} ${62 + (i * 9) % 20}h16`, 1.5, '#CBE9F4')) + p('M74 50l8-16v16zM68 52h22l-4 6h-14z', W, 1.6) + L('M123 4v84', 3) + b(28, 88, 190, 7, WOOD, 1, 2.2)
  + b(250, 12, 104, 60, W, 2, 2.6) + say(302, 28, 9.5, '今日の予定', INK) + say(302, 46, 9.5, '草・昼・草', '#3F6EA8') + say(302, 62, 9.5, '部長 三時', RED) + b(-46, 20, 54, 132, '#AEBFC6', 2, 2.4) + L('M-46 86h54M-22 52h8M-22 118h8', 2);
N2_PLACES.xn2branch = wide => wide ? branch() + floor('#C79F6C') + L('M-60 170H400M-60 188H400', 1.2, '#A57F50') : near(branch());
// Behind the office: a green slope above the sea, with a small shed.
const hill = () => all(sky) + o(64, 22, 13, 13, '#FFE08A', 0) + p('M182 26q4-12 18-9q10-11 22-1q14-2 14 10z', W, 0, 'none') + water(66, 50) + p('M-60 74q40-18 92-6q34 8 74 22H-60z', '#8DB98A', 2) + p('M-60 104q90-20 200-10t260-10v80H-60z', GRASS, 2.4) + b(252, 58, 74, 62, '#C98F5A', 0, 2.6) + many(5, i => L(`M${266 + i * 12} 60v58`, 1.1, '#9A6438')) + p('M242 62l14-24h66l14 24z', '#B8554A', 2.6) + b(276, 82, 26, 38, '#6B4A38', 0, 2.2) + b(270, 64, 38, 13, CREAM, 1, 1.8) + say(289, 74, 9, '部長室', INK);
const blades = (n, y0, h) => many(n, i => { const x = -40 + i * (440 / n), y = y0 + (i * 29) % h; return L(`M${x.toFixed(0)} ${y}q-2-6-5-8M${x.toFixed(0)} ${y}q0-7 1-10M${x.toFixed(0)} ${y}q2-5 6-7`, 1.5, '#6FA55C'); });
N2_PLACES.xn2hill = wide => (wide ? hill() + flat(-60, 150, 460, 120, GRASS) + blades(18, 130, 62) : near(hill() + flat(-60, 150, 460, 120, GRASS) + blades(16, 116, 40)));
// The road along the sea.
const coast = () => all(sky) + o(286, 26, 13, 13, '#FFE08A', 0) + p('M60 30q4-12 18-9q10-11 22-1q14-2 14 10z', W, 0, 'none') + hills(88, '#9CC48F') + water(104, 38) + flat(-60, 138, 460, 8, '#C9CDD2') + L('M-60 138H400M-60 146H400', 1.8) + many(12, i => L(`M${-50 + i * 40} 138v-16`, 3, '#F4F6F8') + L(`M${-50 + i * 40} 138v-16`, 1)).replace(/$/, '') + L('M-60 124H400', 2.2) + flat(-60, 147, 460, 120, '#8F8D99') + many(9, i => flat(-50 + i * 54, 184, 28, 4, '#F4F6F8'));
N2_PLACES.xn2coast = () => coast();

// ---------- The Shopping Street Election ----------
// An arcade with its gate, and the shop fronts on either side.
const front = (x, w, name, c, more = '') => b(x, 52, w, 100, '#FBF1DC', 0, 2.4) + b(x + 4, 30, w - 8, 20, c, 2, 2.2) + say(x + w / 2, 44.5, 11, name, W) + p(`M${x} 56h${w}l5 15h${-w - 10}z`, c, 2.2) + many(4, i => p(`M${x + (i * 2 + 1) * w / 8 - 2} 56h${w / 8}l2 15h${-w / 8 - 2}z`, W, 0, 'none')) + more;
const arcade = () => all('#DDF1FA') + p('M-60-60h460v72q-230-56-460 0z', '#C9DCE6', 2.2) + many(9, i => L(`M${-40 + i * 52}-60v${[66, 54, 46, 41, 40, 41, 46, 54, 66][i]}`, 1.4, '#8FA7B5'))
  + front(-52, 84, 'と う ふ', '#4F7FA6', b(-44, 96, 68, 30, '#CDE9F3', 1, 2) + [0, 1, 2].map(i => b(-38 + i * 21, 104, 15, 10, W, 1, 1.4)).join('')) + front(38, 84, '江口文具', '#5B8C5A', b(46, 84, 40, 46, '#CDE9F3', 1, 2) + [0, 1, 2, 3].map(i => L(`M${52 + i * 9} 126v-22`, 3.2, ['#D2485A', '#3F6EA8', '#F4C24D', '#3FA37A'][i])).join('') + b(92, 78, 24, 74, '#CDE9F3', 0, 2))
  + front(218, 84, 'さ か な', '#C4505A', b(226, 102, 68, 24, '#DDF0F4', 1, 2) + [0, 1].map(i => p(`M${236 + i * 30} 112q9-8 18 0q-9 8-18 0zM${254 + i * 30} 112l6-5v10z`, '#8FB3C9', 1.6)).join('')) + front(308, 84, '美 容 室', '#A96BA8', b(316, 84, 40, 46, '#FCE3EC', 1, 2))
  + b(126, 60, 88, 92, '#BFD4DE', 0, 0) + p('M126 152L160 96h20L214 152z', '#D9D3C6', 1.6) + b(120, 20, 7, 132, '#B8554A', 0, 2.2) + b(213, 20, 7, 132, '#B8554A', 0, 2.2) + b(112, 2, 116, 26, CREAM, 3, 2.6) + say(170, 20, 14.5, 'ひばり通り', RED);
N2_PLACES.xn2arcade = wide => wide ? arcade() + floor('#D9D3C6') + L('M-60 176H400M20 152L-10 208M120 152L106 208M220 152L234 208M320 152L350 208', 1.2, '#B5AEA1') : near(arcade());
// The street's meeting room: tatami upstairs, a low stage of folding tables, and clocks that don't agree.
const meet = () => all('#F3E6CC') + flat(-60, 112, 460, 42, '#CDA873') + L('M-60 112H400', 2) + b(26, 20, 132, 72, W, 2, 2.8) + say(92, 36, 11, '会長選挙', RED) + [['大森', '柴田'], ['花井', 'ルミ']].map((r, j) => r.map((n, i) => say(58 + i * 66, 58 + j * 22, 12, n, INK)).join('')).join('') + b(182, 14, 84, 76, '#CDE9F3', 0, 2.8) + L('M224 14v76', 2.4)
  + [[294, 30, -30], [322, 62, 55], [288, 84, 10]].map(([x, y, a]) => o(x, y, 13, 13, CREAM, 2.2) + `<g transform="rotate(${a} ${x} ${y})">${L(`M${x} ${y}v-9M${x} ${y}h6`, 1.8)}</g>`).join('');
N2_PLACES.xn2meeting = wide => wide ? meet() + floor('#C9CF9C') + L('M-60 176H400M50 152L20 208M170 152V208M290 152L320 208', 1.4, '#8E9A62') : near(meet());
// A homemade ballot box, shut and with its lid off. The slip says "Eguchi".
add('xn2ballotbox', b(-34, -44, 68, 56, '#DDB983', 1, 2.6) + b(-37, -50, 74, 11, '#CFA66C', 1, 2.4) + b(-14, -47, 28, 4.5, INK, 1, 0) + b(-25, -28, 50, 20, W, 1, 1.8) + say(0, -13, 12, '投票箱', INK), [38, 33, 0, -19]);
const slip = n => b(-46, -30, 92, 60, W, 1, 2.6) + say(0, -15, 9, '会長にしたい人', '#6B6478') + L('M-34-9h68', 1.2, '#B5AEA1') + say(0, 17, 24, n, INK);
add('xn2vote', slip('江 口'), [48, 32]); add('xn2votes', [[-26, 6, -14, '花井'], [22, 2, 9, '大森'], [-4, -10, -3, 'ルミ']].map(([x, y, a, n]) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(.5)">${slip(n)}</g>`).join(''), [54, 32]);
// The count, in the five-stroke marks people use. By name, in あいうえお order: four, three, four, three, and one that nobody expected.
const sei = (x, y, n) => L(['M-7-8h14', 'M0-8v16', 'M0 0h7', 'M-5-1v9', 'M-8 8h16'].slice(0, n).join(''), 2.4, '#3F6EA8').replace('<path', `<path transform="translate(${x} ${y})"`);
const tally = more => b(-92, -58, 184, 116, W, 3, 3) + [['大森', 4], ['柴田', 3], ['花井', 4], ['ルミ', 3]].map(([n, v], i) => say(-48, -36 + i * 21, 13, n, INK) + sei(4, -41 + i * 21, v) + say(56, -36 + i * 21, 12, `${v}票`, INK)).join('') + more;
add('xn2tally', tally(''), [96, 62]); add('xn2tally15', tally(say(-48, 48, 13, '？', RED) + L('M-3 35h14', 2.4, RED) + say(56, 48, 12, '1票', RED)), [96, 62]);
add('xn2croquette', o(0, 8, 36, 9, W, 2.4) + [[-14, 0], [12, 1], [-1, -9]].map(([x, y]) => o(x, y, 15, 9, '#D08A3E', 2.2) + L(`M${x - 7} ${y - 2}h3M${x} ${y + 3}h3M${x + 5} ${y - 3}h3`, 1.4, '#A4632A')).join('') + `<g class="tvfig"><g class="f-steam">${L('M-8-24q-4-5 0-9t0-9M8-24q4-5 0-9t0-9', 1.8, '#B5AEA1')}</g></g>`, [40, 44], [0, 10, 60, 0]);
add('xn2tofu', p('M-22-6l12-9h32l-12 9z', W, 2.2) + b(-22, -6, 32, 18, '#FFFEF8', 0, 2.2) + p('M10-6l12-9v18l-12 9z', '#EDE9DF', 2.2), [26, 18], [0, 20, 84, 0]);
add('xn2fish', p('M-30 0q16-18 40-8l18-10v36l-18-10q-24 10-40-8z', '#7FA9C4', 2.4) + o(-18, -3, 2.400, 2.400, INK, 0) + L('M-8-8q5 8 0 16', 1.6), [34, 20], [10, 4, 70, 0]);
add('xn2hairwax', b(-15, -10, 30, 22, '#E9A3C4', 3, 2.4) + b(-17, -16, 34, 9, '#A96BA8', 2, 2.4) + say(0, 6, 8, 'つや', W), [20, 20], [0, 20, 84, 0]);
add('xn2alarm', o(0, 0, 18, 18, '#F4C24D', 2.4) + o(0, 0, 13, 13, W, 1.8) + L('M0 0v-9M0 0l6 4', 2) + o(-12, -18, 6, 5, '#F4C24D', 2) + o(12, -18, 6, 5, '#F4C24D', 2) + L('M-12 15l-5 6M12 15l5 6', 3), [22, 26], [0, 24, 84, 0]);
// Four posters in a row. Each candidate has drawn their own.
add('xn2posters', b(-120, -50, 240, 100, '#C9A06A', 2, 3) + [['花井', '変えない！', '#4F7FA6'], ['大森', '声が大きい', '#C4505A'], ['ルミ', '変える！', '#A96BA8'], ['柴田', '時間厳守', '#5B6B3A']].map(([n, s, c], i) => b(-112 + i * 57, -42, 52, 84, W, 1, 2) + flat(-111 + i * 57, -41, 50, 30, c) + say(-86 + i * 57, -21, 14, n, W) + say(-86 + i * 57, 12, 8.6, s, INK) + say(-86 + i * 57, 32, 8, '会長候補', '#6B6478')).join(''), [124, 54]);

// ---------- The Village That Moved ----------
// Hills with the pale band that a lake leaves when its water drops. `y` is where the trees stop.
const valley = (y, bare) => p(`M-60 ${y - 30}Q0 ${y - 84} 70 ${y - 40}T190 ${y - 52}T300 ${y - 66}T400 ${y - 30}V${y + 60}H-60z`, '#7FAF74', 2.4) + p(`M-60 ${y}q60-8 120 0t120 0t120 0t100 0V${y + 130}H-60z`, bare, 2) + L(`M-60 ${y + 12}q60-7 120 0t120 0t120 0t100 0M-60 ${y + 24}q60-6 120 0t120 0t120 0t100 0`, 1.3, '#B49A78');
const stones = (x, y, n, gap = 17, c = '#A9A4AE') => many(n, i => b(x + i * gap, y + (i % 2), gap - 2, 9, i % 3 ? c : '#BDB8C2', 4, 1.8));
const stairs = (x, y, n) => many(n, i => b(x + i * 9, y - i * 11, 74 - i * 5, 12, i % 2 ? '#BDB8C2' : '#A9A4AE', 2, 2));
// The bottom of the lake, on the one day it's dry: terraces, old walls, a gatepost, and the steps that lead up and out.
const lakebed = () => all('#DCEBF2') + valley(70, '#D8C2A0') + p('M-60 128q110-10 220 0t240-4V260H-60z', '#C7A980', 2.4) + stones(-20, 116, 5) + stones(96, 110, 6) + stairs(236, 142, 8) + b(214, 84, 9, 60, '#8F8A96', 2, 2.2) + L('M30 172h22M120 186h26M262 178h20M-10 196h18', 2, '#A98B62') + p('M74 142q-6-16 4-20M78 142q8-10 14-10', 'none', 3.4, '#8A6A4A');
N2_PLACES.xn2lakebed = wide => wide ? lakebed() : near(lakebed());
// The road along the top of the dam, with the lake behind its railing.
const damtop = water => all('#DCEBF2') + valley(64, '#D8C2A0') + p(`M-60 ${water}H400V150H-60z`, '#5E9DB5', 2.2) + L(`M-10 ${water + 12}h30M110 ${water + 18}h34M250 ${water + 10}h28`, 1.8, '#A8D3E2') + b(-60, 124, 460, 30, '#C9C7CE', 0, 2.4) + many(12, i => b(-48 + i * 38, 98, 6, 28, '#8F8A96', 1, 1.8)) + L('M-60 100H400M-60 112H400', 3.2, '#8F8A96') + floor('#B9B7C0') + L('M-60 186H400', 2, '#DAD8DF');
N2_PLACES.xn2dam = wide => wide ? damtop(104) : near(damtop(104));
// The lake when it's full again, from the shore.
const full = () => all('#DCEBF2') + valley(58, '#D8C2A0') + flat(-60, 66, 460, 200, '#4F8FA8') + L('M-60 66H400', 2.4) + L('M0 92h40M150 84h52M262 104h36M60 128h50M210 150h60M-20 170h44', 2, '#8FC3D6');
N2_PLACES.xn2lake = wide => wide ? full() : near(full());
// The same lake at night. It has dark colors of its own, so that a light under the water can really shine.
const dark = () => all('#1E2A4A') + [[20, 14], [64, 30], [120, 12], [176, 36], [232, 18], [300, 26]].map(([x, y]) => o(x, y, 1.300, 1.300, '#E8ECF8', 0, 'none')).join('') + p('M-60 28Q0-26 70 18T190 6T300-8T400 28V90H-60z', '#22382F', 2, '#10182C') + flat(-60, 66, 460, 200, '#16324C') + L('M-60 66H400', 2.4, '#10182C') + L('M0 92h40M150 84h52M262 104h36M60 128h50M210 150h60M-20 170h44', 2, '#2C5570');
N2_PLACES.xn2lakenight = wide => wide ? dark() : near(dark());
// A house with no walls: its foundation stones on the ground, a doorstep, and a post with the family's name.
const house = n => p('M-96-46H96L122 0H-122z', '#D9BE93', 2) + stones(-96, -52, 11, 17.400) + stones(-122, -6, 14, 17.400) + stones(-110, -28, 1, 17) + p('M104-36h24l10 18h-24z', '#8F8A96', 2.2) + b(76, -64, 8, 30, DARKWOOD, 1, 2.2) + b(67, -92, 26, 34, '#F3E3C2', 1, 2.2) + down(80, -78.5, 11.5, n, INK);
add('xn2housea', house('久田'), [138, 96]); add('xn2houseb', house('杉森'), [138, 96]);
// The notice she has to read out, a siren on a pole, and a light that moves under the water.
add('xn2dry', b(-46, -60, 92, 120, W, 2, 2.6) + say(0, -38, 14, 'お知らせ', INK) + L('M-34-28h68', 1.4, '#B5AEA1') + ['来年からは', '水位を', '下げません'].map((t, i) => say(0, -6 + i * 20, 14, t, INK)).join('') + say(14, 52, 8.5, 'ダム管理所', '#6B6478'), [48, 62], [0, 20, 52, 0]);
// The same notice from behind, when she has it up to read: only the light shows through.
add('xn2dryback', b(-46, -60, 92, 120, '#F7F3E8', 2, 2.6) + p('M46 42l-16 18h16z', '#DDD6C6', 1.8), [48, 62], [0, 20, 52, 0]);
add('xn2siren', b(-4, -120, 8, 120, '#8F8A96', 1, 2.4) + p('M-4-118L-34-130v30zM4-118L34-130v30z', '#E8E4DC', 2.4) + b(-9, -124, 18, 14, RED, 3, 2.2) + `<g class="tvfig"><g class="f-steam">${L('M-44-128q-8 13 0 26M44-128q8 13 0 26', 2.4, RED)}</g></g>`, [54, 134]);
add('xn2glow', o(0, 0, 46, 17, '#BDEBF0', 0, 'none').replace('/>', ' opacity=".35"/>') + o(0, 0, 28, 10, '#E6FBE8', 0, 'none').replace('/>', ' opacity=".6"/>') + o(0, 0, 11, 4.500, '#FFFEEA', 0, 'none'), [48, 20]);
// A step that somebody has mended: three old stones and one clean one.
add('xn2step', [[-100, '#A9A4AE'], [-48, '#BDB8C2'], [4, '#E9E6EC'], [56, '#A9A4AE']].map(([x, c]) => b(x, -24, 50, 48, c, 5, 2.8)).join('') + L('M-88-10l12 8M-36 8l14-6M68-12l10 12', 2, '#7C7684') + L('M4-24q-3 24 0 48M54-24q3 24 0 48', 3.4, '#F7F5FA') + p('M-92-26q6-9 14 0M72-26q7-10 16 0', '#7FAF74', 1.8), [104, 34]);

// ---------- The Town That Did Its Job ----------
// A small town's main street, with a zebra crossing, a bus stop and a school behind a wall.
const town = () => all('#DDF1FA') + o(286, 24, 13, 13, '#FFDF7E', 0, 'none') + b(20, 34, 130, 92, '#F4EAD6', 1, 2.6) + b(72, 14, 26, 22, '#F4EAD6', 1, 2.4) + many(5, i => o(85 + 4.6 * Math.sin(i * 1.257), 25 - 4.6 * Math.cos(i * 1.257), 3.2, 3.2, '#E5708A', 1.2)) + o(85, 25, 2, 2, '#F4C24D', 0, 'none') + many(8, i => b(28 + (i % 4) * 30, 48 + (i > 3 ? 32 : 0), 20, 19, '#BFE0EE', 1, 1.8)).replace(/$/, '') + b(-60, 104, 280, 26, '#D9CDB8', 0, 2.2) + b(228, 62, 130, 68, '#E9D9E4', 1, 2.6) + p('M218 62h150l-14-20h-122z', '#8C6D9E', 2.4) + b(244, 84, 26, 46, '#BFE0EE', 1, 2) + b(284, 82, 44, 28, '#BFE0EE', 1, 2)
  + flat(-60, 130, 460, 18, '#D5D2D9') + L('M-60 130H400M-60 148H400', 2.2) + flat(-60, 148, 460, 110, '#8E8B98') + many(6, i => p(`M${44 + i * 24} 148h14l${(i - 2.5) * 5 - 4} 70h-20z`, '#F7F5F0', 0, 'none'));
N2_PLACES.xn2town = wide => wide ? town() : near(town());
// The square in front of the station in the evening: a lamp, a clock, and a flower bed that somebody looks after.
const square = () => all('#F3C9A8') + p('M-60 96q80-40 180-22t280-6V150H-60z', '#9A8BA6', 2) + b(-30, 52, 190, 84, '#EAD9C0', 1, 2.6) + p('M-44 54L-14 22h158l30 32z', '#6E7F96', 2.6) + b(36, 60, 60, 20, W, 2, 2.2) + say(66, 74.5, 12, '水瀬駅', INK) + b(44, 88, 44, 48, '#8C7B86', 1, 2.2) + L('M66 88v48', 2) + b(232, 44, 6, 96, '#5F5A68', 1, 2.2) + b(222, 24, 26, 24, '#FFE9A0', 3, 2.4) + p('M218 26l17-12 17 12z', '#5F5A68', 2.2)
  + floor('#CDB8A8', 136) + L('M-60 168H400', 1.3, '#B09A8C') + b(196, 134, 156, 18, '#A97E62', 3, 2.4) + many(9, i => L(`M${206 + i * 17} 134v-10`, 2, '#5E8A54') + o(206 + i * 17, 121, 5.500, 5.500, ['#E5708A', '#F4C24D', '#FFF6E2'][i % 3], 1.8) + o(206 + i * 17, 121, 1.800, 1.800, '#B9722E', 0, 'none'));
N2_PLACES.xn2square = wide => wide ? square() : near(square());
// A contract with a yellow line under its last word, "that is all".
const lines = (y, t) => say(0, y, 9.8, t, INK);
const contract = t => b(-52, -66, 104, 132, W, 2, 2.6) + say(0, -45, 15, '契 約 書', INK) + L('M-40-36h80', 1.3, '#B5AEA1') + t + flat(8, 33, 34, 18, '#FFE14D') + say(25, 47, 13.5, '以上', INK);
add('xn2contract', contract(lines(-18, '一、朝 七時半から') + lines(-3, '八時十五分まで') + lines(16, '二、横断歩道に立つ')), [54, 68], [0, 22, 46, 0]);
add('xn2contractm', contract(lines(-14, '町民の 幸せの') + lines(6, 'ために 働くこと')), [54, 68], [0, 22, 46, 0]);
// The librarian's own contract.
add('xn2contractl', contract(lines(-18, '一、朝 九時から') + lines(-3, '夕方 五時まで') + lines(16, '二、本を 貸し出す')), [54, 68], [0, 22, 46, 0]);
// The side of the bus, in front of the driver: a window to look out of, and a wall below it.
add('xn2buswall', `<path d="M-96-150H120V60H-96zM-70-118v104h150v-104z" fill="#F7F1E4" fill-rule="evenodd" stroke="${INK}" stroke-width="3"/>` + flat(-95, 12, 214, 20, '#4FA38C') + L('M-96 12H120M-96 32H120', 2), [110, 150]);
add('xn2flag', L('M0 20V-62', 4, WOOD) + p('M0-60h54q-7 17 0 34H0z', '#F9D24A', 2.6) + say(26, -38, 14, '横断中', INK), [56, 66], [0, 8, 92, 0]);
N2_TURNED.xn2flag = L('M0 20V-62', 4, WOOD) + p('M0-60h-54q7 17 0 34H0z', '#F9D24A', 2.6) + say(-26, -38, 14, '横断中', INK);
add('xn2broom', `<g transform="rotate(14)">${L('M0 10V-58', 5, WOOD) + p('M-9 6h18l8 34h-34z', '#D9B765', 2.4) + L('M-7 14l-4 24M0 14v25M7 14l4 24', 1.6, '#A98232') + b(-10, 2, 20, 7, RED, 1, 2)}</g>`, [26, 62], [6, -30, 100, 0]);
// The town's only bus, from the side, with its door open and with its door shut.
const bus = open => b(-104, -96, 208, 84, '#F7F1E4', 12, 3) + flat(-102, -46, 204, 13, '#4FA38C') + many(4, i => b(-94 + i * 38, -86, 32, 30, '#CDE9F3', 3, 2.2)) + b(62, -88, 34, 72, open ? '#4B4657' : '#CDE9F3', 2, 2.6) + (open ? '' : L('M79-88v72', 2.4)) + say(-14, -18, 9.5, '水瀬町営バス', INK) + [-62, 34].map(x => o(x, -10, 15, 15, '#3A3544', 2.6) + o(x, -10, 6, 6, '#C9C7CE', 1.8)).join('') + b(99, -40, 7, 10, '#FFE9A0', 2, 1.8);
add('xn2busopen', bus(1), [110, 98]); add('xn2busshut', bus(0), [110, 98]);
add('xn2stoppole', b(-3, -96, 6, 96, '#8F8A96', 1, 2.2) + o(0, -104, 17, 17, '#4FA38C', 2.6) + say(0, -99, 11, 'バス', W) + b(-13, -80, 26, 30, W, 1, 2) + say(0, -68, 7.500, '8:20', INK) + say(0, -56, 7.500, '12:20', INK) + b(-12, -5, 24, 6, '#5F5A68', 2, 2), [18, 122]);
// A microphone on a stand, as tall as somebody's mouth.
add('xn2micstand', o(0, -2, 17, 4.5, '#5F5A68', 2.2) + L('M0-3V-84', 3.6, '#5F5A68') + b(-4, -92, 8, 12, '#3A3544', 2, 2) + `<g transform="translate(0 -98)">${p('M-4 8h8l-2 10h-4z', '#3A3544', 1.8) + o(0, 0, 9, 11, '#C9C7CE', 2.4) + L('M-8-4h16M-9 1h18M-3-10v20M4-10v20', 1, '#6B6478')}</g>`, [20, 112]);
// What the mayor wants to read out.
add('xn2speech', b(-56, -40, 112, 80, W, 2, 2.6) + say(0, -18, 12, '町民のみなさんへ', INK) + L('M-44-9h88', 1.3, '#B5AEA1') + say(0, 14, 17, '命 令', RED) + L('M-36 26h72', 1.6, '#B5AEA1'), [58, 42], [0, 34, 50, 0]);

// ---------- The Complaints Desk ----------
// A basement office: pipes along the ceiling, the three rules on the wall, and a strip of window where only feet go by.
const shoes = (x, c) => p(`M${x} 27v-14h7v14zM${x + 11} 27v-14h7v14z`, '#6B6478', 1.6) + p(`M${x - 1} 27h13v5h-13zM${x + 10} 27h13v5h-13z`, c, 1.6);
const cellar = () => all('#E6E3DA') + b(-60, -4, 460, 9, '#B9B5BE', 0, 2.2) + b(-60, 7, 460, 6, '#C98B6A', 0, 2) + b(190, 14, 138, 22, '#CDE9F3', 1, 2.8) + shoes(206, '#8A4B3C') + shoes(282, '#3F6EA8') + L('M236 14v22M282 14v22', 2) + b(18, 26, 104, 78, '#FFFDF4', 2, 2.6) + say(70, 41, 10.5, '相談室の きまり', RED) + ['一、最後まで 聞く', '二、「でも」は 禁止', '三、怒っている人は', '困っている人'].map((t, i) => say(i === 3 ? 79 : 70, 56 + i * 14, 9.5, t, INK)).join('') + b(276, 54, 60, 98, '#A9A4AE', 1, 2.6) + L('M276 86h60M276 118h60M300 70h12M300 102h12M300 134h12', 2);
N2_PLACES.xn2cellar = wide => wide ? cellar() + floor('#BDB7AC') : near(cellar());
// A desk telephone with a cord, on its own and ringing, and its handset. The fourth one is red.
const tel = (c, ring) => p('M-26 0q-2-18 8-24h36q10 6 8 24z', c, 2.6) + b(-14, -19, 28, 14, '#FFFDF4', 1, 1.6) + many(6, i => o(-8 + (i % 3) * 8, -15 + (i > 2 ? 6 : 0), 1.700, 1.700, INK, 0)) + p(`M-30-26q0-10 9-10h42q9 0 9 10q0 5-6 5h-7q-4 0-5-5h-24q-1 5-5 5h-7q-6 0-6-5z`, c, 2.6) + (ring ? `<g class="tvfig"><g class="f-steam">${L('M-38-44l-7-8M0-48v-11M38-44l7-8', 2.6, RED)}</g></g>` : '');
add('xn2tel', tel('#7C8894'), [32, 38]); add('xn2telring', tel('#7C8894', 1), [48, 62]); add('xn2tel4', tel('#D2485A'), [32, 38]); add('xn2tel4ring', tel('#D2485A', 1), [48, 62]);
const handset = c => p('M-6-24q-10 0-10 8q0 8 9 8q3 0 4 4v8q-1 4-4 4q-9 0-9 8q0 8 10 8q12 0 12-14v-20q0-14-12-14z', c, 2.4);
add('xn2handset', handset('#7C8894'), [18, 26], [-2, 0, 52, 0]); add('xn2handset4', handset('#D2485A'), [18, 26], [-2, 0, 52, 0]);
add('xn2duck', p('M-20 2q-2-14 12-14h6q-6-4-4-12q3-9 12-9q10 0 11 9q0 7-5 11q8 4 6 14q-3 11-18 11q-18 0-20-10z', '#F9D24A', 2.4) + p('M16-26l11 3-10 5z', '#E5834A', 2) + o(9, -25, 1.800, 1.800, INK, 0) + L('M-10 0q5 6 12 1', 1.8), [28, 34], [0, 0, 44, 0]);
// A rice cooker that won't talk, and the kettle that sings.
add('xn2cooker', p('M-32 0q-4-30 4-40h56q8 10 4 40z', '#FFFDF4', 2.6) + p('M-30-40q2-14 30-14t30 14z', '#E5A3A8', 2.6) + b(-14, -32, 28, 18, '#CDE9F3', 2, 2) + o(-5, -23, 1.800, 1.800, INK, 0) + o(5, -23, 1.800, 1.800, INK, 0) + L('M-4-18h8', 1.8), [36, 56]);
const note = (x, y, c) => o(x, y, 5, 3.800, c, 0, 'none') + L(`M${x + 4.500} ${y}v-17q7 2 8 8`, 2.4, c);
add('xn2kettle', p('M-24 0q-8-30 10-38h28q18 8 10 38z', '#5B9AA0', 2.6) + p('M24-22q16-2 18-14l6 2q-2 20-22 22z', '#5B9AA0', 2.4) + L('M-16-38q-2-18 16-18t16 18', 4, INK) + b(-7, -45, 14, 7, CREAM, 2, 2) + o(0, -18, 7, 7, CREAM, 2), [52, 60]);
add('xn2tune', note(-34, 8, '#3F6EA8') + note(-12, -6, '#D2485A') + note(12, 2, '#3FA37A') + note(34, -12, '#D08A1E'), [50, 32]);
// A phone call, with both ends on the screen at once: the basement on the left and somebody's kitchen on the right.
N2_PLACES.xn2callsplit = () => all('#E6E3DA') + b(-60, -4, 260, 9, '#B9B5BE', 0, 2.2) + b(-60, 7, 260, 6, '#C98B6A', 0, 2) + b(6, 30, 92, 62, '#FFFDF4', 2, 2.4) + say(52, 48, 11, '最後まで 聞く', RED) + L('M18 62h68M18 76h52', 2, '#B5AEA1')
  + p('M186-60H400V260H154z', '#F4F8EE', 0, 'none') + many(7, i => L(`M${176 - 0} ${96 + i * 18}H400`, 1, '#CFE0CE')) + b(222, 8, 130, 56, W, 2, 2.4) + L('M264 8v56M308 8v56', 2) + b(176, 150, 200, 60, '#E8DCC4', 0, 2.4) + p('M186-60L154 260', 'none', 7, W) + L('M183-60L151 260M189-60L157 260', 2.4);
