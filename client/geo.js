// Around Japan: the page with the map that fills in, the train journey, the lessons, and the list of every place.
import { h, fill, go, S, sheet } from './core.js';
import { play, summary } from './learn.js';
import { pickForm } from './drills.js';
import { mike } from './mascot.js';
import { japan, nameSpot } from './japan-art.js';
import { G, describe, langPicks, met, places, prefOf, prefs, setPrefs, teachPlace } from './geo-ask.js';
import { MODES } from './geo-play.js';

const at = id => S.items.get('pl:' + id);
// The line runs from Hokkaido to Okinawa. Each leg is one short lesson, and a region is introduced when the train gets there.
const LINE = [['hokkaido', [1]], ['tohoku', [2, 3, 5], [6, 4, 7]], ['kanto', [8, 9, 10, 11], [12, 13, 14]], ['chubu', [22, 19, 20], [15, 16, 17, 18], [21, 23]], ['kansai', [24, 25, 26], [29, 30, 27, 28]], ['chugoku', [31, 32, 35], [34, 33]], ['shikoku', [37, 36, 39, 38]], ['kyushu', [44, 40, 41, 42], [43, 45, 46, 47]]];
export const legs = () => LINE.flatMap(([r, ...ls]) => ls.map((ns, i) => ({ region: r, items: [!i && at('r-' + r), ...ns.map(prefOf), ns[0] === 1 && at('sapporo')].filter(Boolean) })));
const ROUTE = LINE.flatMap(([, ...ls]) => ls.flat());
const SETS = [['capitals', 'Prefecture capitals', '県庁所在地', () => places('city').filter(p => p.capital)], ['cities', 'More cities', '市', () => places('city').filter(p => !p.capital)], ['seas', 'Seas, straits and bays', '海', () => places(['sea', 'strait', 'bay'])], ['water', 'Rivers and lakes', '川', () => places(['river', 'lake'])], ['land', 'Mountains and plains', '山', () => places(['mountain', 'plain'])], ['islands', 'Islands and peninsulas', '島', () => places(['island', 'peninsula'])], ['climate', 'Climate', '天', () => places('climate')]];

// Everything is shown before it's asked about: two at a time, then all of them again in another way.
export function lessonSteps(items) {
  const steps = [{ goal: [mike('cheer', 110), h('h1', 'On this leg'), h('ul.gleg', items.map(p => h('li', h('span', { lang: 'ja' }, p.word), h('span.muted', p.en))))] }], first = [];
  for (let i = 0; i < items.length; i += 2) { const two = items.slice(i, i + 2); steps.push(...two.map(teach => ({ teach }))); first.push(...two); steps.push(...two.map(p => ({ item: p, make: () => ({ ...(G.placeFind(p) || G.placeName(p)), kind: 'placeFind' }) }))); }
  return [...steps, ...first.map(p => ({ item: p, make: c => pickForm(p, 'check', c) }))];
}
function lesson(items, title, jpTitle, more) { play({ title, steps: lessonSteps(items), back: '#/places', source: 'lesson', onDone: list => summary({ title, jpTitle, list, back: '#/places', more: [more?.()] }) }); }
export const nextLeg = () => legs().findIndex(l => l.items.some(p => !met(p)));
export function journey() {
  const n = nextLeg(); if (n < 0) return go('#/places'); const l = legs()[n], left = l.items.filter(p => !met(p));
  lesson(left, `Leg ${n + 1} of ${legs().length}`, left.at(-1).word, () => (nextLeg() < 0 ? null : h('button.btn.main.wide', { onclick: journey }, 'Ride the next leg')));
}
const SIZE = 4, nextOf = set => set[3]().filter(p => !met(p)).slice(0, SIZE);
function study(set) { const next = nextOf(set), again = () => nextOf(set).length > 0 && h('button.btn.main.wide', { onclick: () => study(set) }, 'Learn the next ones'); if (next.length) return lesson(next, set[1], set[2], again); go('#/places/all'); }

