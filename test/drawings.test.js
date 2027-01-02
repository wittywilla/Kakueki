// Every drawing is put together from strings, so a slip such as "-1--8" only shows up as an error in a browser's console. This reads them the way a browser would.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
globalThis.matchMedia ??= () => ({ matches: true, addEventListener() {} }); globalThis.ResizeObserver ??= class { observe() {} }; globalThis.location ??= { hash: '' };
const { content, S } = await import('./lesson-kit.js'), El = Object.getPrototypeOf(document.createElement('i')), put = [];
// Whatever is given to innerHTML is kept, so drawings that are only made inside a screen are read as well.
Object.defineProperty(El, 'innerHTML', { set(v) { this.html = v; put.push(v); }, get() { return this.html || ''; } });
const plain = document.createElement; document.createElement = t => { const e = plain(t); e.style.setProperty = () => {}; return e; };
Object.assign(El, { querySelector() { return { innerHTML: this.html.replace(/^<svg[^>]*>|<\/svg>$/g, '') }; }, querySelectorAll() { return []; }, removeEventListener() {}, classList: { toggle() {}, add() {}, remove() {} } }); document.body ??= document.createElement('body'); document.querySelectorAll ??= () => [];

const NUM = /[\s,]*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)/iy, FLAG = /[\s,]*([01])/y, TAKES = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
// What's wrong with a path, or null. The same grammar a browser uses: a letter, then whole sets of numbers for it.
export function badPath(d) {
  let i = 0, first = true; const eat = re => { re.lastIndex = i; const m = re.exec(d); if (m) i = re.lastIndex; return m; }, at = why => `${why} at "${d.slice(Math.max(0, i - 12), i + 12)}"`;
  for (;;) {
    while (/[\s,]/.test(d[i] || '')) i++; if (i >= d.length) return null;
    const c = d[i], n = TAKES[c.toUpperCase()]; if (n === undefined) return at(`"${c}" isn't a command`); if (first && !/m/i.test(c)) return at('has to start with M'); first = false; i++;
    for (let sets = 0; n; sets++) { const from = i; for (let k = 0; k < n; k++) if (!eat(n === 7 && (k === 3 || k === 4) ? FLAG : NUM)) { if (sets && !k) { i = from; break; } return at(`${c} needs ${n} numbers`); } if (i === from) break; }
  }
}
const COUNTS = { translate: [1, 2], scale: [1, 2], rotate: [1, 3], skewX: [1], skewY: [1], matrix: [6] }, number = v => /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?(%|px)?$/i.test(v);
export function faults(svg) {
  const out = [], open = [];
  for (const [, shut, tag, rest, self] of svg.replace(/<!--[a-z]+-->/g, '').matchAll(/<(\/?)([\w:-]+)((?:\s+[\w:-]+="[^"]*"|\s+)*)\s*(\/?)>|<[^>]*>/g)) {
    if (!tag) { out.push('a tag that can\'t be read'); continue; } if (shut) { if (open.pop() !== tag) out.push(`</${tag}> closes something else`); continue; } if (!self) open.push(tag); const seen = new Set();
    for (const [, k, v] of rest.matchAll(/([\w:-]+)="([^"]*)"/g)) {
      if (seen.has(k)) out.push(`<${tag}> has ${k} twice`); seen.add(k); if (/NaN|undefined|null|Infinity|\[object/.test(v)) out.push(`<${tag}> ${k}="${v.slice(0, 60)}"`);
      const no = k === 'd' ? badPath(v) : /^(x|y|x1|x2|y1|y2|cx|cy|r|rx|ry|width|height|stroke-width|opacity|font-size)$/.test(k) ? !number(v) || (/^(r|rx|ry|width|height|stroke-width)$/.test(k) && v[0] === '-') : k === 'points' ? !/^\s*(-?[\d.]+[\s,]+-?[\d.]+\s*,?\s*)+$/.test(v) : k === 'viewBox' ? v.trim().split(/[\s,]+/).filter(number).length !== 4 : k === 'transform' ? !/^(\s*\w+\([^)]*\)\s*)*$/.test(v) || [...v.matchAll(/(\w+)\(([^)]*)\)/g)].some(([, f, a]) => { const n = a.trim().split(/[\s,]+/); return !COUNTS[f]?.includes(n.length) || !n.every(number); }) : false;
      if (no) out.push(`<${tag}> ${k}: ${typeof no === 'string' ? no : v.slice(0, 60)}`);
    }
  }
  if (open.length) out.push(`<${open.at(-1)}> is never closed`); return out;
}
const all = new Map(), add = (where, ...svgs) => { for (const s of svgs) for (const f of faults(String(s))) all.set(`${where}: ${f}`, 1); }, clean = () => { const found = [...all.keys()].slice(0, 20); all.clear(); assert.deepEqual(found, []); };

