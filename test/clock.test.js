import test from 'node:test';
import assert from 'node:assert/strict';
import { makeClock, clockText, timeWords } from '../client/clock.js';

// A clock with its time in our hands. go(ms) passes time with a look every second, and sleep(ms) passes it with none.
function bench(o = {}) {
  let t = 0, look = null; const said = [], ends = [], gaps = [];
  const c = makeClock({ now: () => t, tick: f => { look = f; return 1; }, untick: () => { look = null; }, say: x => said.push(x), onEnd: () => ends.push(t), onGap: d => gaps.push(d), ...o });
  return { c, said, ends, gaps, go: ms => { for (let n = 0; n < ms; n += 1000) { t += 1000; look?.(); } }, sleep: ms => { t += ms; look?.(); }, back: ms => { t -= ms; look?.(); } };
}
test('it counts only while it runs, and overlapping holds all have to go', () => {
  const b = bench(); b.go(5000); assert.equal(b.c.used(), 0); b.c.start(); b.go(3000); b.c.hold('audio'); b.go(4000); b.c.hold('sheet'); b.c.release('audio'); b.go(4000); assert.equal(b.c.used(), 3000); assert.ok(b.c.held);
  b.c.release('sheet'); b.go(2000); assert.equal(b.c.used(), 5000); b.c.release('never held'); b.go(1000); b.c.stop(); b.go(9000); assert.equal(b.c.used(), 6000); assert.equal(b.c.left(), null);
  const d = bench(); d.c.hold('audio'); d.c.start(); d.go(3000); assert.equal(d.c.used(), 0); d.c.release('audio'); d.go(1000); assert.equal(d.c.used(), 1000);
});
test('a sleeping device or a changed clock costs nothing, unless the page says it should', () => {
  const b = bench(); b.c.start(); b.go(1000); b.sleep(3600e3); b.back(50e3); b.go(1000); assert.equal(b.c.used(), 2000); assert.deepEqual(b.gaps, [3600e3]);
  const c = bench({ gap: Infinity, limit: 60e3 }); c.c.start(); c.sleep(59e3); assert.equal(c.c.left(), 1000); c.sleep(5000); assert.equal(c.c.left(), 0); assert.equal(c.ends.length, 1);
});
test('extra time, the end, and a server that knows better', () => {
  const b = bench({ limit: 10e3, factor: 1.5, used: 2000 }); b.c.start(); assert.equal(b.c.limit(), 15e3); assert.equal(b.c.left(), 13e3); b.go(20e3); assert.deepEqual(b.ends, [13e3]); assert.ok(b.c.over); b.c.set(5000); assert.equal(b.c.left(), 10e3); assert.ok(!b.c.over);
});
test('only a few reminders, each said once, and never a pile of them', () => {
  const b = bench({ limit: 1200e3 }); b.c.start(); b.go(1200e3); assert.deepEqual(b.said, ['Half the time is left.', '5 minutes left.', '1 minute left.']);
  const c = bench({ limit: 1200e3, gap: Infinity }); c.c.start(); c.sleep(1150e3); assert.deepEqual(c.said, ['1 minute left.']);
  const d = bench({ limit: 1200e3, used: 1000e3 }); d.c.start(); d.go(10e3); assert.deepEqual(d.said, [], 'not again after a reload'); const e = bench({ limit: 60e3 }); e.c.start(); e.go(60e3); assert.deepEqual(e.said, ['Half the time is left.', '10 seconds left.']);
});
test('times as figures and words', () => { assert.deepEqual([0, 900, 65e3, 3600e3, 5400e3].map(clockText), ['0:00', '0:01', '1:05', '1:00:00', '1:30:00']); assert.deepEqual([1000, 30e3, 60e3, 300e3].map(timeWords), ['1 second', '30 seconds', '1 minute', '5 minutes']); });
