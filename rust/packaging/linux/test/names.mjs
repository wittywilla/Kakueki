// Asks each system's own package list if everything Kakueki's packages need is there, on every version they're meant for. Nothing is installed, so it runs anywhere.
// node rust/packaging/linux/test/names.mjs --work <folder with the recipes from pack.mjs --prepare, in deb/, rpm/ and arch/>
// --only "Fedora|openSUSE Leap 16.1" does just those, so parts of it can run side by side.
// A release that has ended, or a renamed package, shows up here before someone meets it.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const { values: o } = parseArgs({ options: { work: { type: 'string' }, only: { type: 'string', default: '.' } } }); let bad = 0;
const get = async (url, tries = 3) => { try { const r = await fetch(url, { signal: AbortSignal.timeout(50000) }); if (!r.ok) throw Object.assign(new Error(`${url}: ${r.status}`), { final: r.status !== 429 }); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (e.final || tries < 2) throw e; await new Promise(r => setTimeout(r, 4000)); return get(url, tries - 1); } };
// Some of these lists are over 500 MB unpacked, so they're read a piece at a time.
async function each(url, end, fn) {
  const packed = await get(url), kid = spawn(/\.xz$/.test(url) ? 'xz' : /\.zst$/.test(url) ? 'zstd' : 'gzip', ['-dcq'], { stdio: ['pipe', 'pipe', 'inherit'] }); kid.stdin.on('error', () => {}); kid.stdin.end(packed); kid.stdout.setEncoding('utf8'); let rest = '';
  const over = new Promise((y, n) => { kid.on('error', n); kid.on('close', c => (c ? n(new Error(`${url} couldn't be unpacked`)) : y())); });
  for await (const t of kid.stdout) { const l = (rest + t).split(end); rest = l.pop(); l.forEach(fn); } if (rest.trim()) fn(rest); await over;
}
const say = (where, lacks) => { if (lacks.length) { bad++; console.log(`NO  ${where}: ${lacks.join(', ')}`); } else console.log(`ok  ${where}`); };
const bigger = (a, b) => { const p = v => v.replace(/^\d+:/, '').split(/[^\d]+/).map(Number), [x, y] = [p(a), p(b)]; for (let i = 0; i < y.length; i++) if ((x[i] || 0) !== y[i]) return (x[i] || 0) > y[i]; return true; };

