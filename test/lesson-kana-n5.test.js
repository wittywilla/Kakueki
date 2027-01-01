import test from 'node:test'; import { everyLesson } from './lesson-kit.js';
test('every kana lesson builds, varies and explains itself', () => { everyLesson('KANA'); });
test('every N5 lesson does too', () => { everyLesson('N5'); });
