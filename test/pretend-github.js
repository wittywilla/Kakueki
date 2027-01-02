// Just enough of GitHub for testing the relay: signing in as an app, and issues with comments and labels. It checks the signature it's given.
import { createServer } from 'node:http'; import { createPublicKey, verify } from 'node:crypto';
export function pretendGitHub({ key = null } = {}) {
  const g = { issues: [], calls: [], fail: 0, down: false, tokens: 0 };
  g.server = createServer(async (req, res) => {
    let t = ''; for await (const b of req) t += b; const body = t ? JSON.parse(t) : null, url = new URL(req.url, 'http://x'), send = (s, d, h) => res.writeHead(s, { 'Content-Type': 'application/json', ...h }).end(JSON.stringify(d)), auth = (req.headers.authorization || '').replace('Bearer ', ''); g.calls.push({ method: req.method, path: url.pathname, headers: req.headers, body });
    if (g.down) return req.socket.destroy(); if (g.fail) return send(g.fail, { message: 'no' }, { 'retry-after': '60' });
    if (/^\/app\/installations\/\d+\/access_tokens$/.test(url.pathname)) { const [a, b, c] = auth.split('.'), claims = JSON.parse(Buffer.from(b, 'base64url')); if (key && !verify('sha256', Buffer.from(a + '.' + b), createPublicKey(key), Buffer.from(c, 'base64url')) || claims.exp - claims.iat > 660) return send(401, {}); g.tokens++; return send(201, { token: 'pretend-' + g.tokens, expires_at: new Date(Date.now() + 3600000).toISOString() }); }
    if (!/^pretend-/.test(auth)) return send(401, {}); const m = /^\/repos\/[\w-]+\/[\w-]+\/issues(?:\/(\d+))?(\/comments)?$/.exec(url.pathname), i = m?.[1] && g.issues[m[1] - 1]; if (!m || (m[1] && !i)) return send(404, {});
    if (req.method === 'POST' && m[2]) { i.comments.push(body.body); return send(201, {}); } if (req.method === 'PATCH') { Object.assign(i, body); return send(200, i); } if (req.method === 'GET' && i) return send(200, i);
    if (req.method === 'POST') { const x = { number: g.issues.length + 1, state: 'open', title: body.title, body: body.body, labels: body.labels, comments: [], performed_via_github_app: { id: 1 } }; x.html_url = `https://github.com/pretend/Kakueki/issues/${x.number}`; g.issues.push(x); return send(201, x); }
    const page = +url.searchParams.get('page') || 1; return send(200, g.issues.filter(x => x.state === 'open' && x.labels.includes(url.searchParams.get('labels'))).slice((page - 1) * 100, page * 100));
  }); return g;
}