const control = readFileSync(join(o.work, 'deb/files/DEBIAN/control'), 'utf8'), wants = /^Depends: (.*)$/m.exec(control)[1].split(', ').map(d => d.split(' | ').map(x => /^(\S+)(?: \(>= (.+)\))?$/.exec(x)));
async function debian(label, base, suites, parts, arch) {
  const have = new Map(); await Promise.all(suites.flatMap(s => parts.map(async p => { const url = `${base}/dists/${s}/${p}/binary-${arch}/Packages.xz`; await each(url, '\n\n', e => { const name = /^Package: (.+)$/m.exec(e)?.[1], v = /^Version: (.+)$/m.exec(e)?.[1]; if (name && !(have.has(name) && bigger(have.get(name), v))) have.set(name, v); }); })));
  say(`${label} ${arch}`, wants.filter(any => !any.some(([, name, least]) => have.has(name) && (!least || bigger(have.get(name), least)))).map(any => any.map(x => x[0]).join(' | ')));
}
const spec = readFileSync(join(o.work, 'rpm', readdirSync(join(o.work, 'rpm')).find(f => f.endsWith('.spec'))), 'utf8'), needs = [...spec.matchAll(/^Requires: (.+)$/gm)].map(m => m[1].startsWith('(') ? m[1].slice(1, -1).split(/ or | if /) : [m[1]]).concat([['libwebkit2gtk-4.1.so.0()(64bit)'], ['libgtk-3.so.0()(64bit)']]);
async function rpm(label, repos, arch) {
  const have = new Set(); await Promise.all(repos.map(async r => { const base = r.replaceAll('$arch', arch), list = (await get(`${base}/repodata/repomd.xml`)).toString(), url = `${base}/${/href="([^"]*primary\.xml[^"]*)"/.exec(list)[1]}`; await each(url, '</package>', p => { if (!p.includes(`<arch>${arch}</arch>`) && !p.includes('<arch>noarch</arch>')) return; have.add(/<name>([^<]+)/.exec(p)[1]); for (const e of (/<rpm:provides>([^]*?)<\/rpm:provides>/.exec(p)?.[1] || '').matchAll(/name="([^"]+)"/g)) have.add(e[1].replaceAll('&gt;', '>')); }); }));
  say(`${label} ${arch}`, needs.filter(any => !any.some(x => have.has(x))).map(any => any.join(' or ')));
}
async function archlinux() {
  const pkg = readFileSync(join(o.work, 'arch/PKGBUILD'), 'utf8'), names = /^depends=\((.*)\)$/m.exec(pkg)[1].match(/[^' ]+/g), lacks = []; for (const x of names) { const r = JSON.parse(await get(`https://archlinux.org/packages/search/json/?name=${encodeURIComponent(x)}`)).results; if (!r.length) { const all = JSON.parse(await get(`https://archlinux.org/packages/search/json/?q=${encodeURIComponent(x)}`)).results; if (!all.some(p => p.provides.some(q => q.split('=')[0] === x))) lacks.push(x); } } say('Arch Linux x86_64', lacks);
}
const U = 'http://archive.ubuntu.com/ubuntu', P = 'http://ports.ubuntu.com/ubuntu-ports', D = 'http://deb.debian.org/debian', F = 'https://dl.fedoraproject.org/pub', S = 'https://download.opensuse.org', all = [];
for (const arch of ['amd64', 'arm64']) { for (const [v, s] of [['22.04', 'jammy'], ['24.04', 'noble'], ['26.04', 'resolute'], ['26.10', 'stonking']]) all.push([`Ubuntu ${v}` + ' ' + arch, () => debian(`Ubuntu ${v}`, arch === 'amd64' ? U : P, [s, s + '-updates'], ['main', 'universe'], arch)]); for (const [v, s] of [['12', 'bookworm'], ['13', 'trixie']]) all.push([`Debian ${v}` + ' ' + arch, () => debian(`Debian ${v}`, D, [s], ['main'], arch)]); }
for (const arch of ['x86_64', 'aarch64']) {
  for (const v of [44, 45]) all.push([`Fedora ${v}` + ' ' + arch, () => rpm(`Fedora ${v}`, [`${F}/fedora/linux/releases/${v}/Everything/$arch/os`], arch)]);
  for (const v of ['16.0', '16.1']) all.push([`openSUSE Leap ${v}` + ' ' + arch, () => rpm(`openSUSE Leap ${v}`, [`${S}/distribution/leap/${v}/repo/oss`], arch)]);
  all.push(['openSUSE Tumbleweed' + ' ' + arch, () => rpm('openSUSE Tumbleweed', [arch === 'x86_64' ? `${S}/tumbleweed/repo/oss` : `${S}/ports/aarch64/tumbleweed/repo/oss`], arch)]);
  all.push(['AlmaLinux 10 with EPEL' + ' ' + arch, () => rpm('AlmaLinux 10 with EPEL', [...['BaseOS', 'AppStream', 'CRB'].map(r => `https://repo.almalinux.org/almalinux/10/${r}/$arch/os`), `${F}/epel/10/Everything/$arch`], arch)]);
}
all.push(['Arch Linux', archlinux]);
const queue = all.filter(t => new RegExp(o.only).test(t[0])); await Promise.all(Array.from({ length: 6 }, async () => { for (let t; (t = queue.shift());) await t[1]().catch(e => { bad++; console.log(`??  ${t[0]}: ${e.message}`); }); }));
process.exit(bad ? 1 : 0);
