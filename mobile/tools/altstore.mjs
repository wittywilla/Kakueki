// Writes altstore.json, the list AltStore reads to install and update both apps, from a release's .ipa files. ipa.sh runs it. Needs a Mac, for plutil.
//   node mobile/tools/altstore.mjs <folder with the .ipa files> <release tag> [<the altstore.json that's live now, to keep its older versions>]
// Put altstore.json, icon.png and icon-lite.png at SITE, and the .ipa files in the GitHub release. https://faq.altstore.io/developers/make-a-source explains each field.
import { execFileSync } from 'node:child_process'; import { createHash } from 'node:crypto'; import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { pathToFileURL } from 'node:url';
export const SITE = 'https://kakueki.app/altstore', FILES = 'https://github.com/wittywilla/Kakueki/releases/download';
const ABOUT = {
  'app.kakueki': { name: 'Kakueki', subtitle: 'Learn Japanese, with everything on your device', iconURL: `${SITE}/icon.png`, tintColor: '#2E7FB8',
    localizedDescription: 'Learn Japanese from your first hiragana to N1, with lessons, stories, manga and games. The whole course and its recorded voice are inside, so it works without the internet, an account or a server.\n\nIt\'s a big app. While it installs, keep about 3 GB free.\n\nYour progress stays on your device. Save a copy now and then with Settings > Export my data.' },
  'app.kakueki.client': { name: 'Kakueki Lite', subtitle: 'For people with a Kakueki server', iconURL: `${SITE}/icon-lite.png`, tintColor: '#B8860B',
    localizedDescription: 'A small app that connects to a Kakueki server, which you or someone you know runs. Your progress is kept on the server.\n\nIf you don\'t have a server, get Kakueki instead. It has everything inside.' },
};
// ipas: [{ file, size, sha256, info }], where info is the app's Info.plist.
export function source(ipas, { tag, date, before = null }) {
  const apps = ipas.map(({ file, size, sha256, info }) => {
    const id = info.CFBundleIdentifier, about = ABOUT[id], old = before?.apps.find(a => a.bundleIdentifier === id)?.versions ?? []; if (!about) throw new Error(`${file} is ${id}, which isn't one of the two apps.`);
    const v = { version: info.CFBundleShortVersionString, buildVersion: info.CFBundleVersion, date, downloadURL: `${FILES}/${tag}/${file}`, size, minOSVersion: info.MinimumOSVersion, ...(sha256 && { sha256 }) };
    // AltStore tells updates apart by these two numbers alone.
    const same = old.find(o => o.version === v.version && o.buildVersion === v.buildVersion); if (same && same.downloadURL !== v.downloadURL) throw new Error(`${about.name} ${v.version} (${v.buildVersion}) is already out. Raise CURRENT_PROJECT_VERSION in the Xcode project, or nobody will be offered this one.`);
    // AltStore won't install an app that asks for anything this leaves out.
    const privacy = Object.fromEntries(Object.entries(info).filter(([k]) => k.includes('UsageDescription')).sort());
    return { ...about, bundleIdentifier: id, developerName: 'Kakueki', category: 'other', versions: [v, ...old.filter(o => o !== same)], appPermissions: { entitlements: [], privacy } };
  }).sort((a, b) => a.bundleIdentifier.length - b.bundleIdentifier.length);
  if (new Set(apps.map(a => a.bundleIdentifier)).size !== 2) throw new Error('There should be one file for Kakueki and one for Kakueki Lite.');
  return { name: 'Kakueki', subtitle: 'Learn Japanese', description: 'Kakueki and Kakueki Lite, free and open source.', iconURL: `${SITE}/icon.png`, website: 'https://kakueki.app', tintColor: '#2E7FB8', featuredApps: apps.map(a => a.bundleIdentifier), apps, news: [] };
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [dir, tag, live] = process.argv.slice(2), BIG = 100e6; if (!tag) throw new Error('Say which folder has the .ipa files, then the release\'s tag.');
  const ipas = readdirSync(dir).filter(f => f.endsWith('.ipa')).map(file => {
    const path = join(dir, file), size = statSync(path).size, plist = execFileSync('unzip', ['-p', path, 'Payload/*.app/Info.plist']);
    // AltStore reads the whole file into memory to check its sum, which could stop it on a small phone. So only Lite has one.
    return { file, size, info: JSON.parse(execFileSync('plutil', ['-convert', 'json', '-o', '-', '-'], { input: plist })), sha256: size < BIG && createHash('sha256').update(readFileSync(path)).digest('hex') };
  });
  writeFileSync(join(dir, 'altstore.json'), JSON.stringify(source(ipas, { tag, date: new Date().toISOString().slice(0, 10), before: live && JSON.parse(readFileSync(live, 'utf8')) }), null, 2) + '\n');
}
