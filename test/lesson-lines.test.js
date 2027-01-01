import test from 'node:test'; import { everyLesson } from './lesson-kit.js';
test('every lines lesson builds, varies and explains itself', () => { everyLesson('EK', 'TK'); });
