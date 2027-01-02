import test from 'node:test'; import { PEOPLE, ANIMALS, NEW_HATS } from '../client/anime-people.js'; import { NAMES } from '../client/manga-art.js'; import { good } from './people-kit.js';
const ALL = { ...PEOPLE, ...ANIMALS };
test('everybody can wear everything', () => { for (const n in ALL) { for (const wear of NAMES.wear) for (const pose of ['stand', 'walk', 'sit']) good(n, 'plain', { wear, pose }); for (const hat of NEW_HATS) good(n, 'plain', { hat }); } });
