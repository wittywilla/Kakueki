// Lays out the files every Linux package holds: the program, its pages, the menu entry, icons and licences.
// node rust/packaging/linux/tree.mjs --app kakueki --program <built program> --out <new folder>
// Everything goes under usr/. The program finds its pages at ../lib/<product>, so the same layout works under /usr, in Flatpak's /app, in a snap and in an AppImage.
import { execFileSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { desktopEntry, load, metainfo, root, rust } from './common.mjs';

const { values: o } = parseArgs({ options: { app: { type: 'string' }, program: { type: 'string' }, out: { type: 'string' } } });
const a = load(o.app), usr = join(resolve(o.out), 'usr'); if (existsSync(usr)) throw new Error(`${usr} is already there.`);
const put = (path, text, mode = 0o644) => { const f = join(usr, path); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text, { mode }); chmodSync(f, mode); };

put(`bin/${a.crate}`, readFileSync(resolve(o.program)), 0o755);
for (const [from, to] of Object.entries(a.resources)) { const src = join(a.dir, from), dest = join(usr, 'lib', a.product, to); if (!existsSync(src)) throw new Error(`${src} is missing. Build the course first (npm run course).`); mkdirSync(dirname(dest), { recursive: true }); cpSync(src, dest, { recursive: true }); }
put(`share/applications/${a.id}.desktop`, desktopEntry(a)); put(`share/metainfo/${a.id}.metainfo.xml`, metainfo(a));
// Lite's own icons, if it has a set, or else the same ones.
const own = join(a.dir, 'icons/linux'), icons = existsSync(own) ? own : join(root, 'desktop/build/linux');
for (const f of readdirSync(icons).filter(f => /^(\d+)x\1\.png$/.test(f))) put(`share/icons/hicolor/${f.slice(0, -4)}/apps/${a.id}.png`, readFileSync(join(icons, f)));

const doc = `share/doc/${a.crate}`; for (const f of ['LICENSE', 'LICENSE-CONTENT', 'CREDITS.md']) put(`${doc}/${f}`, readFileSync(join(root, f)));
if (a.name === 'kakueki') put(`${doc}/LICENSE-onnxruntime`, readFileSync(join(root, 'third_party/onnxruntime/LICENSE')));
put(`${doc}/rust-crates.txt`, crates());
console.log(`${a.product}'s files are in ${usr}.`);

/** The licences of the Rust code inside the program. MIT, BSD and Apache all ask for their text to be passed on. */
function crates() {
  const arch = { x64: 'x86_64', arm64: 'aarch64' }[process.env.KAKUEKI_ARCH || process.arch], meta = JSON.parse(execFileSync('cargo', ['metadata', '--locked', '--format-version', '1', '--filter-platform', `${arch}-unknown-linux-gnu`, '--manifest-path', join(rust, 'Cargo.toml')], { encoding: 'utf8', maxBuffer: 1 << 28 }));
  const nodes = new Map(meta.resolve.nodes.map(n => [n.id, n])), all = new Map(meta.packages.map(p => [p.id, p])), seen = new Set(), walk = id => { if (seen.has(id)) return; seen.add(id); for (const d of nodes.get(id).deps) if (d.dep_kinds.some(k => k.kind === null)) walk(d.pkg); };
  walk(meta.packages.find(p => p.name === a.crate && !p.source).id); const used = [...seen].map(id => all.get(id)).filter(p => p.source).sort((x, y) => x.name.localeCompare(y.name)), texts = new Map(), none = used.filter(p => !p.license && !p.license_file); if (none.length) throw new Error(`No licence given: ${none.map(p => p.name)}`);
  for (const p of used) for (const f of readdirSync(dirname(p.manifest_path)).filter(f => /^(licen[cs]e|copying|copyright|notice|unlicense)/i.test(f))) { let t; try { t = readFileSync(join(dirname(p.manifest_path), f), 'utf8').trim(); } catch { continue; } texts.set(t, [...(texts.get(t) || []), `${p.name} ${p.version}`]); }
  return `${a.product} includes these Rust packages.\n\n${used.map(p => `${p.name} ${p.version}: ${p.license || 'see its licence below'}`).join('\n')}\n\n${[...texts].map(([t, who]) => `${'='.repeat(78)}\n${[...new Set(who)].join(', ')}\n${'='.repeat(78)}\n\n${t}\n`).join('\n')}`;
}
