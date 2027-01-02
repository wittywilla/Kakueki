// Kakueki's relay: turns a problem report from the app into a GitHub issue, so nobody needs a GitHub account. README.md says how to set it up.
// It's one function, (request, env) → response, that runs on Cloudflare Workers as it is, and anywhere with Node through node.js. It keeps nothing but what's in memory, and writes no log.
// env: GITHUB_APP (the app's id), GITHUB_INSTALL (its installation), GITHUB_KEY (its private key, kept only here). Optional: REPO, PER_DAY, LIMIT (Cloudflare's rate limit), and GITHUB (another address, for tests).
import { ALL_LABELS, LABELS, check, clean, cover, groupKey, labelsOf, markdown, needsWords, titleOf, block } from '../client/reporting.js';

const BIG = 60000, HOUR = 3600000, EACH = 8, KEEP = 300, FOUND = 600000; // EACH: reports from one address in an hour
const HEAD = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Type': 'application/json' };
const say = (status, body, more) => new Response(JSON.stringify(body), { status, headers: { ...HEAD, ...more } }), b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), utf = t => new TextEncoder().encode(t);
const hash = async (t, n = 16) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', utf(t)))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, n);

// GitHub gives keys in an older wrapping that the web's own cryptography can't open, so the newer one goes around it.
function keyBytes(pem) {
  const text = String(pem).replace(/\\n/g, '\n'), raw = Uint8Array.from(atob(text.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0)); if (!/BEGIN RSA PRIVATE KEY/.test(text)) return raw;
  const len = n => (n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255]), part = (tag, b) => [tag, ...len(b.length), ...b]; return new Uint8Array(part(0x30, [2, 1, 0, ...part(0x30, [6, 9, 42, 134, 72, 134, 247, 13, 1, 1, 1, 5, 0]), ...part(4, raw)]));
}

