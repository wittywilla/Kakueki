import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import '../shared/address.js'; import { mayAsk } from '../../client/stores.js';
const { isHome, plan, read, worst, say } = KakuekiAddress, text = f => readFileSync(new URL(f, import.meta.url), 'utf8'), { open } = JSON.parse(text('addresses.json'));
test('plain http is only for home and private networks', () => { for (const [u, ok] of Object.entries(open)) if (u.startsWith('http://')) assert.equal(isHome(new URL(u).hostname), ok, u); });
test('a typed address becomes the addresses worth trying, https first', () => {
  const tries = t => plan(t).tries;
  assert.deepEqual(tries(' 192.168.1.20:4649 '), ['https://192.168.1.20:4649/', 'http://192.168.1.20:4649/']);
  assert.deepEqual(tries('kakueki.local'), ['https://kakueki.local/', 'http://kakueki.local:4649/']);
  assert.deepEqual(tries('my-pc.tailnet.ts.net'), ['https://my-pc.tailnet.ts.net/']);
  assert.deepEqual(tries('http://192.168.1.20'), ['http://192.168.1.20/', 'http://192.168.1.20:4649/']);
  assert.deepEqual(tries('http://192.168.1.20:4649/#/server/connect'), ['http://192.168.1.20:4649/']);
  assert.deepEqual(tries('HTTPS://Kakueki.Example.com/api/status'), ['https://kakueki.example.com/']);
  assert.deepEqual(tries('localhost:4690'), ['https://localhost:4690/', 'http://localhost:4690/']);
});
test('what can\'t work is explained before anything is sent', () => {
  for (const [t, p] of [['', 'empty'], ['  ', 'empty'], ['my server', 'unclear'], ['ftp://192.168.1.2', 'unclear'], ['me@example.com', 'unclear'], ['https://', 'unclear'], ['javascript:alert(1)', 'unclear'], ['http://kakueki.example.com', 'insecure']]) { assert.equal(plan(t).problem, p, t); assert.ok(say[p]); }
});
test('only Kakueki counts as Kakueki', () => {
  const at = (body, status = 200, url = 'https://a.example/api/status') => read({ status, url, body });
  assert.deepEqual(at('{"user":null,"needsSetup":false,"signup":false}'), { yes: 'https://a.example/', fresh: false });
  assert.equal(at('<!doctype html><title>Router</title>').no, 'other'); assert.equal(at('{"ok":true}').no, 'other'); assert.equal(at('null').no, 'other'); assert.equal(at('', 502).no, 'asleep'); assert.equal(at('', 404).no, 'other');
  assert.equal(at('<html>', 200, 'https://me.cloudflareaccess.com/login').no, 'gate'); assert.equal(read({ failed: 'cert' }).no, 'cert');
});
test('the most useful reason is the one shown, and each has words', () => {
  assert.equal(worst(['tls', 'refused']), 'tls'); assert.equal(worst(['timeout', 'other']), 'other'); assert.equal(worst(['notfound', 'notfound']), 'notfound');
  for (const f of ['../ios/Kakueki/Checker.swift', '../android/app/src/main/java/app/kakueki/client/Checker.kt']) for (const [, why] of text(f).matchAll(/"failed"(?:: | to )"(\w+)"|why\("(\w+)"\)/g)) if (why) assert.ok(say[why], `${f}: ${why}`);
});
test('the apps say which store they came from, so the donate buttons follow the rules', () => {
  const web = 'Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0.0.0 Mobile Safari/537.36 KakuekiApp/0.1.0 ';
  assert.ok(mayAsk(web + '(github) KakuekiClient/1')); assert.ok(!mayAsk(web + '(google) KakuekiClient/1')); for (const app of ['Client', 'Inside']) assert.ok(!mayAsk(web + `(apple) Kakueki${app}/1`));
  assert.match(text('../ios/Kakueki/StationViewController.swift'), /KakuekiApp\/\\\(.+\) \(apple\) Kakueki\\\(server\.isInside \? "Inside" : "Client"\)\/1/); assert.match(text('../android/app/build.gradle.kts'), /"google"/);
});
test('the connect screen says which app needs a server, and only the full one offers to study without it', () => {
  const page = text('../shared/index.html'), code = text('../shared/connect.js'), notes = [...page.matchAll(/<div class="note" data-for="(\w+)"( hidden)?>([^]*?)<\/div>/g)];
  assert.deepEqual(notes.map(n => [n[1], !!n[2], /data-inside/.test(n[3])]), [['lite', false, false], ['full', true, true], ['full', true, true]]); assert.match(notes[0][3], /needs a Kakueki server/); assert.match(notes[1][3], /You don't need a server/);
  assert.ok(page.indexOf('needs a Kakueki server') < page.indexOf('id="address"')); assert.equal(page.match(/data-inside/g).length, 2); assert.match(code, /app\('inside'\)/);
});
