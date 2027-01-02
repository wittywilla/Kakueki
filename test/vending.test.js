// Vending machines: the money always adds up, every game can be won at every level, and every fact has a source.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { makeMachine, changeFor, sum, MONEY, TAKES, machineSvg, panelSvg, markSvg, ITEMS, WAYS, boxSvg, coinPic, machineAt } from '../client/vending-machine.js';
import { DRINKS, drinkSvg } from '../client/vending-goods.js';
import { EXACT, ORDERS, STOCK, CANS, fits, holds } from '../client/vending-rounds.js';
import { HELP, TICKETS, LUCKY, ticketsRight } from '../client/vending-talks.js';
import { PAY, MIX, HAVE, TAG, mix, takesIt, whyNot, signsOf, signLine } from '../client/vending-pay.js';
import { BUY, READ, WHICH, KINDS } from '../client/vending-quiz.js';
import { FACTS, sourceKind } from '../client/vending-facts.js';
import { VENDING } from '../client/vending-list.js';
import { signPic, kindPic, KIND_IDS, scenePic, vendingRoom, drinkPic } from '../client/vending-pics.js';
import { stampArt } from '../client/stamps.js';
import { parseTokens, hasKanji, hasJapanese } from '../client/text.js';
const LEVELS = ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1'], client = new URL('../client/', import.meta.url), source = f => readFileSync(new URL(f, client), 'utf8');
const whole = (a, at) => { assert.doesNotMatch(a, /NaN|undefined|\[object/, at); assert.equal((a.match(/<g[ >]/g) || []).length, (a.match(/<\/g>/g) || []).length, at); };
const read = (src, at) => { assert.doesNotMatch(src, /\d円\[(?!えん)|\d日\[(?!にち)/, `${at}: a reading sits over only part of a number`); assert.ok(hasJapanese(src) || /^[\dA-Z]/.test(src), `${at}: no Japanese`); for (const t of parseTokens(src)) { assert.ok(!/[[\]=|]/.test(t.surface), `${at}: stray markup in ${t.surface}`); for (const g of t.segs) if (!g.r) assert.ok(!hasKanji(g.t), `${at}: no reading for ${g.t} in ${src}`); } return src; };
// Finds every pair and every line in the data, checks both languages, and gives back the Japanese.
function walk(x, at, out = []) {
  if (Array.isArray(x)) { if (x.length === 2 && x.every(y => typeof y === 'string') && hasJapanese(x[0])) { out.push(read(x[0], at)); assert.match(x[1], /[A-Za-z]{2}|\d/, `${at}: needs English`); } else x.forEach((y, i) => walk(y, `${at}.${i}`, out)); }
  else if (x && typeof x === 'object') { if ('ja' in x || 'en' in x) { assert.ok(x.en && x.ja, `${at}: one language is missing`); out.push(read(x.ja, at)); } for (const [k, v] of Object.entries(x)) if (!['en', 'ja', 'sign', 'src', 'mark'].includes(k)) walk(v, `${at}.${k}`, out); }
  return out;
}
const rnd = seed => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

test('whatever anyone does at the machine, no money appears or disappears', () => {
  for (let run = 0; run < 400; run++) {
    const r = rnd(run + 1), pick = a => a[r() * a.length | 0], ids = Object.keys(DRINKS), m = makeMachine({ slots: Array.from({ length: 8 }, () => ({ id: pick(ids), hot: r() < .5, state: pick(['', '', '', 'out', 'soon']) })), old: r() < .5, box: pick([undefined, { 10: 0, 50: 0, 100: 0, 500: 0 }, { 10: 2, 50: 0, 100: 1, 500: 0 }]) });
    const card = { balance: pick([0, 90, 500]) }, start = card.balance, held = () => Object.entries(m.box).reduce((a, [v, n]) => a + v * n, 0); let notes = 0, put = 0, took = 0, drinks = 0; const box = held();
    for (let i = 0; i < 40; i++) {
      const before = m.credit, what = pick(['in', 'in', 'press', 'press', 'lever', 'tap', 'change', 'drink']);
      if (what === 'in') { const n = pick(MONEY), ok = m.insert(n, { fresh: r() < .5 }); put += n; if (ok.ok) { assert.ok(TAKES.includes(n)); if (n >= 1000) notes += n; } else assert.equal(m.credit, before); }
      else if (what === 'press') { const s = m.press(r() * 8 | 0); if (s.ok) { assert.ok(m.slots.some(x => x.id === s.id && !x.state)); assert.ok(before >= DRINKS[s.id].price); } }
      else if (what === 'lever') m.lever(); else if (what === 'tap') m.tap(card); else if (what === 'change') took += sum(m.takeChange()); else if (m.takeDrink()) drinks++;
      assert.ok(Object.values(m.box).every(n => n >= 0), 'never gives a coin it hasn\'t got'); assert.ok(m.credit >= 0 && card.balance >= 0); const cash = m.bought;
      // What went in is in the tray, was taken, is still credit, or paid for drinks.
      assert.equal(put, took + sum(m.tray) + m.credit + cash); assert.equal(m.earned - cash, start - card.balance);
    }
    while (m.lever().length); if (!m.credit) assert.equal(put - took - sum(m.tray), m.bought);
  }
});
test('change is always exact, and uses the fewest coins it can', () => {
  for (let n = 0; n <= 1990; n += 10) { const c = changeFor(n, { 10: 9, 50: 9, 100: 9, 500: 9 }); assert.equal(sum(c), n); assert.ok(c.length <= 4 + 1 + 4 + 3); }
  assert.equal(changeFor(30, { 10: 2, 50: 9 }), null); assert.deepEqual(changeFor(60, { 10: 6 }), [10, 10, 10, 10, 10, 10]);
});
test('the machine turns down what a real one would, and gives back the same coins before anything is bought', () => {
  const m = makeMachine({ slots: [{ id: 'mizu' }, { id: 'cola', state: 'out' }, { id: 'black', state: 'soon' }], old: true });
  assert.equal(m.insert(5).why, 'small'); assert.equal(m.insert(5000).why, 'big'); assert.equal(m.insert(1000, { fresh: true }).why, 'fresh'); assert.deepEqual(m.takeChange(), [5, 5000, 1000]);
  assert.equal(m.press(1).why, 'out'); assert.equal(m.press(2).why, 'soon'); m.insert(50); m.insert(50); assert.equal(m.press(0).need, 10); assert.deepEqual(m.lever(), [50, 50]); m.takeChange();
  const c = { balance: 200 }; assert.equal(m.tap(c).why, 'pick'); m.press(0); assert.ok(m.tap(c).ok); assert.equal(c.balance, 90); m.press(0); assert.equal(m.tap(c).need, 20); m.insert(100); m.press(0); assert.equal(m.tap(c).why, 'cash');
});
test('every level of Buy a drink can be done the way the hint says', () => {
  for (const l of LEVELS) { assert.equal(BUY[l].length, 3); for (const x of BUY[l]) {
    const at = `${l}: ${x.goal.en}`, m = makeMachine({ slots: x.slots, pay: x.pay, ...(x.box && { box: x.box }) }), card = { balance: x.card || 0 }, purse = x.purse.map(p => (Array.isArray(p) ? { n: p[1], fresh: true } : { n: p })), hands = []; let spilled = 0; for (const n of x.left || []) m.insert(n); const had = sum(purse.map(p => p.n)) + card.balance + sum(x.left || []);
    for (const [a, v] of x.path) { if (a === 'in' || a === 'new') { const i = purse.findIndex(c => c.n === v && !!c.fresh === (a === 'new')); assert.ok(i >= 0, `${at}: no ${v}`); const [c] = purse.splice(i, 1); assert.equal(m.insert(v, c).ok, a === 'in', at); } else if (a === 'press') { m.press(x.slots.findIndex(s => s.id === v)); if (m.bought && m.tray.length) spilled = 1; } else if (a === 'tap') m.tap(card); else if (a === 'take') { const d = m.takeDrink(); assert.ok(d, at); hands.push(d); } else if (a === 'lever') m.lever(); else for (const n of m.takeChange()) purse.push({ n }); }
    const left = [...hands]; for (const w of x.want) { const i = left.findIndex(id => fits(w, { ...x.slots.find(s => s.id === id), state: '' }, DRINKS[id])); assert.ok(i >= 0, at); left.splice(i, 1); } assert.equal(left.length, 0, at); assert.equal(m.credit + m.tray.length + m.flap.length, 0, at); if (x.exact) assert.equal(spilled, 0, at); assert.ok(FACTS[x.fact], x.fact);
    assert.equal(had, sum(purse.map(p => p.n)) + card.balance + sum(hands.map(id => DRINKS[id].price)), at);
  } }
});
test('exact change: the amount can always be made, without any coin you were asked to keep', () => {
  for (const l of LEVELS) { assert.ok(EXACT[l].length >= 5, l); for (const x of EXACT[l]) { let sums = new Set([0]); for (const c of x.purse.filter(c => c !== x.not)) sums = new Set([...sums, ...[...sums].map(s => s + c)]); assert.ok(sums.has(x.n), `${l} ${x.n}`); } }
});
test('everyone can have what they asked for, and some drinks are wrong', () => { for (const l of LEVELS) for (const o of ORDERS[l].list) { const n = ORDERS[l].slots.filter(s => fits(o.want, s, DRINKS[s.id])).length; assert.ok(n >= 1 && n <= 2, `${l} ${o.say[1]}: ${n}`); } });
test('each stocking puzzle has exactly one answer', () => {
  for (const l of LEVELS) { const x = STOCK[l]; let n = 0; const fixed = x.fixed || {}, go = (w, i) => { const d = x.items[i]; if (!d) { if (x.clues.every(c => holds(c.rule, w, x.hot))) n++; return; } if (fixed[d] !== undefined) return go({ ...w, [d]: fixed[d] }, i + 1); for (let p = 0; p < x.items.length; p++) if (!Object.values(w).includes(p) && !Object.values(fixed).includes(p)) go({ ...w, [d]: p }, i + 1); }; go({}, 0); assert.equal(n, 1, l); assert.equal(x.first.opts.filter(o => o.ok).length, 1); }
});
test('meal tickets: the order can be paid for, and the right tickets are the only ones accepted', () => {
  for (const l of LEVELS) { const x = TICKETS[l], got = x.want.map(w => x.buttons.find(b => (b.as || b.id) === w && !b.state)); assert.ok(got.every(Boolean), l); const cost = sum(got.map(b => b.price)), money = x.money.filter(c => { const n = Array.isArray(c) ? c[1] : c; return n <= 1000 && takesIt(x.pay, n < 1000 ? 'coin' : Array.isArray(c) ? 'fresh' : 'bill'); }).map(c => (Array.isArray(c) ? c[1] : c)); assert.ok(sum(money) >= cost || (x.items || []).some(([kind, yen = Infinity]) => takesIt(x.pay, kind) && yen >= cost), `${l}: no way to pay`); if (x.first === 'money') assert.ok(sum(money) >= cost && !x.pay.ways.length, l); assert.ok(!x.to || ['here', 'out'].includes(x.to)); assert.ok(ticketsRight(x.want, got.map(b => b.id), x.buttons), l); assert.ok(!ticketsRight(x.want, got.slice(1).map(b => b.id), x.buttons)); assert.ok(!ticketsRight(x.want, [...got, x.buttons.find(b => !b.state && !got.includes(b))].map(b => b.id), x.buttons)); }
});
test('every question has one right answer, and every other answer says why', () => {
  const sets = LEVELS.flatMap(l => [...READ[l].map(q => q.opts), ...CANS[l].map(c => c.opts), STOCK[l].first.opts, ...[HELP[l].turns, TICKETS[l].ask, LUCKY[l].turns].flat().filter(u => !u.enter).map(u => u.opts)]);
  for (const s of sets) { assert.equal(s.filter(o => o.ok).length, 1, s[0].t[1]); assert.ok(s.length >= 2); for (const o of s) assert.ok(o.ok || o.note, o.t[1]); assert.equal(new Set(s.map(o => o.t[0])).size, s.length); }
  for (const l of LEVELS) { assert.equal(READ[l].length, 4); assert.equal(WHICH[l].length, 3); assert.match(HELP[l].number, /^\d{4}$/); for (const q of [...READ[l], ...WHICH[l]]) assert.ok(FACTS[q.fact], q.fact); for (const w of WHICH[l]) for (const id of [w.is, ...w.others]) assert.ok(KINDS[id] && KIND_IDS.includes(id), id); }
});
test('the lucky machine is a story: the numbers are fixed, sometimes nothing comes, and points are never used', () => {
  assert.ok(LEVELS.some(l => new Set(LUCKY[l].digits).size > 1)); for (const l of LEVELS) { const x = LUCKY[l]; assert.match(x.digits, /^\d{4}$/); assert.equal(new Set(x.digits).size === 1, !!x.pick, l); for (const id of [x.buy, x.pick?.id].filter(Boolean)) assert.ok(x.slots.some(s => s.id === id), id); }
  for (const f of readdirSync(client).filter(f => /^vending.*\.js$/.test(f))) { assert.doesNotMatch(source(f), /wallet\.|unlock\(|from '\.\/(shop|card)\.js'/, f); if (!['vending.js', 'vending-kit.js', 'vending-games.js'].includes(f)) assert.doesNotMatch(source(f), /Math\.random/, f); }
});
test('every fact has a source, a link and the day it was read', () => {
  for (const [id, x] of Object.entries(FACTS)) { assert.match(x.on, /^20\d\d-\d\d-\d\d$/, id); assert.ok(new Date(x.on) <= new Date(), id); assert.ok(x.src[0], id); assert.match(x.src[1], /^https?:\/\/[^\s]+$/, id); assert.ok(x.en, id); read(x.ja, id); if (x.full) read(x.full, id); }
  const page = source('vending.js'); for (const id of Object.keys(FACTS)) assert.match(page, new RegExp(`\\b${id}\\b`), `${id} isn't on the facts page`);
});
test('the drawings are whole, and there is a different stamp for every level', () => {
  for (const id of Object.keys(DRINKS)) for (const o of [{}, { blank: true }, { hot: true }]) whole(drinkSvg(id, o), id); for (const n of MONEY) whole(coinPic(n), n); whole(boxSvg(), 'box');
  for (const l of LEVELS) { for (const x of BUY[l]) { const m = makeMachine({ slots: x.slots, lucky: true }); m.tray.push(...MONEY.slice(0, 7)); m.flap.push('mizu'); whole(machineSvg(m, { night: true }), l); } for (const q of READ[l]) whole(signPic(q.sign), q.sign[1][0]); }
  for (const id of KIND_IDS) whole(kindPic(id), id); for (const o of [{}, { night: true }, { cold: true, lucky: true }]) whole(scenePic(o), 'scene'); whole(vendingRoom({ weather: 'rain' }), 'room'); whole(machineAt(100, 200, .3), 'at'); whole(drinkPic('mizu'), 'drink');
  const all = VENDING.flatMap(q => { assert.deepEqual(Object.keys(q.endings), LEVELS, q.id); return LEVELS.map(l => { const a = stampArt(q.id, l); whole(a, q.id + l); return a; }); }); assert.equal(new Set(all).size, 66); for (const w of WAYS) whole(markSvg(w), w); for (const id of Object.keys(MIX)) { const m = makeMachine({ slots: [], pay: mix(id) }); whole(panelSvg(m), id); m.refused = true; whole(panelSvg(m), id); }
});
test('every vending file is kept for offline use', () => { const sw = source('sw.js'); for (const f of readdirSync(client).filter(f => /^vending/.test(f))) assert.ok(sw.includes(`'/${f}'`), f); });
test('every kanji has a reading, and every word can be tapped', async () => {
  const { wordHelp } = await import('../client/quest-words.js'), { loadContent } = await import('../server/content.js'), c = loadContent('/nonexistent'), known = new Set(c.items.flatMap(i => (i.word ? [i.word, i.kana] : i.kind === 'grammar' ? i.title.split('・') : []))), missing = new Set();
  const own = ['vending.js', 'vending-kit.js', 'vending-games.js'].flatMap(f => [...source(f).matchAll(/P\((?:'(?:\\.|[^'])*'|`[^`]*`), (?:'((?:\\.|[^'])*)'|`([^`]*)`)\)/g)].map(m => (m[1] || m[2]).replace(/\$\{(?:[^{}]|\{[^}]*\})*\}/g, '〜')).filter(s => hasJapanese(s.replaceAll('〜', ''))).map(s => read(s, f))); assert.ok(own.length > 80);
  for (const s of [...walk([EXACT, ORDERS, STOCK, CANS, HELP, TICKETS, LUCKY, BUY, PAY, HAVE, TAG, READ, WHICH, KINDS, VENDING.map(q => q.about)], 'all'), ...VENDING.map(q => read(q.title, q.id)), ...Object.values(DRINKS).map(d => read(d.name[0], d.name[1])), ...Object.values(FACTS).flatMap(x => [x.ja, x.full || x.ja]), ...own, ...Object.keys(MIX).flatMap(id => [signLine(mix(id))[0], ...signsOf({ ...mix(id), noChange: true }).flatMap(s => [s.sign, s.how.ja]), ...Object.keys(HAVE).filter(h => !takesIt(mix(id), h)).map(h => whyNot(mix(id), [h]).ja)]).map(s => read(s, 'signs')), ...Object.values(FACTS).map(x => read(sourceKind(x.src).ja, 'source'))]) for (const t of parseTokens(s)) if (!t.punct && !t.gloss && !/〜/.test(t.surface) && !known.has(t.lemma) && !known.has(t.surface) && !wordHelp(t.surface)) missing.add(t.surface);
  assert.equal([...missing].join(' '), 'ン コ');
});
test('the signs always match what the machine takes, and the drawing shows them', () => {
  for (const id of Object.keys(MIX)) {
    const x = mix(id), m = makeMachine({ slots: [{ id: 'mizu' }], pay: x }), art = panelSvg(m), signs = signsOf(x).map(s => s.sign.replace(/\[[^\]]*\]|=\S+| /g, '')).join('|');
    for (const [have, n, fresh] of [['coin', 500], ['bill', 1000], ['fresh', 1000, true]]) { const t = makeMachine({ slots: [{ id: 'mizu' }], pay: x }); assert.equal(t.insert(n, { fresh }).ok, takesIt(x, have), `${id} ${have}`); if (!t.credit && takesIt(x, have) === false && (n === 1000 ? !x.bills : !x.coins)) assert.equal(t.tray.length, 0, `${id}: money went in where there's no slot`); }
    for (const kind of Object.keys(ITEMS)) { const t = makeMachine({ slots: [{ id: 'mizu' }], pay: x }); t.press(0); assert.equal(t.tap({ kind, balance: 500 }).ok, takesIt(x, kind), `${id} ${kind}`); const again = t.tap({ kind, balance: 500 }); assert.ok(!again.ok); }
    assert.equal(signs.includes('キャッシュレス専用'), !x.coins && !x.bills, id); assert.equal(/硬貨のみ/.test(signs), x.coins && !x.bills && !x.ways.length, id); assert.equal(signs.includes('新紙幣対応'), x.bills === 'both', id); assert.equal(signs.includes('新紙幣は使えません'), x.bills === 'old', id);
    assert.equal(/専用<[\s\S]*現金は使えません/.test(art), !x.coins && !x.bills, id); assert.equal(/新紙幣は<[\s\S]*使えません/.test(art), x.bills === 'old', id); assert.equal(art.includes('対応<'), x.bills === 'both', id); assert.equal(art.includes('調整中'), !!x.down, id); assert.equal(art.includes('スマホで'), x.ways.includes('scan'), id); assert.equal(art.includes('お札は<'), x.coins && !x.bills, id);
  }
  assert.equal(new Set(Object.keys(MIX).map(id => signLine(mix(id))[0] + !!MIX[id].down)).size, Object.keys(MIX).length);
});
test('Will it take this?: one machine fits what you have, and each round can be won with what\'s in the purse', () => {
  for (const l of LEVELS) { assert.equal(PAY[l].length, 5, l); for (const x of PAY[l]) {
    if (x.type === 'pick') { assert.deepEqual([x.is, ...x.others].filter(id => x.have.some(h => takesIt(mix(id), h))), [x.is], `${l}: ${x.ask.en}`); assert.ok(x.others.length === 2 && x.have.every(h => HAVE[h])); for (const id of x.others) assert.ok(whyNot(mix(id), x.have).en); }
    else if (x.type === 'what') { assert.equal(x.opts.filter(o => o.ok).length, 1); for (const o of x.opts) assert.ok(o.ok || o.note); }
    else {
      const at = `${l}: ${x.goal.en}`, m = makeMachine({ slots: x.slots, pay: mix(x.mix) }), purse = [...x.purse.map(c => JSON.stringify(c))], i = x.slots.findIndex(s => s.id === x.want); let got = null;
      for (const [a, v] of x.path) { if (a === 'in') { const n = purse.indexOf(JSON.stringify(v)); assert.ok(n >= 0, at); purse.splice(n, 1); assert.ok(m.insert(v).ok, at); } else if (a === 'press') m.press(i); else if (a === 'use' || a === 'scan') { assert.ok(x.items.includes(v), at); assert.ok((a === 'use' ? m.tap({ kind: v, balance: 1000 }) : m.charge({ kind: v, balance: 1000 }, i)).ok, at); if (a === 'scan') assert.ok(m.ways.includes('scan') && ITEMS[v].includes('scan'), at); } else if (a === 'take') got = m.takeDrink(); else m.takeChange(); }
      assert.equal(got, x.want, at); assert.equal(m.credit + m.tray.length, 0, at); assert.ok(x.purse.length + x.items.length >= 1);
    }
  } assert.ok(PAY[l].some(x => x.type === 'try' && (x.purse.some(c => !takesIt(mix(x.mix), Array.isArray(c) ? 'fresh' : c < 1000 ? 'coin' : 'bill')) || x.items.some(i => !takesIt(mix(x.mix), i)))), `${l}: something in the purse should be turned down`); }
});
test('the games never name a real company, and no text calls a bill a note', () => {
  const brand = /DyDo|Coca|Suntory|Kirin|Pokka|Glico|Bandai|PayPay|Suica|PASMO|Visa|Mastercard|JCB|Apple Pay|Google|ダイドー|コカ・コーラ|サントリー|キリン|ポッカ|グリコ|バンダイ/;
  for (const f of readdirSync(client).filter(f => /^vending.*\.js$/.test(f) && f !== 'vending-facts.js')) assert.doesNotMatch(source(f), brand, f);
  for (const [id, x] of Object.entries(FACTS)) { assert.doesNotMatch([x.en, x.ja, x.full, sourceKind(x.src).en, sourceKind(x.src).ja].join(' '), brand, id); }
  for (const f of readdirSync(client).filter(f => /^vending.*\.js$/.test(f))) assert.doesNotMatch(source(f), /(yen|new|old|older|newest|fresh) notes?\b(?! \})/i, f);
});
test('everything these files import from each other is really there', () => {
  for (const f of readdirSync(client).filter(f => /^(vending.*|story-card)\.js$/.test(f))) for (const [, names, from] of source(f).matchAll(/import \{([^}]+)\} from '\.\/([\w-]+\.js)'/g)) for (const n of names.split(',').map(x => x.trim().split(' as ')[0]).filter(Boolean)) assert.match(source(from), new RegExp(`export (async )?(function|const|let|class) ${n}\\b|export \\{[^}]*\\b${n}\\b[^}]*\\}|export const [^\\n]*[,{] ?${n}\\b`), `${f} wants ${n} from ${from}`);
});
test('every talk turn has one right answer and two wrong ones, and names that are trademarks stay in the facts', () => {
  for (const [name, game] of Object.entries({ HELP, TICKETS, LUCKY })) for (const lv of LEVELS) for (const u of (game[lv].turns || game[lv].ask)) if (u.opts) { const at = `${name} ${lv}: ${u.say[0]}`; assert.equal(u.opts.length, 3, at); assert.equal(u.opts.filter(o => o.ok).length, 1, at); assert.equal(new Set(u.opts.map(o => o.t[0])).size, 3, at); }
  const said = JSON.stringify([BUY, READ, WHICH, KINDS, PAY, HAVE, TAG, EXACT, ORDERS, STOCK, CANS, HELP, TICKETS, LUCKY, VENDING]); assert.doesNotMatch(said, /QR|ガチャ|割り材/);
  for (const id of Object.keys(MIX)) { assert.ok(!mix(id).ways.includes('chip'), id); assert.doesNotMatch(signLine(mix(id)).join(' '), /QR/, id); }
});
test('every mystery can looks the same', () => { assert.equal(new Set(Object.keys(DRINKS).map(id => drinkSvg(id, { blank: true }))).size, 1); });
