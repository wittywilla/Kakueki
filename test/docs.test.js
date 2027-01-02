import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, readdirSync } from 'node:fs'; import { dirname, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), files = ['README.md', 'CHANGELOG.md', 'CREDITS.md', 'LICENSE-VOICES.md', ...readdirSync(join(root, 'docs')).filter(f => f.endsWith('.md')).map(f => 'docs/' + f)];
const slug = t => t.replace(/<[^>]+>/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-'), bare = s => s.replace(/```[\s\S]*?```/g, '');
test('every link and picture in the documentation leads somewhere', () => {
  const bad = [];
  for (const f of files) {
    const text = bare(readFileSync(join(root, f), 'utf8')), links = [...text.matchAll(/\]\(([^)\s]+)\)/g), ...text.matchAll(/(?:src|srcset|href)="([^"]+)"/g)].map(m => m[1]);
    for (const l of links) { if (/^(https?|mailto):/.test(l)) continue; const [p, hash] = l.split('#'), to = p ? resolve(root, dirname(f), decodeURI(p)) : join(root, f); if (!existsSync(to)) bad.push(`${f}: ${l}`); else if (hash && !bare(readFileSync(to, 'utf8')).split('\n').filter(x => /^#+ /.test(x)).map(x => slug(x.replace(/^#+ /, ''))).includes(hash)) bad.push(`${f}: no heading for ${l}`); }
    for (const m of text.matchAll(/<img [^>]*>/g)) if (!/ alt="/.test(m[0])) bad.push(`${f}: a picture without a description`);
  }
  assert.deepEqual(bad, []);
});

test('every recording in the app is credited, served as sound, and kept for offline use', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), root = new URL('..', import.meta.url), text = f => readFileSync(new URL(f, root), 'utf8'), sw = text('client/sw.js'), js = text('client/sound.js');
  const files = readdirSync(new URL('client/sounds', root)).filter(f => f.endsWith('.mp3')); // test/sound-library.test.js looks after the rest
  assert.ok(files.length && text('CREDITS.md').includes('client/sounds/') && text('server/index.js').includes("'.mp3': 'audio/mpeg'"));
  for (const f of files) { assert.ok(sw.includes(`'/sounds/${f}'`), f + ' is missing from sw.js'); assert.ok(js.includes(`'${f.replace('.mp3', '')}'`), f + ' is never played'); }
});

test('every script and style the app loads is kept for offline use', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), root = new URL('../client/', import.meta.url), sw = readFileSync(new URL('sw.js', root), 'utf8');
  for (const f of readdirSync(root)) if (/\.(js|css)$/.test(f) && f !== 'sw.js') assert.ok(sw.includes(`'/${f}'`), f + ' is missing from sw.js');
});
