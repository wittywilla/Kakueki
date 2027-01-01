// Turns a password into a key on this device. Only the key is ever sent, so the server never receives a password.
// The browser's own PBKDF2 is used where it exists. Over plain http it doesn't, so there's a copy here that gives the same answer, more slowly.
export const ROUNDS = 600000, MIN = 10;
const enc = new TextEncoder(), hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join(''), unhex = s => Uint8Array.from(s.match(/../g) || [], x => parseInt(x, 16));
export const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));

const K = new Int32Array(64), IV = new Int32Array(8);
{ let n = 0; for (let p = 2; n < 64; p++) { let prime = true; for (let i = 2; i * i <= p; i++) if (p % i === 0) prime = false; if (!prime) continue; const frac = x => ((x - Math.floor(x)) * 4294967296) | 0; if (n < 8) IV[n] = frac(Math.sqrt(p)); K[n++] = frac(Math.cbrt(p)); } }
const W = new Int32Array(64);
function block(s, m) {
  for (let i = 0; i < 16; i++) W[i] = m[i];
  for (let i = 16; i < 64; i++) { const a = W[i - 15], b = W[i - 2]; W[i] = (W[i - 16] + ((a >>> 7 | a << 25) ^ (a >>> 18 | a << 14) ^ a >>> 3) + W[i - 7] + ((b >>> 17 | b << 15) ^ (b >>> 19 | b << 13) ^ b >>> 10)) | 0; }
  let a = s[0], b = s[1], c = s[2], d = s[3], e = s[4], f = s[5], g = s[6], h = s[7];
  for (let i = 0; i < 64; i++) { const t = (h + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & f ^ ~e & g) + K[i] + W[i]) | 0, u = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b ^ a & c ^ b & c)) | 0; h = g; g = f; f = e; e = (d + t) | 0; d = c; c = b; b = a; a = (t + u) | 0; }
  s[0] += a; s[1] += b; s[2] += c; s[3] += d; s[4] += e; s[5] += f; s[6] += g; s[7] += h;
}
const words = b => { const w = new Int32Array(b.length / 4), v = new DataView(b.buffer, b.byteOffset); for (let i = 0; i < w.length; i++) w[i] = v.getInt32(i * 4); return w; };
function finish(state, bytes, before) { const n = Math.ceil((bytes.length + 9) / 64) * 64, p = new Uint8Array(n); p.set(bytes); p[bytes.length] = 128; new DataView(p.buffer).setUint32(n - 4, (before + bytes.length) * 8); const w = words(p); for (let i = 0; i < w.length; i += 16) block(state, w.subarray(i, i + 16)); return state; }
const out = s => { const b = new Uint8Array(32), v = new DataView(b.buffer); s.forEach((x, i) => v.setInt32(i * 4, x)); return b; };
export async function slowKey(pw, salt, rounds, breathe = () => new Promise(r => setTimeout(r))) {
  let key = pw.length > 64 ? out(finish(IV.slice(), pw, 0)) : pw; const pad = x => { const p = new Uint8Array(64).fill(x); key.forEach((b, i) => { p[i] ^= b; }); const s = IV.slice(); block(s, words(p)); return s; }, inner = pad(0x36), outer = pad(0x5c);
  const first = new Uint8Array(salt.length + 4); first.set(salt); first[salt.length + 3] = 1; const u = new Int32Array(16); u[8] = 0x80000000 | 0; u[15] = 768; const s = new Int32Array(8);
  s.set(inner); finish(s, first, 64); u.set(s); s.set(outer); block(s, u); const total = s.slice();
  for (let i = 1; i < rounds; i++) { u.set(s); s.set(inner); block(s, u); u.set(s); s.set(outer); block(s, u); for (let k = 0; k < 8; k++) total[k] ^= s[k]; if (i % 40000 === 0) await breathe(); }
  return out(total);
}
async function stretch(text, salt, rounds) {
  const pw = enc.encode(text.normalize('NFKC'));
  if (!globalThis.crypto?.subtle) return hex(await slowKey(pw, salt, rounds));
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, await crypto.subtle.importKey('raw', pw, 'PBKDF2', false, ['deriveBits']), 256)));
}
// One plain SHA-256, for the app that carries everything: it checks a PIN itself, and has no server to hash the key a second time.
export const digest = text => hex(out(finish(IV.slice(), enc.encode(text), 0)));
export const passwordKey = (password, salt) => stretch(password, unhex(salt), ROUNDS);
// Codes are 20 random letters and numbers (about 99 bits), far too many to guess, so they need no slow stretching. The fixed salt keeps their keys apart from passwords.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newCode() { let s = ''; while (s.length < 20) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 248 && s.length < 20) s += LETTERS[b % 31]; return s.match(/.{5}/g).join('-'); }
export const codeKey = code => stretch(code.toUpperCase().replace(/[^A-Z0-9]/g, ''), enc.encode('kakueki reset code'), 1000);

// The server can't judge a password it never sees, so this device does.
const COMMON = /^(.)\1+$|^(password|passw0rd|kakueki|qwerty|qwertyuiop|letmein|welcome|iloveyou|sunshine|princess|football|baseball|nihongo|japanese|konnichiwa|sakura|dragon|monkey|admin|abc|1q2w3e4r5t|zaq12wsx)+[\d!?.@#$*_-]*$|^(0?1234567890?|0123456789|9876543210?|abcdefghij\w*)\d*$/i;
export function weakness(pw, name = '') {
  if ([...pw].length < MIN) return `Your password needs at least ${MIN} characters. Three or four unrelated words work well.`; if (pw.length > 200) return 'That password is too long.';
  if (COMMON.test(pw)) return 'That\'s one of the first passwords someone would try. Pick something less common.'; const n = name.trim().toLowerCase(), rest = n.length > 2 && pw.toLowerCase().includes(n) ? pw.toLowerCase().replaceAll(n, '') : null; return rest !== null && rest.length < 8 ? 'Your password is too close to your name.' : null;
}
