// Makes one package from the files tree.mjs laid out.
// node rust/packaging/linux/pack.mjs --app kakueki --arch x64 --kind deb|rpm|arch|flatpak|snap --tree <folder> --out <folder> [--work <folder>] [--prepare]
// --prepare only writes the recipe, which any system can do. AppImages have a script of their own, appimage.mjs.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { ARCH, CONTACT, REPO, SITE, WHO, desktopEntry, fileName, load, version, versionFor } from './common.mjs';

const { values: o } = parseArgs({ options: { app: { type: 'string' }, arch: { type: 'string' }, kind: { type: 'string' }, tree: { type: 'string' }, out: { type: 'string' }, work: { type: 'string' }, prepare: { type: 'boolean' } } });
const a = load(o.app), kind = o.kind, machine = ARCH[o.arch][kind], out = resolve(o.out), file = join(out, fileName(a, o.arch, kind)), work = o.work ? resolve(o.work) : mkdtempSync(join(tmpdir(), 'kakueki-pack-'));
mkdirSync(out, { recursive: true }); mkdirSync(work, { recursive: true });
const run = (cmd, args, more = {}) => { console.log('$', cmd, args.join(' ')); if (!o.prepare) execFileSync(cmd, args, { stdio: 'inherit', cwd: work, ...more }); };
const files = join(work, 'files'); rmSync(files, { recursive: true, force: true }); cpSync(resolve(o.tree), files, { recursive: true });
writeFileSync(join(files, `usr/share/applications/${a.id}.desktop`), desktopEntry(a, kind));
// Nobody else should be able to change these files, and everyone should be able to read them, whatever the building computer's habits are.
(function tidy(d) { chmodSync(d, 0o755); for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); e.isDirectory() ? tidy(p) : chmodSync(p, p.startsWith(join(files, 'usr/bin')) ? 0o755 : 0o644); } })(files);
const kilobytes = d => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? 4 + kilobytes(join(d, e.name)) : Math.ceil(statSync(join(d, e.name)).size / 1024)), 0);
const wrap = (t, n = 76) => t.split(' ').reduce((l, w) => { (l.at(-1) + ' ' + w).length > n ? l.push(w) : (l[l.length - 1] += (l.at(-1) && ' ') + w); return l; }, ['']);

({ deb, rpm, arch, flatpak, snap })[kind]();
if (!o.prepare) console.log(`${file}  ${(statSync(file).size / 1e6).toFixed(1)} MB  sha256 ${createHash('sha256').update(readFileSync(file)).digest('hex')}`);

function deb() {
  // "a | b" takes whichever this release has. WebKitGTK brings GTK, libsoup and the rest. Ubuntu 22.04's C library is the oldest it runs on, because that's where it's built.
  const needs = ['libc6 (>= 2.35)', 'libwebkit2gtk-4.1-0 (>= 2.38)', 'libgtk-3-0t64 | libgtk-3-0', 'gstreamer1.0-plugins-base', 'gstreamer1.0-plugins-good', 'gstreamer1.0-plugins-bad', 'gstreamer1.0-pulseaudio | gstreamer1.0-pipewire', 'gstreamer1.0-libav', 'ca-certificates', 'xdg-utils'];
  const old = a.replaces.deb; mkdirSync(join(files, 'DEBIAN'));
  writeFileSync(join(files, 'DEBIAN/control'), `Package: ${a.crate}
Version: ${versionFor('deb')}
Architecture: ${machine}
Maintainer: ${CONTACT}
Installed-Size: ${kilobytes(join(files, 'usr'))}
Depends: ${needs.join(', ')}
${old ? `Conflicts: ${old.join(', ')}\nReplaces: ${old.join(', ')}\n` : ''}Section: education
Priority: optional
Homepage: ${SITE}
Description: ${a.summary}
${a.about.map(p => wrap(p).map(l => ' ' + l).join('\n')).join('\n .\n')}
`);
  const doc = `/usr/share/doc/${a.crate}`;
  writeFileSync(join(files, doc, 'copyright'), `Format: https://www.debian.org/doc/packaging-manuals/copyright-format/1.0/
Upstream-Name: ${a.product}
Source: ${REPO}

Files: *
Copyright: ${WHO}
License: ${a.licence.replaceAll(' AND ', ' and ')}
 The code is under MPL-2.0 (${doc}/LICENSE).
 The lessons, stories and artwork are under CC-BY-SA-4.0 (${doc}/LICENSE-CONTENT).
 ${doc}/CREDITS.md lists everything made by others, and
 ${doc}/rust-crates.txt lists the Rust packages in the program.
`);
  run('dpkg-deb', ['--root-owner-group', '-Zxz', '--build', files, file]);
}

