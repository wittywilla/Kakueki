// Makes the portable AppImage, with its own WebKitGTK. Run it on Ubuntu 22.04, whose libraries work on everything newer.
// node rust/packaging/linux/appimage.mjs --app kakueki --arch x64 --tree <folder> --out <folder>
// Tauri can make one too, but it takes in every sound plugin the computer has. This takes what Kakueki uses, and says what each part weighs.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ARCH, desktopEntry, fileName, here, load, version } from './common.mjs';

const { values: o } = parseArgs({ options: { app: { type: 'string' }, arch: { type: 'string' }, tree: { type: 'string' }, out: { type: 'string' } } });
const a = load(o.app), triplet = ARCH[o.arch].triplet, sys = `/usr/lib/${triplet}`, file = join(resolve(o.out), fileName(a, o.arch, 'appimage')), dir = join(mkdtempSync(join(tmpdir(), 'kakueki-appimage-')), 'AppDir'), lib = join(dir, 'usr/lib');
const sh = (cmd, args, env) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, ...env } });
mkdirSync(dir, { recursive: true }); mkdirSync(resolve(o.out), { recursive: true }); cpSync(join(resolve(o.tree), 'usr'), join(dir, 'usr'), { recursive: true });

// The program that opens the file, from https://github.com/AppImage/type2-runtime. It needs no FUSE library on the computer.
const RUNTIME = { at: 'https://github.com/AppImage/type2-runtime/releases/download/20251108/runtime-', x64: ['x86_64', '2fca8b443c92510f1483a883f60061ad09b46b978b2631c807cd873a47ec260d'], arm64: ['aarch64', '00cbdfcf917cc6c0ff6d3347d59e0ca1f7f45a6df1a428a0d6d8a78664d87444'] };

// These stay out. They belong to the system (its C library, its graphics driver, its sound server), or every desktop has them and a second copy would clash with the driver.
// The list follows https://github.com/AppImageCommunity/pkg2appimage/blob/master/excludelist, plus all of Wayland: an old copy of it beside a new driver gives an empty window.
const SYSTEM = /^(ld-linux.*|lib(c|m|dl|rt|pthread|resolv|util|nsl|anl|BrokenLocale|nss_.*|thread_db|stdc\+\+|gcc_s|GL|GLX|EGL|GLdispatch|GLESv2|OpenGL|drm|gbm|glapi|X11|X11-xcb|xcb|xcb-dri[23]|wayland-.*|asound|fontconfig|freetype|harfbuzz|fribidi|expat|z|uuid|p11-kit|jack|pipewire-.*|usb-1|ICE|SM))\.so(\..*)?$/;
// What WebKitGTK needs to play MP3s at any speed, work with sound in the page, and record.
// It can make AAC but not open it, because Ubuntu 22.04's decoders come under the GPL. The app then uses the plain sound it keeps beside each recording. Without the encoder WebKit here can't record at all, not even as WebM.
const SOUND = ['coreelements', 'coretracers', 'typefindfunctions', 'playback', 'app', 'gio', 'autodetect', 'pulseaudio', 'alsa', 'audioconvert', 'audioresample', 'audiomixer', 'audiorate', 'audiotestsrc', 'audiofx', 'audioparsers', 'volume', 'level', 'interleave', 'mpg123', 'id3demux', 'wavparse', 'ogg', 'opus', 'opusparse', 'vorbis', 'matroska', 'isomp4', 'voaacenc', 'encoding', 'transcode', 'videoconvert', 'videoscale', 'rawparse', 'removesilence'].map(n => `libgst${n}.so`), MAY_LACK = new Set(['libgstcoretracers.so', 'libgstvideoscale.so', 'libgstrawparse.so', 'libgstremovesilence.so', 'libgstvoaacenc.so']);

