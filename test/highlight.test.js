import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const css = f => readFileSync(new URL('../client/' + f, import.meta.url), 'utf8'), core = css('core.js');
// The lit word sits one layer back so it can't cover the readings next to it. Its line has to hold that layer in, or the word goes behind the panel and can't be seen.
test('a lit word in an anime subtitle stays in front of its panel', () => { assert.match(css('anime.css'), /\.tvline \.phrase>\.now\{[^}]*z-index:-1/); assert.match(css('anime.css'), /\.tvline\{[^}]*isolation:isolate/); assert.match(css('anime.css'), /\.now\.now rt\{color:#1B1B1F/); });
test('everything is read aloud at 1× until someone chooses another speed', () => assert.match(core, /\brate: 1,/));