function rpm() {
  // The "bad" plugins are for recording: without them WebKitGTK says it has no MediaRecorder.
  // rpm adds the libraries by looking at the program. GStreamer's parts are asked for by what they do, because Fedora and openSUSE use different package names but the same words for these. The last four are for recording, and openSUSE has transcodebin in a package of its own.
  const does = ['decoder-audio/mpeg)(mpegversion=1)(layer=3', 'element-scaletempo', 'element-opusenc', 'element-webmmux', 'element-pulsesink', 'element-pulsesrc', 'element-transcodebin', 'element-opusparse', 'element-mp4mux', 'element-fdkaacenc'].map(x => `gstreamer1(${x})()(64bit)`);
  const paths = [`/usr/bin/${a.crate}`, `"/usr/lib/${a.product}"`, `/usr/share/applications/${a.id}.desktop`, `/usr/share/metainfo/${a.id}.metainfo.xml`, `/usr/share/icons/hicolor/*/apps/${a.id}.png`, `/usr/share/doc/${a.crate}`];
  const spec = join(work, `${a.crate}.spec`); writeFileSync(spec, `# The program is already built and stripped, so rpm leaves it alone.
%global debug_package %{nil}
%global __strip /bin/true
%global __brp_mangle_shebangs %{nil}
%global _build_id_links none
%global _binary_payload w6.xzdio

Name: ${a.crate}
Version: ${versionFor('rpm')}
Release: 1
Summary: ${a.summary}
License: ${a.licence}
URL: ${SITE}
Vendor: ${WHO}
Packager: ${CONTACT}
${does.map(d => `Requires: ${d}`).join('\n')}
Requires: ca-certificates
Requires: (ca-certificates-mozilla if zypper)
Requires: xdg-utils
Requires: hicolor-icon-theme

%description
${a.about.map(p => wrap(p).join('\n')).join('\n\n')}

%install
cp -a "${files}/usr" %{buildroot}/

%files
%defattr(-,root,root,-)
${paths.join('\n')}
`);
  run('rpmbuild', ['-bb', '--target', `${machine}-linux`, '--define', `_topdir ${join(work, 'rpm')}`, '--define', `_rpmdir ${join(work, 'done')}`, '--define', '_rpmfilename package.rpm', spec]);
  if (!o.prepare) copyFileSync(join(work, 'done/package.rpm'), file);
}

function arch() {
  // makepkg won't run as root. CARCH lets an ordinary computer pack the ARM64 files too, because nothing is compiled here.
  writeFileSync(join(work, 'PKGBUILD'), `pkgname=${a.crate}
pkgver=${versionFor('arch')}
pkgrel=1
pkgdesc='${a.summary}'
arch=('x86_64' 'aarch64')
url='${SITE}'
license=(${a.licence.split(' AND ').map(l => `'${l}'`).join(' ')})
depends=('glibc' 'gcc-libs' 'gtk3' 'webkit2gtk-4.1' 'gst-plugins-base' 'gst-plugins-good' 'gst-plugins-bad' 'ca-certificates' 'hicolor-icon-theme' 'xdg-utils')
options=('!strip' '!debug')

package() {
  cp -a "$startdir/files/usr" "$pkgdir/"
  install -d "$pkgdir/usr/share/licenses/$pkgname"
  ln -s ../../doc/$pkgname/LICENSE ../../doc/$pkgname/LICENSE-CONTENT ../../doc/$pkgname/CREDITS.md ../../doc/$pkgname/rust-crates.txt "$pkgdir/usr/share/licenses/$pkgname/"
}
`);
  run('makepkg', ['--force', '--nodeps'], { env: { ...process.env, CARCH: machine, PKGDEST: join(work, 'done'), PACKAGER: CONTACT, PKGEXT: '.pkg.tar.zst' } });
  if (!o.prepare) copyFileSync(join(work, 'done', readdirSync(join(work, 'done')).find(f => f.endsWith('.pkg.tar.zst'))), file);
}

