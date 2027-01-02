// What is offered, when, and what reaches the device. The app is a stand-in for window.kakuekiDevice.
import test from 'node:test'; import assert from 'node:assert/strict'; import { S } from './lesson-kit.js';
const box = new Map(); globalThis.localStorage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, String(v)), removeItem: k => box.delete(k) }; globalThis.dispatchEvent = () => true; S.settings = {}; S.user = { name: '' };
const P = await import('../client/permissions.js'), calls = [];
const app = (states, more = {}) => { calls.length = 0; globalThis.kakuekiDevice = { permissions: async () => ({ ...states }), ask: async n => { calls.push('ask ' + n); return (states[n] = more.says || 'granted'); }, setReminders: async r => { calls.push(r); return { ...r, on: r.on && states.notifications === 'granted' }; }, studied: async d => { calls.push('studied ' + d); }, ...more.fns }; return P.refresh(); };
test('only what this device needs is offered, once, whatever the version', async () => {
  delete globalThis.kakuekiDevice; await P.refresh(); assert.deepEqual(P.toOffer(), [], 'nothing in a browser');
  await app({ notifications: 'ask', microphone: 'ask', localNetwork: 'unknown', camera: 'ask' }); assert.deepEqual(P.toOffer(), ['notifications', 'microphone'], 'never the network or the camera'); assert.ok(!calls.length, 'nothing is asked by itself');
  await app({ notifications: 'denied', microphone: 'unavailable' }); assert.deepEqual(P.toOffer(), []); await app({ notifications: 'granted', microphone: 'granted' }); assert.deepEqual(P.toOffer(), ['notifications'], 'reminders are still a choice where the system allows them from the start');
  S.settings = { speaking: 'never' }; await app({ notifications: 'unneeded', microphone: 'ask' }); assert.deepEqual(P.toOffer(), []); S.settings = {};
  await app({ notifications: 'ask', microphone: 'ask' }, { says: 'denied' }); P.setupExtras(); P.setupDone(); assert.deepEqual(P.toOffer(), [], 'skipped means skipped');
  box.set('kk-offered', '["microphone"]'); assert.deepEqual(P.toOffer(), ['notifications'], 'an update asks only about what is new');
});
test('an app that turns up a moment after the page still gets its step', async () => {
  box.clear(); delete globalThis.kakuekiDevice; await P.refresh(); assert.deepEqual(P.setupExtras(), []); const was = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'Mozilla/5.0 (Linux; Android 12; wv) KakuekiApp/1.0 (google)' }, configurable: true });
  try { setTimeout(() => app({ notifications: 'ask', microphone: 'ask' }), 120); await P.startPermissions(); assert.deepEqual(P.setupExtras(), ['notifications', 'microphone']); P.setupDone(); } finally { Object.defineProperty(globalThis, 'navigator', was); }
});
test('a no is a no, and a device that breaks or says nothing is not a yes', async () => {
  await app({ notifications: 'ask', microphone: 'ask' }, { says: 'denied' }); assert.equal(await P.request('microphone'), 'denied'); assert.deepEqual(calls, ['ask microphone']);
  await app({ microphone: 'perhaps' }); assert.equal(await P.stateOf('microphone'), 'unavailable'); await app({}, { fns: { permissions: async () => { throw new Error('no'); } } }); assert.deepEqual(P.toOffer(), []);
});
test('Fix permissions asks again one at a time, and mends reminders', async () => {
  box.clear(); const st = { notifications: 'denied', microphone: 'denied', camera: 'ask', localNetwork: 'unneeded' }; await app(st); assert.deepEqual(await P.fix(), { fixed: ['notifications', 'microphone'], off: [], reminders: null }); assert.deepEqual(calls, ['ask notifications', 'ask microphone'], 'not the camera, which nobody has needed yet');
  await P.setReminders({ on: true }); calls.length = 0; assert.deepEqual(await P.fix(), { fixed: [], off: [], reminders: true }); assert.ok(calls.at(-1).on, 'sent again');
  await app({ notifications: 'denied', microphone: 'granted', camera: 'denied' }, { says: 'denied' }); assert.deepEqual(await P.fix(), { fixed: [], off: ['notifications', 'camera'], reminders: null }); await P.setReminders({ on: false });
  S.settings = { speaking: 'never' }; await app({ notifications: 'unneeded', microphone: 'ask' }); assert.deepEqual(await P.fix(), { fixed: [], off: [], reminders: null }); S.settings = {};
});
test('reminders are off until chosen, start again with the app, and follow the device', async () => {
  box.clear(); const st = { notifications: 'granted' }; await app(st); assert.ok(!calls.some(c => c.time), 'nothing set by itself');
  assert.ok(await P.setReminders({ on: true, time: '07:30', days: [1, 3] })); assert.deepEqual(calls.at(-1), { on: true, time: '07:30', days: [1, 3] });
  st.notifications = 'denied'; await P.refresh(); assert.equal(await P.setReminders({}), false); st.notifications = 'granted'; calls.length = 0; await P.refresh(); assert.deepEqual(calls.at(-1), { on: true, time: '07:30', days: [1, 3] }, 'allowed again, so they come back');
  P.pauseReminders(); assert.equal(calls.at(-1).on, false, 'quiet on the sign-in screen'); S.user = { name: 'Someone else' }; calls.length = 0; await P.refresh(); assert.ok(!calls.length, 'not for somebody else'); S.user = { name: '' }; await new Promise(setImmediate); await P.refresh(); assert.equal(calls.at(-1)?.time, '07:30', 'back for the same person'); assert.ok(!('who' in calls.at(-1)), 'no name leaves the page');
  assert.ok(await P.setReminders({ on: false })); calls.length = 0; await P.refresh(); assert.ok(!calls.length);
  S.data = { reviews: [[Date.now() - 3 * 864e5, 0, 3]] }; await P.startPermissions(); assert.ok(!calls.length); S.data.reviews.push([Date.now(), 0, 3]); await P.startPermissions(); assert.match(calls[0], /^studied \d{4}-\d\d-\d\d$/);
  delete globalThis.kakuekiDevice;
});
