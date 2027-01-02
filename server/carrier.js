// The desktop app's page can't reach another server itself, so this carries its requests there. The phone apps do the same in their own code, by the same rules (server/JOINING.md).
import '../client/address.js';
const { isHome } = globalThis.KakuekiAddress, MOST = 40e6;
export const CARRIED = new Set(['GET /api/status', 'POST /api/salt', 'POST /api/login', 'POST /api/signup', 'POST /api/recover', 'POST /api/logout', 'GET /api/export', 'GET /api/join', 'POST /api/join', 'POST /api/join/device', 'POST /api/sync', 'POST /api/sync/course', 'POST /api/sync/line', 'POST /api/report', 'GET /api/reports/mine', 'GET /api/controls', 'POST /api/controls/on', 'POST /api/controls/open', 'POST /api/controls/stricter', 'POST /api/controls/change', 'POST /api/controls/need', 'POST /api/controls/close', 'GET /api/erase', 'POST /api/erase', 'POST /api/erase/withdraw', 'POST /api/stamps/picture']);
const WHY = { ENOTFOUND: 'notfound', EAI_AGAIN: 'notfound', ECONNREFUSED: 'refused', ENETUNREACH: 'offline', ENETDOWN: 'offline', EHOSTUNREACH: 'timeout', ERR_SSL_WRONG_VERSION_NUMBER: 'tls', ERR_SSL_PACKET_LENGTH_TOO_LONG: 'tls' };
const reason = e => { const c = e?.cause?.code || e?.code || ''; return WHY[c] || (/CERT|SIGNED|ISSUER/.test(c) ? 'cert' : /SSL|TLS/.test(c) ? 'tls' : 'timeout'); };
export const allowed = text => { let u; try { u = new URL(text); } catch { return null; } return !u.username && !u.password && (u.protocol === 'https:' || (u.protocol === 'http:' && isHome(u.hostname))) ? u : null; };

export async function carry({ url, method, path, body = null, cookie = null }, { wait = 120000 } = {}) {
  const to = allowed(url); if (!to) return { failed: 'insecure' }; if (!CARRIED.has(`${method} ${path}`)) return { failed: 'other' };
  try {
    const r = await fetch(new URL(path, to), { method, redirect: 'manual', signal: AbortSignal.timeout(wait), headers: { ...(method === 'POST' && { 'content-type': 'application/json' }), ...(/^kakueki_\w+=[0-9a-f]+$/.test(cookie || '') && { cookie }) }, ...(method === 'POST' && { body: String(body ?? '{}') }) });
    const parts = []; let n = 0; if (r.body) for await (const b of r.body) { n += b.length; if (n > MOST) return { failed: 'other' }; parts.push(b); }
    return { status: r.status, url: new URL(r.headers.get('location') || '/', to).href, body: Buffer.concat(parts).toString(), cookie: r.headers.getSetCookie().map(c => /^kakueki_\w+=[0-9a-f]+/.exec(c)?.[0]).find(Boolean) || null };
  } catch (e) { return { failed: reason(e) }; }
}
