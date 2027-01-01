// The Help pages at /docs/: the guides in docs/, for anyone who can open this server. They're made the first time someone asks, and need no internet.
import { existsSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const DOCS = join(dirname(fileURLToPath(import.meta.url)), '../docs'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
// Answers from a Map of path to page. Returns false if the address isn't a guide.
export function answer(files, req, res, { change = x => x, head = {} } = {}) {
  let path; try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return false; } if (path !== '/docs' && !path.startsWith('/docs/')) return false; let f = path.slice(6); if (!f || f.endsWith('/')) f += 'index.html';
  // People type addresses by hand, and copy names from GitHub: /docs/guide and /docs/GUIDE.md both work.
  if (path === '/docs' || !files.has(f)) { const to = path === '/docs' ? '' : f.replace(/\/?(?:index\.html)?$/, '').replace(/\.md$/i, '').toLowerCase().replace(/^readme$/, ''); if (path !== '/docs' && !files.has((to && to + '/') + 'index.html')) return false; res.writeHead(302, { Location: '/docs/' + (to && encodeURI(to) + '/') }).end(); return true; }
  const html = f.endsWith('.html'), body = html ? change(files.get(f)) : files.get(f); res.writeHead(200, { 'Content-Type': TYPES[extname(f)], 'Cache-Control': html ? 'private, no-cache' : 'no-cache', ...head }); res.end(req.method === 'HEAD' ? undefined : body); return true;
}
export function createGuides(version, dir = DOCS) {
  let made = null; const make = async () => { const { build, VERSION } = await import('../docs/site/render.mjs'); return { files: build({ dir, version: VERSION }), mark: VERSION }; };
  return async (req, res, head, signedIn) => {
    if (!existsSync(join(dir, 'README.md'))) return false; const { files, mark } = await (made ||= make().catch(e => { made = null; throw e; }));
    // Only people who've signed in are told the version, as everywhere else.
    return answer(files, req, res, { head, change: h => h.replace(mark, signedIn() ? `<p>These guides match Kakueki ${version}, the version on this server.</p>` : '<p>These guides match the version on this server.</p>') });
  };
}
