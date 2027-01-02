// The relay anywhere with Node 20 or newer: node relay/node.js. It listens on PORT (8790 to begin with), only on this computer unless HOST says otherwise.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRelay } from './relay.js';
const words = JSON.parse(readFileSync(new URL('../client/kind-words.json', import.meta.url), 'utf8')), MOST = 70000;
// behind: how many proxies of your own stand in front. Only then is the address they pass on believed.
export function serve(env = process.env, options = {}) {
  const relay = createRelay({ words, ...options }), behind = +env.BEHIND || 0;
  return createServer(async (req, res) => {
    try {
      let size = 0; const bits = []; for await (const b of req) { size += b.length; if (size > MOST) { res.writeHead(413, { Connection: 'close' }).end(); return; } bits.push(b); }
      const list = String(req.headers['x-forwarded-for'] || '').split(',').map(x => x.trim()).filter(Boolean), ip = (behind && list.at(-behind)) || req.socket.remoteAddress || '', body = Buffer.concat(bits);
      const a = await relay(new Request('http://relay/', { method: req.method, headers: { 'Content-Type': req.headers['content-type'] || '', 'X-Relay-Address': ip }, ...(!['GET', 'HEAD'].includes(req.method) && body.length && { body }) }), env); res.writeHead(a.status, Object.fromEntries(a.headers)).end(Buffer.from(await a.arrayBuffer()));
    } catch { if (!res.headersSent) res.writeHead(500); res.end(); }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) serve().listen(+process.env.PORT || 8790, process.env.HOST || '127.0.0.1', () => console.log('The relay is running.'));
