// What every vending game is made of: the screen, choices, and the machine people can use. Nothing is timed and nothing needs dragging.
// Everything the app says is a pair, { en, ja }, so it can all be in Japanese at every level.
import { h, fill, S, setting, jp, speak, sheet as openSheet, sayBtn, shuffle, silent } from './core.js';
import { arena } from './games.js';
import { plain } from './text.js';
import { mike } from './mascot.js';
import { ROLE } from './cast.js';
import { sfx } from './sound.js';
import { wordHelp } from './quest-words.js';
import { DRINKS, drinkSvg } from './vending-goods.js';
import { machineSvg, slotSpot, SPOT, W, H, coinPic, sum, boxSvg } from './vending-machine.js';
import { cardArt } from './vending-card.js';
// The button that closes a sheet is in Japanese when everything else is.
const sheet = (...a) => { openSheet(...a); if (onlyJa()) document.querySelector('dialog.sheet .btn.quiet.wide').textContent = 'とじる'; };
import { FACTS } from './vending-facts.js';

export const P = (en, ja) => ({ en, ja });
export const LEVELS = ['NEW', 'N5', 'N4', 'N3', 'N2', 'N1'];
const NAMES = { NEW: ['はじめて', 'New to Japanese'], N5: ['N5', 'Beginner'], N4: ['N4', 'Upper beginner'], N3: ['N3', 'Intermediate'], N2: ['N2', 'Upper intermediate'], N1: ['N1', 'Advanced'] };
export const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
export const onlyJa = () => keep('kk-only-ja') === '1'; // shared with the other activities, so it's only chosen once
export const level = () => { const k = keep('kk-vending-level'), mine = setting('level'); return LEVELS.includes(k) ? k : mine === 'N5' && S.cards.size < 30 ? 'NEW' : LEVELS.includes(mine) ? mine : 'N5'; };
export const easyAt = lv => ['NEW', 'N5', 'N4'].includes(lv);

