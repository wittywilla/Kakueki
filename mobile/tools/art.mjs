// Draws Mike and the icon layers for the apps from the web app's own pictures, so there's one source for both. Run "npm run art" in mobile/ on a Mac after changing them.
import { execFileSync } from 'node:child_process'; import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('..', import.meta.url)), client = join(here, '../client'), tmp = mkdtempSync(join(tmpdir(), 'kakueki-art-'));
// mascot.js only needs somewhere to put its markup.
globalThis.Audio = class {}; globalThis.addEventListener = () => {}; globalThis.document = { createElement: () => ({ style: {}, setAttribute() {} }), documentElement: { dataset: {} } };
const { mike } = await import('../../client/mascot.js'), halo = `<style>${readFileSync(join(client, 'mascot.css'), 'utf8').split('\n').find(l => l.startsWith('.m-halo'))}</style>`; // the white sticker edge
for (const mood of ['wave', 'think']) writeFileSync(join(here, `shared/mike-${mood}.svg`), mike(mood, 200, 'cap').innerHTML.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(' aria-hidden="true"', '').replace('viewBox="0 0 200 200"', 'viewBox="-12 0 224 200"').replace('>\n', '>' + halo + '\n') + '\n');

const icon = readFileSync(join(client, 'icon.svg'), 'utf8'), sky = '<rect width="512" height="512" fill="#8FD3F0"/>';
if (!icon.includes(sky)) throw new Error('icon.svg has changed: its background is no longer where this script looks for it.');
const draw = (name, svg, size, to, opaque = false) => { const f = join(tmp, name + '.svg'); writeFileSync(f, svg); mkdirSync(join(to, '..'), { recursive: true }); execFileSync('swift', [join(here, 'tools/draw.swift'), f, String(size), to, opaque ? 'opaque' : 'clear'], { stdio: 'inherit' }); };
draw('ios', icon, 1024, join(here, 'ios/Kakueki/Assets.xcassets/AppIcon.appiconset/icon.png'), true);
// Android cuts its own shape out of the middle two thirds, so the cat train is drawn smaller there, on a layer of its own.
const layer = icon.replace(sky, '').replace('viewBox="0 0 512 512"', 'viewBox="-168 -168 848 848"');
draw('android', layer, 432, join(here, 'android/app/src/main/res/drawable-xxxhdpi/ic_train.png'));
// The launch screen is dark, so it uses the small icon, which has a white edge.
for (const [n, s] of [['', 120], ['@2x', 240], ['@3x', 360]]) draw('splash' + n, readFileSync(join(client, 'favicon.svg'), 'utf8'), s, join(here, `ios/Kakueki/Assets.xcassets/Train.imageset/train${n}.png`));
rmSync(tmp, { recursive: true });
