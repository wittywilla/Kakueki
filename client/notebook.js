// The stamp book: a cover, a front page, and a part for everything stamps come from. Only the open pages are drawn, so it stays quick with hundreds of stamps.
import { h, fill, add, go, S, jp, sayBtn, sheet, saveSettings } from './core.js';
import { bare } from './stamp-format.js';
import { lines } from './stamps.js';
import { sfx } from './sound.js';
import { mike } from './mascot.js';
import { allStamps, bookName, date, find, have, hidden, newest, placeOf, print, sections, special } from './my-stamps.js';

const COVERS = { navy: 'Night train', red: 'Red lacquer', green: 'Pine', plum: 'Plum', gold: 'Mustard', teal: 'Sea' };
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// How much fits: how many pages lie open, and how many stamps are on each.
const fits = () => { const w = innerWidth, two = w >= 1100; return { two, per: w < 600 ? 6 : w >= 2200 ? 12 : 9, across: w < 600 ? 2 : w >= 2200 ? 4 : 3 }; };
let filter = 'all', words = '', stopLast = null;

export function notebook(page, part = '', arg = '') {
  stopLast?.(); stopLast = null; page.classList.add('notebook'); if (part === '') return cover(page); if (part === 'see') { const s = find(decodeURIComponent(arg)); if (!s) return go('#/stamps/front'); return open(page, placeOf(s), s.id, true); }
  if (part === 'front') return front(page); if (part === 'find' || part === 'special' || sections().some(s => s.id === part)) return open(page, part, arg); go('#/stamps');
}