export const SAY = {
  start: P('Start', '始[はじ]める'), next: P('Next', '次[つぎ] へ'), yes: P('That\'s right.', 'そうです ね 。'), near: P('Not quite. Have another go.', 'もう 一度[いちど] 、 考[かんが]えて みましょう 。'), check: P('Check', '確認[かくにん] する'),
  again: P('Play again', 'もう 一度[いちど]'), home: P('All vending machine games', '自動販売機[じどうはんばいき] の ページ へ'), facts: P('Facts and sources', '豆知識[まめちしき] と 出典[しゅってん]'), source: P('Source', '出典[しゅってん]'), good: P('Good to know', '豆知識[まめちしき]'),
  earned: P('New stamp!', '新[あたら]しい スタンプ ！'), had: P('You have this stamp already', 'この スタンプ は もう あります'), hear: P('Hear it again', 'もう 一度[いちど] 聞[き]く'), what: P('What do you say?', '何[なん] と 言[い]います か 。'),
  purse: P('Your purse', '財布[さいふ]'), empty: P('Your purse is empty.', '財布[さいふ] は 空[から] です 。'), look: P('Look closer', 'よく 見[み]る'), press: P('Press buttons', 'ボタン を 押[お]す'), card: P('Card', 'カード'),
  lookon: P('Tap a drink to see it up close.', '飲[の]み物[もの] を 選[えら]ぶ と 、 近[ちか]く で 見[み]られます=見られる 。'), cold: P('Cold', 'つめたい'), hot: P('Hot', 'あったかい'), out: P('Sold out', '売[う]り切[き]れ'), soon: P('Not ready yet', '準備中[じゅんびちゅう]'),
  reader: P('Card reader', 'IC カード を タッチ する 所[ところ]'), lever: P('Coin return lever', '返却[へんきゃく] レバー'), flap: P('Drink flap', '取[と]り出[だ]し口[ぐち]'), tray: P('Change tray', 'つり銭[せん] の 口[くち]'), address: P('Address sticker', '住所[じゅうしょ] の シール'), contact: P('Contact sticker', 'お問[と]い合[あ]わせ の シール'),
};
// What the machine does, in words. Shown to everyone and read out by screen readers.
const NOW = {
  in: n => P(`¥${n} in the machine.`, `今[いま] 、 ${n}円[えん] 入[はい]って います 。`),
  small: () => P('It came straight back. This machine doesn\'t take 1-yen or 5-yen coins.', 'お金[かね] が 戻[もど]りました=戻る 。 この 機械[きかい] で は 、 1円[えん] と 5円[えん] は 使[つか]えません=使える 。'),
  big: () => P('It slid back out. This machine only takes 1,000-yen notes.', 'お札[さつ] が 戻[もど]りました=戻る 。 使[つか]える お札[さつ] は 、 1000円[えん] だけ です 。'),
  fresh: () => P('It slid back out. This older machine doesn\'t know the newest notes.', 'お札[さつ] が 戻[もど]りました=戻る 。 古[ふる]い 機械[きかい] な ので 、 新[あたら]しい お札[さつ] は 使[つか]えません=使える 。'),
  nochange: () => P('The machine is short of change, so it can\'t take that.', 'つり銭[せん] が 足[た]りない=足りる ので 、 使[つか]えません=使える 。'),
  full: () => P('That\'s as much as the machine will hold.', 'これ 以上[いじょう] 、 入[い]れられません=入れる 。'),
  out: () => P('That one\'s sold out.', 'それ は 売[う]り切[き]れ です 。'), soon: () => P('That one isn\'t ready. It\'s still heating or cooling.', 'それ は まだ 準備中[じゅんびちゅう] です 。'),
  short: (n, r) => (r.need ? P(`Not enough yet: ¥${r.need} more.`, `お金[かね] が 足[た]りません=足りる 。 あと ${r.need}円[えん] です 。`) : P('Put some money in first.', '先[さき] に お金[かね] を 入[い]れて ください 。')),
  choose: () => P('Chosen. Now put money in, or touch your card.', '選[えら]びました=選ぶ 。 お金[かね] を 入[い]れる か 、 カード を タッチ して ください 。'), pick: () => P('Choose a drink first, then touch your card.', '先[さき] に 飲[の]み物[もの] を 選[えら]んで 、 それ から カード を タッチ して ください 。'),
  low: (n, r) => P(`Not enough on the card: ¥${r.need} short.`, `カード の お金[かね] が 足[た]りません=足りる 。 あと ${r.need}円[えん] です 。`), cash: () => P('There are coins in the machine. Use those, or turn the lever first.', 'もう お金[かね] が 入[はい]って います 。 先[さき] に レバー を 回[まわ]して ください 。'), nocard: () => P('This machine only takes cash.', 'この 機械[きかい] は 、 現金[げんきん] だけ です 。'),
  sold: id => P(`Clunk! ${DRINKS[id].name[1]}. Take it from the flap.`, `ガタン ！ ${DRINKS[id].name[0]} です 。 下[した] から 取[と]って ください 。`), took: id => P(`You have the ${DRINKS[id].name[1].toLowerCase()}.`, `${DRINKS[id].name[0]} を 取[と]りました=取る 。`),
  back: n => P(`¥${n} came back into the tray.`, `${n}円[えん] 、 戻[もど]りました=戻る 。`), change: n => P(`You took ¥${n} from the tray.`, `${n}円[えん] 、 取[と]りました=取る 。`), nothing: () => P('There\'s nothing there.', '何[なに]も ありません 。'), stay: n => P(`¥${n} is still in the machine. Choose another drink, or turn the lever.`, `まだ ${n}円[えん] 、 入[はい]って います 。 もう 一[ひと]つ 選[えら]ぶ か 、 レバー を 回[まわ]して ください 。`),
};

