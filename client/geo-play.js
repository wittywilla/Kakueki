// The games on the map of Japan. They only ask about places that have been met, and nothing here is against a clock.
import { h, fill, shuffle, pick, noteGame, speak, silent, toast } from './core.js';
import { play, summary } from './learn.js';
import { arena } from './games.js';
import { sfx } from './sound.js';
import { G, Q, VIEWS, ask, board, both, clueQ, describe, marked, met, nameA, nameQ, neighbours, numOf, others, places, prefOf, prefs, regionOf, silhouette, spotOf } from './geo-ask.js';
import { NEIGHBOURS, japan } from './japan-art.js';
import { hereLine } from './geo-lines.js';

const again = fn => h('button.btn.main.wide', { onclick: fn }, 'Play again'), mine = t => shuffle(places(t).filter(met)), calm = () => { try { return localStorage.getItem('kk-untimed') === '1'; } catch { return false; } };
const note = (p, ok) => noteGame(p.id, 'recognise', ok, 'game');
// A game made of ordinary questions.
function round(title, jpTitle, steps, fn, tell) {
  play({ title, steps: steps.filter(Boolean).map(q => ({ ...q, kind: q.kind || 'place', fixed: true })), back: '#/places', rate: false, retry: false, source: 'game', onDone: list => { for (const r of list) if (!r.almost) note(r.item, !r.misses); summary({ title: tell?.(list) || title, jpTitle, list, more: [again(fn)], back: '#/places' }); } });
}
const find = () => round('Find it', 'どこ？', mine(['pref', 'region', 'city', 'sea', 'bay', 'mountain', 'island', 'lake', 'river', 'strait', 'plain', 'peninsula', 'climate']).slice(0, 8).map(p => G.placeFind(p) || G.placeName(p)), find);

// Clues go from hard to easy. Each one taken is worth a little less, and a guess can come at any time.
function clues() {
  const took = new Map(), steps = mine('pref').slice(0, 5).map(p => { let n = 1; const opts = shuffle([p, ...others(p, 5)]), ol = h('ol.gclues', h('li', clueQ(p.clues[0]))), left = h('span', ' 3 left'), more = h('button.btn', { type: 'button', onclick: () => { if (n >= 4 || more.closest('.q')?.querySelector('.opt.ok')) return; took.set(p.id, n + 1); ol.append(h('li', clueQ(p.clues[n++]))); left.textContent = ` ${4 - n} left`; if (n === 4) { more.disabled = true; } } }, 'Another clue', left);
    return { item: p, look: 'geo', skill: 'recognise', kind: 'placeClue', title: Q('Which prefecture is it?', 'どこ の 県[けん] です か 。'), prompt: ask(h('div', { role: 'status' }, ol), more), options: opts.map(o => ({ node: nameA(o), ok: o === p, item: o })), grid: true, answer: both(p), after: p.word, why: g => [g?.item && g.item !== p ? `It isn't ${g.item.en}. Another clue might help.` : '', p.clues.at(-1)[2]] }; });
  round('Guess from clues', 'ヒント', steps, clues, list => { const spare = list.filter(r => !r.misses && !r.almost).reduce((n, r) => n + 4 - (took.get(r.item.id) || 1), 0); return `Guess from clues${spare > 0 ? `: ${spare} ${spare === 1 ? 'clue' : 'clues'} to spare` : ''}`; });
}

