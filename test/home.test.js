import test from 'node:test'; import assert from 'node:assert/strict'; import { createSocket } from 'node:dgram'; import { networkInterfaces } from 'node:os';
import { announce, answer, parse, phoneLink, question } from '../server/home.js'; import { qr } from '../client/qr.js';

test('kakueki.local is asked for and answered in the usual format', () => {
  assert.deepEqual(parse(question()).qs, [{ name: 'kakueki.local', type: 1, unicast: false }]);
  const m = parse(answer(['192.168.1.20'])); assert.ok(m.reply); assert.deepEqual([m.as[0].name, m.as[0].type, [...m.as[0].data]], ['kakueki.local', 1, [192, 168, 1, 20]]); assert.equal(m.as[1].type, 47);
  const old = parse(answer(['10.0.0.5'], { id: 77, legacy: { type: 1 } })); assert.equal(old.id, 77); assert.equal(old.qs.length, 1);
  const loop = Buffer.concat([question().subarray(0, 12), Buffer.from([0xc0, 12, 0, 1, 0, 1])]); assert.throws(() => parse(loop)); assert.throws(() => parse(Buffer.alloc(3)));
});

test('the name is announced, answered only for the home network, and left alone when taken', async t => {
  const card = Object.values(networkInterfaces()).flat().find(a => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')); if (!card) return t.skip('no network');
  const port = 20000 + process.pid % 20000, me = await announce({ port, cards: () => [card], wait: 50, name: 'kk-test.local' }); if (!me) return t.skip('multicast is not available here'); t.after(() => me.stop());
  const ask = name => new Promise(done => { const s = createSocket('udp4'), end = v => { clearTimeout(w); s.close(); done(v); }, w = setTimeout(() => end(null), 500); s.on('message', b => end(parse(b))); s.send(question(name), port, card.address); });
  assert.equal([...(await ask('kk-test.local')).as[0].data].join('.'), card.address); assert.equal(await ask('other.local'), null);
});

test('a phone gets a link only when it could really open it', async () => {
  const net = { docker: false, port: 4649, home: ['192.0.2.7'], away: [] }, link = o => phoneLink({ net, httpsPort: 1, ...o });
  assert.equal(await link({ host: '127.0.0.1' }), null); assert.equal(await link({ host: '0.0.0.0' }), 'http://192.0.2.7:4649/'); assert.equal(await link({ host: '0.0.0.0', secure: true }), null); assert.equal(await link({ host: '0.0.0.0', net: { ...net, docker: true } }), null);
});

test('QR codes have the right size and shape', () => {
  const g = qr('http://192.168.1.20:4649/'); assert.equal(g.length, 25); assert.ok(g.every(r => r.length === 25 && r.every(d => typeof d === 'boolean')));
  assert.equal(g[0].slice(0, 8).map(Number).join(''), '11111110'); assert.equal(g[17][8], true); assert.equal(qr('x'.repeat(85)), null);
});