// One screen with a picture above, or beside, the words.
export function table(title, home = '#/vending') {
  const ja = onlyJa(), lv = level(), g = arena(ja ? plain(title.ja) : title.en, home); let en = lv === 'NEW';
  const pic = h('div.vmpic'), panel = h('div.panel.talkbox.vmsay'), root = h('div.scene.vm', panel, pic); fill(g.stage, root); g.stage.classList.add('sceneplay');
  const tap = info => sheet(info.word, h('div.big', { lang: 'ja' }, info.word, info.kana !== info.word && h('span.reading', info.kana)), !ja && h('p.cue', info.en), sayBtn(info.word, ja ? '聞く' : undefined));
  const J = (src, o = {}) => jp(src, { tap: o.tap === false ? undefined : tap, more: w => { const e = wordHelp(w.surface); return e && { word: w.surface, kana: w.kana, en: e }; } });
  const t = (x, o) => (typeof x === 'string' ? t(SAY[x], { tap: false }) : ja ? J(x.ja, o) : x.en), say = x => { const q = typeof x === 'string' ? SAY[x] : x; return ja ? plain(q.ja) : q.en; };
  const enBtn = h('button.btn.quiet', { 'aria-pressed': String(en), onclick: () => { en = !en; enBtn.setAttribute('aria-pressed', String(en)); root.querySelectorAll('.tr').forEach(x => (x.hidden = !en)); } }, 'English'); g.stage.parentNode.querySelector('.score').replaceWith(h('div.row.tools', !ja && enBtn));
  const live = v => (g.live ? v : new Promise(() => {})), tr = text => !ja && h('p.tr', { hidden: !en }, text);
  const line = (who, [text, english], o = {}) => h('div.vmline', h('div', who && h('p.who', ja ? J(who.ja, { tap: false }) : who.en), h('p.sentence', J(text))), o.silent ? null : sayBtn(plain(text), ja ? '聞く' : 'Play audio', () => ({ role: who && ROLE[plain(who.ja)] })), tr(english));
  let head = (mood, ...kids) => h('div.vmhead', h('div.vmmike', mike(mood, 64)), h('div.vmbub', kids));
  if (ja) { const draw1 = head; head = (...a) => { const d = draw1(...a), m = d.querySelector('.vmmike [aria-label]'); m?.setAttribute('aria-label', 'ミケ'); return d; }; }
  const show = (...kids) => { fill(panel, ...kids); panel.scrollTop = 0; const f = panel.querySelector('h1,h2'); if (f) { f.tabIndex = -1; f.focus({ preventScroll: true }); } if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: 'start' }); };
  const next = (label = 'next') => new Promise(ok => { fill(g.foot, h('button.btn.main.wide', { onclick: () => ok() }, t(label))); }).then(live);
  const draw = (code, cls = '') => { const d = h('div.vmart' + cls); d.innerHTML = code; return d; }; // only ever our own drawings
  const hearIt = (who, text) => speak(plain(text), { role: who && ROLE[plain(who.ja)] });
  return { g, ja, lv, pic, panel, J, t, say, tr, line, head, show, next, draw, live, fill, hearIt, silent, fact: id => factCard(id, { ja, J, easy: easyAt(lv) }), get en() { return en; } };
}
// Something true, where it comes from, and when that was checked.
export function factCard(id, { ja, J, easy }) {
  const x = FACTS[id]; return h('aside.vmfact', { 'aria-label': ja ? plain(SAY.good.ja) : SAY.good.en }, h('p.vmkind', h('b', ja ? J(SAY.good.ja, { tap: false }) : SAY.good.en)), h('p', ja ? J(easy ? x.ja : x.full || x.ja) : x.en), h('p.vmsrc', h('a', { href: x.src[1], target: '_blank', rel: 'noopener noreferrer' }, h('span', { lang: 'ja' }, x.src[0])), ' ', h('span', ja ? h('span', { lang: 'ja' }, `確認 ${x.on}`) : `Checked ${x.on}`)));
}
// Answers as buttons. One that isn't right says why, and the rest are still there to try. Gives back { o, missed }.
// opts: [{ t: [ja, en], ok, note, art }]. both: the English is shown too, whatever the English button says.
export function choose(k, { opts, top, heading, mood = 'happy', sort = true }) {
  const { ja, J, t, head, show, fill, g } = k, order = sort ? shuffle(opts) : opts, off = new Set(); let missed = 0;
  return new Promise(ok => {
    const draw = last => {
      show(head(last ? 'think' : mood, h('h2', t(heading)), last && h('div.nearnote', { role: 'status' }, h('p', h('strong', t('near'))), last.note && h('p', t(last.note)))), top && top(!last),
        h('div.opts' + (opts[0].art ? '.vmpics' : ''), order.map(o => h('button.opt' + (off.has(o) ? '.near' : ''), { type: 'button', disabled: off.has(o), onclick: () => { if (o.ok) { sfx('right'); return ok({ o, missed }); } missed++; off.add(o); sfx('nearly'); draw(o); } }, o.art && k.draw(o.art), h('span', J(o.t[0], { tap: false }), !ja && h('span.tr', { hidden: !k.en }, o.t[1])), off.has(o) && h('span.mark', { 'aria-hidden': 'true' }, '△')))));
      fill(g.foot);
    }; draw();
  }).then(k.live);
}

