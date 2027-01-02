// Builds Kakueki Lite for the computer it runs on, and puts the files in rust/lite/out under the names people download: node rust/lite/tools/pack.mjs
// Run "npm ci" in rust/ first. On Linux it makes the .deb. The other packages are made elsewhere.
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const lite = fileURLToPath(new URL('..', import.meta.url)), rust = join(lite, '..'), out = join(lite, 'out'), made = join(process.env.CARGO_TARGET_DIR || join(rust, 'target'), 'release'), run = (what, args, cwd = lite) => execFileSync(what, args, { cwd, stdio: 'inherit' });
const version = /\[workspace\.package\]\s+version = "(.+?)"/.exec(readFileSync(join(rust, 'Cargo.toml'), 'utf8'))[1], system = { darwin: 'mac', win32: 'windows', linux: 'linux' }[process.platform], chip = system === 'mac' ? { arm64: 'apple-silicon', x64: 'intel' }[process.arch] : process.arch, name = `Kakueki-Lite-${version}-${system}-${chip}`;
const tauri = bundles => run(process.execPath, [join(rust, 'node_modules/@tauri-apps/cli/tauri.js'), 'build', '--ci', ...bundles, '--', '--locked']), only = (dir, end) => { const f = readdirSync(dir).filter(f => f.startsWith('Kakueki Lite') && f.endsWith(end)); if (f.length !== 1) throw new Error(`Expected one ${end} in ${dir}, found ${f.length}.`); return join(dir, f[0]); };
rmSync(out, { recursive: true, force: true }); mkdirSync(out); rmSync(join(made, 'bundle'), { recursive: true, force: true });
if (system === 'mac') {
  tauri(['--bundles', 'app,dmg']); copyFileSync(only(join(made, 'bundle/dmg'), '.dmg'), join(out, name + '.dmg'));
  // The portable copy is the same app with a mark inside, which tells it to keep its settings beside itself. The mark breaks the seal, so it's signed again, without a name as before.
  const tmp = mkdtempSync(join(tmpdir(), 'kakueki-lite-')), app = join(tmp, 'Kakueki Lite.app'); cpSync(join(made, 'bundle/macos/Kakueki Lite.app'), app, { recursive: true, verbatimSymlinks: true }); writeFileSync(join(app, 'Contents/Resources/portable'), '');
  run('codesign', ['--force', '--options', 'runtime', '--entitlements', join(lite, 'Entitlements.plist'), '--sign', '-', app]); run('codesign', ['--verify', '--strict', app]); run('ditto', ['-c', '-k', '--keepParent', app, join(out, name + '-portable.zip')]); rmSync(tmp, { recursive: true });
} else if (system === 'windows') {
  tauri(['--bundles', 'nsis']); copyFileSync(only(join(made, 'bundle/nsis'), '-setup.exe'), join(out, name + '-setup.exe'));
  run('cargo', ['build', '--release', '--locked', '-p', 'kakueki-lite', '--features', 'portable,tauri/custom-protocol'], rust); copyFileSync(join(made, 'kakueki-lite.exe'), join(out, name + '-portable.exe'));
} else { tauri(['--bundles', 'deb']); copyFileSync(only(join(made, 'bundle/deb'), '.deb'), join(out, name + '.deb')); }
for (const f of readdirSync(out)) console.log(`${(statSync(join(out, f)).size / 1e6).toFixed(1)} MB  ${f}`);
