// The studio's logos and the end credits: everybody who appears is in the credits, every name can be read, and the same episode always gives the same jobs.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { parseStories } from '../client/story-text.js';
const read = f => readFileSync(new URL('../client/' + f, import.meta.url), 'utf8');
// The two files need a page for drawing, so the parts without one are taken out and run alone.
const src = read('anime-credits.js').replace(/^import .*$/gm, '').replace(/export /g, '');
const { parseTokens } = await import('../client/text.js');
const C = new Function('parseTokens', 'CAST', 'h', 'jp', src + '; return { featured, readings, knownName, JOBS };')(parseTokens, {}, () => null, x => x);
const episodes = readdirSync(new URL('../client/anime/', import.meta.url)).filter(f => f.endsWith('.txt') && f !== 'series.txt').map(f => [f, parseStories(read('anime/' + f)).stories[0]]);
const scenes = m => [...m.scenes, ...(m.always?.scenes || []), ...(m.endings || []).flatMap(e => e.scenes)];
test('everybody who speaks is in the end credits', () => { for (const [f, m] of episodes) { const names = new Set(C.featured(m, scenes(m)).map(p => p.ja)), said = new Set(scenes(m).flatMap(x => x.steps.map(t => t.who)).filter(w => m.cast?.[w])); assert.ok(names.size, f + ' has no credits'); for (const w of said) assert.ok(names.has(w), `${f}: ${w} isn't in the credits`); } });
test('every name in the credits can be read', () => { const no = []; for (const [f, m] of episodes) { const r = C.readings(m, scenes(m)); for (const p of C.featured(m, scenes(m))) if (/[一-龥々]/.test(p.ja) && !r[p.ja] && !C.knownName(p.ja)) no.push(`${f} ${p.ja}`); } assert.deepEqual(no, [], 'add these to READ in client/anime-credits.js'); });
test('jobs and logos have a reading for every kanji', () => { for (const [, ja] of C.JOBS) assert.doesNotMatch(ja.replace(/[一-龥々]+[ぁ-ん]*\[[ぁ-ん]+\]/g, ''), /[一-龥]/, ja); assert.match(read('anime-studio.js'), /スタジオ のりこし/); });
test('every series gets one of the three logos, and each is used', () => { const logoOf = new Function('return ' + read('anime-studio.js').match(/logoOf = (.*);/)[1])(), got = new Set([...read('anime/series.txt').matchAll(/^## (\S+)/gm)].map(x => logoOf(x[1]))); assert.deepEqual([...got].sort(), [1, 2, 3]); });
test('both files are kept for offline use', () => { for (const f of ['/anime-studio.js', '/anime-credits.js']) assert.ok(read('sw.js').includes(`'${f}'`), f); });