const seen = list => list.filter(met).length, count = (list, what) => `${seen(list)} of ${list.length} ${what}`;
// Where the line goes, with the train at the last stop that's been reached.
function track() {
  const k = ROUTE.map(nameSpot), done = ROUTE.filter(n => met(prefOf(n))).length, d = p => p.map((q, i) => (i ? 'L' : 'M') + q.map(v => v.toFixed(1)).join(' ')).join(''), here = k[Math.max(0, done - 1)];
  return `<path class="jroute" d="${d(k)}"/>${done > 1 ? `<path class="jroute done" d="${d(k.slice(0, done))}"/>` : ''}<g transform="translate(${here.map(v => v.toFixed(1)).join(' ')})"><circle class="jtrainback" r="19"/><path class="jtrain" d="M-9-9Q0-13 9-9V5Q9 8 6 8H-6Q-9 8-9 5zM-6-6V0H6V-6zM-6 11L-3 8M6 11L3 8"/></g>`;
}
const learned = n => (met(prefOf(n)) ? 'got' : 'dim');
export function placesPage(page, tab) {
  if (tab === 'all') return atlasPage(page);
  const all = places('pref'), n = nextLeg(), l = legs(), pr = prefs(), pic = h('div.jboard.jhome'); pic.innerHTML = japan({ say: `Map of Japan. ${count(all, 'prefectures')} are colored in.`, paint: learned, water: false, over: track(), hills: [[568, 722, 1.2]] }); // fixed markup only
  const tile = (m, on) => h('button.tile', { onclick: on }, h('span.roundel', { lang: 'ja', 'aria-hidden': 'true' }, m.jp), h('span', h('strong', m.title), h('small', m.text)));
  fill(page, h('header.phero', h('div', h('h1', 'Around Japan'), h('p.muted', 'Ride the length of the country and get to know it. The map fills in as you go.')), mike('cheer', 104)),
    h('div.ghome', h('section.panel.gmap', { 'aria-label': 'Your map' }, pic, h('p.gcount', h('strong', count(all, 'prefectures')), h('span.muted', ` ${seen(places())} of ${places().length} places in all`))),
      h('div.gside', h('section.panel', h('h2', 'The long way down'), n < 0 ? h('p', 'You\'ve been to all 47 prefectures!') : h('p', `${n ? 'Next' : 'First'} stops: ${l[n].items.filter(p => !met(p)).map(p => p.en).join(', ')}.`), n >= 0 && h('button.btn.main.wide', { onclick: journey }, n ? `Ride leg ${n + 1} of ${l.length}` : 'Start the journey'), h('a.btn.quiet.wide', { href: '#/places/all' }, 'See every place')),
        h('section.panel.glangs', h('h2', 'Language'), langPicks()))),
    h('section', h('h2', 'Play'), h('p.muted', 'Games only use places you\'ve met. If one slips, it comes back for review.'), h('div.tiles', MODES.map(m => tile(m, () => start(m)))), h('label.switch.panel', h('input', { type: 'checkbox', checked: pr.timed, onchange: e => setPrefs({ timed: e.target.checked }) }), h('span', h('strong', 'Time the quick round'), h('small', 'Shows how long you took. There\'s no limit, and "Take your time" turns it off.')))),
    h('section', h('h2', 'Learn more places'), h('div.tiles', SETS.map(s => tile({ jp: s[2][0], title: s[1], text: seen(s[3]()) === s[3]().length ? 'All met. Look through them' : count(s[3](), 'met') }, () => study(s))))),
    h('section', h('h2', 'Kanji in place names'), h('div.panel', kanjiTable())),
    h('p.credit.muted', 'Map: made from "National Land Numerical Information (Administrative Areas)", Ministry of Land, Infrastructure, Transport and Tourism of Japan (CC BY 4.0), simplified. Lake Biwa: Natural Earth. Rivers and other lakes are drawn by hand, so don\'t navigate by them. Facts were checked against official sources, but no native speaker has looked over the Japanese yet. ', h('a', { href: 'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html', target: '_blank', rel: 'noopener' }, 'Where the map comes from')));
}
function start(m) {
  const have = places(m.types).filter(met).length; if (have >= m.need) return m.play();
  const close = sheet(m.title, mike('wave', 96), h('h2', m.title), h('p', `This one needs ${m.need} ${m.what} you've met, and you've met ${have || 'none'} so far.`), h('button.btn.main.wide', { onclick: () => { close(); m.set ? study(SETS.find(s => s[0] === m.set)) : journey(); } }, 'Meet some now'));
}
// The characters that say what kind of place it is, and the different ways each is read.
const KANJI = [['都', 'と', 'metropolis, only 東京都', '東京都'], ['道', 'どう', 'only 北海道', '北海道'], ['府', 'ふ', 'urban prefecture: 大阪 and 京都', '京都府'], ['県', 'けん', 'prefecture, the other 43', '青森県'], ['市', 'し', 'city', '札幌市'], ['区', 'く', 'ward', '新宿区'], ['町', 'まち, ちょう', 'town, and parts of cities'], ['海', 'うみ, かい', 'sea', '瀬戸内海'], ['川', 'かわ, がわ', 'river', '石狩川'], ['山', 'やま, さん, ざん, せん', 'mountain', '大山'], ['島', 'しま, じま, とう', 'island', '宮古島'], ['湖', 'みずうみ, こ', 'lake', '琵琶湖'], ['湾', 'わん', 'bay', '東京湾'], ['半島', 'はんとう', 'peninsula', '能登半島']];
const kanjiTable = () => [h('dl.gkanji', KANJI.map(([k, r, en, eg]) => { const p = eg && places().find(x => x.word === eg); return h('div', h('dt', { lang: 'ja' }, k), h('dd', h('b', { lang: 'ja' }, r), ' ', h('span', en), p && h('small', { lang: 'ja' }, `${p.word}（${p.kana}）`))); })), h('p.muted', 'Place names often keep old readings, so nobody can be sure of a new one from its kanji. Learn each name with its sound.')];

// ---- every place, in words ----
const row = p => h('li', h('button', { onclick: () => sheet(p.en, teachPlace(p)) }, h('span', { lang: 'ja' }, p.word), h('span.muted', p.en), h('span.gmet', met(p) ? '✓ Met' : '')));
function atlasPage(page) {
  const box = (title, list, note) => h('details.panel.gbook', h('summary', h('strong', title), h('span.muted', count(list, 'met'))), note && h('p.muted', note), h('ul.items', list.map(row)));
  fill(page, h('header.phero', h('div', h('h1', 'Every place'), h('p.muted', 'Everything on the map, as a list. Open one to read about it and see where it is.')), mike('read', 104)), h('h2', 'Prefectures by region'),
    places('region').map(r => box(r.en, [r, ...r.in.map(prefOf)], `${describe(r, 'all')} on the map.`)), h('h2', 'Everything else'), SETS.map(s => box(s[1], s[3]())), h('a.btn.wide', { href: '#/places' }, 'Back to the map'));
}
