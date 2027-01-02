// Using a server away from home: hidden unless the server and the app can both do it, and never on without a choice.
import test from 'node:test'; import assert from 'node:assert/strict'; import './lesson-kit.js';
const { canAway, addAway, awaySays, startAway, awayStep } = await import('../client/away.js'), me = { id: 'abc', name: 'Phone' };
test('it is only offered when the server and the app can both do it', async () => {
  let asked = 0; const app = async () => { asked++; return me; }; assert.equal(await canAway({}, app), null); assert.equal(await canAway(null, app), null); assert.equal(asked, 0, 'the app isn\'t asked when the server can\'t');
  assert.equal(await canAway({ remote: 1 }, async () => ({})), null); assert.equal(await canAway({ remote: 1 }, () => { throw new Error('old app'); }), null); assert.equal(await canAway({ remote: 1 }, () => null), null, 'no app at all'); assert.deepEqual(await canAway({ remote: 1 }, app), me);
  await startAway(); assert.equal(awayStep(), null, 'nothing in a browser or the full app');
});
test('adding the device never looks like a failed connection', async () => {
  const sent = [], app = async (what, more) => { sent.push([what, more]); }, server = { id: 's', at: 'x', out: 'home.example.com' };
  assert.equal(await addAway(me, async (path, body) => { assert.deepEqual([path, body], ['join/device', me]); return { server }; }, app), 'added'); assert.deepEqual(sent, [['remote', { server }]]);
  const no = status => async () => { throw Object.assign(new Error('no'), { status }); }; assert.equal(await addAway(me, no(403), app), 'elsewhere'); assert.equal(await addAway(me, no(500), app), 'failed'); assert.equal(await addAway(me, async () => ({}), app), 'failed'); assert.equal(sent.length, 1, 'the app only hears about a server that said yes');
  assert.deepEqual(Object.keys(awaySays).sort(), ['added', 'elsewhere', 'failed']);
});
