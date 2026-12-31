import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, readdirSync } from 'node:fs'; import { dirname, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), files = ['README.md', 'CHANGELOG.md', 'CREDITS.md', ...readdirSync(join(root, 'docs')).filter(f => f.endsWith('.md')).map(f => 'docs/' + f)];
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
