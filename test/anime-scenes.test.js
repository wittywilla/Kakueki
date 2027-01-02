// What a scene's description says is there has to be in its picture: the description is read aloud to people who can't see it, and the story leans on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseStories } from '../client/story-text.js';
import { cel, place } from '../client/anime-art.js';
import { NAMES, placed } from '../client/manga-art.js';
const DIR = new URL('../client/anime/', import.meta.url);
// A thing that a description can name, and everything that draws it: a prop, something held or worn, a figure, a pose or a place that has one in it.
const SHOWN = {
  'armchair': 'armchair', 'low table': 'lowtable', 'desk': 'desk stampdesk tabletop', 'bench': 'bench', 'counter|drinks stand': 'stall stand counter tabletop', 'drinks machine': 'vending', 'ink pad': 'inkpad stampdesk',
  'book(?!s|case)': 'stampbook openbook pawold pawpage lastpage book sketchbook', 'sketchbook': 'sketchbook', 'paw prints?': 'pawold pawpage', 'page': 'openbook pawold pawpage lastpage', 'ledgers': 'ledgers', 'photo(graph)?': 'classphoto',
  'envelope': 'resignation resignback envelope', 'letter, unfolded': 'rejected', 'red pen(?!cil)': 'rejected', 'tray': 'tray', 'mailbag': 'mailbag envelopebag', 'form': 'form formflat formblankflat formsealedflat formsealed', 'seal': 'hanko form', 'list': 'slip namelist', 'floor plan': 'trainplan',
  'diagram|slanting lines|huge sheet': 'diagram', 'ruler': 'ruler', 'red pencil': 'redpencil', 'map': 'lakemap map', 'finger': 'finger finger2', 'ticket(?! gate)': 'ticket oldticket', 'lamps?(?!s)': 'lamp oldcarriage', 'cardboard boxes': 'box',
  'cups?': 'papercup papercuphot tea', 'bowl of tea': 'teabowl', 'tea': 'tea teabowl', 'fish-shaped cake': 'taiyaki', 'suitcase': 'suitcase', 'briefcase|bag': 'bag taiyakibag mailbag', 'phone': 'phone', 'umbrellas?': 'umbrella lostoffice', 'newspaper': 'news', 'piece of paper|sign': 'memo sketchbook', 'watch(?!es)': 'stopwatch', 'clock': 'clockfive clockeight',
  'hat': 'sun hat', 'scarf': 'scarf ears', 'flat cap': 'flat', 'station(master\'s)? cap': 'mike', 'coat': 'overcoat coat', 'apron': 'apron', 'uniform': 'uniform', 'suit(?!case)': 'boss', 'tie': 'penda', 'gloves?': 'gloves finger2 oldticket', 'slippers': 'slippers', 'glass(?!es)': 'lasttrainwindow',
  'train(?! to| has gone|\'s train)': 'train trainopen trainshut lasttrain lasttrainopen lasttrainwindow carriage trainplan cab', 'doorway': 'doorway', 'door(?!way|s)': 'doorway shutdoor lostoffice', 'doors': 'trainopen trainshut lasttrain lasttrainopen lasttrainwindow', 'window': 'library oldline oldlineopen carriage window', 'shelves': 'lostoffice library', 'track(?!s)|rails': 'track oldline oldlineopen', 'gate': 'gate', 'lake': 'lake', 'beach|sea': 'beach', 'park': 'park carriage', 'platform': 'station platform trainopen lasttrain cab', 'corridor': 'corridor', 'library': 'library', 'carriage': 'carriage oldcarriage',
  'rain(y)?': 'rain', 'petals': 'petals', 'gust': 'wind', 'snail|Maimai': 'maimai', 'robot|Ponkotsu': 'ponkotsu', 'Mike|cat': 'mike', 'Penda': 'penda', 'Kumada|bear': 'kumada', 'Mimi|rabbit(?! on)': 'mimi', 'Haru(?!\'s feet)': 'haru', 'Grandma': 'gran', 'Mei(?!\'s side)': 'mei', 'Gen': 'jii', 'Sasaki|Ōgami': 'boss', 'Tadokoro': 'clerk', 'Tsukishima': 'mei', 'Aoki|Ken': 'ken',
};
// Drawn in anime-sets-zero.js, for people new to Japanese.
const ZERO = { newspaper: 'x0news x0newssnow x0newslap', quilt: 'x0quilt x0quiltsnow x0folded x0foldquilt', orange: 'x0mikan n3mikan n3mikanbag n3casemikan n3notes', 'snow cat': 'x0snowcat', moon: 'x0moon', bird: 'bird', tea: 'tea', scarf: 'x0scarf x0scarfon x0folded', 'Yamada': 'boss', bear: 'kumada', 'piece of paper|sign': 'x0sign', 'child(?!\'s)': 'kid', 'coat': 'overcoat', 'cups?': 'tea' };
for (const [word, by] of Object.entries(ZERO)) SHOWN[word] = [SHOWN[word], by].filter(Boolean).join(' ');
// Drawn for the N3 series (anime-sets-n3.js).
for (const [word, more] of Object.entries({ 'umbrellas?': 'n3redumbrella n3redheld n3rackone n3racksignone n3handle n3rack n3racksign n3sign', 'piece of paper|sign': 'n3sign n3signdown n3racksign n3racksignone n3number', 'tea': 'papercup papercuphot', 'briefcase|bag': 'n3mikanbag', 'phone': 'n3ringing n3phonetable' })) SHOWN[word] += ' ' + more;
// Drawn in anime-sets-n5.js.
const N5 = {
  'piece of paper|sign': 'n5quiet n5lunch n5over n5farover', 'book(?!s|case)': 'n5page2 n5fishbook', 'Mike|cat': 'n5rock', 'Haru(?!\'s feet)': 'n5paper', 'photo(graph)?': 'n5longago', 'page': 'n5page2 n5page3 n5page3oil n5page4 n5last3 n5last4',
  'desk': 'n5over n5farover', 'tray': 'n5stall n5oilystamp', 'stall': 'n5stall', 'bench': 'n5kids', 'coins': 'n5coins', 'river': 'n5river n5midriver', 'boat': 'n5boat n5farboat',
  'croquettes?': 'n5croquette n5half n5halves n5stall n5oilystamp n5page3', 'taiyaki': 'taiyaki', 'plant': 'n5bigplant n2bush', 'mountain of books': 'n5books', 'notepad': 'n5pad',
};
for (const [word, by] of Object.entries(N5)) SHOWN[word] = [SHOWN[word], by].filter(Boolean).join(' ');
// Drawn for the N4 series (anime-sets-n4.js).
for (const [word, more] of Object.entries({ 'form': 'n4resume', 'piece of paper|sign': 'n4wet n4poster' })) SHOWN[word] = [SHOWN[word], more].filter(Boolean).join(' ');
// Drawn in anime-sets-new-n5.js.
const XN5 = { clock: 'xn5entry', 'door(?!way|s)': 'xn5dining xn5entry', doors: 'xn5dining', 'piece of paper|sign': 'xn5sign xn5slipc' }, NEW_N5 = { Yamada: 'jii', table: 'xn5table xn5under xn5hill lowtable table', plates: 'xn5curry', plate: 'xn5curry xn5plate xn5bread1 xn5bread2 xn5bread3', bread: 'xn5bread1 xn5bread2 xn5bread3 xn5hill xn5bun xn5ghostbun xn5tray xn5bakery', crumbs: 'xn5crumbs xn5plate', 'notes?(?! and)': 'xn5notea xn5noteb xn5notec xn5noteask xn5notehot xn5notenot xn5notehome xn5noteunder xn5noteday xn5notelook xn5noteok xn5slip xn5slipc memo', notebook: 'memo', shoes: 'xn5entry', 'shoe cupboard': 'xn5entry', blanket: 'xn5blanket blanket', flashlight: 'xn5torch', oven: 'xn5bakery', shelves: 'xn5bakery', yukata: 'yukata', tray: 'xn5tray', 'cup of tea': 'tea', curry: 'xn5curry', mop: 'xn5legsmop xn5mop', washing: 'xn5laundry', thermometer: 'xn5thermo', porridge: 'xn5okayu', ice: 'xn5ice', socks: 'xn5blanket', legs: 'xn5legs xn5legsmop', telephone: 'phone', pencil: 'redpencil' };
const LABELS = 'xn5lwindow xn5lclock xn5lphoto xn5ltable xn5lperson xn5lbox', KOKO = { clock: 'xn5living clock', 'photo(graph)?': 'xn5living classphoto', robot: 'mame xn5mirrorkoko xn5mirrorwave', window: 'xn5living', cupboard: 'xn5living', box: 'xn5parcel xn5openbox xn5lbox', table: 'lowtable', 'teacups?': 'xn5redcup xn5bluecup', cup: 'xn5redcup xn5bluecup', telephone: 'xn5oldphone', key: 'xn5key xn5keytag', heart: 'xn5heart xn5heartopen xn5heartlights', keyhole: 'xn5heart xn5heartlights', mirror: 'xn5mirror xn5mirrorkoko xn5mirrorwave', shoe: 'n2shoe', 'alarm clock': 'alarm', pencil: 'pen redpencil', 'piece of paper|sign': 'paper xn5repair' };
for (const [word, by] of Object.entries(XN5)) SHOWN[word] = [SHOWN[word], by].filter(Boolean).join(' ');
// Named in the words on purpose, but not in the picture: who somebody is pointing at, or what has just gone.
const UNSEEN = { 'n4-01.txt': [/The train has gone/] };
const drawn = x => { const all = new Set([x.bg, x.weather]), q = o => { if (!o) return; for (const v of [].concat(o.hold || [])) all.add(Array.isArray(v) ? v[0] : v); for (const k of ['wear', 'hat', 'feet', 'pose']) if (o[k]) all.add(o[k]); if (o.gloves) all.add('gloves'); };
  for (const p of x.prop || []) all.add(p[0]); for (const w of x.who || []) { all.add(w[0]); q(w[3]); } for (const t of x.steps) { if (t.t === 'prop') all.add(t.prop[0]); if (t.t === 'fig') { all.add(t.name); q(t.q); } if (t.t === 'weather') all.add(t.name); } return all; };