test('a broken path is noticed', () => {
  for (const d of ['M0 0q-5-1-1--8 3', 'M0 0q1 2 3', 'L1 1', 'M0 0L5', 'M0 0X', 'M0 0a4 4 0 2 1 3 3', 'MNaN 0']) assert.ok(badPath(d), d);
  for (const d of ['', 'M0 0', 'M-6 0l4 5l8-10', 'M0 0 1 1 2 2z', 'M8-.5.5 3a4 4 0 014 4z', 'M1e1,2H3V4', 'm0 0c1 2 3 4 5 6 1 2 3 4 5 6']) assert.equal(badPath(d), null, d);
  assert.ok(faults('<g><path d="M0 0"/>').length); assert.ok(faults('<circle r="-1"/>').length); assert.ok(faults('<g transform="translate(1 x)"/>').length);
});
test('the manga: every panel, and every prop and background', async () => {
  const { MANGA } = await import('../client/manga-data.js'), { draw } = await import('../client/manga-art.js'), { PROPS, BGS } = await import('../client/manga-props.js');
  for (const m of MANGA) [...m.panels, ...(m.pick?.options || []).flatMap(o => o.panels || [])].forEach((x, i) => add(`${m.id} ${i + 1}`, draw(x), draw(x, true)));
  for (const [k, v] of Object.entries(PROPS)) add('prop ' + k, v); for (const k of Object.keys(BGS)) for (const cam of ['wide', 'mid']) add('background ' + k, draw({ bg: k, cam, who: [] })); clean();
});
test('the quests: every scene in every state, the goods, the staff and the stamps', async () => {
  const art = await import('../client/art.js'), { GOODS, QUESTS } = await import('../client/quests.js'), { PEOPLE } = await import('../client/people.js'), { stampArt, stampsOf } = await import('../client/stamps.js');
  const npcs = [undefined, 'shiba', 'penguin', 'rabbit', 'bear', 'tanuki', 'redpanda'], base = { weather: 'sun', place: {} }, views = [base, ...['rain', 'evening'].map(weather => ({ ...base, weather })), ...npcs.map(npc => ({ ...base, npc })), ...art.STAFF_KINDS.map(staff => ({ ...base, staff })), ...Object.keys(art.KINDS).map(kind => ({ ...base, kind, dest: '東京', stop: '上野' })), ...['rabbit', 'tanuki'].map(who => ({ ...base, who })), { ...base, meal: true, hat: '#D9483B' }];
  for (const name of Object.keys(art.FRAMES)) for (const v of views) add(`scene ${name} ${JSON.stringify(v)}`, art.frame(name, v));
  for (const k of Object.keys(GOODS)) add('goods ' + k, art.icon(k)); for (const k of npcs.slice(1)) add(k, art.animal(k, 0, 0, 1, 'x', '#000')); for (const l of [true, false]) add('streets', art.streets(l)); for (const k of ['kasa', 'kaban', 'saifu', 'keitai', 'boushi']) add(k, art.thing(k, '#D9483B'));
  for (const q of [...QUESTS.map(q => q.id), 'read']) for (const k of Object.keys(stampsOf(q))) add(`stamp ${q} ${k}`, stampArt(q, k), stampArt(q, k, false)); assert.ok(PEOPLE.length); clean();
});
test('Mike in every mood and hat, the trains, the view along the line, the travel card and the sides', async () => {
  const { mike } = await import('../client/mascot.js'), { SHOP } = await import('../client/shop.js'), train = await import('../client/train.js'), { diorama, friendArt, rideBar, catTrain } = await import('../client/diorama.js'), card = await import('../client/card.js'); await import('../client/sides.js'); S.data = { wallet: { taps: [], points: 0, owned: [] }, reviews: [] }; S.user = { name: 'Aoi' };
  const from = put.length, moods = [...readFileSync(new URL('../client/mascot.js', import.meta.url), 'utf8').match(/const LABEL = \{([\s\S]*?)\n\};/)[1].matchAll(/(\w+): '/g)].map(m => m[1]), hats = SHOP.filter(x => x.type === 'hat').map(x => x.id); assert.ok(moods.length > 10 && hats.length > 4);
  for (const m of moods) for (const h of hats) mike(m, 100, h); for (const n of [0, 1, 3, 9]) { add('train', train.train(n, 1), train.train(n, 2)); catTrain(n); train.ride(n); } for (const dark of [true, false]) for (const sign of [true, false]) for (const stripe of ['', '#1E6FC4']) add('coloured train', train.colourTrain('#FFFFFF', { dark, sign, stripe, riders: ['bear', '', 'rabbit'] }));
  for (const l of ['KANA', 'N5', 'N4', 'N3', 'N2', 'N1', 'EK', 'TK']) diorama(l); for (const f of train.FRIENDS) friendArt(f); rideBar(8, 'N5', true).set(4); for (const d of SHOP.filter(x => x.type === 'design')) card.icCard(d.id, 'cap');
  assert.ok(put.length - from > 60); put.forEach((s, i) => add('screen drawing ' + i, s)); clean();
});
test('drawings kept as files or written straight into the code', () => {
  const at = new URL('../client/', import.meta.url), dirs = ['', 'icons/']; for (const d of dirs) for (const f of readdirSync(new URL(d, at)).filter(f => /\.(js|svg|html)$/.test(f))) { const s = readFileSync(new URL(d + f, at), 'utf8'); if (f.endsWith('.svg')) add(f, s.replace(/<\?.*?\?>|<!--[\s\S]*?-->/g, '')); for (const [, v] of s.matchAll(/[\s']d(?:="|: '|', ')([Mm][^"'`$]*)["']/g)) { const no = badPath(v); if (no) all.set(`${f}: ${no}`, 1); } } assert.ok(content); clean();
});
test('faults that were once in the pictures stay out of them', async () => {
  const art = await import('../client/art.js'), { train } = await import('../client/train.js'), { MANGA } = await import('../client/manga-data.js'), { draw } = await import('../client/manga-art.js'), { diorama } = await import('../client/diorama.js');
  // Two drawings on one page may only share an id when what it names is the same, or one takes the other's colours.
  const ids = new Map(); for (const name of Object.keys(art.FRAMES)) for (const weather of ['sun', 'rain', 'evening']) for (const [whole, id] of art.frame(name, { weather, place: {} }).matchAll(/<linearGradient id="([^"]+)".*?<\/linearGradient>/g)) { assert.equal(ids.get(id) ?? whole, whole, id); ids.set(id, whole); }
  // The train's open doors slide behind the wall, and never show in the windows beside them.
  const cars = train(3, 1), leaf = cars.indexOf('class="leaf'), group = cars.lastIndexOf('<g clip-path=', leaf); assert.ok(leaf > 0 && group > 0 && !cars.slice(group, leaf).includes('</g>'));
  // A roof made only of lines lets the town behind show through, so there's paper under it.
const town = MANGA.find(m => m.id === 'm-l-yuki').panels.map(x => draw(x)).join(''), roof = [...town.matchAll(/<path d="M-84-20[^"]*" fill="([^"]*)"/g)].map(m => m[1]); assert.ok(roof.length); roof.forEach((fill, i) => assert.equal(fill, i % 2 ? 'url(#dense)' : '#FFFEFA'));
  // The clouds are as wide as the widest screens, so they're never blown up and cut off.
  put.length = 0; diorama('N5'); const [, w, tall] = put.join('').match(/dio-clouds" viewBox="0 0 (\d+) (\d+)"/); assert.ok(w / tall > 5120 / 110);
  // And none of them reaches the sun or moon and its glow (23 each way), at either end of the drift.
  const css = readFileSync(new URL('../client/diorama.css', import.meta.url), 'utf8'), sun = w * (1 - css.match(/dio-clouds\{[^}]*translateX\(([\d.]+)%/)[1] / 100), sway = +css.match(/dio-drift\{from\{transform:translateX\(-(\d+)px/)[1];
  const clouds = [...put.join('').match(/dio-drift.*?<\/g>/s)[0].matchAll(/translate\((\d+) \d+\) scale\((\.\d+)\)/g)]; assert.ok(clouds.length > 20); for (const [, x, k] of clouds) assert.ok(Math.abs(x - sun) > 98 * k + 23 + sway, `the cloud at ${x}`);
  // A red cross may only be used by the Red Cross, in Japan as elsewhere.
  assert.ok(!/<rect x="145" y="82"[^>]*fill="#D9483B"/.test(art.frame('clinic-room', { weather: 'sun', place: {} })));
  // Mike's picture is copied into the views beside super-wide screens, and keeps the round line ends, or the tail is cut off square.
  assert.match(readFileSync(new URL('../client/sides.js', import.meta.url), 'utf8'), /stroke-linecap="round" stroke-linejoin="round"[^>]*>\$\{mike\('wave'/);
  // The station's sign starts at the very top of the picture, with no strip of sky above it.
  for (const name of ['station-gate', 'station-exit']) assert.match(art.frame(name, { weather: 'sun', place: {} }), /viewBox="0 40 400 /);
  // Chopsticks are never stood up in rice: that's only done at a funeral.
  const { stampArt } = await import('../client/stamps.js'); assert.ok(!stampArt('a-manners', 'chopsticks').includes('M-9 12L5-14'));
});
test('friends have two arms or none, joined at the shoulder, and staff never grow a third', async () => {
  const { animal, frame, kinds } = await import('../client/art.js'), { ARMS } = await import('../client/arms.js'), count = (s, what) => s.split(what).length - 1;
  for (const kind of Object.keys(kinds)) {
    assert.ok(!animal(kind, 0, 0).includes('a-arm'), 'scenes drawn without arms stay as they were');
    for (const pose of [...Object.keys(ARMS), 'down wave', '40,8', '-20,30 hold']) { const s = animal(kind, 0, 0, 1, '', '', '', pose); assert.equal(count(s, 'class="a-arm l"'), 1, pose); assert.equal(count(s, 'class="a-arm r"'), 1, pose); assert.doesNotMatch(s, /NaN|undefined/, pose); }
    assert.equal(count(animal(kind, 0, 0, 1, '', kinds[kind]), 'class="a-tail"'), ['tanuki', 'redpanda'].includes(kind) ? 1 : 0, `${kind}'s tail`);
  }
  const arms = staff => count(frame('station-platform', { staff, weather: 'sun' }), 'class="a-arm '); assert.deepEqual(['penda', 'ponkotsu', 'maimai', 'tanuki'].map(arms), [1, 2, 0, 2]); // Penda's other wing holds the mug, and Maimai is a snail
});

test('weather, mountains and windows look right wherever they are', async () => {
  const { FRAMES } = await import('../client/art.js'), { diorama, friendArt } = await import('../client/diorama.js');
  const rain = Object.keys(FRAMES).map(n => { try { return String(FRAMES[n]({ w: 'rain', weather: 'rain', dest: '東京', stop: '上野', kind: 'express', hat: 'red' })); } catch { return ''; } }).filter(x => x.includes('sk-rain'));
  assert.ok(rain.length, 'a scene in the rain'); for (const x of rain) assert.doesNotMatch(x.split('class="drift">')[1].split('</g></g>')[0], /fill="#fff"/i, 'no white clouds in the rain');
  const far = diorama('KANA', '', 5).innerHTML.split('<svg class="dio-far"')[1].split('<g id=')[0]; assert.match(far, /<path|<g/, 'the big mountain comes before the part that repeats');
  assert.match(friendArt('bear', 64, true).innerHTML, /a-arms/, 'whoever waits at a stop has arms');
  for (const [, w] of readFileSync('client/scenes.css', 'utf8').matchAll(/\.cat \.mike\{width:([^;}]+)/g)) assert.match(w, /max\(92px,39\*.*!important/, 'Mike keeps up with the size of the scene');
  assert.match(readFileSync('client/diorama.css', 'utf8'), /\.band\{--glass:/, 'the little train in a lesson has glass in its windows');
});
