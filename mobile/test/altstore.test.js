import test from 'node:test'; import assert from 'node:assert/strict';
import { source } from '../tools/altstore.mjs';
const ipa = (id, build = '2', more = {}) => ({ file: id + '.ipa', size: 5, sha256: id === 'app.kakueki.client' && 'ab', info: { CFBundleIdentifier: id, CFBundleShortVersionString: '0.1.1', CFBundleVersion: build, MinimumOSVersion: '15.0', NSMicrophoneUsageDescription: 'Listens.', ...more } });
const both = build => [ipa('app.kakueki.client', build), ipa('app.kakueki', build)], at = { tag: 'v1', date: '2027-01-01' };
test('the AltStore list has both apps, with every permission they ask for', () => {
  const s = source(both(), at); assert.deepEqual(s.apps.map(a => a.bundleIdentifier), ['app.kakueki', 'app.kakueki.client']);
  for (const a of s.apps) { assert.deepEqual(a.appPermissions, { entitlements: [], privacy: { NSMicrophoneUsageDescription: 'Listens.' } }); assert.match(a.versions[0].downloadURL, /\/v1\/app\.kakueki.*\.ipa$/); assert.equal(a.versions[0].minOSVersion, '15.0'); }
  assert.equal('sha256' in s.apps[0].versions[0], false); assert.equal(s.apps[1].versions[0].sha256, 'ab');
});
test('an update goes above the older versions, and can\'t reuse their numbers', () => {
  const before = source(both(), at), next = source(both('3'), { ...at, tag: 'v2', before });
  assert.deepEqual(next.apps[0].versions.map(v => v.buildVersion), ['3', '2']); assert.throws(() => source(both(), { ...at, tag: 'v2', before }), /already out/);
  assert.deepEqual(source(both(), { ...at, before }).apps[0].versions.length, 1);
});
test('a missing or unknown app is refused', () => { assert.throws(() => source([ipa('app.kakueki')], at), /one file/); assert.throws(() => source([ipa('com.example')], at), /isn't one/); });
