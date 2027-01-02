// The stamp book has a listen button beside each name and word, so each needs a recording.
import test from 'node:test'; import assert from 'node:assert/strict';
import { loadContent } from '../server/content.js'; import { voiceKey } from '../server/recordings.js'; import { voiceLines } from '../scripts/voice-lines.js';
import { catalogue } from '../client/stamp-list.js'; import { bare } from '../client/stamp-format.js';
test('every listen button in the stamp book has a line to play', async () => {
  const c = loadContent('/nonexistent'), lines = await voiceLines({ ...JSON.parse(c.json), exams: c.exams }), said = catalogue(JSON.parse(c.json)).flatMap(s => [s.ja, ...(s.words || []).map(([w]) => w)]).filter(x => /[ぁ-ヶ一-龠]/.test(x || '')).map(bare);
  assert.ok(said.length > 2000); assert.deepEqual(said.filter(x => !lines.has(voiceKey(x, 'n'))), []);
});
