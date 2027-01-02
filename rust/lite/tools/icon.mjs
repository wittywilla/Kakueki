// Draws Lite's icons from the app's own picture, with a yellow sky in place of the blue one, like the phone apps. Run it on a Mac after client/icon.svg changes: node rust/lite/tools/icon.mjs
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const at = p => fileURLToPath(new URL(p, import.meta.url)), tmp = mkdtempSync(join(tmpdir(), 'kakueki-icon-')), to = at('../icons'), SKY = '<rect width="512" height="512" fill="#8FD3F0"/>';
const svg = readFileSync(at('../../../client/icon.svg'), 'utf8'), body = /<svg[^>]*>([^]*)<\/svg>/.exec(svg)?.[1]; if (!body?.includes(SKY)) throw new Error('icon.svg has changed: its background is no longer where this script looks for it.');
// A Mac icon leaves a margin around itself. The others go to the edge. Both have round corners.
const draw = (name, edge, round) => {
  const all = 512 + edge * 2, f = join(tmp, name + '.svg'); writeFileSync(f, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-edge} ${-edge} ${all} ${all}" width="${all}" height="${all}"><clipPath id="edge"><rect width="512" height="512" rx="${round}"/></clipPath><g clip-path="url(#edge)">${body.replace(SKY, SKY.replace('#8FD3F0', '#FFE08A'))}</g></svg>`);
  execFileSync('swift', [at('../../../mobile/tools/draw.swift'), f, '1024', join(tmp, name + '.png'), 'clear']); const out = join(tmp, name); execFileSync('npx', ['tauri', 'icon', join(tmp, name + '.png'), '-o', out], { cwd: at('../..'), stdio: 'ignore' }); return out;
};
const wide = draw('wide', 0, 112), mac = draw('mac', 62, 115); for (const f of ['32x32.png', '128x128.png', '128x128@2x.png', 'icon.ico']) copyFileSync(join(wide, f), join(to, f)); copyFileSync(join(mac, 'icon.icns'), join(to, 'icon.icns'));
rmSync(tmp, { recursive: true });