// words: kind-words.json. now and fetch can be replaced in tests.
export function createRelay({ words, each = EACH, now = () => Date.now(), fetch = (...a) => globalThis.fetch(...a) }) {
  const salt = crypto.getRandomValues(new Uint8Array(16)).join(), seen = new Map(), issues = new Map(), today = { day: '', made: 0 }; let pass = null, key = null, line = Promise.resolve(), resting = 0;
  const trim = (m, n) => { while (m.size > n) m.delete(m.keys().next().value); };
  // An address is only ever held as a number nobody can turn back, and it changes every time this starts.
  async function tooMany(req, env) {
    const ip = req.headers.get('CF-Connecting-IP') || req.headers.get('X-Relay-Address') || ''; if (!ip) return false; const who = await hash(salt + ip.replace(/^((?:[\da-f]*:){4}).*/i, '$1')); // a whole home shares the first half of a newer address
    if (env.LIMIT && !(await env.LIMIT.limit({ key: who })).success) return true; const t = now(), l = (seen.get(who) || []).filter(x => x > t - HOUR); if (l.length >= each) return true; seen.delete(who); seen.set(who, [...l, t]); trim(seen, 5000); return false;
  }
  async function token(env) {
    if (pass && pass.until > now() + 120000) return pass.token; key ??= await crypto.subtle.importKey('pkcs8', keyBytes(env.GITHUB_KEY), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    const s = now() / 1000 | 0, head = [{ alg: 'RS256', typ: 'JWT' }, { iat: s - 60, exp: s + 540, iss: String(env.GITHUB_APP) }].map(x => b64(utf(JSON.stringify(x)))).join('.'), jwt = head + '.' + b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, utf(head)));
    const d = await call(env, 'POST', `/app/installations/${env.GITHUB_INSTALL}/access_tokens`, { permissions: { issues: 'write' } }, jwt); pass = { token: d.token, until: Date.parse(d.expires_at) || now() + HOUR }; return pass.token;
  }
  async function call(env, method, path, body, auth) {
    const a = await fetch((env.GITHUB || 'https://api.github.com') + path, { method, headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'Kakueki-relay', Authorization: 'Bearer ' + (auth || await token(env)), ...(body && { 'Content-Type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) });
    if (!a.ok) { if (a.status === 401) pass = null; if (a.status === 403 || a.status === 429) resting = now() + Math.min(HOUR, Math.max(60000, 1000 * (+a.headers.get('retry-after') || 0))); throw Object.assign(new Error('GitHub'), { status: a.status }); } return a.json();
  }
  // What's the same is found by a mark nobody sees at the end of each issue: its group, how many times it was reported, and which reports those were, so one that's sent twice counts once.
  const MARK = /<!-- kakueki:([\da-f]{16}) n=(\d{1,6}) r=([\da-f,]*) -->\s*$/, mark = g => `<!-- kakueki:${g.hash} n=${g.n} r=${g.ids.slice(-30).join(',')} -->`, mine = (env, i) => !i.pull_request && (!i.performed_via_github_app || String(i.performed_via_github_app.id) === String(env.GITHUB_APP));
  const read = i => { const m = MARK.exec(i.body || ''); return m && { hash: m[1], n: +m[2], ids: m[3].split(',').filter(Boolean), number: i.number, url: i.html_url, body: i.body, at: now() }; };
  async function find(env, repo, h) {
    const k = issues.get(h); if (k && k.at > now() - FOUND) { const i = await call(env, 'GET', `/repos/${repo}/issues/${k.number}`).catch(e => { if ([404, 410].includes(e.status)) return null; throw e; }), g = i && i.state === 'open' && read(i); if (g && g.hash === h) return g; issues.delete(h); if (i) return null; }
    for (let page = 1; page <= 5; page++) { const l = await call(env, 'GET', `/repos/${repo}/issues?state=open&labels=${encodeURIComponent('from the app')}&per_page=100&page=${page}`); for (const i of l) { const g = mine(env, i) && read(i); if (g) { if (g.hash === h) return g; } } if (l.length < 100) break; } return null;
  }
  async function file(r, env) {
    const repo = env.REPO || 'wittywilla/Kakueki', h = await hash(groupKey(r)), id = await hash(r.id, 10), old = await find(env, repo, h); let url;
    if (old) {
      url = old.url; if (!old.ids.includes(id)) {
        const g = { ...old, n: old.n + 1, ids: [...old.ids, id] }, body = (old.n > 1 ? old.body.replace(/^Reported \d+ times\.\n\n/m, '') : old.body).replace(MARK, () => mark(g)).replace('\n\n', () => `\n\nReported ${g.n} times.\n\n`);
        // The words first: if the count then fails, the person's next try adds them again rather than losing them.
        if (r.text) await call(env, 'POST', `/repos/${repo}/issues/${old.number}/comments`, { body: `Someone else reported this:\n\n${block(cover(r.text, words))}` }); await call(env, 'PATCH', `/repos/${repo}/issues/${old.number}`, { body }); issues.delete(h); issues.set(h, { number: old.number, at: now() });
      }
    } else {
      const day = new Date(now()).toISOString().slice(0, 10); if (today.day !== day) Object.assign(today, { day, made: 0 }); if (today.made >= (+env.PER_DAY || 60)) throw Object.assign(new Error('full'), { status: 429 });
      const i = await call(env, 'POST', `/repos/${repo}/issues`, { title: titleOf(r), labels: labelsOf(r), body: `${markdown(r, { words })}\n\n${mark({ hash: h, n: 1, ids: [id] })}` }); today.made++; url = i.html_url; issues.set(h, { number: i.number, at: now() });
    } trim(issues, KEEP); return url;
  }
  return async function relay(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEAD }); if (req.method !== 'POST') return say(405, { error: 'Only reports from Kakueki.' }, { Allow: 'POST, OPTIONS' });
    if (!env.GITHUB_APP || !env.GITHUB_INSTALL || !env.GITHUB_KEY) return say(503, { error: 'This relay isn\'t set up yet.' }); if (!/^application\/json\b/.test(req.headers.get('content-type') || '')) return say(415, { error: 'Only JSON.' });
    if (+req.headers.get('content-length') > BIG) return say(413, { error: 'Too big.' }); const text = await req.text(); if (utf(text).length > BIG) return say(413, { error: 'Too big.' });
    let sent; try { sent = JSON.parse(text); } catch { return say(400, { error: 'That isn\'t a report.' }); } const r = clean(sent); if (!r || !r.id || sent.v !== 1 || !Object.hasOwn(LABELS, sent.kind) || !r.place.area || r.ownerOnly) return say(400, { error: 'That isn\'t a report.' }); if (needsWords(r)) return say(400, { error: 'It needs a few words.' });
    const bad = check(r.text, words, { quotes: r.quotes, screen: r.place.screen }); if (bad.length) return say(422, { error: 'Something in it is against the rules.', found: bad.map(({ why, text }) => ({ why, text })) });
    if (await tooMany(req, env)) return say(429, { error: 'That\'s a lot of reports. Try again later.' }, { 'Retry-After': '3600' }); if (resting > now()) return say(503, { error: 'GitHub is busy. Try again later.' }, { 'Retry-After': '600' });
    // One at a time, so two people reporting the same thing together make one issue.
    const job = line.then(() => file(r, env)); line = job.catch(() => {}); try { return say(200, { issue: await job }); } catch (e) { return e.status === 429 && e.message === 'full' ? say(503, { error: 'That\'s all for today. It will go tomorrow.' }, { 'Retry-After': '21600' }) : say(503, { error: 'GitHub can\'t be reached right now.' }, { 'Retry-After': '600' }); }
  };
}
export { ALL_LABELS };
