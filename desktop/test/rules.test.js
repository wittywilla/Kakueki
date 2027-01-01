import test from 'node:test'; import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { createServer } from 'node:net'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import * as R from '../src/rules.mjs'; import { ANSWER, answerOf, connectPage } from '../src/connect.mjs';
const HOME = 'http://127.0.0.1:23456';

test('a portable copy keeps its data beside itself, and an installed one doesn\'t', () => {
  const of = (platform, env, exe, marked) => R.portableHome({ platform, env, exe, marked });
  assert.equal(of('win32', {}, 'C:\\x\\Kakueki.exe'), null); assert.deepEqual(of('win32', { PORTABLE_EXECUTABLE_DIR: 'E:\\Apps' }, 'C:\\Temp\\1\\Kakueki.exe'), { dir: 'E:\\Apps\\Kakueki Data' });
  assert.equal(of('linux', {}, '/opt/Kakueki/kakueki'), null); assert.deepEqual(of('linux', { APPIMAGE: '/media/usb/K.AppImage' }, '/tmp/.mount_1/kakueki'), { dir: '/media/usb/Kakueki Data' });
  const mac = '/Volumes/USB/Kakueki.app/Contents/MacOS/Kakueki'; assert.equal(of('darwin', {}, mac, false), null); assert.deepEqual(of('darwin', {}, mac, true), { dir: '/Volumes/USB/Kakueki Data' });
  assert.deepEqual(of('darwin', {}, '/private/var/folders/x/T/AppTranslocation/1-2/d/Kakueki.app/Contents/MacOS/Kakueki', true), { moved: true });
});
test('the port is chosen once and then kept', async () => {
  const quick = { wait: 0, tries: 2 }; assert.deepEqual(await R.choosePort(undefined, { ...quick, free: async () => true, random: () => .5 }), { port: 25000, guest: false }); assert.deepEqual(await R.choosePort(21212, { ...quick, free: async () => true }), { port: 21212, guest: false });
  let n = 0; assert.deepEqual(await R.choosePort(21212, { ...quick, free: async () => ++n > 1 }), { port: 21212, guest: false }, 'it waits for an old copy to finish closing');
  assert.deepEqual(await R.choosePort(21212, { ...quick, free: async p => p !== 21212, random: () => 0 }), { port: 20000, guest: true }); await assert.rejects(R.choosePort(1e9, { ...quick, free: async () => false }), /No free port/);
  const s = createServer(); await new Promise(r => s.listen(0, '127.0.0.1', r)); assert.equal(await R.isFree(s.address().port), false); const { port } = s.address(); await new Promise(r => s.close(r)); assert.equal(await R.isFree(port), true);
});
test('its notes survive a damaged file', t => {
  const d = mkdtempSync(join(tmpdir(), 'kk-')), f = join(d, 'n.json'); t.after(() => rmSync(d, { recursive: true })); assert.deepEqual(R.readNotes(f), {}); assert.ok(R.saveNotes(f, { port: 1 })); assert.deepEqual(R.readNotes(f), { port: 1 }); for (const bad of ['{', '[]', 'null', '3']) { writeFileSync(f, bad); assert.deepEqual(R.readNotes(f), {}); }
  assert.equal(R.saveNotes(join(d, 'no/such/n.json'), {}), false); assert.equal(R.canKeep(join(d, 'new')), true); assert.equal(R.canKeep(join(f, 'x')), false);
});
test('hosting settings on this computer don\'t reach the app\'s own server', () => {
  const e = R.serverEnv({ PATH: '/bin', HOST: '0.0.0.0', Secure_Cookie: '1', ALLOW_SIGNUP: '1', KAKUEKI_STARTER: '1', NODE_OPTIONS: '-r x' }, { port: 23456, dataDir: '/d' });
  assert.deepEqual(e, { PATH: '/bin', HOST: '127.0.0.1', PORT: '23456', DATA_DIR: '/d', KAKUEKI_DESKTOP: '1', KAKUEKI_RESTARTS: '1' });
});
test('the window stays on its own address, and only secure web links go to the browser', () => {
  for (const u of [HOME, HOME + '/', HOME + '/#/settings']) assert.ok(R.isHome(u, HOME), u);
  for (const u of ['http://127.0.0.1:23457/', 'http://localhost:23456/', 'http://127.0.0.1:23456@evil.example/', 'https://127.0.0.1:23456/', 'file:///etc/passwd', 'data:text/html,x', 'blob:' + HOME + '/x', '']) assert.ok(!R.isHome(u, HOME), u); assert.ok(!R.isHome(HOME, null));
  assert.ok(R.opensOutside('https://github.com/wittywilla/Kakueki', HOME)); for (const u of ['http://example.com/', 'file:///x', 'javascript:alert(1)', 'smb://x/y', 'ms-settings:x', HOME + '/x', 'nonsense']) assert.ok(!R.opensOutside(u, HOME), u); assert.ok(!R.opensOutside('https://kk.example/x', 'https://kk.example'));
});
test('only the microphone is allowed, and only for Kakueki', () => {
  const ask = (w, types, url = HOME + '/') => R.mayAsk(w, { url, types }, HOME); assert.ok(ask('media', ['audio'])); for (const t of [['video'], ['audio', 'video'], [], undefined, [undefined]]) assert.ok(!ask('media', t));
  assert.ok(!ask('media', ['audio'], 'https://evil.example/')); for (const w of ['geolocation', 'notifications', 'midi', 'clipboard-read', 'display-capture', 'fullscreen', 'openExternal', 'unknown']) assert.ok(!ask(w, ['audio']), w);
});
test('the server is started again when it asks, and not for ever when it can\'t run', () => {
  const s = (code, ranFor, quitting = false) => R.afterStop({ code, ranFor, quitting }); assert.equal(s(75, 0), 'restart'); assert.equal(s(1, 0), 'tell'); assert.equal(s(1, 61000), 'restart'); assert.equal(s(75, 99999, true), 'done');
});
test('another server\'s address is read the way people type it', () => {
  for (const [t, o] of [['kk.example', 'https://kk.example'], [' https://kk.example/#/x ', 'https://kk.example'], ['http://192.168.1.20:4649/', 'http://192.168.1.20:4649'], ['kk.example:8443', 'https://kk.example:8443']]) assert.equal(R.serverAddress(t), o);
  for (const t of ['', null, 'file:///x', 'javascript:alert(1)', 'two words', 'https://me:pw@kk.example', 'x'.repeat(301)]) assert.equal(R.serverAddress(t), null, String(t));
  assert.ok(R.looksLikeKakueki({ user: null, needsSetup: false, signup: false })); for (const s of [null, {}, 'x', { needsSetup: true }]) assert.ok(!R.looksLikeKakueki(s));
  const html = decodeURIComponent(connectPage({ value: '"><script>x</script>', error: '<b>' })); assert.ok(!/<script|<b>/.test(html) && html.includes("default-src 'none'")); assert.equal(answerOf(ANSWER + '?address=kk.example'), 'kk.example'); assert.equal(answerOf('https://connect.invalid.evil.example/?address=x'), null);
});
test('the window fits the screen it opens on', () => {
  const A = { x: 0, y: 25, width: 1440, height: 850 }, B = { x: 1440, y: 0, width: 1920, height: 1080 }; let w = R.windowPlace(undefined, [A]); assert.deepEqual([w.width, w.height, w.x], [1240, 850, undefined]); w = R.windowPlace(undefined, [{ x: 0, y: 0, width: 360, height: 500 }]); assert.deepEqual([w.width, w.height, w.minWidth, w.minHeight], [360, 500, 360, 500]);
  const far = { x: 1600, y: 50, width: 1000, height: 700 }; w = R.windowPlace(far, [A, B]); assert.deepEqual([w.x, w.y, w.width], [1600, 50, 1000]); assert.equal(R.windowPlace(far, [A]).x, undefined, 'that screen was unplugged'); assert.equal(R.windowPlace({ width: 'x', height: NaN }, [A]).width, 1240);
});
test('the server still says what the app listens for, and the versions match', () => {
  const text = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8'); assert.match(text('server/index.js'), /Kakueki is running at http:\/\/\$\{host === '0\.0\.0\.0' \? 'localhost' : host\}:\$\{port\}/); assert.match(text('server/admin.js'), /RESTART = 75/);
  assert.equal(JSON.parse(text('desktop/package.json')).version, JSON.parse(text('package.json')).version); const lock = JSON.parse(text('desktop/package-lock.json')).packages['']; assert.equal(lock.dependencies, undefined, 'nothing but Electron itself is shipped'); for (const v of Object.values(lock.devDependencies)) assert.match(v, /^\d/);
});
