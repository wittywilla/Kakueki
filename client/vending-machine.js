// One vending machine for every game and scene. How it works (makeMachine) is kept apart from how it looks (machineArt), so the money can be tested.
// A short guide is in docs/VENDING.md. Everything here is our own design: no real maker, drink or machine.
import { DRINKS, drinkArt } from './vending-goods.js';

const r = (x, y, w, h, f, rx = 0, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" rx="${rx}" ${more}/>`;
const c = (x, y, q, f, more = '') => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" ${more}/>`;
const e = (x, y, a, b, f, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${more}/>`;
const p = (d, f = 'none', more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
const ln = (d, s, w = 2) => p(d, 'none', `stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`);
export const FONT = 'font-family="Hiragino Sans,Noto Sans JP,Noto Sans CJK JP,Yu Gothic UI,Meiryo,sans-serif"';
const t = (x, y, s, f, size = 12, more = '') => `<text x="${x}" y="${y}" fill="${f}" font-size="${size}" font-weight="700" text-anchor="middle" ${FONT} ${more}>${s}</text>`;

// ---- How it works ----
// Money that exists. A drinks machine takes the four larger coins and the 1,000-yen note.
export const MONEY = [1, 5, 10, 50, 100, 500, 1000, 2000, 5000, 10000];
export const TAKES = [10, 50, 100, 500, 1000];
export const sum = list => list.reduce((a, n) => a + n, 0);
// Fewest coins for an amount, from what's in the box. Null when it can't be done exactly.
export function changeFor(n, box) {
  const out = [], left = { ...box };
  const go = (rest, i) => { if (!rest) return true; if (i === 4) return false; const v = [500, 100, 50, 10][i]; for (let k = Math.min(left[v] ?? 0, Math.floor(rest / v)); k >= 0; k--) { for (let j = 0; j < k; j++) out.push(v); if (go(rest - k * v, i + 1)) return true; out.length -= k; } return false; };
  return go(n, 0) ? out : null;
}
// slots: [{ id, price, hot, state }], where state is '', 'out' (sold out) or 'soon' (being prepared).
// old: it doesn't know the newest notes. box: the coins it can give as change. change: false lights the "no change" lamp.
export function makeMachine({ slots, old = false, card = true, box = { 10: 15, 50: 5, 100: 15, 500: 3 }, takes = TAKES, many = false, lucky = false } = {}) {
  const m = {
    slots: slots.map(s => ({ state: '', hot: false, ...s, price: s.price ?? DRINKS[s.id]?.price })), old, card, takes, many, lucky, digits: lucky ? '----' : '',
    box: { 10: 0, 50: 0, 100: 0, 500: 0, ...box }, held: [], credit: 0, bought: 0, tray: [], flap: [], picked: null, earned: 0,
    // Too little change for a note: the lamp is on, and notes come straight back.
    get noChange() { return !changeFor(990, m.box) && !changeFor(880, m.box); },
    cheapest: () => Math.min(...m.slots.filter(s => !s.state).map(s => s.price)),
    // Puts in one coin or note. What it can't use drops into the tray, or slides back out.
    insert(n, { fresh = false } = {}) {
      if (!m.takes.includes(n)) { m.tray.push(n); return { ok: false, why: n < 10 ? 'small' : 'big' }; }
      if (n >= 1000 && fresh && m.old) { m.tray.push(n); return { ok: false, why: 'fresh' }; }
      if (n >= 1000 && m.noChange) { m.tray.push(n); return { ok: false, why: 'nochange' }; }
      if (m.credit + n > 1990 && !m.many) { m.tray.push(n); return { ok: false, why: 'full' }; }
      m.held.push(n); m.credit += n; if (n < 1000) m.box[n]++; m.picked = null; return { ok: true };
    },
    // Presses a button. With no money in, the machine remembers the choice and waits for a card.
    press(i) {
      const s = m.slots[i]; if (s.state) return { ok: false, why: s.state };
      if (!m.credit) { m.picked = i; return { ok: false, why: m.card ? 'choose' : 'short' }; }
      if (m.credit < s.price) return { ok: false, why: 'short', need: s.price - m.credit };
      if (!changeFor(m.credit - s.price, m.box)) return { ok: false, why: 'nochange' };
      m.credit -= s.price; m.bought += s.price; m.earned += s.price; m.held = []; m.flap.push(s.id);
      // Not enough left for anything else, so the change comes out by itself. Otherwise it waits for another choice, or the lever.
      const auto = !m.many && m.credit && m.credit < m.cheapest() ? m.pay(m.credit) : []; return { ok: true, id: s.id, change: auto };
    },
    pay(n) { const out = changeFor(n, m.box) || []; for (const v of out) m.box[v]--; m.tray.push(...out); m.credit -= sum(out); return out; },
    // The lever gives back what's still in the machine. Before anything is bought, that's the same coins and notes you put in.
    lever() { if (!m.credit) { m.picked = null; return []; } let out = m.held; if (sum(out) === m.credit) { for (const v of out) if (v < 1000) m.box[v]--; m.tray.push(...out); m.credit = 0; } else out = m.pay(m.credit); m.held = []; return out; },
    // A card is { balance }. Choose first, then touch: that's the order makers give.
    tap(k) { if (!m.card || m.credit) return { ok: false, why: m.credit ? 'cash' : 'nocard' }; if (m.picked === null) return { ok: false, why: 'pick' }; return m.charge(k, m.picked); },
    charge(k, i) { const s = m.slots[i]; m.picked = null; if (k.balance < s.price) return { ok: false, why: 'low', need: s.price - k.balance }; k.balance -= s.price; m.earned += s.price; m.flap.push(s.id); return { ok: true, id: s.id, card: true }; },
    takeDrink: () => m.flap.shift(), takeChange: () => m.tray.splice(0),
  };
  return m;
}

// ---- How it looks ----
// The picture is 360 by 586. SPOT says where each part is, for the buttons laid over it: [x, y, width, height].
export const W = 360, H = 586;
const X0 = 24, Y0 = 54, CW = 78, RH = 106;
export const slotSpot = i => [X0 + i % 4 * CW, Y0 + (i / 4 | 0) * RH, CW, RH - 4];
export const SPOT = { reader: [26, 380, 76, 84], screen: [106, 380, 84, 36], lamps: [106, 420, 84, 44], bill: [194, 378, 68, 84], coin: [268, 378, 64, 36], lever: [268, 416, 64, 50], address: [22, 466, 156, 42], contact: [182, 466, 156, 42], flap: [24, 508, 214, 52], tray: [250, 508, 88, 52] };
const COLD = '#1F6FB8', HOT = '#C8372D', BODY = '#7CC4AE', EDGE = '#4B8E7B', DARK = '#26343B';

// A coin or note, drawn simply: the right colour, the hole and the number. Notes have no portrait, so nothing looks like real money.
const COIN = { 1: ['#DDE3E6', 20], 5: ['#D8B34A', 22], 10: ['#B8733C', 23.5], 50: ['#CBD3D8', 21], 100: ['#CBD3D8', 22.6], 500: ['#D9BE6A', 26.5] };
export function coinAt(n, x, y, k = 1) {
  if (n >= 1000) { const q = { 1000: '#9DB8CF', 2000: '#A9C29A', 5000: '#C3A3C9', 10000: '#CDB58A' }[n]; return `<g transform="translate(${x} ${y}) scale(${k})">${r(-27, -13, 54, 26, '#F7F4EA', 2, `stroke="${DARK}" stroke-width="1"`) + r(-24, -10, 48, 20, q, 1, 'opacity=".55"') + c(16, 0, 6, '#F7F4EA') + p('M11 2q5-8 10 0z', q) + t(-7, 4, n, DARK, n > 9999 ? 9.5 : 11)}</g>`; }
  const [q, d] = COIN[n], a = d / 2;
  return `<g transform="translate(${x} ${y}) scale(${k})">${c(0, 0, a, q, `stroke="${DARK}" stroke-width=".9"`) + (n === 500 ? c(0, 0, a * .72, '#CFD6DA', 'stroke="#8C7A3C" stroke-width=".6"') : c(0, 0, a * .82, 'none', 'stroke="#00000030" stroke-width=".8"'))
    + (n === 5 || n === 50 ? c(0, 0, 2.6, '#F7F4EA', `stroke="${DARK}" stroke-width=".8"`) + t(0, a - 2.2, n === 5 ? '五' : 50, DARK, 6.4) : t(0, n === 500 ? 3.2 : 4, n, DARK, n > 99 ? 9 : 11))}</g>`;
}
export const coinPic = (n, size = 44) => { const note = n >= 1000; return `<svg viewBox="${note ? '-29 -15 58 30' : '-15 -15 30 30'}" width="${note ? size * 1.5 : size}" height="${note ? size * .78 : size}" aria-hidden="true">${coinAt(n, 0, 0)}</svg>`; };

// Pictures of what people look at up close.
const LAMP = { out: '売切', soon: '準備中' };
function slotArt(s, i, m, o) {
  const [x, y] = slotSpot(i), bright = o.night ? '#FFFDF2' : '#F4FAF8', ready = !s.state && (m.credit >= s.price), on = m.picked === i;
  const button = s.state ? r(x + 39, y + 82, 36, 17, '#3A2226', 3) + t(x + 57, y + 94.5, LAMP[s.state], s.state === 'out' ? '#FF9A8C' : '#FFD98A', s.state === 'out' ? 12 : 10.5)
    : r(x + 39, y + 82, 36, 17, ready || on ? '#FFF6C9' : '#DDE5E6', 3, `stroke="${ready || on ? '#C98A12' : '#8FA0A5'}" stroke-width="${ready || on ? 2 : 1}"`) + (ready || on ? c(x + 57, y + 90.5, 4.5, '#E89B17') : r(x + 50, y + 89, 14, 3, '#8FA0A5', 1.5));
  return r(x + 1, y, CW - 2, 67, bright, 2) + (s.id ? e(x + CW / 2, y + 65.5, 17, 2.4, '#00000022') + `<g transform="translate(${x + CW / 2} ${y + 66})">${drinkArt(s.id, .98, { hot: s.hot })}</g>` : o.hint ? t(x + CW / 2, y + 42, o.hint[i] ?? '', '#5A6A70', 15) : '')
    + (s.price ? t(x + 20, y + 95.5, s.price, '#fff', 14.5) : '') + button;
}
// The blue and red labels run along under every drink at that temperature.
function strips(m) {
  let out = ''; for (let i = 0; i < m.slots.length;) { const from = i, hot = m.slots[i].hot; while (i < m.slots.length && m.slots[i].hot === hot && (i / 4 | 0) === (from / 4 | 0)) i++; const [x, y] = slotSpot(from), w = (i - from) * CW; out += r(x + 1, y + 67, w - 2, 13.5, hot ? HOT : COLD, 1) + t(x + w / 2, y + 78, hot ? 'あったかい' : 'つめたい', '#fff', 11.5); }
  return out;
}
const lying = (id, x, y, k) => `<g transform="translate(${x} ${y}) rotate(-90) scale(${k})">${drinkArt(id, 1)}</g>`;
export const STICKER = { address: '住所表示', contact: 'お問い合わせ' };
// Smaller machines have a picture where the lower shelves would be.
const poster = (y, h, night) => { const m = y + h / 2; return r(X0 + 1, y, 310, h, night ? '#F3E3B8' : '#FBEBC8', 3) + c(X0 + 66, m + 6, 34, '#F2B58F', 'opacity=".55"') + p(`M${X0 + 46} ${m - 8}h40v16q0 18-20 18t-20-18z`, '#E0755A') + p(`M${X0 + 86} ${m - 2}q14 0 14 9t-17 8`, 'none', 'stroke="#E0755A" stroke-width="5"') + ln(`M${X0 + 58} ${m - 16}q-5-6 0-12t0-11M${X0 + 73} ${m - 16}q-5-6 0-12t0-11`, '#C98A6A', 3) + t(X0 + 206, m - 4, 'ちょっと', '#8A4A35', 20) + t(X0 + 206, m + 22, 'ひとやすみ', '#8A4A35', 20); };
// m is a machine from makeMachine. o: night, hint (names for empty slots), reading (text for the screen), title.
export function machineArt(m, o = {}) {
  const rows = Math.ceil(m.slots.length / 4), lamp = (x, y, on, s, q) => r(x, y, 38, 20, on ? q : '#34444B', 3) + s.map((w, i) => t(x + 19, y + (s.length > 1 ? 9 + i * 8.5 : 13.5), w, on ? '#fff' : '#9FB0B6', s.length > 1 ? 8.2 : 10)).join('');
  const screen = o.reading ?? (m.credit || ''), flap = m.flap[0];
  return e(W / 2, 577, 172, 7, '#00000030') + [40, 320].map(x => r(x - 12, 564, 24, 12, '#3B4A50', 2)).join('')
    + r(8, 8, 344, 560, EDGE, 12) + r(8, 8, 338, 556, BODY, 12) + r(8, 8, 338, 4, '#FFFFFF66', 4)
    // The sign at the top.
    + r(20, 16, 316, 30, o.night ? '#FFF6D2' : '#FFFBEF', 6) + p('M36 26h16v7q0 7-8 7t-8-7zM52 28q6 0 6 4t-7 4', '#E0755A', 'stroke="#E0755A" stroke-width="1" fill-opacity=".95"') + ln('M41 23q-2-2 0-4M47 23q-2-2 0-4', '#E0755A', 1.6) + t(m.lucky ? 138 : 190, 37, o.title || 'ひとやすみ', '#2B5B4D', 17, 'letter-spacing="3"')
    + (m.lucky ? r(236, 20, 92, 22, '#20181C', 4) + [0, 1, 2, 3].map(i => t(252 + i * 20, 37, m.digits[i] ?? '-', '#FF8A6B', 17, 'data-digit="' + i + '"')).join('') : '')
    // The window, its shelves, and the samples.
    + r(18, 50, 324, 322, DARK, 5) + m.slots.map((s, i) => slotArt(s, i, m, o)).join('') + strips(m) + (rows < 3 ? poster(Y0 + rows * RH, (3 - rows) * RH - 4, o.night) : '')
    // Money: the card reader, the amount, the lamps, the note slot, the coin slot and the lever.
    + r(18, 374, 324, 94, '#41535B', 5)
    + (m.card ? r(30, 384, 68, 76, '#1F2B31', 8, `stroke="${m.picked !== null ? '#FFD45C' : '#8FA4AC'}" stroke-width="${m.picked !== null ? 3 : 1.5}"`) + r(46, 394, 36, 23, '#F7F4EA', 3) + r(46, 399, 36, 4, '#E0755A') + ln('M52 424q12 7 24 0M56 430q8 4 16 0', '#8FD3E8', 2) + t(64, 445, 'ICカード', '#fff', 10.5) + t(64, 456, 'タッチ', '#fff', 10) : r(30, 384, 68, 76, '#4D616A', 8) + t(64, 420, '現金', '#fff', 12) + t(64, 436, 'のみ', '#fff', 12))
    + r(108, 382, 80, 32, '#12191C', 4) + t(148, 405, screen === '' ? '' : screen, '#FFB648', String(screen).length > 5 ? 12 : 20, 'letter-spacing="1"') + lamp(108, 418, m.noChange, ['つり銭切れ'.slice(0, 3), '切れ'], '#C8372D') + lamp(150, 418, !m.noChange && m.takes.includes(1000), ['千円札'], '#2C7F58') + t(148, 454, m.old ? '旧千円札のみ' : '10・50・100・500', '#fff', 8.8)
    + r(198, 384, 60, 76, '#2C3A41', 5) + t(228, 398, 'お札', '#fff', 11) + r(203, 406, 50, 22, '#55C2A0', 3) + r(207, 414, 42, 5, '#12191C', 1) + p('M224 436h8v8h5l-9 10l-9-10h5z', '#8FD8BF', 'transform="rotate(180 228 445)"')
    + r(270, 382, 60, 30, '#B9C4C8', 6) + r(276, 387, 22, 20, '#8C9AA0', 4) + r(285.5, 389, 3, 16, '#12191C', 1) + t(314, 401.5, '硬貨', DARK, 11)
    + r(270, 418, 60, 44, '#2C3A41', 5) + t(300, 430, '返却', '#fff', 11) + c(284, 446, 9, '#8C9AA0') + `<g class="vm-lever">${r(281, 441.5, 38, 9, '#D5DCDF', 4.5, 'stroke="#6B7A80" stroke-width="1"')}</g>`
    // Two stickers: where the machine stands, and who to call.
    + r(24, 474, 152, 28, '#FFFFFF', 3, 'stroke="#1F6FB8" stroke-width="2"') + r(24, 474, 42, 28, '#1F6FB8', 3) + t(45, 492, '住所', '#fff', 12) + t(121, 486, o.town || '花見市 緑町', DARK, 10.5) + t(121, 498, o.block || '2丁目5番', DARK, 10)
    + r(184, 474, 152, 28, '#FFFFFF', 3, 'stroke="#E0755A" stroke-width="2"') + t(260, 486, 'お問い合わせ', DARK, 10.5) + t(260, 498, `機械番号 ${o.number || '2047'}`, DARK, 10)
    // Where drinks and change come out.
    + r(24, 508, 214, 52, '#2C3A41', 6) + r(30, 513, 202, 42, '#151D21', 4) + (flap ? `<g class="vm-drop">${lying(flap, 166, 535, .62)}</g>` : '') + r(30, 513, 202, 42, '#CFE4EA', 4, 'opacity=".2"') + r(30, 513, 202, 9, '#5B6C74', 3) + t(70, 546, '取出口', '#fff', 11)
    + r(252, 508, 84, 52, '#2C3A41', 6) + r(258, 524, 72, 31, '#151D21', 10) + t(294, 520, 'つり銭', '#fff', 10.5) + m.tray.slice(0, 7).map((n, i) => coinAt(n, n >= 1000 ? 294 : 269 + i % 4 * 16, (n >= 1000 ? 540 : 535) + (i / 4 | 0) * 9, n >= 1000 ? .85 : .6)).join('');
}
export const machineSvg = (m, o) => `<svg viewBox="0 0 ${W} ${H}" lang="ja" aria-hidden="true">${machineArt(m, o)}</svg>`;

// The box beside it, for empty bottles and cans only. x is the middle and y the ground.
export const recyclingBox = ({ x = 0, y = 0, k = 1 } = {}) => `<g transform="translate(${x} ${y}) scale(${k})">${e(0, 0, 50, 6, '#00000030') + r(-44, -172, 88, 170, '#3F7F96', 8) + r(-44, -172, 82, 166, '#5FA3BA', 8) + r(-44, -172, 82, 16, '#4A8BA2', 8) + r(-36, -148, 66, 26, '#FFFFFF', 4) + t(-3, -137, '空きびん・かん', '#1F4756', 8.6) + t(-3, -126.5, 'ペットボトル', '#1F4756', 8.6)
  + [-20, 14].map(a => c(a, -98, 13.5, '#2A5A6B') + c(a, -98, 10.5, '#132A33')).join('') + r(-36, -76, 66, 36, '#FFFFFF', 4) + t(-3, -62, '飲みもの容器', '#1F4756', 9) + t(-3, -48, 'だけ', '#C8372D', 11) + ln('M-30-26h54M-30-18h54', '#4A8BA2', 2)}</g>`;
export const boxSvg = () => `<svg viewBox="-52 -180 104 190" lang="ja" aria-hidden="true">${recyclingBox()}</svg>`;

// ---- For other scenes ----
// The whole machine as part of a bigger drawing: x is the middle, y the ground, and at k = 1 it's 586 tall.
export const shelf = (ids, hot = []) => ids.map(id => ({ id, hot: hot.includes(id) }));
const USUAL = shelf(['mizu', 'ocha', 'mugicha', 'sports', 'orange', 'cider', 'cola', 'lemon', 'black', 'bito', 'cocoa', 'corn'], ['black', 'bito', 'cocoa', 'corn']);
export const machineAt = (x, y, k = .3, o = {}) => `<g transform="translate(${x - W / 2 * k} ${y - 576 * k}) scale(${k})" lang="ja">${machineArt(o.machine || makeMachine({ slots: o.slots || USUAL }), o)}</g>`;