function cover(page) {
  const all = allStamps(), n = all.filter(s => have(s.id)).length, name = h('span.bookname', bookName()), design = S.settings.bookCover in COVERS ? S.settings.bookCover : 'navy';
  const book = h('a.cover3', { href: '#/stamps/front', 'data-cover': design, 'aria-label': `Open ${bookName()}`, onclick: e => { sfx('page-turn'); if (still()) return; e.preventDefault(); book.classList.add('opening'); setTimeout(() => go('#/stamps/front'), 420); } }, h('span.coverpages'), h('span.coverfront', h('span.covertitle', { lang: 'ja' }, 'スタンプ', h('ruby', '帳', h('rt', 'ちょう'))), h('span.coverart', mike('conductor', 120)), h('span.covername', name), h('small', 'KAKUEKI')));
  add(page, h('h1.vh', bookName()), h('div.coverwrap', book, h('div.coverside', h('p.lead', n ? `${n.toLocaleString()} ${n === 1 ? 'stamp' : 'stamps'} inside.` : 'Empty for now, and every stop on the map has a stamp for it.'), h('a.btn.main.wide', { href: '#/stamps/front' }, 'Open the book'), h('button.btn.quiet.wide', { type: 'button', onclick: change }, 'Change the cover'))));
  function change() {
    const input = h('input.type', { maxlength: 40, value: S.settings.bookName || '', placeholder: bookName(), 'aria-label': 'Name on the cover' }); let pick = design;
    const swatches = h('div.covers', { role: 'group', 'aria-label': 'Cover' }, Object.entries(COVERS).map(([k, t]) => h('button', { type: 'button', 'data-cover': k, 'aria-pressed': String(k === design), onclick: e => { pick = k; swatches.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, h('i'), h('span', t))));
    const close = sheet('Change the cover', h('h2', 'Change the cover'), h('label.field', h('strong', 'Name on the cover'), input), swatches, h('button.btn.main.wide', { type: 'button', onclick: async () => { await saveSettings({ bookName: input.value.replace(/\s+/g, ' ').trim(), bookCover: pick }); close(); go('#/stamps'); } }, 'Save'));
  }
}

const tabs = (now, parts) => h('nav.booktabs', { 'aria-label': 'Parts of the book' }, [['front', '表', 'Front page'], ...parts.map(p => [p.id, p.jp, p.name]), ['find', '探', 'Find a stamp']].map(([id, k, t]) => h('a', { href: '#/stamps/' + id, 'data-part': id, 'aria-current': now === id ? 'page' : null }, h('b', { lang: 'ja', 'aria-hidden': 'true' }, k), h('span', t))));
const showTab = page => { const a = page.querySelector('.booktabs [aria-current]'), nav = a?.parentNode; if (nav && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = a.offsetLeft - nav.clientWidth / 2 + a.offsetWidth / 2; };
const bar = (got, of) => h('span.fillbar', { 'aria-hidden': 'true' }, h('i', { style: `width:${of ? got / of * 100 : 0}%` }));

function front(page) {
  const parts = sections(), all = allStamps(), got = all.filter(s => have(s.id)), last = newest(fits().two ? 9 : 6), rare = all.filter(special), rareGot = rare.filter(s => have(s.id)).length;
  const left = h('section.leaf.left', h('h2', 'Newest'), last.length ? h('ul.prints', last.map(s => cell(s))) : h('div.nostamps', mike('happy', 110), h('p', h('strong', 'Your first stamp will land here.')), h('p', 'Finish a lesson, read a story or try a side quest, and it’s yours.'), h('a.btn.main', { href: '#/' }, 'Go to the map')));
  const right = h('section.leaf.right', h('h2', 'Contents'), h('ol.contents', parts.map(p => h('li', h('a', { href: '#/stamps/' + p.id }, h('b', { lang: 'ja', 'aria-hidden': 'true' }, p.jp), h('span', p.name), h('small', `${p.got} of ${p.list.length}`), bar(p.got, p.list.length))))),
    rare.length > 0 && h('a.rarelink', { href: '#/stamps/special' }, h('span.rareart', rare.filter(s => have(s.id)).concat(rare.filter(s => !have(s.id) && !s.secret)).slice(0, 3).map(s => print(s, { got: !!have(s.id) }))), h('span', h('strong', 'Special stamps'), h('small', `Silver, gold and shimmering ink. ${rareGot ? `You have ${rareGot} of ${rare.length}.` : `There are ${rare.length} to find.`}`))));
  add(page, h('div.bookhead', h('a.backlink', { href: '#/stamps' }, 'Cover'), h('h1', bookName()), h('p.muted', got.length ? `${got.length.toLocaleString()} of ${all.length.toLocaleString()} stamps` : 'Every page is waiting for its first stamp.')), h('div.book3', tabs('front', parts), h('div.spread.fronts', left, right))); setTimeout(() => showTab(page));
}

// The fastest train caught at a stop, in any of its lessons, or on a whole line. -1 is a race that was finished without one.
const bestTrain = scope => { const e = S.data.express || {}, st = S.content.stations.find(x => x.id === scope); return Math.max(-1, ...(st ? (st.lessons || []).map((_, n) => `${st.id}/${n}`) : [scope]).map(k => e[k]?.tier ?? -1)); };
// One place on a page. Pressed a little crooked and never quite evenly, and always the same way for the same stamp.
function cell(s, mark) {
  const ts = have(s.id), n = lines.seed(s.id), secret = hidden(s), sp = special(s), look = `--tilt:${n % 13 - 6}deg;--dx:${(n >>> 4) % 9 - 4}%;--dy:${(n >>> 7) % 7 - 3}%;--wx:${(n >>> 3) % 100}%;--wy:${(n >>> 9) % 100}%;--ink:${.86 + (n >>> 5) % 13 / 100}`;
  const name = secret ? 'A surprise' : s.en, say = ts ? `${s.en}. Collected ${date(ts)}.${sp ? ` ${sp}.` : ''}` : secret ? 'A secret stamp, still to be found.' : `${s.en}. Still to collect. ${s.how || ''}.${sp ? ` ${sp}.` : ''}`;
  return h('li', h('button.place' + (ts ? '.got' : '') + (mark === s.id ? '.marked' : ''), { type: 'button', style: look, 'data-id': s.id, 'aria-label': say, onclick: () => look1(s) }, print(s, { got: !!ts }), h('span.pname', name), ts ? h('small.pdate', date(ts)) : sp && h('small.pfinish', sp)));
}
const trains = ['The Rapid', 'The Express', 'The Limited Express', 'The Bullet Train'];
function look1(s) {
  const ts = have(s.id), secret = hidden(s), sp = special(s), scope = s.earn?.when === 'stop' ? S.content.stations.find(x => '#/station/' + x.id === s.from)?.id : s.earn?.when === 'line' ? 'line:' + s.earn.id : null, train = ts && scope && trains[bestTrain(scope)], quest = s.section === 'quests' && s.from;
  const link = s.from && (!secret || quest) && h('a.btn.main.wide', { href: s.from }, { lines: s.earn?.when === 'line' ? 'Go to the map' : 'Go to this stop', quests: 'Go to this quest', talks: 'Go to this conversation', stories: 'Go to this story', radio: 'Listen to this programme', news: 'Open the newspaper', manga: 'Read this manga', anime: 'Watch this episode', places: 'Go to the map of Japan', station: 'Go to My Station', tests: 'Go to the tests', express: 'Go to the map', daily: 'Take a look', days: 'See your study days' }[s.section] || 'Take me there');
  sheet(secret ? 'A secret stamp' : s.en, h('div.bigpress' + (ts ? '' : '.empty'), { style: `--tilt:${lines.seed(s.id) % 9 - 4}deg` }, print(s, { got: !!ts, big: true })),
    secret ? [h('h2', 'A secret stamp'), h('p', quest ? `One of the endings of “${s.group}”. Which one is for you to find out.` : 'This one is a surprise. It turns up when you least expect it.')] : [s.ja && h('p.stampname', jp(s.kana ? `${s.ja}[${s.kana}]` : s.ja), sayBtn(bare(s.ja), 'Hear the name')), h('h2', s.en), sp && h('p.finishtag', { 'data-finish': s.design.finish }, sp),
      ts ? h('p', s.story) : null, h('p', h('strong', ts ? 'How it’s earned: ' : 'How to earn it: '), (ts && s.did) || s.how || 'The owner of the server gives this one', '.'), train && h('p', h('strong', 'Best train here: '), train + '.'), ts && h('p.muted', `Collected on ${date(ts)}.`), s.server && h('p.muted', `From ${s.server}.`),
      ts && s.words?.length > 0 && h('section', h('h3', 'Words in this stamp'), h('ul.swords', s.words.map(([ja, en]) => h('li', jp(ja), h('span', en), sayBtn(bare(ja), 'Hear it')))))], link);
}

// A part of the book, the special stamps, or what a search found. at: a page number, or the id of a stamp to open at.
function open(page, part, at, see) {
  const parts = sections(), sec = parts.find(p => p.id === part), special1 = part === 'special', search = part === 'find', title = search ? 'Find a stamp' : special1 ? 'Special stamps' : sec.name;
  const pool = search ? allStamps() : special1 ? allStamps().filter(special) : sec.list, where = new Map(parts.map(p => [p.id, p.name])); let size = fits(), first = 0, leaves = [], stamp = see ? at : null;
  if (search) filter = 'all'; const book = h('div.spread'), nav = h('div.turner'), jump = h('div.groups'), note = h('p.muted', { role: 'status' });
  const hits = () => { const q = words.trim().toLowerCase().replace(/'/g, '’'); return pool.filter(s => (filter === 'all' || (filter === 'got') === !!have(s.id)) && (!search || !q || (!hidden(s) && [s.en, s.ja && bare(s.ja), s.kana, s.ja?.replace(/[^\[\]]*?\[([^\]]*)\]/g, '$1'), s.group, where.get(placeOf(s)), ...(s.words || []).flat()].some(x => x?.toLowerCase().includes(q))))); };
  function lay() {
    const by = new Map(); for (const s of hits()) { const g = search || special1 ? where.get(placeOf(s)) : s.group || sec.name; if (!by.has(g)) by.set(g, []); by.get(g).push(s); }
    const LEVEL = ['N5', 'N4', 'N3', 'N2', 'N1'], order = [...by]; if (order.every(([g]) => LEVEL.includes(g))) order.sort((a, b) => LEVEL.indexOf(a[0]) - LEVEL.indexOf(b[0]));
    leaves = []; for (const [g, list] of order) { list.sort((a, b) => hidden(a) - hidden(b)); const n = Math.ceil(list.length / size.per); for (let i = 0; i < n; i++) leaves.push({ g, list: list.slice(i * size.per, (i + 1) * size.per), at: i, n, got: list.filter(s => have(s.id)).length, of: list.length, top: list[i * size.per].id }); }
    fill(jump, by.size > 1 && h('label', h('span', 'Jump to'), h('select', { onchange: e => turn(leaves.findIndex(l => l.g === e.target.value), true) }, order.map(([g]) => h('option', { value: g }, g))))); note.textContent = search && words.trim() ? `${hits().length || 'None'} found` : '';
  }
  const leaf = (l, side) => l ? h('section.leaf.' + side, { 'aria-label': `${l.g}, page ${l.at + 1} of ${l.n}` }, h('h2', l.g, h('small', `${l.got} of ${l.of}`)), h('ul.prints', { style: `--across:${size.across}` }, l.list.map(s => cell(s, stamp))), h('span.folio', { 'aria-hidden': 'true' }, leaves.indexOf(l) + 1)) : h('section.leaf.blank.' + side, { 'aria-hidden': 'true' });
  const step = () => (size.two ? 2 : 1);
  function draw() {
    first = Math.max(0, Math.min(first, leaves.length - 1)); if (size.two) first -= first % 2; if (!leaves.length) { fill(book, h('section.leaf.left', h('div.nostamps', mike('think', 110), h('p', search ? 'No stamp by that name. Try another word, in English or Japanese.' : filter === 'got' ? 'Nothing here yet. Choose All to see what you could find.' : filter === 'not' ? 'You’ve found every one of these!' : S.data.ownStamps?.secret ? 'There are only surprises here so far.' : 'Nothing here yet.')))); fill(nav); return; }
    fill(book, leaf(leaves[first], 'left'), size.two && leaf(leaves[first + 1], 'right')); const last = Math.min(leaves.length, first + step()), b = (d, t, off) => h('button.btn', { type: 'button', 'data-step': d, disabled: off, onclick: () => turn(first + d * step()) }, t);
    fill(nav, leaves.length > step() && [b(-1, '‹ Back', first === 0), h('span', { role: 'status' }, last - first > 1 ? `Pages ${first + 1} and ${last} of ${leaves.length}` : `Page ${first + 1} of ${leaves.length}`), b(1, 'Next ›', first + step() >= leaves.length)]); const s = jump.querySelector('select'); if (s) s.value = leaves[first].g;
  }
  function turn(to, quiet) {
    to = Math.max(0, Math.min(to, leaves.length - 1)); if (size.two) to -= to % 2; if (to === first) return; const on = document.activeElement?.dataset?.step, dir = to > first ? 1 : -1, old = [...book.children]; first = to; stamp = null; sfx('page-turn');
    const sheetOf = !still() && old[dir > 0 ? old.length - 1 : 0]?.cloneNode(true); draw(); if (sheetOf) { sheetOf.classList.add('turning', dir > 0 ? 'fwd' : 'back'); sheetOf.setAttribute('aria-hidden', 'true'); sheetOf.querySelectorAll('button').forEach(b => (b.disabled = true)); book.append(sheetOf); setTimeout(() => sheetOf.remove(), 480); }
    if (on && !quiet) (nav.querySelector(`[data-step="${on}"]:not(:disabled)`) || nav.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
    if (!search) history.replaceState(null, '', `#/stamps/${part}/${first + 1}`);
  }
  const chips = h('div.chips', { role: 'group', 'aria-label': 'Show' }, [['all', 'All'], ['got', 'Collected'], ['not', 'Still to find']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(filter === k), onclick: e => { filter = k; chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); first = 0; lay(); draw(); } }, t)));
  const input = search && h('input.type', { type: 'search', value: words, placeholder: 'A name, a word or a line', 'aria-label': 'Find a stamp', oninput: () => { words = input.value; first = 0; lay(); draw(); } });
  const got = pool.filter(s => have(s.id)).length, secrets = part === 'own' && S.data.ownStamps?.secret;
  add(page, h('div.bookhead', h('a.backlink', { href: '#/stamps/front' }, 'Front page'), h('h1', title), h('p.muted', search ? 'Search every stamp in the book.' : special1 ? 'Printed in silver, gold or shimmering ink. They take more work, or a little curiosity.' : sec.about, !search && ` You have ${got} of ${pool.length}.`, secrets > 0 && ` And ${secrets === 1 ? 'a surprise' : secrets + ' surprises'}.`)), h('div.bookbar', input, chips, jump, note), h('div.book3', tabs(part, parts), h('div.bookin', book, nav)));
  lay(); if (see) first = Math.max(0, leaves.findIndex(l => l.list.some(s => s.id === at))); else if (/^\d+$/.test(at)) first = at - 1; if (!see && at === '' && !search) filter === 'all' || chips.firstChild.click(); draw(); setTimeout(() => { showTab(page); if (see) page.querySelector('.marked')?.scrollIntoView({ block: 'center' }); if (search && matchMedia('(pointer:fine)').matches) input.focus(); });

  // Arrow keys and swipes turn the page too. The buttons always can.
  const key = e => { if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; const to = { ArrowRight: first + step(), ArrowLeft: first - step(), Home: 0, End: leaves.length - 1 }[e.key]; if (to === undefined || to < 0 || to >= leaves.length || (e.target.closest?.('nav'))) return; e.preventDefault(); turn(to); };
  let from = null; book.addEventListener('touchstart', e => { from = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
  book.addEventListener('touchend', e => { if (!from) return; const t = e.changedTouches[0], x = t.clientX - from[0], y = t.clientY - from[1]; from = null; if (Math.abs(x) > 50 && Math.abs(x) > 2 * Math.abs(y)) { const to = first + (x < 0 ? 1 : -1) * step(); if (to >= 0 && to < leaves.length) turn(to); } }, { passive: true });
  const resize = () => { const n = fits(); if (n.two === size.two && n.per === size.per) return; const top = leaves[first]?.top; size = n; lay(); first = Math.max(0, leaves.findIndex(l => l.list.some(s => s.id === top))); draw(); };
  addEventListener('keydown', key); addEventListener('resize', resize); const stop = () => { removeEventListener('keydown', key); removeEventListener('resize', resize); removeEventListener('hashchange', stop); }; stopLast = stop; setTimeout(() => addEventListener('hashchange', stop));
}
