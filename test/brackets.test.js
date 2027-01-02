import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import './lesson-kit.js'; const { jp } = await import('../client/core.js');
const text = x => typeof x === 'string' ? x : (x.kids || []).flat(9).map(text).join(''), classes = x => String(x.className || x.attrs?.class || '').split(' ');
test('an opening bracket stays on the line of the word after it, tapped or not', () => {
  for (const tap of [undefined, () => {}]) for (const [line, n] of [['友[とも]だち は 「 はい 」 と 言[い]いました=言う 。', 1], ['贈[おく]り物[もの] の 「 タブー 」 に ついて', 1], ['「 『 本[ほん] 』 です 」 と （ 小[ちい]さい 声[こえ] で ） 言[い]う', 3]]) {
    const groups = jp(line, { tap }).kids.flat(9).filter(x => classes(x).includes('phrase')); let seen = 0;
    for (const g of groups) { const parts = g.kids.flat(9); for (const [i, x] of parts.entries()) if (/^[「『（(【]/.test(text(x))) { seen++; assert.ok(classes(x).includes('opens'), `${line}: the bracket isn't marked`); assert.ok(i < parts.length - 1, `${line}: a group ends on a bracket`); } else assert.ok(!classes(x).includes('opens'), `${line}: ${text(x)} is marked`); }
    assert.equal(seen, n, line);
  }
  assert.match(readFileSync(new URL('../client/style.css', import.meta.url), 'utf8'), /\.phrase>\*\{white-space:normal\}\.phrase>\.opens\{white-space:nowrap\}/, 'the rule has to come after the one it overrides');
});
