// Finding this server from other devices at home: its addresses, and the name kakueki.local.
import { existsSync } from 'node:fs'; import { hostname, networkInterfaces } from 'node:os'; import { createSocket } from 'node:dgram'; import { request } from 'node:https'; import { isIP } from 'node:net'; import '../client/address.js';
export const NAME = 'kakueki.local', loopback = h => /^(127\.|::1$|localhost$)/.test(h || '');
const inDocker = () => existsSync('/.dockerenv'), isPrivateNet = a => /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(a), num = a => a.split('.').reduce((n, x) => n * 256 + +x, 0) >>> 0, sameNet = (a, c) => ((num(a) ^ num(c.address)) & num(c.netmask)) === 0;
const cardsOf = cards => Object.values(cards).flat().filter(a => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'));

// Where other devices might find this computer. In Docker only the container's own addresses are visible, so none are given.
export function whereabouts(cards = networkInterfaces(), name = hostname(), docker = inDocker(), port = +(process.env.PORT || 4649)) {
  const all = docker ? [] : cardsOf(cards).map(a => a.address), host = name.split('.')[0].toLowerCase();
  return { docker, port, name: docker || !/^[a-z0-9-]+$/.test(host) ? null : host + '.local', home: all.filter(a => !isPrivateNet(a)), away: all.filter(isPrivateNet) };
}
// Is this request certainly from this computer or the home network? Anything unclear is a no: a proxy that doesn't say who is asking, a private network, or an
// address on the internet. Anyone can write a header, so this is for having people do something at home, and never the only lock on a door.
const plainIp = a => String(a || '').trim().replace(/^::ffff:(?=\d+\.)/i, '').replace(/%.*$/, '').replace(/^\[|\]$/g, ''), net6 = a => { const [x, y = ''] = a.split('::'), l = x ? x.split(':') : [], t = y ? y.split(':') : []; return [...l, ...(a.includes('::') ? Array(Math.max(0, 8 - l.length - t.length)).fill('0') : []), ...t].slice(0, 4).map(h => parseInt(h, 16)).join(':'); };
export function fromHome(req, cards = networkInterfaces()) {
  const near = text => { const a = plainIp(text); return isIP(a) === 4 ? /^(127|10)\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./.test(a) : isIP(a) === 6 && (a === '::1' || /^(f[cd]|fe[89ab])/i.test(a) || Object.values(cards).flat().some(c => c.family === 'IPv6' && !c.internal && !/^fe[89ab]/i.test(c.address) && net6(c.address) === net6(a))); };
  const h = req.headers, by = h['x-forwarded-for'], real = h['x-real-ip']; if (!near(req.socket.remoteAddress) || (real && !near(real)) || ['forwarded', 'cf-connecting-ip', 'cf-ray', 'true-client-ip', 'tailscale-user-login'].some(k => h[k])) return false;
  if (by) return by.split(',').every(near); if (real) return true; let host; try { host = new URL('http://' + (h.host || '')).hostname; } catch { return false; } return globalThis.KakuekiAddress.isHome(host) && !isPrivateNet(host);
}
// The address this computer uses to reach its network. Connecting a UDP socket picks a route without sending anything.
export const mainAddress = home => new Promise(done => { const s = createSocket('udp4'), end = a => { try { s.close(); } catch {} done(home.includes(a) ? a : home[0] || null); }; s.once('error', () => end()); s.connect(9, '192.0.2.1', () => { let a; try { a = s.address().address; } catch {} end(a); }); });
// Is Kakueki answering over https at this address, through Caddy for example? Only this computer's own address is ever tried, and only to see if it answers, so the certificate doesn't matter.
const answersHttps = (host, port = 443) => new Promise(done => { const q = request({ host, port, path: '/api/status', rejectUnauthorized: false, timeout: 1200, headers: { host } }, r => { let t = ''; r.on('data', d => { t += d; if (t.length > 5000) q.destroy(); }); r.on('end', () => done(r.statusCode === 200 && t.includes('"needsSetup"'))); }); q.on('timeout', () => q.destroy()); q.on('error', () => done(false)); q.on('close', () => done(false)); q.end(); });
// The best link for a phone on the same network, or null when no other device could open this server yet.
export async function phoneLink({ host, secure, httpsPort = 443, net = whereabouts() }) {
  const at = net.docker ? null : await mainAddress(net.home); if (!at) return null;
  if (await answersHttps(at, httpsPort)) return `https://${at}${httpsPort === 443 ? '' : ':' + httpsPort}/`;
  return !secure && host && (['0.0.0.0', '::'].includes(host) || host === at) ? `http://${at}:${net.port}/` : null;
}

// kakueki.local: a small answerer for multicast DNS, the way devices at home find each other by name.
const label = n => Buffer.concat([...n.split('.').map(p => Buffer.concat([Buffer.from([p.length]), Buffer.from(p)])), Buffer.from([0])]);
function readName(b, at) { const out = []; let end = -1; for (let hops = 0; hops < 40; hops++) { const n = b[at]; if (n === undefined) throw 0; if (n === 0) return [out.join('.').toLowerCase(), end < 0 ? at + 1 : end]; if ((n & 0xc0) === 0xc0) { if (end < 0) end = at + 2; at = (n & 0x3f) << 8 | b[at + 1]; } else { out.push(b.toString('latin1', at + 1, at + 1 + n)); at += n + 1; } } throw 0; }
export function parse(b) {
  const flags = b.readUInt16BE(2), qs = [], as = []; let at = 12;
  for (let i = b.readUInt16BE(4); i > 0; i--) { const [name, e] = readName(b, at); qs.push({ name, type: b.readUInt16BE(e), unicast: !!(b.readUInt16BE(e + 2) & 0x8000) }); at = e + 4; }
  if (flags & 0x8000) for (let i = b.readUInt16BE(6); i > 0; i--) { const [name, e] = readName(b, at), type = b.readUInt16BE(e), len = b.readUInt16BE(e + 8); as.push({ name, type, data: b.subarray(e + 10, e + 10 + len) }); at = e + 10 + len; }
  return { id: b.readUInt16BE(0), reply: !!(flags & 0x8000), qs, as };
}
const head = (id, flags, q, a) => { const b = Buffer.alloc(12); [id, flags, q, a].forEach((v, i) => b.writeUInt16BE(v, i * 2)); return b; };
export const question = (name = NAME) => Buffer.concat([head(0, 0, 1, 0), label(name), Buffer.from([0, 1, 0, 1])]);
// The second record says there's no IPv6 address, so devices don't wait for one. "Legacy" askers want their question back and a short life.
export function answer(ips, { name = NAME, id = 0, legacy, ttl = 120 } = {}) {
  const rec = (type, data) => { const f = Buffer.alloc(10); f.writeUInt16BE(type, 0); f.writeUInt16BE(legacy ? 1 : 0x8001, 2); f.writeUInt32BE(legacy ? Math.min(ttl, 10) : ttl, 4); f.writeUInt16BE(data.length, 8); return Buffer.concat([label(name), f, data]); };
  return Buffer.concat([head(legacy ? id : 0, 0x8400, legacy ? 1 : 0, ips.length + 1), ...(legacy ? [label(name), Buffer.from([0, legacy.type, 0, 1])] : []), ...ips.map(a => rec(1, Buffer.from(a.split('.').map(Number)))), rec(47, Buffer.concat([label(name), Buffer.from([0, 1, 0x40])]))]);
}
// Resolves to { name, stop } once the name is ours, or null if it can't be used here or another Kakueki has it.
export async function announce({ cards = () => cardsOf(networkInterfaces()).filter(c => !isPrivateNet(c.address)), port = 5353, group = '224.0.0.251', wait = 700, name = NAME } = {}) {
  if (inDocker() || !cards().length) return null;
  const s = createSocket({ type: 'udp4', reuseAddr: true }), joined = new Set(); let mine = false, taken = false;
  const join = () => { for (const c of cards()) if (!joined.has(c.address)) try { s.addMembership(group, c.address); joined.add(c.address); } catch {} };
  const send = (msg, to = group, p = port) => s.send(msg, p, to, () => {}), all = () => cards().map(c => c.address);
  s.on('message', (b, from) => { try {
    const near = cards().filter(c => sameNet(from.address, c)); if (!near.length) return; // only this home's own devices get an answer
    const m = parse(b); if (m.reply) { if (!mine && !all().includes(from.address) && m.as.some(a => a.name === name && a.type === 1)) taken = true; return; }
    const q = m.qs.find(q => q.name === name && [1, 28, 255].includes(q.type)); if (!mine || !q) return;
    const legacy = from.port !== port ? q : null, msg = answer(near.map(c => c.address), { name, id: m.id, legacy }); legacy || q.unicast ? send(msg, from.address, from.port) : send(msg);
  } catch {} });
  const stop = () => { clearInterval(timer); try { s.close(); } catch {} }; let timer;
  try { await new Promise((ok, no) => { s.once('error', no); s.bind(port, ok); }); } catch { stop(); return null; } s.on('error', () => {});
  join(); try { s.setMulticastTTL(255); } catch {} send(question(name)); await new Promise(r => setTimeout(r, wait)); if (taken) { stop(); return null; }
  mine = true; send(answer(all(), { name })); timer = setInterval(join, 60000); timer.unref(); s.unref(); return { name, stop };
}
