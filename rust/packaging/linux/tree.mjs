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
// Kakueki has a folder with every size. Lite has the files Tauri wants, and the small sizes are inside its Windows icon.
const icon = (size, png) => { if (png.readUInt32BE(0) !== 0x89504e47 || png.readUInt32BE(16) !== size) throw new Error(`${a.product}'s ${size} icon isn't a picture of that size.`); put(`share/icons/hicolor/${size}x${size}/apps/${a.id}.png`, png); };
if (a.name === 'kakueki') { const from = join(root, 'desktop/build/linux'); for (const f of readdirSync(from).filter(f => /^(\d+)x\1\.png$/.test(f))) icon(parseInt(f), readFileSync(join(from, f))); }
else {
  const ico = readFileSync(join(a.dir, 'icons/icon.ico')); for (let i = 0; i < ico.readUInt16LE(4); i++) { const e = 6 + 16 * i, at = ico.readUInt32LE(e + 12); icon(ico[e] || 256, ico.subarray(at, at + ico.readUInt32LE(e + 8))); }
  icon(128, readFileSync(join(a.dir, 'icons/128x128.png')));
}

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
