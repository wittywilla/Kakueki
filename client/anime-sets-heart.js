// Things drawn for the stories about ordinary hard days (manga-heart.js, anime/heart-*.txt). Same form as anime-sets.js, and added to the same lists. All original.
import { K, W, M, p, o, b } from './manga-props.js';
import { SET_PROPS, SET_GRIPS, SET_DIMS } from './anime-sets.js';
const L = (d, w = 2, s = K) => p(d, 'none', w, s), INK = '#2A2433', BLUE = '#3F6EA8';
const say = (x, y, size, s, fill = INK) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" text-anchor="middle" fill="${fill}" font-family="Hiragino Maru Gothic ProN,Hiragino Sans,Noto Sans JP,Yu Gothic,sans-serif">${s}</text>`;
const add = (name, art, [w, h], grip) => { SET_PROPS[name] = art; SET_DIMS[name] = [w, h]; if (grip) SET_GRIPS[name] = grip; };
// A window with one curtain drawn and the other open. It's centered.
add('h3curtain', b(-46, -50, 92, 100, '#CDE9F6', 1, 3) + p('M4-50h42v60q-22-16-42-2z', '#EAF6FB', 0, 'none') + o(26, -28, 8, 8, '#FFE08A', 1.6) + L('M0-50V50M0 0h46', 2.4, '#8A6A4E') + p('M-52-54h54q-6 54-2 108h-52z', '#7FA8C9', 2.4) + L('M-40-52q-3 52 0 104M-26-52q-3 52 0 104M-12-52q-4 52 0 104', 1.6, '#55809F') + p('M42-54h12v108h-10q4-54-2-108z', '#7FA8C9', 2.2) + L('M-58-55H60', 4.4, '#8A6A4E'), [60, 58]);
// An office copier with a lid, a panel, a paper slot and two drawers. Its base is at 0.
const copier = (light, more = '') => b(-40, -66, 80, 66, '#E4E8EC', 3, 2.6) + b(-44, -82, 88, 17, '#C9D1D9', 3, 2.6) + b(-42, -90, 66, 9, '#F4F6F8', 3, 2.2) + b(26, -92, 20, 12, '#5B6B7A', 2, 2) + o(41, -86, 2.4, 2.4, light, 1) + b(-30, -61, 60, 9, '#3C4650', 1, 1.8) + b(-34, -44, 68, 17, '#D3DAE0', 1, 1.8) + b(-34, -23, 68, 17, '#D3DAE0', 1, 1.8) + L('M-9-35.500H9M-9-14.500H9', 3, '#77858F') + more;
add('h2copier', copier('#6CC48A'), [48, 94]);
add('h2copierjam', copier('#E5573F', p('M-22-57h34l6 12l-9-3l-7 5l-8-5l-7 4l-9-6z', W, 1.8)), [48, 94]);
add('h2copiernote', copier('#6CC48A', b(-20, -43, 40, 34, '#FFE88A', 0, 1.8) + L('M-15-36h30M-15-30h26M-15-24h30M-15-18h18', 1.8, '#6B6478')), [48, 94]);
// A crumpled sheet that turns out to be a rota: who talks to Nishimura, and when.
add('h2rota', p('M-40-54l20 3l22-4l38 3l-2 30l3 28l-3 46l-30-2l-24 3l-24-2l2-40l-3-30z', W, 2.4) + say(0, -36, 9.5, '西村さんに') + say(0, -24, 9.5, '話しかける係') + L('M-32-16H32M-32 0H32M-32 16H32M-32 32H32M-10-16V46', 1.6, '#6B6478') + ['月', '火', '水', '木'].map((d, i) => say(-21, -4 + i * 16, 10, d, BLUE)).join('') + ['相川', '田辺', '相川', '三浦'].map((d, i) => say(12, -4 + i * 16, 10, d)).join('') + L('M-36-46l14 22M30-50l-8 20', 1.2, '#B8B2A6'), [42, 56], [0, 34, 62, 0]);
// The note on the copier, close up. Every line is good advice for a copier.
add('h2note', b(-66, -52, 132, 104, '#FFE88A', 1, 2.6) + b(-22, -60, 44, 14, '#F4D9A6', 0, 1.4) + say(0, -28, 13, '紙が つまったら', INK) + say(0, -6, 13, '１ むりに 引かない') + say(0, 15, 13, '２ 少し 待つ') + say(0, 36, 13, '３ 左下を 軽く トン'), [68, 62]);
// A phone screen with one short message and nothing else to answer.
add('h4oldcup', o(0, -3, 16, 4, '#FFFFFF', 1.6) + p('M-13-22h26q2 14-4 20h-18q-6-6-4-20z', '#E59AA8', 2.2) + o(0, -22, 13, 3.6, '#F7DDB6', 1.8) + L('M-5-14q5 4 10 0', 1.8, W), [18, 26]);
