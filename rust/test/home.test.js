// Finding Kakueki at home: the Rust server against Node's. Nothing here prints or keeps an address, and the name on the real network is a made-up one.
// node --test rust/test/home.test.js   (build first: cargo build --example home)
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { createSocket } from 'node:dgram'; import { lookup } from 'node:dns/promises'; import { createServer } from 'node:https'; import { readFileSync } from 'node:fs'; import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path'; import { promisify } from 'node:util';
import { exe, tmp } from './pair.mjs';
import { announce, answer, parse, phoneLink, question, whereabouts } from '../../server/home.js';

const home = join(dirname(exe), 'home' + (process.platform === 'win32' ? '.exe' : '')), kids = new Set(); after(() => { for (const k of kids) k.kill('SIGKILL'); });
let seed = 11; const next = n => (seed = (seed * 1103515245 + 12345) % 2147483648, Math.floor(seed / 2147483648 * n)), card = Object.values(networkInterfaces()).flat().find(a => a.family === 'IPv4' && !a.internal && !/^(169\.254|100)\./.test(a.address)), skip = !card && 'no network here';
// Good packets, good packets with damage, and plain noise.
const good = [question(), question('a.b.local'), answer(['192.0.2.1', '192.0.2.2']), answer(['192.0.2.1'], { id: 77, legacy: { type: 255 } }), Buffer.concat([question().subarray(0, 12), Buffer.from([0xc0, 12, 0, 1, 0, 1])]), Buffer.from('000000000002000000000000' + '076b616b75656b69056c6f63616c0000010001' + 'c00c00ff8001', 'hex')];
const odd = n => Array.from({ length: n }, (_, i) => { if (i % 4 === 3) return Buffer.from(Array.from({ length: next(80) }, () => (next(3) ? next(256) : [0, 0xc0, 12, 1][next(4)]))); let b = Buffer.from(good[i % good.length]); for (let k = next(4); k >= 0; k--) b[next(b.length)] = [0, 0xff, 0xc0, 0x80, 12, next(256)][next(6)]; if (next(3) === 0) b = b.subarray(0, next(b.length + 1)); return b; });
const read = b => { try { const p = parse(b); return { ...p, as: p.as.map(a => ({ ...a, data: [...a.data] })) }; } catch { return null; } };

test('packets are read as Node reads them, and damaged ones are turned away', () => {
  const all = [...good, Buffer.alloc(0), Buffer.alloc(3), Buffer.alloc(9000, 0xff), Buffer.alloc(9000, 0xc0), ...odd(20000)], got = execFileSync(home, ['packets'], { input: all.map(b => b.toString('hex')).join('\n') + '\n', maxBuffer: 1e9 }).toString().trim().split('\n').map(l => JSON.parse(l)); let whole = 0;
  all.forEach((b, i) => { const want = read(b); if (got[i] === null && want?.as.length) return assert.ok(want.as.some((a, k) => a.data.length < b.length && k === want.as.length - 1), 'only a cut-off last record may differ'); if (want) whole++; assert.deepEqual(got[i], want, b.toString('hex')); }); assert.ok(whole > 2000, 'enough of them were whole: ' + whole);
});

