// Words on the picture never cover anybody's face. Every episode is played through on paper, at four screen sizes, with the same rules the player uses, so a new episode is checked as well.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
globalThis.document ??= {};
const { headsIn, labelSpot, spot, comingUp, covers, NOTE, SFX, wantNote, wantSfx } = await import('../client/anime-room.js'), { parseStories } = await import('../client/story-text.js'), { plain } = await import('../client/text.js');
const read = f => readFileSync(new URL('../client/' + f, import.meta.url), 'utf8'), dir = new URL('../client/anime/', import.meta.url), files = readdirSync(dir).filter(f => f.endsWith('.txt') && f !== 'series.txt');
// How wide the screen of the television is on a window of 320, 390, 900 and 2400 pixels, and how large the letters are there: see .tvosd, .tvsfx and .tvnote in anime.css.
const TV = [300, 366, 720, 980], between = (a, v, b) => Math.min(b, Math.max(a, v)), ems = s => [...s].reduce((n, c) => n + (/[\x20-\x7e]/.test(c) ? .6 : 1), 0);
const scenesOf = m => [...(m.before?.scenes || []).map(x => ({ ...x, label: '前回のあらすじ' })), ...m.scenes, ...(m.endings || []).flatMap(e => e.scenes), ...(m.always?.scenes || []), ...(m.next?.scenes || []).map(x => ({ ...x, label: '次回予告' }))];
const clear = (b, heads, at) => assert.ok(!heads.some(h => covers(b, h)), at);
for (const tv of TV) test(`no clock, label, sound word or note is on a face, on a television ${tv} pixels wide`, () => {
  const u = 340 / (tv * .774), px = k => tv / 100 * k; let labels = 0, hidden = 0, alone = 0, notes = 0;
  for (const f of files) { const { stories: [m] } = parseStories(read('anime/' + f)); let clock = '';
    for (const [s, x] of scenesOf(m).entries()) { const heads = headsIn(x); let words = x.label || clock, now; assert.equal(heads.length, x.steps.length + 1);
      const label = i => { if (!words) return; labels++; let at = null; for (const k of [1, .82]) { const em = between(16, px(4.4), 38.4) * u * k; at ||= labelSpot(heads, i, { w: (ems(words) + .9) * em, h: 1.4 * em }, now); } now = at?.at; if (at) clear(at, heads[i], `${f}, scene ${s + 1}: ${words}`); else hidden++; }; label(0);
      for (const [i, t] of x.steps.entries()) {
        if (t.t === 'clock') { words = clock = t.time === 'none' ? '' : t.time; now = undefined; } label(i + 1);
        if (t.t === 'sfx') { const em = between(25.6, px(8), 73.6) * u, b = spot(SFX.map(k => ({ w: (ems(t.text) * 1.1 + .2) * em * k, h: 1.45 * em * k })), comingUp(x, heads, i), wantSfx(t.side)); assert.ok(b, `${f}, scene ${s + 1}: there's no room for the sound word ${t.text}. Zoom the shot out, or move somebody.`); clear(b, heads[i + 1], f); }
        if (t.how === 'write') { notes++; const full = between(16, px(4.6), 36.8), text = plain(t.jp), b = spot(NOTE.filter(([k]) => full * k >= 13).map(([k, w]) => ({ w, h: Math.ceil(ems(text) * full * u * k / (w - 24) * 1.08) * 1.9 * full * u * k + 20 })), heads[i + 1], wantNote); if (b) clear(b, heads[i + 1], f); else alone++; } // with no room, the player shows the note by itself
      } } }
  assert.ok(labels > 1000 && hidden / labels < .06, `the clock is out of sight ${hidden} times of ${labels}`); assert.ok(alone / notes < .35, `${alone} of ${notes} notes have to be shown by themselves`);
});
test('the check would catch a word on a face', () => {
  const close = { cam: 'close', who: [['haru', 170, 'plain', {}]], steps: [{ t: 'fig', name: 'haru', x: 60, by: 'walk', q: {} }, { t: 'camera', move: 'in', to: 'haru', zoom: 1.6 }] }, heads = headsIn(close), [a] = heads[0];
  assert.ok(covers({ left: 150, right: 190, top: 60, bottom: 90 }, a)); assert.ok(heads[1].length > 5, 'the whole way he walks'); assert.ok(heads[1].some(b => b.left < 40) && heads[1].some(b => b.right > 190)); assert.ok(heads[2].length > 5, 'the whole way the camera moves');
  assert.equal(spot([{ w: 320, h: 180 }], heads[0], wantNote), null); assert.ok(spot([{ w: 60, h: 20 }], heads[0], wantNote));
});
test('a clock stays where it is for as long as it can', () => { const head = (l, t) => [{ left: l, right: l + 60, top: t, bottom: t + 60 }], its = { w: 60, h: 24 }; assert.equal(labelSpot([[], [], head(0, 140)], 0, its).at, 'bottomright'); assert.equal(labelSpot([[], head(0, 140)], 0, its, 'bottomleft').at, 'bottomleft'); assert.notEqual(labelSpot([[], head(0, 140)], 1, its, 'bottomleft').at, 'bottomleft'); });
test('the player uses these rules, and the buttons are off the picture', () => {
  const js = read('anime.js'), css = read('anime.css'); for (const k of ['headsIn(stage.scene)', 'aim(t, from, figs)', 'labelSpot(', 'comingUp(live()', 'spot(sizes, heads, wantNote']) assert.ok(js.includes(k), k); assert.match(js, /fill\(sub, skip\)/); assert.doesNotMatch(css, /\.tvskip\{position:absolute/); assert.match(css, /\.reading \.tvfig\{visibility:hidden\}/);
});
test('the player imports every drawing helper it calls', async () => { // one that's missing only shows when an episode reaches it, such as the credits at the end
  const js = read('anime.js'), code = js.replace(/^import .*$/gm, '').replace(/\/\/ .*$/gm, ''), imported = new Set([...js.matchAll(/import \{([^}]*)\}/g)].flatMap(m => m[1].split(',').map(x => x.trim().split(' as ').pop())));
  for (const f of ['manga-art', 'anime-room', 'anime-art', 'anime-sound', 'anime-steps']) for (const name of Object.keys(await import(`../client/${f}.js`))) if (new RegExp(`(?<![.\\w'-])${name}\\(`).test(code) && !new RegExp(`(const|let|function|,) ${name}\\b`).test(code)) assert.ok(imported.has(name), `${name} from ${f}.js`);
});
