import test from 'node:test'; import { everyLesson } from './lesson-kit.js';
test('every n2 lesson builds, varies and explains itself', () => { everyLesson('N2'); });
