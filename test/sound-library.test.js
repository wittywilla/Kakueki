import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'; import { section } from '../scripts/sound-credits.js';
const root = new URL('..', import.meta.url), text = f => readFileSync(new URL(f, root), 'utf8'), lib = new URL('client/sounds/library/', root), heard = {}; document.addEventListener = (k, f) => ((heard[k] ||= []).push(f));
const { SOUNDS } = await import('../client/sound-list.js'), { LICENSES } = await import('../client/sound-credits.js'), { GROUPS, CUTS, VARY, QUIET } = await import('../scripts/sound-cuts.js'), { KIT } = await import('../scripts/sound-kit.js'), names = SOUNDS.map(s => s.name);
test('every sound has a file, and every file has an entry with an author and a license that is allowed', () => {
  assert.deepEqual(names.map(n => n + '.mp3').sort(), readdirSync(lib).sort()); assert.equal(new Set(names).size, names.length);
  for (const s of SOUNDS) { assert.match(s.name, /^[a-z]+(-[a-z]+)*$/); if (!s.from) { assert.ok(KIT[s.name], s.name + ' has no source, and we did not make it'); continue; } assert.ok(Object.hasOwn(LICENSES, s.license), `${s.name}: ${s.license} is not allowed`); assert.match(s.from, /^https:\/\/\S+$/, s.name); assert.ok(s.by && s.title && /^\d{4}-\d\d-\d\d$/.test(s.checked), s.name + ' is missing who made it, its title or when it was checked'); assert.ok(!/https?:|description/i.test(s.by + s.title) && s.by.length < 60, `${s.name}: "${s.by}" is not a name`); assert.ok(!/non-?commercial|no-?deriv|sampling|-nc|-nd/i.test(s.license), s.name); }
});
test('the credits list every sound, and are up to date', () => { assert.ok(text('CREDITS.md').includes(section()), 'run: node scripts/sound-credits.js'); for (const n of names) assert.ok(section().includes('`' + n + '`'), n); });
test('every sound is kept for offline use, and the whole set stays small', () => {
  const sw = text('client/sw.js'); for (const n of names) assert.ok(sw.includes(`'/sounds/library/${n}.mp3'`), n + ' is missing from sw.js'); for (const m of sw.matchAll(/'\/sounds\/library\/([\w-]+)\.mp3'/g)) assert.ok(names.includes(m[1]), m[1] + ' is in sw.js but not in the list');
  const size = names.map(n => statSync(new URL(n + '.mp3', lib)).size); assert.ok(size.reduce((a, b) => a + b) < 2.5e6); SOUNDS.forEach((s, i) => { if (s.group !== 'Background') assert.ok(s.secs <= 5 && size[i] < 60000, s.name); });
});
test('the plan, the list and the recipes agree', () => { assert.deepEqual(Object.values(GROUPS).join(' ').split(' '), names); for (const n of [...Object.keys(CUTS), ...Object.keys(KIT), ...VARY, ...Object.keys(QUIET)]) assert.ok(names.includes(n), n); });
test('everything the app plays by name exists', async () => {
  const { FX, BEDS } = await import('../client/sound.js'); for (const f of readdirSync(new URL('client/', root)).filter(f => f.endsWith('.js') && f !== 'sound.js')) { const js = text('client/' + f); for (const [, n] of js.matchAll(/\b(?:sfx|cue)\('([\w-]+)'/g)) assert.ok(FX[n] || names.includes(n), `${f}: ${n}`); for (const [, n] of js.matchAll(/\bambience\('([\w-]+)'/g)) assert.ok(BEDS[n] || SOUNDS.some(s => s.name === n && s.group === 'Background'), `${f}: ${n}`); }
});
test('nothing else makes sound its own way, so everything passes the ceiling', () => {
  // core.js and speak.js play and record voices, and an anime can have a theme song. hold.js only pauses what's already playing, and lets it go on. maker-voice.js plays an owner's own recordings of their lesson.
  const MAY = new Set(['sound.js', 'core.js', 'speak.js', 'anime.js', 'hold.js', 'maker-voice.js']); for (const f of readdirSync(new URL('client/', root), { recursive: true }).map(String).filter(f => f.endsWith('.js') && !MAY.has(f))) assert.ok(!/AudioContext|new Audio\b|createElement\('audio'/.test(text('client/' + f)), f + ' plays sound without sound.js');
});
test('an unknown name, and anything before the first touch, is silent', async () => {
  let made = 0, asked = 0; const C = globalThis.AudioContext, F = globalThis.fetch; globalThis.AudioContext = class { constructor() { made++; throw Error('a sound was started'); } }; globalThis.fetch = async () => { asked++; throw Error('off'); };
  const { sfx, cue, ambience } = await import('../client/sound.js?silent'); for (const n of ['no-such-sound', 'toString', '__proto__', '', undefined, 'right', 'tap', 'rain']) sfx(n); ambience('rain'); ambience('nowhere'); assert.equal(made + asked, 0); assert.equal(cue('no-such-sound'), 0); globalThis.AudioContext = C; globalThis.fetch = F;
});
