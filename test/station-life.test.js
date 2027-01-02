// A day at My Station has to make sense: nobody in two places, nobody vanishing, and nobody getting on a train that isn't there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dayPlan, whereIs, rejoin, segAt, trainDoors, dayKey, clock, seasonOf, DOORS, TRAIN, WHO, START, END, SPOTS, PLACES } from '../client/station-life.js';

const DAYS = Array.from({ length: +process.env.DAYS || 120 }, (_, i) => { const d = new Date(2027, 0, 1 + i * 3, 12); return dayKey(d); }), near = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 1.5;
const each = f => { for (const key of DAYS) { const day = dayPlan(key); for (const id of WHO) f(day, id, day.people[id], `${key} ${id}`); } };
const end = s => (s.do === 'walk' ? { x: s.x2, y: s.y2 } : s);

test('everyone is somewhere all day, and in one place at a time', () => each((day, id, segs, at) => {
  assert.equal(segs[0].from, START, at); assert.equal(segs.at(-1).to, END, at);
  segs.slice(1).forEach((s, i) => { assert.ok(Math.abs(s.from - segs[i].to) < 1e-6, `${at}: a gap at ${s.from}`); }); for (const s of segs) assert.ok(s.to > s.from, at);
}));
test('nobody vanishes: people only come and go through a door or a train', () => each((day, id, segs, at) => {
  segs.slice(1).forEach((s, i) => {
    const was = segs[i];
    if (!was.off && !s.off) assert.ok(near(end(was), s), `${at}: jumped at ${s.from}, ${was.do} to ${s.do}`);
    if (!was.off && s.off && s.off !== 'train') assert.ok(near(end(was), DOORS[s.off]), `${at}: left for ${s.off} from nowhere`);
    if (was.off && !s.off && was.off !== 'train') assert.ok(near(s, DOORS[was.off]), `${at}: came out of a wall`);
    if (s.off === 'train' && i >= 0 && !was.off) { const T = day.trains[was.onto]; assert.ok(T && s.from >= T.arr && s.from <= T.dep, `${at}: got on a train that wasn't there, at ${s.from}`); assert.ok(trainDoors(T.dir).some(x => near({ x, y: TRAIN.y }, end(was))), `${at}: got on through the side`); }
    if (was.off === 'train' && !s.off) { const T = day.trains[s.offof]; assert.ok(T && s.from >= T.arr && s.from <= T.dep, `${at}: got off a train that wasn't there`); assert.ok(trainDoors(T.dir).some(x => near({ x, y: TRAIN.y }, s)), at); }
  });
}));
test('nobody stands on anybody else', () => {
  let bad = 0, looked = 0;
  for (const key of DAYS.slice(0, 30)) { const day = dayPlan(key); for (let m = START; m < END; m += 1.37) { const here = WHO.map(id => whereIs(day, id, m)).filter(s => !s.off && s.do !== 'walk'); looked++; for (let i = 0; i < here.length; i++) for (let k = i + 1; k < here.length; k++) if (Math.abs(here[i].x - here[k].x) < 54) bad++; } }
  assert.ok(bad / looked < .002, `${bad} times in ${looked}`);
});
test('a chat takes two, at the same time and side by side', () => each((day, id, segs, at) => {
  for (const s of segs.filter(s => s.do === 'chat')) { const o = segAt(day.people[s.with], (s.from + s.to) / 2); assert.equal(o.do, 'chat', at); assert.equal(o.with, id, at); assert.ok(Math.abs(o.x - s.x) < 66, at); }
}));
test('the same day always comes out the same, and another day comes out different', () => {
  const a = JSON.stringify(dayPlan('2027-05-10')); for (let i = 1; i < 9; i++) dayPlan(`2027-06-0${i}`); assert.equal(JSON.stringify(dayPlan('2027-05-10')), a); assert.notEqual(JSON.stringify(dayPlan('2027-05-11').people.mimi), JSON.stringify(dayPlan('2027-05-10').people.mimi));
});
test('there is always someone to talk to, and the day is busy', () => {
  for (const key of DAYS) { const day = dayPlan(key), count = m => WHO.filter(id => !whereIs(day, id, m).off).length; for (let m = START; m < END; m += 7) assert.ok(count(m) >= 1, `${key} at ${m}`); let n = 0, k = 0; for (let m = 420; m < 1260; m += 5) { n += count(m); k++; } assert.ok(n / k > 4, `${key}: only ${n / k} people about`); }
});
test('everyone turns up every day, people who eat get fed, and Maimai only takes the express', () => each((day, id, segs, at) => {
  assert.ok(segs.some(s => !s.off), at); if (id === 'maimai') for (const s of segs.filter(s => s.onto !== undefined)) assert.equal(day.trains[s.onto].kind, 'express', at);
  for (const s of segs) if (['eat', 'drink'].includes(s.do) && s.at !== undefined) assert.ok(s.food, `${at}: eating nothing`);
  if (['mimi', 'kumada'].includes(id)) assert.ok(segs.some(s => s.at === 'counter' && s.do !== 'walk'), `${at} never opened the kiosk`);
}));
test('only one person keeps the kiosk', () => { for (const key of DAYS) { const day = dayPlan(key); for (let m = 400; m < 1285; m += 3) assert.ok(WHO.filter(id => { const s = whereIs(day, id, m); return s.at === 'counter' && s.do !== 'walk' && !s.off; }).length <= 1, `${key} ${m}`); } });
test('someone who stopped to talk gets back to their day by the same doors', () => {
  let n = 0;
  for (const key of DAYS.slice(0, 20)) { const day = dayPlan(key); for (const id of WHO) for (let m = 400; m < 1400; m += 61) {
    const here = whereIs(day, id, m); if (here.off) continue; n++; const back = rejoin(day, id, here, m + 1.5), at = `${key} ${id} ${m}`; if (!back.length) { const now = whereIs(day, id, m + 1.5); assert.ok(!now.off && near(now, here), at); continue; } assert.ok(near(back[0], here) || back[0].off, at);
    back.slice(1).forEach((s, i) => { assert.ok(s.from - back[i].to < 1e-6, at); if (!s.off && !back[i].off) assert.ok(near(end(back[i]), s), `${at} jumped`); if (s.off === 'train') { const T = day.trains[back[i].onto]; assert.ok(s.from >= T.arr && s.from <= T.dep, `${at} missed the train`); } else if (s.off) assert.ok(near(end(back[i]), DOORS[s.off]), at); });
    const last = back.at(-1), then = segAt(day.people[id], last.to + .001); if (last.to < END) { const e = last.off ? last : end(last); assert.ok(last.off ? !then.off || then.off === last.off : Math.hypot(then.x - e.x, then.y - e.y) < 2 || then.from > last.to, `${at}: ${JSON.stringify(last)} then ${JSON.stringify(then)}`); }
  } } assert.ok(n > 500);
});
test('the small hours belong to the night before', () => { assert.equal(dayKey(new Date(2027, 0, 2, 3, 59)), '2027-01-01'); assert.equal(dayKey(new Date(2027, 0, 2, 4, 0)), '2027-01-02'); assert.equal(clock(new Date(2027, 0, 2, 1, 30)), 1530); assert.equal(seasonOf('2027-01-02'), 'winter'); assert.equal(seasonOf('2027-10-02'), 'autumn'); });
test('every place is inside the picture', () => { for (const s of Object.values(SPOTS).flat()) assert.ok(s.x > 20 && s.x < 2380 && s.y > 315 && s.y < 385); });
test('decorations have room of their own, and an activity brings people to it without upsetting the day', () => {
  for (const p of PLACES) { assert.ok(p.x - p.w / 2 > 0 && p.x + p.w / 2 < 2400, p.id); if (!['street', 'platform'].includes(p.kind)) continue; for (const d of [...Object.values(DOORS), ...[1, -1].flatMap(w => trainDoors(w).map(x => ({ x })))]) assert.ok(Math.abs(d.x - p.x) > 40, `${p.id} blocks a door`); }
  assert.equal(new Set(PLACES.map(p => p.id)).size, PLACES.length); const noodles = { id: 'noodles', place: 'event', from: 660, to: 1260, en: 'having noodles' }; let came = 0;
  for (const key of DAYS.slice(0, 20)) { const day = dayPlan(key, [noodles]), plain = dayPlan(key); assert.ok(!Object.values(plain.people).flat().some(s => s.do === 'join')); for (const id of WHO) { const l = day.people[id]; l.slice(1).forEach((s, i) => { if (!s.off && !l[i].off) assert.ok(near(end(l[i]), s), `${key} ${id} jumped`); }); for (const s of l) if (s.do === 'join') { came++; assert.ok(s.from >= 660 && s.to <= 1260.01 && s.en, key); } } }
  assert.ok(came / 20 > 4, `only ${came / 20} a day`);
});
