// Sign-in and resets. A password never reaches the server: devices send a key worked out from it (client/secret.js),
// and only a salted, memory-hard hash of that key is kept. The same goes for recovery and reset codes.
import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const run = promisify(scrypt), COST = { N: 32768, r: 8, p: 3, maxmem: 128 * 1024 * 1024 }, HOUR = 3600000, KEY = /^[0-9a-f]{64}$/, SALT = /^[0-9a-f]{32}$/;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const hashKey = async (key, salt = randomBytes(16)) => `${salt.toString('hex')}:${(await run(key, salt, 32, COST)).toString('hex')}`;
export async function keyMatches(key, stored) { const [salt, want] = (stored || `${'0'.repeat(32)}:${'0'.repeat(64)}`).split(':'), got = await run(KEY.test(key) ? key : '', Buffer.from(salt, 'hex'), 32, COST); return timingSafeEqual(got, Buffer.from(want, 'hex')) && !!stored && KEY.test(key); }
// Codes have about 99 random bits, so one fast hash is enough: there's nothing to guess.
const codeHash = key => createHash('sha256').update('code:' + key).digest('hex'), same = (a, b) => !!a && !!b && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export function makeCode() { let s = ''; while (s.length < 20) for (const b of randomBytes(32)) if (b < 248 && s.length < 20) s += LETTERS[b % 31]; return s.match(/.{5}/g).join('-'); }
export const keyOfCode = async code => (await promisify((await import('node:crypto')).pbkdf2)(code.replace(/[^A-Z0-9]/g, ''), 'kakueki reset code', 1000, 32, 'sha256')).toString('hex');

export function createAccounts({ sql, tx, Fail }) {
  const secret = (() => { const r = sql("SELECT value FROM secrets WHERE name='salts'").get(); if (r) return r.value; const v = randomBytes(32).toString('hex'); sql("INSERT INTO secrets VALUES('salts',?)").run(v); return v; })();
  // Counts wrong tries by address (or by device, when it connects from away) and by account, so guessing is slow from one place or from many.
  const wrong = new Map(), MINUTE = 60000;
  const guard = keys => { const now = Date.now(); if (wrong.size > 5000) for (const [k, w] of wrong) if (now - w.t > 15 * MINUTE) wrong.delete(k); for (const [k, max, span] of keys) { const w = wrong.get(k); if (w && w.n >= max && now - w.t < span) throw new Fail(429, 'Too many tries. Wait a few minutes, then try again.'); } };
  const missed = keys => { for (const [k, , span] of keys) { const w = wrong.get(k); wrong.set(k, w && Date.now() - w.t < span ? { n: w.n + 1, t: w.t } : { n: 1, t: Date.now() }); } }, clear = keys => { for (const [k] of keys) wrong.delete(k); };
  const limits = (req, name) => [[req.device ? `device:${req.device}` : `ip:${req.socket.remoteAddress}`, 10, MINUTE], [`name:${name.toLowerCase()}`, 20, 15 * MINUTE]];
  const nameOf = b => String(b.name || '').trim().slice(0, 40), find = name => sql('SELECT * FROM users WHERE name=?').get(name);
  const need = (body, ...keys) => { if (body.password !== undefined) throw new Fail(400, 'This app is out of date. Reload it, then try again.'); for (const k of keys) if (!(k === 'salt' ? SALT : KEY).test(body[k] || '')) throw new Fail(400, 'Something was missing from that. Reload the page, then try again.'); };
  return {
    need,
    // Ids are used again after an account is deleted, so nothing may be remembered under one.
    forget: user => { wrong.delete(`confirm:${user.id}`); wrong.delete(`name:${user.name.toLowerCase()}`); },
    // A made-up name gets a steady, believable answer, so this can't be used to find out who has an account.
    salt: body => { const name = nameOf(body), u = find(name); return { salt: u?.salt || createHmac('sha256', secret).update(name.toLowerCase()).digest('hex').slice(0, 32) }; },
    async login(body, req) { need(body, 'key'); const name = nameOf(body), l = limits(req, name); guard(l); missed(l); const u = find(name); if (!await keyMatches(body.key, u?.pass)) throw new Fail(401, "That name and password don't match."); clear(l); return u; },
    // strict: wrong guesses also count towards the limits for signing in, for the few things that can't be undone.
    async confirm(user, key, req, strict) { const l = [[`confirm:${user.id}`, 8, MINUTE], ...(strict ? limits(req, user.name) : [])]; guard(l); missed(l); if (!await keyMatches(key, user.pass)) throw new Fail(403, 'That isn\'t your password.'); clear(l); },
    async create(name, body) { need(body, 'salt', 'key', 'recovery'); return { pass: await hashKey(body.key), salt: body.salt, recovery: codeHash(body.recovery) }; },
    // Works with someone's own recovery code or a one-time code from the owner. Either way they choose the new password on their own device.
    async recover(body, req) {
      need(body, 'code', 'salt', 'key', 'recovery'); const name = nameOf(body), l = limits(req, name); guard(l); missed(l); const u = find(name), h = codeHash(body.code), ok = u && (same(h, u.recovery) || (u.reset_until > Date.now() && same(h, u.reset)));
      if (!ok) throw new Fail(401, 'That name and code don\'t match, or the code has run out.'); const pass = await hashKey(body.key);
      tx(() => { if (!sql('UPDATE users SET pass=?, salt=?, recovery=?, reset=NULL, reset_until=NULL WHERE id=? AND (recovery=? OR reset=?)').run(pass, body.salt, codeHash(body.recovery), u.id, h, h).changes) throw new Fail(401, 'That code has already been used.'); sql('DELETE FROM sessions WHERE user=?').run(u.id); }); clear(l); return u;
    },
    async change(user, body, req, keep) { need(body, 'key', 'salt', 'next'); await this.confirm(user, body.key, req); const pass = await hashKey(body.next); tx(() => { sql('UPDATE users SET pass=?, salt=?, reset=NULL, reset_until=NULL WHERE id=?').run(pass, body.salt, user.id); sql('DELETE FROM sessions WHERE user=? AND token<>?').run(user.id, keep); }); },
    async newRecovery(user, body, req) { need(body, 'key', 'recovery'); await this.confirm(user, body.key, req); sql('UPDATE users SET recovery=? WHERE id=?').run(codeHash(body.recovery), user.id); },
    async giveReset(id) { const code = makeCode(); sql('UPDATE users SET reset=?, reset_until=? WHERE id=?').run(codeHash(await keyOfCode(code)), Date.now() + 24 * HOUR, id); return code; },
  };
}
