// What every Linux package shares: the names in apps.json, versions, and the texts made from them.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const here = dirname(fileURLToPath(import.meta.url)), rust = join(here, '../..'), root = join(rust, '..');
export const SITE = 'https://kakueki.app', REPO = 'https://github.com/wittywilla/Kakueki', WHO = 'Kakueki contributors', CONTACT = `${WHO} <noreply@kakueki.app>`;
// The app's code, the lessons and art, the stroke order, the font, and ONNX Runtime. Lite has none of the last four.
const LICENCES = { kakueki: 'MPL-2.0 AND CC-BY-SA-4.0 AND CC-BY-SA-3.0 AND OFL-1.1 AND MIT', 'kakueki-lite': 'MPL-2.0 AND CC-BY-SA-4.0' };
export const ARCH = { x64: { deb: 'amd64', rpm: 'x86_64', arch: 'x86_64', flatpak: 'x86_64', snap: 'amd64', triplet: 'x86_64-linux-gnu' }, arm64: { deb: 'arm64', rpm: 'aarch64', arch: 'aarch64', flatpak: 'aarch64', snap: 'arm64', triplet: 'aarch64-linux-gnu' } };
export const ENDS = { deb: '.deb', rpm: '.rpm', arch: '.pkg.tar.zst', flatpak: '.flatpak', snap: '.snap', appimage: '-portable.AppImage' };

export const APPS = JSON.parse(readFileSync(join(here, 'apps.json'), 'utf8'));
export const version = /\[workspace\.package\][^[]*?\nversion = "([^"]+)"/.exec(readFileSync(join(rust, 'Cargo.toml'), 'utf8'))[1];
// 0.1.1-alpha comes before 0.1.1. Each system has its own way to say so.
export const versionFor = kind => ({ deb: version.replace('-', '~'), rpm: version.replace('-', '~'), arch: version.replaceAll('-', '') })[kind] ?? version;
export const fileName = (app, arch, kind) => `${app.file}-${version}-linux-${arch}${ENDS[kind]}`;
export const day = () => process.env.SOURCE_DATE_EPOCH ? new Date(process.env.SOURCE_DATE_EPOCH * 1000).toISOString().slice(0, 10) : execFileSync('git', ['log', '-1', '--format=%cs'], { cwd: root, encoding: 'utf8' }).trim();

/** An app from apps.json, checked against the app's own settings. Packages with the wrong id would look for progress in the wrong folder. */
export function load(name) {
  const a = APPS[name]; if (!a) throw new Error(`Unknown app ${name}. There's ${Object.keys(APPS).join(' and ')}.`);
  const dir = join(rust, a.folder), conf = JSON.parse(readFileSync(join(dir, 'tauri.conf.json'), 'utf8')), cargo = readFileSync(join(dir, 'Cargo.toml'), 'utf8'), crate = /^name = "([^"]+)"/m.exec(cargo)[1];
  for (const [what, mine, theirs] of [['productName', a.product, conf.productName], ['identifier', a.dataId, conf.identifier], ['package name', a.crate, crate]]) if (mine !== theirs) throw new Error(`rust/${a.folder} has the ${what} "${theirs}", and packaging/linux/apps.json has "${mine}".`);
  return { ...a, name, dir, resources: conf.bundle.resources, reminds: /^kakueki-device\b/m.test(cargo), licence: LICENCES[name] };
}

const xml = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export const desktopEntry = (a, kind) => `[Desktop Entry]
Type=Application
Name=${a.product}
GenericName=${a.generic}
Comment=${a.summary}
Exec=${['deb', 'rpm', 'arch'].includes(kind) ? `env KAKUEKI_PACKAGE=${kind} ` : ''}${a.crate}
Icon=${a.id}
Terminal=false
Categories=Education;Languages;
Keywords=${a.keywords.join(';')};
StartupNotify=true
StartupWMClass=${a.crate}
SingleMainWindow=true
`;
// Software centres read this. The pictures come from the last tag that has them, so they can't change under a release.
export const metainfo = a => `<?xml version="1.0" encoding="UTF-8"?>
<component type="desktop-application">
  <id>${a.id}</id>
  <metadata_license>CC0-1.0</metadata_license>
  <project_license>${a.licence}</project_license>
  <name>${a.product}</name>
  <summary>${xml(a.summary)}</summary>
  <developer id="app.kakueki">
    <name>${WHO}</name>
  </developer>
  <description>
${a.about.map(p => `    <p>${xml(p)}</p>`).join('\n')}
  </description>
  <launchable type="desktop-id">${a.id}.desktop</launchable>
  <provides>
    <binary>${a.crate}</binary>
  </provides>
  <url type="homepage">${SITE}</url>
  <url type="bugtracker">${REPO}/issues</url>
  <url type="vcs-browser">${REPO}</url>
  <url type="help">${REPO}/blob/alpha/docs/README.md</url>
  <screenshots>
${a.pictures.map(([f, t], i) => `    <screenshot${i ? '' : ' type="default"'}>\n      <image>https://raw.githubusercontent.com/wittywilla/Kakueki/v0.1.1-alpha/docs/images/${f}.webp</image>\n      <caption>${xml(t)}</caption>\n    </screenshot>`).join('\n')}
  </screenshots>
  <branding>
    <color type="primary" scheme_preference="light">${a.sky}</color>
    <color type="primary" scheme_preference="dark">#1b4b73</color>
  </branding>
  <content_rating type="oars-1.1"/>
  <recommends>
    <control>pointing</control>
    <control>keyboard</control>
    <control>touch</control>
  </recommends>
  <requires>
    <display_length compare="ge">360</display_length>
  </requires>
  <releases>
    <release version="${version.replace('-', '~')}" date="${day()}" type="${version.includes('-') ? 'development' : 'stable'}">
      <url type="details">${REPO}/blob/alpha/CHANGELOG.md</url>
    </release>
  </releases>
</component>
`;