const made = []; // everything that has libraries of its own to find
const take = (from, to) => { const f = join(dir, to); mkdirSync(dirname(f), { recursive: true }); copyFileSync(realpathSync(from), f); chmodSync(f, 0o755); made.push(f); return f; };
made.push(join(dir, 'usr/bin', a.crate));
for (const f of ['WebKitWebProcess', 'WebKitNetworkProcess', 'injected-bundle/libwebkit2gtkinjectedbundle.so']) take(`${sys}/webkit2gtk-4.1/${f}`, `usr/lib/webkit2gtk-4.1/${f}`);
for (const f of SOUND) { const from = `${sys}/gstreamer-1.0/${f}`; if (existsSync(from)) take(from, `usr/lib/gstreamer-1.0/${f}`); else if (!MAY_LACK.has(f)) throw new Error(`${from} is missing.`); else console.log(`left out: ${f}, which this system doesn't have`); }
take(`${sys}/gstreamer1.0/gstreamer-1.0/gst-plugin-scanner`, 'usr/lib/gstreamer-1.0/gst-plugin-scanner');
take(`${sys}/gio/modules/libgiognutls.so`, 'usr/lib/gio/libgiognutls.so');
// The loaders' own lists hold full paths. With only a name, the library beside them is found wherever the AppImage is mounted.
const names = t => t.replace(/"\/[^"]*\/([^/"]+\.so)"/g, '"$1"');
const svg = `${sys}/gdk-pixbuf-2.0/2.10.0/loaders/libpixbufloader-svg.so`; take(svg, 'usr/lib/libpixbufloader-svg.so'); writeFileSync(join(lib, 'loaders.cache'), names(sh(`${sys}/gdk-pixbuf-2.0/gdk-pixbuf-query-loaders`, [svg])));
const typing = readdirSync(`${sys}/gtk-3.0/3.0.0/immodules`).filter(f => /^im-(ibus|fcitx5|xim|wayland)\.so$/.test(f)).map(f => `${sys}/gtk-3.0/3.0.0/immodules/${f}`); for (const need of ['im-ibus.so', 'im-fcitx5.so']) if (!typing.some(f => f.endsWith(need))) throw new Error(`${need} is missing.`);
for (const f of typing) take(f, `usr/lib/${basename(f)}`); writeFileSync(join(lib, 'immodules.cache'), names(sh(`${sys}/libgtk-3-0/gtk-query-immodules-3.0`, typing)));
const schemas = join(dir, 'usr/share/glib-2.0/schemas'); mkdirSync(schemas, { recursive: true }); for (const f of readdirSync('/usr/share/glib-2.0/schemas').filter(f => /^(org\.gtk\.Settings\..*|org\.gnome\.desktop\.(interface|enums).*)\.xml$/.test(f))) copyFileSync(join('/usr/share/glib-2.0/schemas', f), join(schemas, f)); sh('glib-compile-schemas', [schemas]);

// Every library those need, and every library those need in turn. ldd follows them all at once.
for (const f of [...made]) for (const line of sh('ldd', [f]).split('\n')) {
  const m = /^\s*(\S+) => (\S+)/.exec(line); if (!m || SYSTEM.test(m[1])) continue; if (m[2] === 'not') throw new Error(`${basename(f)} needs ${m[1]}, which isn't here.`);
  if (!existsSync(join(lib, m[1]))) take(m[2], `usr/lib/${m[1]}`);
}
for (const f of made) { const to = relative(dirname(f), lib); sh('patchelf', ['--force-rpath', '--set-rpath', to ? `$ORIGIN/${to}` : '$ORIGIN', f]); }

// The new path starts from the folder AppRun goes to. It's filled out with slashes, which change nothing, so that it's as long as the old one and nothing else in the library moves.
function swap(f, from, name) {
  const b = readFileSync(f), old = Buffer.from(from), put = Buffer.from('.' + '/'.repeat(old.length - name.length - 1) + name); let n = 0;
  for (let i = b.indexOf(old); i >= 0; i = b.indexOf(old, i + old.length)) { put.copy(b, i); n++; }
  if (!n) throw new Error(`${basename(f)} doesn't mention ${from}, so it wouldn't work from inside an AppImage.`); writeFileSync(f, b);
}
swap(join(lib, 'libwebkit2gtk-4.1.so.0'), `${sys}/webkit2gtk-4.1`, 'webkit'); swap(join(lib, 'libgnutls.so.30'), '/etc/ssl/certs/ca-certificates.crt', 'ca.crt');
for (const [kind, certs] of [['debian', '/etc/ssl/certs/ca-certificates.crt'], ['fedora', '/etc/pki/tls/certs/ca-bundle.crt'], ['suse', '/var/lib/ca-certificates/ca-bundle.pem']]) { const d = join(dir, 'at', kind); mkdirSync(d, { recursive: true }); symlinkSync('../../usr/lib/webkit2gtk-4.1', join(d, 'webkit')); symlinkSync(certs, join(d, 'ca.crt')); }

writeFileSync(join(dir, 'AppRun'), readFileSync(join(here, 'AppRun'), 'utf8').replaceAll('@DATA_ID@', a.dataId).replaceAll('@VERSION@', version).replaceAll('@PROGRAM@', a.crate), { mode: 0o755 }); chmodSync(join(dir, 'AppRun'), 0o755);
writeFileSync(join(dir, `${a.id}.desktop`), desktopEntry(a, 'appimage')); copyFileSync(join(dir, `usr/share/icons/hicolor/256x256/apps/${a.id}.png`), join(dir, `${a.id}.png`)); symlinkSync(`${a.id}.png`, join(dir, '.DirIcon'));
// The libraries' licences. Ubuntu keeps one for each package.
const owners = new Set(); for (const f of made.filter(f => f.startsWith(lib))) for (const real of [`${sys}/${basename(f)}`, `/lib/${triplet}/${basename(f)}`]) { if (!existsSync(real)) continue; const r = spawnSync('dpkg', ['-S', realpathSync(real)], { encoding: 'utf8' }); const who = r.stdout?.split(':')[0]; if (r.status === 0 && who) { owners.add(who); break; } }
for (const p of ['libwebkit2gtk-4.1-0', 'gstreamer1.0-plugins-base', 'gstreamer1.0-plugins-good', 'gstreamer1.0-plugins-bad', 'gstreamer1.0-pulseaudio', 'gstreamer1.0-alsa', 'glib-networking']) owners.add(p);
for (const p of owners) if (existsSync(`/usr/share/doc/${p}/copyright`)) { mkdirSync(join(dir, 'usr/share/doc', p), { recursive: true }); copyFileSync(realpathSync(`/usr/share/doc/${p}/copyright`), join(dir, 'usr/share/doc', p, 'copyright')); }

const mb = n => (n / 1e6).toFixed(1).padStart(7) + ' MB'; console.log(`The biggest of ${made.length} programs and libraries, before packing:`); for (const [f, n] of made.map(f => [f, statSync(f).size]).sort((x, y) => y[1] - x[1]).slice(0, 25)) console.log(mb(n), relative(dir, f));
const [machine, sum] = RUNTIME[o.arch], got = Buffer.from(await (await fetch(RUNTIME.at + machine)).arrayBuffer()), is = createHash('sha256').update(got).digest('hex'); if (is !== sum) throw new Error(`The AppImage runtime isn't the one expected: ${is}`);
// Level 22 takes longer to pack and no longer to open. Bigger blocks would save a little more, but make every start slower.
const packed = file + '.squashfs'; sh('mksquashfs', [dir, packed, '-root-owned', '-noappend', '-no-progress', '-quiet', '-comp', 'zstd', '-Xcompression-level', '22', '-b', '256K', ...(process.env.SOURCE_DATE_EPOCH ? [] : ['-mkfs-time', '0'])]);
writeFileSync(file, got, { mode: 0o755 }); appendFileSync(file, readFileSync(packed)); chmodSync(file, 0o755); sh('rm', [packed]);
console.log(`${file} ${mb(statSync(file).size)}`);
