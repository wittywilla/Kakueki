// Stamps for the quests about visiting and living in Japan, put together from the pieces in stamps.js. Each part of a quest names up to three: the big one, then two small ones.
// Write 'sign:AED' to put words on a piece that holds them.
import { ABROAD_QUESTS } from './abroad-quests.js';
export const abroadArt = X => {
  const { at, who, T, R, D, C, L } = X, face = k => who(k, 0, -4, 1, 'joy');
  const made = { mike: () => face('mike'), kitten: () => face('kitten'), pup: () => face('pup'), bear: () => face('bear'), bunny: () => face('bunny'), granny: () => face('granny'), say: s => X.say(s, Math.max(24, [...(s || '')].length * 9.5 + 8)), heart: () => X.heart(), star: () => X.star, text: s => T(0, 5, s, [...s].length > 2 ? 10 : 15),
    plane: () => D('M-19 6l34-15q6-2 6 2t-5 5l-10 5-9 12h-5l3-9-10 4-4 4h-4l2-6z', 'wash'),
    bed: () => R(-20, 0, 40, 9, 2, 'wash') + R(-18, -7, 13, 8, 3) + L('M-20-10v24M20 2v12', 3), key: () => C(-9, 0, 6) + C(-9, 0, 2, 'ink') + L('M-3 0h17M9 0v6M14 0v5', 2.6), card: s => R(-17, -11, 34, 22, 3, 'wash') + T(0, 4, s || '証', 10), bath: () => D('M-17 2h34q-1 13-17 13t-17-13z', 'wash') + L('M-7-3q-3-4 0-7t0-7M0-3q-3-4 0-7t0-7M7-3q-3-4 0-7t0-7', 1.8), seal: s => C(0, 0, 13) + C(0, 0, 10.5) + T(0, s?.length > 1 ? 3.2 : 4.5, s || '印', s?.length > 1 ? 8.5 : 12), pill: () => `<g transform="rotate(-35)">${R(-14, -6, 28, 12, 6, 'wash') + R(0, -6, 14, 12, 6, 'ink')}</g>`, case: () => R(-13, -10, 26, 24, 4, 'wash') + L('M-5-10v-7h10v7M-7-5v14M7-5v14', 2) + C(-8, 16, 2, 'ink') + C(8, 16, 2, 'ink') };
  const draw = s => { const [k, a] = s.split(':'), f = made[k] || X[k]; if (!f) { if (/^[a-z]+$/.test(k)) throw new Error('No stamp piece called ' + k); return made.text(s); } return typeof f === 'function' ? f(a) : f; }, big = new Set(['mike', 'kitten', 'pup', 'bear', 'bunny', 'granny']);
  const SPOTS = [[43, 52, 1.55], [70, 34, .85], [68, 66, .8]], thin = new Set(['tick', 'cross', 'ask', 'heart', 'star']), P = '#FFFBF0', // a thin mark gets a clear patch of paper, so it can be read where it crosses the big piece
    small = ([x, y, k], s, i) => at(x, y, big.has(s.split(':')[0]) ? k * .8 : k, i && thin.has(s.split(':')[0]) ? `<circle r="12.5" fill="${P}"/>` : '', draw(s));
  return Object.fromEntries(ABROAD_QUESTS.map(q => [q.id, Object.fromEntries(Object.entries(q.parts).map(([k, p]) => [k, [p.how, p.art.map((s, i) => small(SPOTS[i], s, i)).join('')]]))]));
};
const INKS = ['#B3352B', '#0B6291', '#7A4FB0', '#1F7A4A', '#A3421A', '#8A3F78', '#2B4A9B', '#0F6E6E'];
export const abroadShapes = ({ poly, wavy, soft }) => { const S = [soft(5), wavy(9, 2), () => 46, poly(8), wavy(5, 3), soft(8), wavy(16, 1.6), poly(6), wavy(7, 2.5)]; return Object.fromEntries(ABROAD_QUESTS.map((q, i) => [q.id, [INKS[i % INKS.length], S[i % S.length]]])); };
