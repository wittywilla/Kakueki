// Builds the desktop app for the system this runs on: node build.mjs [--arch arm64|x64] [--dir]
// --dir stops at the unpacked app. Everything lands in desktop/dist.
import { execFileSync } from 'node:child_process';
import { readFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), out = join(here, 'dist'), run = (cmd, ...a) => execFileSync(cmd, a, { stdio: 'inherit' });
const { values: o } = parseArgs({ options: { arch: { type: 'string', default: process.arch }, platform: { type: 'string', default: process.platform }, dir: { type: 'boolean', default: false } } });
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version, mac = o.platform === 'darwin', MAC_ARCH = { arm64: 'apple-silicon', x64: 'intel' }[o.arch];
// An Apple Developer ID is optional (docs/DESKTOP.md). Without one, the app gets a local "ad-hoc" signature, which Apple silicon needs to run it at all.
if (!process.env.CSC_LINK) delete process.env.CSC_LINK; const signed = mac && !!process.env.CSC_LINK;
if (!signed) process.env.CSC_IDENTITY_AUTO_DISCOVERY = 'false'; // never go looking in this computer's keychain
if (process.platform !== 'win32' && !process.env.LC_ALL && !process.env.LANG) process.env.LANG = 'en_US.UTF-8'; // the Windows installer's tool stops without one

// What the app needs from the project, unchanged.
const SHIP = ['package.json', 'server', 'client', 'content', 'docs', 'third_party', 'LICENSE', 'LICENSE-CONTENT', 'CREDITS.md', 'CHANGELOG.md'];
export const config = {
  appId: 'app.kakueki.desktop', productName: 'Kakueki', copyright: 'Copyright the Kakueki contributors', publish: null, npmRebuild: false, asar: true,
  directories: { output: out, buildResources: join(here, 'build') }, files: ['src/**/*', 'build/icon.png', 'package.json'], electronLanguages: ['en', 'en-US', 'ja'],
  extraResources: SHIP.map(f => ({ from: join(root, f), to: 'kakueki/' + f })), toolsets: { appimage: '1.0.3' }, // this AppImage runs without the old FUSE library, which newer systems don't have
  electronFuses: { runAsNode: false, enableCookieEncryption: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false, enableEmbeddedAsarIntegrityValidation: true, onlyLoadAppFromAsar: true, grantFileProtocolExtraPrivileges: false },
  mac: {
    category: 'public.app-category.education', icon: join(here, 'build/icon-mac.png'), bundleShortVersion: version.split('-')[0], bundleVersion: version.split('-')[0],
    identity: signed ? undefined : null, hardenedRuntime: signed, gatekeeperAssess: false, notarize: signed && !!process.env.APPLE_API_KEY, entitlements: join(here, 'build/entitlements.mac.plist'), entitlementsInherit: join(here, 'build/entitlements.mac.plist'),
    extendInfo: { NSMicrophoneUsageDescription: 'Say this listens while you speak, and tells you how clear you were. Your voice stays on this computer.', NSLocalNetworkUsageDescription: 'Kakueki uses your network only to open another Kakueki server that you choose.', NSCameraUsageDescription: null, NSBluetoothAlwaysUsageDescription: null, NSBluetoothPeripheralUsageDescription: null, NSAudioCaptureUsageDescription: null },
  },
  dmg: { title: 'Kakueki', artifactName: `Kakueki-\${version}-mac-${MAC_ARCH}.dmg` },
  win: { icon: join(here, 'build/icon.png') },
  nsis: { oneClick: true, perMachine: false, packElevateHelper: false, deleteAppDataOnUninstall: false, artifactName: 'Kakueki-${version}-windows-${arch}-setup.exe' },
  portable: { unpackDirName: false, /* a folder of its own each time, so opening it twice is safe */ artifactName: 'Kakueki-${version}-windows-${arch}-portable.exe' },
  linux: { executableName: 'kakueki', category: 'Education', icon: join(here, 'build/linux'), synopsis: 'Learn Japanese, one station at a time', maintainer: 'Kakueki contributors <noreply@kakueki.app>', vendor: 'Kakueki contributors' },
  deb: { artifactName: `Kakueki-\${version}-linux-${o.arch}.deb`, depends: ['libgtk-3-0', 'libnotify4', 'libnss3', 'libxss1', 'libxtst6', 'xdg-utils', 'libatspi2.0-0', 'libuuid1', 'libgbm1', 'libasound2t64 | libasound2'] },
  appImage: { artifactName: `Kakueki-\${version}-linux-${o.arch}-portable.AppImage` },
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { build, Platform, Arch } = await import('electron-builder'), arch = Arch[o.arch], of = { darwin: Platform.MAC, win32: Platform.WINDOWS, linux: Platform.LINUX }[o.platform]; if (arch === undefined || !of) throw new Error('Unknown system.');
  // electron-builder changes the settings it is given, so each build gets its own copy.
  const make = (targets, more = {}, prepackaged) => build({ projectDir: here, targets: of.createTarget(targets, arch), prepackaged, config: { ...structuredClone(config), extraMetadata: { version, ...more } }, publish: 'never' });
  if (!mac) await make(o.dir ? 'dir' : o.platform === 'win32' ? ['nsis', 'portable'] : ['AppImage', 'deb']);
  else {
    // The portable copy differs by one line, which tells it to keep its data beside itself. It has to be inside the app, under the signature.
    for (const portable of [false, true]) {
      await make('dir', { portable }); const made = join(out, o.arch === 'arm64' ? 'mac-arm64' : 'mac'), dir = join(out, `mac-${MAC_ARCH}${portable ? '-portable' : ''}`), app = join(dir, 'Kakueki.app');
      rmSync(dir, { recursive: true, force: true }); renameSync(made, dir);
      if (!signed) run('/usr/bin/codesign', '--force', '--deep', '--sign', '-', app); run('/usr/bin/codesign', '--verify', '--deep', '--strict', app);
      if (o.dir) continue;
      if (!portable) await make('dmg', {}, app); else { const zip = join(out, `Kakueki-${version}-mac-${MAC_ARCH}-portable.zip`); rmSync(zip, { force: true }); run('/usr/bin/ditto', '-c', '-k', '--keepParent', app, zip); }
    }
  }
}