// Where are you? Worked out from something you hear.
const spoken = src => src.replace(/\[[^\]]*\]| /g, '');
function here() {
  const steps = mine(['pref', 'city']).filter(p => met(prefOf(numOf(p)))).slice(0, 8).map(p => {
    const home = prefOf(numOf(p)), q = G.placeFind(home), [src, en] = hereLine(p), text = spoken(src), words = h('p.sentence.said', { role: 'status' }), show = e => { if (!words.childNodes.length) words.append(...Q(en, src)); const b = e?.target || document.querySelector('.q.geo .gread'); if (b) { if (e) { words.tabIndex = -1; words.focus(); } b.remove(); } };
    return { ...q, item: p, title: p.type === 'city' ? Q('Which prefecture are you in?', 'ここ は どこ の 県[けん] です か 。') : Q('Where is the forecast for?', 'どこ の 天気[てんき] です か 。'), prompt: ask(h('div.row', !silent() && h('button.btn', { type: 'button', onclick: () => hear() }, 'Play again'), !silent() && h('button.btn.quiet.gread', { type: 'button', onclick: show }, 'Read it instead')), words), play: () => hear(), answer: both(home), after: null, why: g => [g?.item && g.item !== home ? `That's ${both(g.item)}.` : '', `${en} ${p === home ? '' : `It's in ${both(home)}.`}`] };
    async function hear() { if (silent() || await speak(text) === false) show(); } // with no sound, or no recording yet, it's there to read
  });
  round('I\'m here', 'ここは？', steps, here);
}
const next = () => round('Next door', 'となり', mine('pref').filter(p => neighbours(numOf(p)).length).slice(0, 8).map(G.placeNear), next);
const names = () => round('Read the name', '読み方', mine().map(G.placeRead).filter(Boolean).slice(0, 8), names);
function quick() {
  const from = Date.now(), timed = prefs().timed && !calm(), kinds = ['placeFind', 'placeName', 'placeClue', 'placeRead', 'placeHear', 'placeCapital', 'placeNear', 'placeMean'];
  round('Quick round', 'さくっと', mine().slice(0, 8).map((p, i) => { for (const k of [kinds[i], ...shuffle(kinds)]) { const q = G[k](p); if (q) return { ...q, kind: k }; } return null; }), quick, () => { if (!timed) return null; const s = Math.round((Date.now() - from) / 1000); return `Quick round: ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; });
}

// ---- fit the shape ----
// One piece at a time. It can be dragged, or the place it goes can be pressed.
function shape() {
  const r = pick(Object.keys(VIEWS).filter(v => v !== 'all' && v !== 'north' && v !== 'hokkaido' && places('pref').filter(p => met(p) && regionOf(numOf(p)) === v).length > 2)); if (!r) return toast('Meet three prefectures in one region first.');
  const g = arena('Fit the shape', '#/places'), set = places('pref').filter(p => regionOf(numOf(p)) === r), order = shuffle(set.filter(met)), done = new Set(), list = [], msg = h('p.gmsg', { role: 'status' }), b = board(r, set, { paint: n => (set.some(p => numOf(p) === n) ? 'empty' : 'dim') });
  const chips = set.map((p, i) => h('button.opt', { type: 'button', onclick: () => put(p) }, h('span.key', { 'aria-hidden': 'true' }, i + 1), h('span', h('span.jsay', describe(p, r, set)), h('b.jname', p.en)))), piece = h('div.gpiece', { 'aria-hidden': 'true' }), name = h('p.gname2'), hint = h('button.btn.quiet', { type: 'button', onclick: () => fill(name, nameQ(order[0])) }, 'Show its name'); let misses = 0;
  const showNext = () => { misses = 0; fill(name); g.score(`${done.size}/${list.length + order.length}`); if (!order.length) return end(); piece.innerHTML = silhouette(numOf(order[0])); piece.style.transform = ''; };
  const end = () => { const b2 = h('button.btn.main.wide', { onclick: () => { g.quit(); summary({ title: 'Fit the shape', jpTitle: 'ぴったり', list, more: [again(shape)], back: '#/places' }); } }, 'See how you did'); piece.replaceChildren(); hint.hidden = true; fill(g.foot, b2); b2.focus({ preventScroll: true }); };
  const seen = el => el.scrollIntoView({ block: 'nearest' }); // the list can be longer than the screen
  const put = p => {
    const want = order[0]; if (!want || done.has(p)) return;
    if (p !== want) { misses++; sfx('near'); msg.textContent = `△ That spot is ${p.en}. This piece goes here: ${describe(want, r, set).toLowerCase()}.`; seen(msg); return; }
    order.shift(); done.add(p); list.push({ item: p, misses }); note(p, !misses); sfx('good'); speak(p.word); const i = set.indexOf(p); chips[i].disabled = true; chips[i].classList.add('ok'); chips[i].append(h('span.mark', { 'aria-hidden': 'true' }, '✓')); b.repaint(n => (done.has(prefOf(n)) ? 'got' : set.some(x => numOf(x) === n) ? 'empty' : 'dim')); msg.textContent = `✓ ${both(p)}`; showNext(); seen(piece);
  };
  let from = null; piece.addEventListener('pointerdown', e => { if (!order.length) return; from = [e.clientX, e.clientY]; piece.setPointerCapture(e.pointerId); piece.classList.add('held'); });
  piece.addEventListener('pointermove', e => { if (from) piece.style.transform = `translate(${e.clientX - from[0]}px,${e.clientY - from[1]}px)`; });
  const drop = e => { if (!from) return; const far = Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 24; from = null; piece.classList.remove('held'); piece.style.transform = ''; if (e.type !== 'pointerup' || !far) return; const el = document.elementsFromPoint(e.clientX, e.clientY).find(x => x.closest?.('.jchip,[data-p]') && !piece.contains(x)); (el?.closest('.jchip') || el)?.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
  piece.addEventListener('pointerup', drop); piece.addEventListener('pointercancel', drop); g.keys = n => chips[n - 1]?.click();
  fill(g.stage, h('div.q.gshape', h('h1.qtitle', h('span', Q('Where does this piece go?', 'この 形[かたち] は どこ です か 。'))), ask(h('div.gpiecebox', piece, h('div', name, hint)))(), b.lay(chips), msg)); showNext();
}

// ---- plan a route ----
// How many borders there are to cross at least, or 0 when there's no way over land.
export function steps(a, b) { const far = new Map([[a, 0]]), q = [a]; while (q.length) { const n = q.shift(); if (n === b) return far.get(n); for (const k of NEIGHBOURS[n] || []) if (!far.has(k)) { far.set(k, far.get(n) + 1); q.push(k); } } return 0; }
function route() {
  const g = arena('Plan a route', '#/places'), all = mine('pref').map(numOf), pairs = shuffle(all.flatMap(a => all.filter(b => { const d = steps(a, b); return d > 1 && d < 6; }).map(b => [a, b]))).slice(0, 3), list = []; let n = 0; if (!pairs.length) { g.quit(); location.hash = '#/places'; return toast('Meet a few more prefectures first.'); }
  const go1 = () => {
    const [a, b] = pairs[n], path = [a], least = steps(a, b), from = prefOf(a), to = prefOf(b), pts = [a, b].map(k => spotOf(prefOf(k))), pad = 70, x0 = Math.min(...pts.map(p => p[0])) - pad, y0 = Math.min(...pts.map(p => p[1])) - pad, view = [x0, y0, Math.max(...pts.map(p => p[0])) + pad - x0, Math.max(...pts.map(p => p[1])) + pad - y0], pic = h('div.jboard.still', { 'aria-hidden': 'true' }), box = h('div.opts.grid'), msg = h('p.gmsg', { role: 'status' });
    const draw = () => { const line = path.map(k => spotOf(prefOf(k))), flag = spotOf(to), k = view[2] / 330; pic.innerHTML = japan({ view, paint: m => (path.includes(m) ? 'here' : m === b ? 'goal' : 'dim'), over: `<path class="jroute done" d="${line.map((p, i) => (i ? 'L' : 'M') + p.join(' ')).join('')}"/><circle class="jdot" cx="${line.at(-1)[0]}" cy="${line.at(-1)[1]}" r="${5 * k}"/><path class="jflag" transform="translate(${flag.join(' ')}) scale(${k})" d="M0 0V-26L16-20L0-14"/>` }); };
    const paint = () => { draw(); const now = path.at(-1); if (now === b) return arrived(); fill(msg, path.length > 1 ? Q(`You're in ${prefOf(now).en}.`, `今[いま] 、 ${marked(prefOf(now))} に います 。`) : ''); const bs = neighbours(now).map((k, i) => h('button.opt', { type: 'button', onclick: () => { path.push(k); sfx('pick'); paint(); } }, h('span.key', { 'aria-hidden': 'true' }, i + 1), h('span', nameA(prefOf(k))))); fill(box, bs, path.length > 1 && h('button.btn.quiet', { type: 'button', onclick: () => { path.pop(); paint(); } }, 'Back one')); g.keys = k => bs[k - 1]?.click(); if (path.length > 1) bs[0]?.focus({ preventScroll: true }); };
    const arrived = () => { const c = path.length - 1; list.push({ item: to, misses: 0 }); g.score(`${++n}/${pairs.length}`); sfx('good'); fill(box); g.keys = null; msg.textContent = `✓ You made it! You crossed ${c} ${c === 1 ? 'border' : 'borders'}.${c > least ? ` It can be done in ${least}.` : ' There\'s no shorter way.'}`; const b2 = h('button.btn.main.wide', { onclick: () => { fill(g.foot); if (n < pairs.length) return go1(); g.quit(); summary({ title: 'Plan a route', jpTitle: '到着', list, more: [again(route)], back: '#/places' }); } }, n < pairs.length ? 'Next trip' : 'Done'); fill(g.foot, h('p.gwent', path.map(k => prefOf(k).en).join(' → ')), b2); b2.focus({ preventScroll: true }); };
    fill(g.stage, h('div.q.geo', h('h1.qtitle', h('span', Q(`Go from ${from.en} to ${to.en} over land`, `${marked(from)} から ${marked(to)} へ 行[い]きましょう 。`))), ask(pic, h('p.muted.gnext', Q('Which prefecture next?', '次[つぎ] は どこ です か 。')), msg, box)())); paint();
  };
  go1();
}
export const MODES = [
  { id: 'quick', jp: '速', title: 'Quick round', text: 'Eight questions, a bit of everything', types: undefined, need: 4, what: 'places', play: quick },
  { id: 'find', jp: '探', title: 'Find it', text: 'Press the right spot on the map', types: undefined, need: 4, what: 'places', play: find },
  { id: 'shape', jp: '形', title: 'Fit the shape', text: 'Put each prefecture where it goes', types: 'pref', need: 5, what: 'prefectures', play: shape },
  { id: 'clues', jp: '謎', title: 'Guess from clues', text: 'Each clue is easier than the last', types: 'pref', need: 4, what: 'prefectures', play: clues },
  { id: 'here', jp: '声', title: 'I\'m here', text: 'Work out where you are from what you hear', types: 'pref', need: 4, what: 'prefectures', play: here },
  { id: 'next', jp: '隣', title: 'Next door', text: 'Which prefectures share a border?', types: 'pref', need: 4, what: 'prefectures', play: next },
  { id: 'route', jp: '線', title: 'Plan a route', text: 'Cross the country one border at a time', types: 'pref', need: 6, what: 'prefectures', play: route },
  { id: 'names', jp: '読', title: 'Read the name', text: 'Place names are full of surprises', types: undefined, need: 4, what: 'places', play: names },
];
export { clues, here, route, shape };