function flatpak() {
  // This makes the .flatpak file on Kakueki's own page, from the program that's in every other package. It can't be sent to Flathub: see README.md.
  const manifest = { id: a.id, runtime: 'org.gnome.Platform', 'runtime-version': '51', sdk: 'org.gnome.Sdk', command: a.crate,
    'finish-args': ['--share=network', '--share=ipc', '--socket=wayland', '--socket=fallback-x11', '--device=dri', '--socket=pulseaudio', `--own-name=${a.dataId}.SingleInstance`, '--env=KAKUEKI_PACKAGE=flatpak', ...(a.reminds ? ['--talk-name=org.freedesktop.Notifications'] : []), ...(a.reads || []).map(d => `--filesystem=${d}:ro`), ...(process.env.KAKUEKI_TEST_PACKAGE ? [`--own-name=${a.dataId}.*`] : [])],
    modules: [{ name: a.crate, buildsystem: 'simple', 'build-options': { strip: false, 'no-debuginfo': true }, 'build-commands': ['cp -r bin lib share /app/'], sources: [{ type: 'dir', path: 'files/usr' }] }] };
  const made = join(work, `${a.id}.json`), repo = join(work, 'repo'); writeFileSync(made, JSON.stringify(manifest, null, 2) + '\n');
  run('flatpak-builder', ['--install-deps-from=flathub', '--force-clean', '--disable-rofiles-fuse', `--arch=${machine}`, '--default-branch=stable', `--repo=${repo}`, `--state-dir=${join(work, 'state')}`, join(work, 'build'), made]);
  // The address lets Flatpak fetch GNOME's shared parts from Flathub the first time.
  run('flatpak', ['build-bundle', `--arch=${machine}`, '--runtime-repo=https://dl.flathub.org/repo/flathub.flatpakrepo', repo, file, a.id, 'stable']);
}

function snap() {
  const entry = join(files, `usr/share/applications/${a.id}.desktop`); writeFileSync(entry, readFileSync(entry, 'utf8').replace(/^Icon=.*$/m, `Icon=\${SNAP}/usr/share/icons/hicolor/256x256/apps/${a.id}.png`));
  // Progress goes in "common", which every version shares. The usual folder is copied at each update, and with the voice in it that's 400 MB each time.
  // The lock stands in for the D-Bus name that other packages use to show the open window. In a snap, that name would need the store's approval.
  mkdirSync(join(work, 'snap'), { recursive: true }); mkdirSync(join(files, 'snap-bin')); writeFileSync(join(files, 'snap-bin/start'), `#!/bin/sh
export XDG_DATA_HOME="$SNAP_USER_COMMON/data" KAKUEKI_PACKAGE=snap
export GST_PLUGIN_PATH="$SNAP/usr/lib/${ARCH[o.arch].triplet}/gstreamer-1.0\${GST_PLUGIN_PATH:+:$GST_PLUGIN_PATH}"
mkdir -p "$XDG_DATA_HOME"
exec 9>"$SNAP_USER_COMMON/open.lock"
flock -n 9 || { echo "${a.product} is already open." >&2; exit 0; }
exec "$SNAP/usr/bin/${a.crate}" "$@"
`, { mode: 0o755 });
  writeFileSync(join(work, 'snap/snapcraft.yaml'), `name: ${a.crate}
title: ${a.product}
base: core26
version: '${version}'
summary: ${a.summary}
description: |
${a.about.map(p => '  ' + p).join('\n\n')}
license: ${a.licence}
website: ${SITE}
source-code: ${REPO}
issues: ${REPO}/issues
icon: files/usr/share/icons/hicolor/256x256/apps/${a.id}.png
grade: ${version.includes('-') ? 'devel' : 'stable'}
confinement: strict
compression: xz

platforms:
  ${machine}:

apps:
  ${a.crate}:
    command: snap-bin/start
    extensions: [gnome]
    desktop: usr/share/applications/${a.id}.desktop
    common-id: ${a.id}
    plugs:
      - network
${a.listens || process.env.KAKUEKI_TEST_PACKAGE ? '      - network-bind\n' : ''}      - audio-playback
      - audio-record

parts:
  ${a.crate}:
    plugin: dump
    source: files
  # WebKitGTK can't record without these, and GNOME's shared snap doesn't have them. Only these files are kept, not the whole package.
  recording:
    plugin: nil
    stage-packages: [gstreamer1.0-plugins-bad]
    stage:
      - usr/lib/*/gstreamer-1.0/libgsttranscode.so
      - usr/lib/*/gstreamer-1.0/libgstopusparse.so
      - usr/lib/*/libgsttranscoder-1.0.so*
      - usr/share/doc/gstreamer1.0-plugins-bad/copyright
      - usr/share/doc/libgstreamer-plugins-bad1.0-0/copyright
`);
  run('snapcraft', ['pack', '--destructive-mode', '--output', 'package.snap']); copyFileSync(join(work, 'package.snap'), file); // it only writes inside its own folder
}
