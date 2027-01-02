// Writes the recipe for the AUR, which packs the .deb from a release. Run it after the release is up.
// node rust/packaging/linux/aur.mjs --app kakueki --debs <folder with both .deb files> --out <folder>
// Then, on Arch: makepkg --printsrcinfo > .SRCINFO. A person sends it: see README.md.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { REPO, SITE, fileName, load, version, versionFor } from './common.mjs';

const { values: o } = parseArgs({ options: { app: { type: 'string' }, debs: { type: 'string' }, out: { type: 'string' } } }), a = load(o.app), name = `${a.crate}-bin`, out = join(resolve(o.out), name);
const sum = arch => createHash('sha256').update(readFileSync(join(resolve(o.debs), fileName(a, arch, 'deb')))).digest('hex'), from = arch => `${REPO}/releases/download/v${version}/${fileName(a, arch, 'deb')}`;
mkdirSync(out, { recursive: true }); writeFileSync(join(out, 'PKGBUILD'), `# Maintainer: Kakueki contributors <noreply@kakueki.app>
pkgname=${name}
pkgver=${versionFor('arch')}
pkgrel=1
pkgdesc='${a.summary}'
arch=('x86_64' 'aarch64')
url='${SITE}'
license=(${a.licence.split(' AND ').map(l => `'${l}'`).join(' ')})
depends=('glibc' 'gcc-libs' 'gtk3' 'webkit2gtk-4.1' 'gst-plugins-base' 'gst-plugins-good' 'gst-plugins-bad' 'ca-certificates' 'hicolor-icon-theme' 'xdg-utils')
provides=("${a.crate}=$pkgver")
conflicts=('${a.crate}')
options=('!strip' '!debug')
source_x86_64=('${from('x64')}')
source_aarch64=('${from('arm64')}')
sha256sums_x86_64=('${sum('x64')}')
sha256sums_aarch64=('${sum('arm64')}')

package() {
  bsdtar -xf data.tar.* -C "$pkgdir"
  sed -i 's/KAKUEKI_PACKAGE=deb/KAKUEKI_PACKAGE=arch/' "$pkgdir/usr/share/applications/${a.id}.desktop"
  install -d "$pkgdir/usr/share/licenses/$pkgname"
  ln -s ../../doc/${a.crate}/LICENSE ../../doc/${a.crate}/LICENSE-CONTENT ../../doc/${a.crate}/CREDITS.md ../../doc/${a.crate}/rust-crates.txt "$pkgdir/usr/share/licenses/$pkgname/"
}
`);
console.log(join(out, 'PKGBUILD'));
