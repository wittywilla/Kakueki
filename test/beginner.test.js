// Where the map and today's trip start for someone who hasn't picked a line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { S } from './lesson-kit.js';

test('a beginner stays on the Kana line until they know their hiragana', async () => {
  const { lineNow } = await import('../client/today.js'), at = (learned, n5 = 0, settings = {}) => { S.settings = settings; S.data = { progress: { other: { hiragana: { learned, total: 104 } }, levels: { N5: { learned: n5 }, N3: { learned: 0 } } } }; return lineNow(); };
  assert.equal(at(0), 'KANA'); assert.equal(at(5), 'KANA', 'one row isn\'t all of them'); assert.equal(at(104), 'N5'); assert.equal(at(104, 0, { level: 'N3' }), 'N3');
  assert.equal(at(5, .01), 'N5', 'nobody already on their level is sent back'); assert.equal(at(5, 0, { line: 'EK' }), 'EK'); assert.equal(at(5, 0, { line: 'gone' }), 'N5');
});
