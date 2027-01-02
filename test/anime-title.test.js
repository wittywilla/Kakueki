// The opening title stays above everybody's heads, however many are in the episode, and never breaks inside a word.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const js = readFileSync(new URL('../client/anime.js', import.meta.url), 'utf8'), css = readFileSync(new URL('../client/anime.css', import.meta.url), 'utf8');
test('the cast is small enough to leave the top half to the title', () => { const [, big, small] = js.match(/cast\.length > 6 \? \.(\d+) : \.(\d+), parade/) || []; assert.ok(+small <= 52 && +big <= 46, 'the tallest ears reach 41% at .52'); assert.match(js, /h\('h1', \{ lang: 'ja', style: `--f:/); });
test('titles break between words only', () => assert.match(css, /\.tvcard :is\(h1,h2,p\) \.jp\{word-break:keep-all/));
