import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { firstQuestion } from '../client/anime-steps.js'; import { parseStories } from '../client/story-text.js';
const question = t => t.t === 'talk' || t.t === 'ask';
test('skipping from the last line before a question stops at the question, in every episode', () => {
  let n = 0; for (const f of fs.readdirSync(new URL('../client/anime/', import.meta.url)).filter(f => /^n.*\.txt$/.test(f))) {
    const reel = parseStories(fs.readFileSync(new URL('../client/anime/' + f, import.meta.url), 'utf8')).stories[0].scenes, lines = reel.flatMap((x, s) => x.steps.map((t, i) => ({ s, i, t }))).filter(x => x.t.t === 'say'), next = a => lines.find(b => b.s > a.s || b.s === a.s && b.i > a.i) || { s: reel.length, i: 0 };
    reel.forEach((x, s) => x.steps.forEach((t, i) => { if (!question(t)) return; n++; const from = lines.filter(b => b.s < s || b.s === s && b.i < i).at(-1); if (from) { const q = firstQuestion(reel, from, next(from), question); assert.ok(q && !(q.s > s || q.s === s && q.i > i), `${f}: the question in scene ${s} can be skipped`); } assert.deepEqual(firstQuestion(reel, { s, i }, { s: reel.length, i: 0 }, question), { s, i }); }));
  } assert.ok(n > 20);
});
test('an answered question, a left-out scene and going nowhere stop nobody', () => {
  const reel = [{ steps: [{ t: 'say' }, { t: 'ask', n: 1 }] }, { off: 1, steps: [{ t: 'ask', n: 2 }] }, { steps: [{ t: 'say' }] }], end = { s: 3, i: 0 }, at = { s: 0, i: 0 };
  assert.deepEqual(firstQuestion(reel, at, end, t => t.t === 'ask'), { s: 0, i: 1 }); assert.equal(firstQuestion(reel, at, end, t => t.n === 2, x => !x.off), null); assert.equal(firstQuestion(reel, at, { s: 0, i: 1 }, question), null);
});
test('the player asks before it skips, by line and by scene', () => { const js = fs.readFileSync(new URL('../client/anime.js', import.meta.url), 'utf8'); assert.match(js, /function step\(d\)[\s\S]{0,700}halted\(/); assert.match(js, /function hop\(d\)[\s\S]{0,120}halted\(/); });
