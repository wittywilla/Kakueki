import test from 'node:test'; import { PEOPLE, ANIMALS } from '../client/anime-people.js'; import { NAMES } from '../client/manga-art.js'; import { good } from './people-kit.js';
const ALL = { ...PEOPLE, ...ANIMALS };
test('everybody can hold everything', () => { for (const n in ALL) for (const h of NAMES.held) { good(n, 'plain', { a: 'down hold', hold: [h, 'r'] }); good(n, 'plain', { a: 'front', hold: [h, 'both'] }); } });