const mine = (name, port) => new Promise((ok, no) => { const k = spawn(home, ['announce', name, String(port)], { stdio: ['pipe', 'pipe', 'inherit'] }); kids.add(k); k.stdout.once('data', d => ok(Object.assign(k, { said: String(d).trim(), gone: new Promise(r => k.once('exit', r)) }))); k.once('exit', () => no(new Error('it stopped'))); });
const asking = (port, msg, ms = 700) => new Promise(done => { const s = createSocket('udp4'), end = v => { clearTimeout(w); s.close(); done(v); }, w = setTimeout(() => end(null), ms); s.on('message', b => end(b)); s.send(msg, port, card.address); });
test('the name is answered byte for byte as Node does, and nothing from the network can stop it', { skip }, async () => {
  const port = 20000 + process.pid % 9000, a = await mine('kk-test.local', port), b = await announce({ port: port + 1, cards: () => [card], wait: 50, name: 'kk-test.local' }); assert.equal(a.said, 'ours'); assert.ok(b);
  const ask = (type, name = 'kk-test.local', id = 0x1234) => { const m = Buffer.from(question(name)); m.writeUInt16BE(id, 0); m.writeUInt16BE(type, m.length - 4); return m; };
  const s = createSocket('udp4'); for (const p of odd(3000)) await new Promise(r => s.send(p, port, card.address, r)); s.send(Buffer.alloc(9200, 0xc0), port, card.address, () => s.close()); await new Promise(r => setTimeout(r, 300));
  for (const type of [1, 28, 255]) { const [x, y] = await Promise.all([asking(port, ask(type)), asking(port + 1, ask(type))]); assert.ok(x && y && x.equals(y), 'type ' + type); const m = parse(x); assert.equal(m.id, 0x1234); assert.ok([...m.as[0].data].join('.') === card.address); }
  assert.deepEqual(await Promise.all([asking(port, ask(1, 'other.local')), asking(port, ask(12)), asking(port, answer(['192.0.2.9'], { name: 'kk-test.local' }))]), [null, null, null]); assert.equal(a.exitCode, null); b.stop(); a.stdin.end('x'); assert.equal(await a.gone, 0); assert.equal(await asking(port, ask(1)), null, 'the name is given back');
});
test('this computer finds the name through its own lookup', { skip: skip || (process.platform !== 'darwin' && 'only Macs are sure to look names up this way') }, async () => {
  const name = `kk-test-${process.pid}.local`, k = await mine(name, 5353); assert.equal(k.said, 'ours'); const a = await lookup(name, { family: 4, all: true }); assert.ok(a.some(x => Object.values(networkInterfaces()).flat().some(c => c.address === x.address)), 'not one of ours'); k.stdin.end('x'); await k.gone;
});
test('the addresses and the phone link are Node\'s', { skip }, async t => {
  const run = async (...a) => JSON.parse((await promisify(execFile)(home, ['near', ...a])).stdout), same = async (host, secure, httpsPort) => { const r = await run(host, secure ? '1' : '0', String(httpsPort)), net = whereabouts(undefined, undefined, undefined, 4649), link = await phoneLink({ host, secure, httpsPort, net }); assert.ok(JSON.stringify(r) === JSON.stringify({ net, link }), `different for ${host} ${secure}`); return link; };
  await Promise.all([['127.0.0.1', false], ['0.0.0.0', false], ['0.0.0.0', true], ['::', false], ['127.0.0.1', true]].map(([h, s]) => same(h, s, 1)));
  const [pk, crt] = ['key', 'crt'].map(x => join(tmp, 'https.' + x)); try { execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', pk, '-out', crt, '-days', '2', '-subj', '/CN=test'], { stdio: 'ignore' }); } catch { return t.diagnostic('no openssl here, so https was not tried'); }
  for (const [what, reply, yes] of [['Kakueki', r => r.end('{"user":null,"needsSetup":false}'), true], ['something else', r => r.end('hello'), false], ['an error', r => r.writeHead(500).end('"needsSetup"'), false], ['a redirect', r => r.writeHead(302, { location: '/' }).end('"needsSetup"'), false], ['silence', () => {}, false]]) {
    const s = createServer({ key: readFileSync(pk), cert: readFileSync(crt) }, (q, r) => reply(r)); await new Promise(r => s.listen(0, card.address, r)); let link; try { link = await same('127.0.0.1', true, s.address().port); } finally { s.close(); s.closeAllConnections(); } assert.equal(!!link, yes, what); if (link) assert.ok(link.startsWith('https://'));
  }
  // Node means to turn away a page this long, but lets one through that arrives all at once.
  const s = createServer({ key: readFileSync(pk), cert: readFileSync(crt) }, (q, r) => r.end('"needsSetup"' + 'x'.repeat(6000))); await new Promise(r => s.listen(0, card.address, r)); try { assert.ok((await run('127.0.0.1', '1', String(s.address().port))).link === null); } finally { s.close(); s.closeAllConnections(); }
});