// ---- The machine people can use ----
// m: from makeMachine. purse: [{ n, fresh }]. card: a story card, or null. on(event) hears everything that happens.
// Each part is an ordinary button laid over the drawing, so a mouse, a finger, the keyboard and a screen reader all work the same way.
export function useMachine(k, m, { purse = [], card = null, on = () => {}, art = {}, box = false, stickers = {}, quiet = false } = {}) {
  const { ja, t, say, J, g, draw } = k, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, hands = []; let looking = false, off = false;
  const pic = h('div.vmart'), note = h('p.vmnow', { role: 'status' }), at = ([x, y, w, hh]) => `left:${x / W * 100}%;top:${y / H * 100}%;width:${w / W * 100}%;height:${hh / H * 100}%`;
  const tell = x => { if (quiet) return; fill(note, t(x)); }, name = id => (ja ? plain(DRINKS[id].name[0]) : DRINKS[id].name[1]);
  const label = s => (s.id ? [name(s.id), say(s.hot ? 'hot' : 'cold'), ja ? `${s.price}円` : `${s.price} yen`, s.state && say(s.state)] : [ja ? '空いている所' : 'Empty', say(s.hot ? 'hot' : 'cold')]).filter(Boolean).join(ja ? '、' : ', ');
  const slots = m.slots.map((s, i) => h('button.vmhit', { type: 'button', style: at(slotSpot(i)), onclick: () => (looking ? closer(i) : push(i)) }));
  const part = (id, name, fn) => h('button.vmhit', { type: 'button', 'data-part': id, style: at(SPOT[id]), 'aria-label': say(name), onclick: () => !off && fn() });
  const parts = [m.card && part('reader', 'reader', touch), part('lever', 'lever', lever), part('address', 'address', () => read('address')), part('contact', 'contact', () => read('contact')), part('flap', 'flap', takeDrink), part('tray', 'tray', takeChange)].filter(Boolean);
  const lookBtn = h('button.btn.quiet.vmlook', { type: 'button', 'aria-pressed': 'false', onclick: () => { looking = !looking; lookBtn.setAttribute('aria-pressed', String(looking)); wrap.classList.toggle('looking', looking); if (looking) tell(SAY.lookon); } }, t('look'));
  const wrap = h('div.vmmachine', { role: 'group', 'aria-label': ja ? '自動販売機' : 'Vending machine' }, pic, slots, parts), purseBox = h('div.vmpurse', { role: 'group', 'aria-label': say('purse') });
  const fly = n => { if (calm()) return; const c = h('i.vmcoin', { 'aria-hidden': 'true', style: at(n >= 1000 ? SPOT.bill : SPOT.coin) }); c.innerHTML = coinPic(n, 34); wrap.append(c); c.addEventListener('animationend', () => c.remove()); };
  function redraw(drop) {
    pic.innerHTML = machineSvg(m, { ...art, ...stickers }); if (drop && !calm()) pic.querySelector('.vm-drop')?.classList.add('go');
    slots.forEach((b, i) => b.setAttribute('aria-label', label(m.slots[i])));
    const groups = new Map(); for (const c of purse) { const id = c.n + (c.fresh ? 'f' : ''); groups.set(id, [...(groups.get(id) || []), c]); } const had = purseBox.contains(document.activeElement) && document.activeElement.dataset.id;
    fill(purseBox, [...groups].sort((a, b) => b[1][0].n - a[1][0].n).map(([id, cs]) => { const { n, fresh } = cs[0], what = ja ? `${fresh ? '新しい' : ''}${n}円、${cs.length}${n >= 1000 ? '枚' : '個'}` : `${fresh ? 'New ' : ''}${n.toLocaleString('en')} yen, ${cs.length} left`; const b = h('button.vmmoney', { type: 'button', 'data-id': id, 'aria-label': what, onclick: () => !off && put(cs[0]) }); b.innerHTML = coinPic(n, 40); b.append(h('span', h('b', `${n}円`), h('small', `×${cs.length}`), fresh && h('small', ja ? '新しい' : 'new'))); return b; }),
      card && h('button.vmmoney', { type: 'button', 'data-id': 'card', 'aria-label': ja ? `カード、${card.balance}円` : `Card, ${card.balance} yen on it`, onclick: () => !off && touch() }, draw(cardArt(), '.vmcardpic'), h('span', h('b', `${card.balance}円`), h('small', t('card')))), !purse.length && !card && h('p.muted', t('empty')));
    if (had) (purseBox.querySelector(`[data-id="${had}"]`) || purseBox.querySelector('button'))?.focus({ preventScroll: true });
  }
  const did = (type, r = {}) => { redraw(type === 'sold'); on({ type, ...r, m, purse, card, hands }); };
  function put(c) { purse.splice(purse.indexOf(c), 1); fly(c.n); const r = m.insert(c.n, c); sfx('coin-drop'); if (!r.ok) { m.back = (m.back || []).concat(c); tell(NOW[r.why](c.n)); return did('refused', { why: r.why, n: c.n }); } m.notes = (m.notes || []).concat(c.fresh ? c : []); tell(NOW.in(m.credit)); did('in', { n: c.n }); }
  function push(i) { if (off) return; const r = m.press(i); sfx('machine-button'); sale(r, i); }
  function touch() { if (!card) return tell(P('You don\'t have a card with you.', 'カード を 持[も]って いません 。')); const r = m.tap(card); sfx('beep'); sale(r, m.picked); }
  function sale(r, i) { if (r.ok) { setTimeout(() => sfx('vending'), 120); tell(m.credit ? P(`${NOW.sold(r.id).en} ${NOW.stay(m.credit).en}`, `${NOW.sold(r.id).ja} ${NOW.stay(m.credit).ja}`) : NOW.sold(r.id)); return did('sold', { id: r.id, by: r.card ? 'card' : 'cash' }); } tell(NOW[r.why](0, r)); did('no', { why: r.why, i }); }
  function lever() { if (!calm()) { wrap.classList.remove('turned'); void wrap.offsetWidth; wrap.classList.add('turned'); } const out = m.lever(); sfx(out.length ? 'coin-drop' : 'machine-button'); tell(out.length ? NOW.back(sum(out)) : NOW.nothing()); did('lever', { n: sum(out) }); }
  function takeDrink() { const id = m.takeDrink(); if (!id) return tell(NOW.nothing()); hands.push(id); sfx('pick-up'); tell(NOW.took(id)); did('took', { id }); }
  // Coins come back as themselves: a new note that was refused is still a new note.
  function takeChange() { const got = m.takeChange(); if (!got.length) return tell(NOW.nothing()); for (const n of got) { const was = (m.back || []).findIndex(c => c.n === n), note = (m.notes || []).findIndex(c => c.n === n); purse.push(was >= 0 ? m.back.splice(was, 1)[0] : note >= 0 && n >= 1000 ? m.notes.splice(note, 1)[0] : { n }); } sfx('coin-drop'); tell(NOW.change(sum(got))); did('change', { n: sum(got) }); }
  function closer(i) { const s = m.slots[i], d = DRINKS[s.id]; if (!d) return; sheet(name(s.id), h('div.vmclose', draw(drinkSvg(s.id, { hot: s.hot })), h('div', h('h2', { lang: 'ja' }, J(d.name[0])), !ja && h('p', d.name[1]), h('p', h('span.vmtemp', { 'data-hot': s.hot ? '1' : null, lang: 'ja' }, s.hot ? 'あったかい' : 'つめたい'), ' ', h('strong', { lang: 'ja' }, `${s.price}円`)), s.state && h('p', h('strong', { lang: 'ja' }, s.state === 'out' ? '売切' : '準備中'), ' ', h('span', t(s.state))), sayBtn(plain(d.name[0]), ja ? '聞く' : undefined)))); on({ type: 'look', i, m, purse, card, hands }); }
  function read(which) {
    const a = stickers, rows = which === 'address' ? [[P('This machine is at', 'この 自動販売機[じどうはんばいき] の 住所[じゅうしょ]'), (a.town || '花見市 緑町') + ' ' + (a.block || '2丁目5番')]] : [[P('Call', '電話[でんわ]'), '0120-○○○-○○○'], [P('Machine number', '機械[きかい] 番号[ばんごう]'), a.number || '2047']];
    sheet(say(which), h('h2', t(which)), h('dl.vmstick', rows.map(([q, v]) => [h('dt', t(q)), h('dd', { lang: 'ja' }, v)]))); on({ type: 'read', which, m, purse, card, hands });
  }
  redraw();
  return { el: h('div.vmstand', wrap, box && h('div.vmbox', { role: 'img', 'aria-label': ja ? 'リサイクルボックス。空きびん、かん、ペットボトルだけ' : 'Recycling box, for empty bottles and cans only' }, draw(boxSvg()))), purseBox, note, lookBtn, redraw, tell, hands, slots, stop: () => { off = true; }, get looking() { return looking; } };
}
export { NAMES, NOW };
