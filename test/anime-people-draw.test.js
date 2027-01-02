import test from 'node:test'; import { PEOPLE, ANIMALS } from '../client/anime-people.js'; import { NAMES } from '../client/manga-art.js'; import { good } from './people-kit.js';
const ALL = { ...PEOPLE, ...ANIMALS };
test('everybody can be drawn in every pose and direction, in ink and in color', () => { for (const n in ALL) for (const pose of NAMES.poses) for (const face of [1, -1]) for (const back of [0, 1]) good(n, 'happy', { pose, face, ...(back && { back }), step: .3 }); });
test('everybody can be drawn in every mood at every size', () => { for (const n in ALL) for (const mood of NAMES.moods) for (const cam of ['wide', 'mid', 'close']) good(n, mood, { face: 1 }, cam); });
test('everybody can be drawn with every arm position', () => { for (const n in ALL) for (const a of NAMES.arms) for (const pose of ['stand', 'sit', 'walk']) { good(n, 'plain', { a, pose }); good(n, 'plain', { a: a + ' down', pose }); } });
