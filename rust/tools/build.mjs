// Builds the desktop app for the computer this runs on: node tools/build.mjs [--dir]. Run `npm run course` first.
// Everything lands in rust/dist, under the same names as before. --dir stops at the app itself.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(here, 'dist'), made = join(here, 'target/release'), only = process.argv.includes('--dir'), run = (cmd, ...a) => execFileSync(cmd, a, { cwd: here, stdio: 'inherit' });
const { version } = JSON.parse(readFileSync(join(here, '../package.json'), 'utf8')), ours = /^version = "(.+)"$/m.exec(readFileSync(join(here, 'Cargo.toml'), 'utf8'))[1]; if (version !== ours) throw new Error(`Kakueki is ${version}, but rust/Cargo.toml says ${ours}.`);
if (!existsSync(join(here, 'build/course/course.json.gz'))) throw new Error('Run `npm run course` first.');
const tauri = (bundles, ...more) => run(process.execPath, join(here, 'node_modules/@tauri-apps/cli/tauri.js'), 'build', '--ci', ...(bundles ? ['--bundles', bundles] : ['--no-bundle']), ...more, '--', '--locked');
const only1 = (dir, end) => { const l = readdirSync(join(made, 'bundle', dir)).filter(f => f.includes(version) && f.endsWith(end)); if (l.length !== 1) throw new Error(`Expected one ${end} file, and found ${l.length}.`); return join(made, 'bundle', dir, l[0]); };
const keep = (from, name) => copyFileSync(from, join(out, `Kakueki-${version}-${name}`)); rmSync(join(made, 'bundle'), { recursive: true, force: true }); mkdirSync(out, { recursive: true });

if (process.platform === 'darwin') {
  const chip = { arm64: 'apple-silicon', x64: 'intel' }[process.arch]; tauri(only ? 'app' : 'app,dmg'); if (!only) keep(only1('dmg', '.dmg'), `mac-${chip}.dmg`);
  // The portable copy differs by one empty file, which tells it to keep its data beside itself. It has to be inside the app, under the signature.
  const dir = join(made, 'bundle/portable'), app = join(dir, 'Kakueki.app'); mkdirSync(dir, { recursive: true }); run('/usr/bin/ditto', join(made, 'bundle/macos/Kakueki.app'), app); writeFileSync(join(app, 'Contents/Resources/portable'), '');
  run('/usr/bin/codesign', '--force', '--deep', '--options', 'runtime', '--entitlements', join(here, 'app/Entitlements.plist'), '--sign', '-', app); run('/usr/bin/codesign', '--verify', '--deep', '--strict', app);
  if (!only) { const zip = join(out, `Kakueki-${version}-mac-${chip}-portable.zip`); rmSync(zip, { force: true }); run('/usr/bin/ditto', '-c', '-k', '--keepParent', app, zip); }
} else if (process.platform === 'win32') {
  tauri('nsis'); keep(only1('nsis', '.exe'), `windows-${process.arch}-setup.exe`);
  tauri('', '--features', 'portable'); keep(join(made, 'kakueki.exe'), `windows-${process.arch}-portable.exe`);
} else { tauri('deb,appimage'); keep(only1('deb', '.deb'), `linux-${process.arch}.deb`); keep(only1('appimage', '.AppImage'), `linux-${process.arch}-portable.AppImage`); }