export function missing(x, more = {}) { const all = drawn(x), out = []; for (const [word, by] of Object.entries({ ...SHOWN, ...more })) { const m = x.alt.match(new RegExp(`(?<![\\w-])(?:${word})(?![\\w-])`)); if (m && !by.split(' ').some(n => all.has(n))) out.push(m[0]); } return out; }

for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.txt') && !/^(series|new-)/.test(f))) test(`${f}: everything a scene's description names is in its picture`, () => {
  const m = parseStories(fs.readFileSync(new URL(f, DIR), 'utf8')).stories[0], scenes = [...m.scenes, ...(m.endings || []).flatMap(e => e.scenes), ...(m.always?.scenes || []), ...(m.next?.scenes || [])]; assert.ok(scenes.length > 7);
  assert.deepEqual(scenes.filter(x => !(UNSEEN[f] || []).some(r => r.test(x.alt))).map(x => [x.alt, missing(x, /^half-past-three-/.test(f) ? NEW_N5 : /^koko-/.test(f) ? KOKO : {})]).filter(([, l]) => l.length), []);
});
test('the check notices a thing that was left out', () => assert.deepEqual(missing({ alt: 'Haru sits at a low table.', bg: 'room', who: [['haru', 170, 'plain', {}]], steps: [] }), ['low table']));

test('everybody is drawn in color, in every mood, with pink heart eyes', () => {
  for (const name of NAMES.figures) for (const mood of NAMES.moods) {
    const [f] = placed({ cam: 'wide', who: [[name, 170, mood, {}]] }), s = cel(f);
    assert.ok(typeof s === 'string' && s.length > 500 && !/undefined|NaN/.test(s), `${name} ${mood} is missing`);
    if (mood === 'love') assert.match(s, /#F0506E/, `${name} has the wrong heart eyes`);
  }
});
test('places keep their own colors: blue sea, green trees, a red torii, and a moon in the library only at night', () => {
  assert.match(place('beach', true), /M-10 210V[^>]*fill="#F7E3B0"/); assert.match(place('shrine', true), /M45 162L50[^>]*fill="#E5573F"/);
  assert.match(place('park', true), /M112 208Q150[^>]*fill="#EBD9B4"/); assert.match(place('class', true), /#3F6B57/);
  for (const wide of [true, false]) { assert.match(place('shrine', wide), /<rect x="140" y="92"[^>]*fill="#6B4A38"/); assert.match(place('mountain', wide), /<rect x="-12" y="127"[^>]*fill="#B5D59A"\/><path d="M-10 128L52/); }
  assert.match(place('library', true, 'night'), /#2E3468.*#FFF3C4/s); assert.doesNotMatch(place('library', true), /#2E3468/);
});
