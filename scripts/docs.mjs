// The guides in docs/ as web pages.
//   node scripts/docs.mjs --check          read every guide and say what's wrong
//   node scripts/docs.mjs --preview        show them at http://localhost:4755/docs/ and read them again for every page you open
//   node scripts/docs.mjs --out folder     write them to an empty or new folder
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { createServer } from 'node:http'; import { dirname, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url'; import { parseArgs } from 'node:util';
import { build } from '../docs/site/render.mjs'; import { answer } from '../server/guides.js';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version, stop = m => { console.error(m); process.exit(1); };
let o; try { o = parseArgs({ options: { check: { type: 'boolean' }, preview: { type: 'boolean' }, out: { type: 'string' } } }).values; } catch (e) { stop(e.message); }
const make = () => build({ version }); let files; try { files = make(); } catch (e) { stop('✗ ' + e.message); }
if (o.out) { const to = resolve(o.out); if (existsSync(to) && readdirSync(to).length) stop(`${o.out} isn't empty. Choose a new folder, so nothing is replaced.`); for (const [f, b] of files) { mkdirSync(dirname(join(to, f)), { recursive: true }); writeFileSync(join(to, f), b); } console.log(`Wrote ${files.size} files to ${o.out}.`); }
else if (o.preview) createServer((q, r) => { try { if (/\.html$|\/$/.test(new URL(q.url, 'http://x').pathname)) files = make(); if (!answer(files, q, r)) { r.writeHead(new URL(q.url, 'http://x').pathname === '/favicon.svg' ? 200 : 404, { 'Content-Type': 'image/svg+xml' }); r.end(q.url === '/favicon.svg' ? readFileSync(join(root, 'client/favicon.svg')) : ''); } } catch (e) { r.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }); r.end('✗ ' + e.message); } }).listen(+process.env.PORT || 4755, '127.0.0.1', function () { console.log(`The guides are at http://localhost:${this.address().port}/docs/`); });
else console.log(`All ${[...files.keys()].filter(f => f.endsWith('index.html') && !f.startsWith('app/')).length} guides are sound.`);
