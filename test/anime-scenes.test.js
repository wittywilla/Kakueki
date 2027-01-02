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
// The things drawn for one series, in client/anime-sets-n1.js and the others like it.
for (const [word, by] of Object.entries({ map: 'n1oldmap', lake: 'n1lowlake n1bellbank n1fogbank n1bankmoon', track: 'n1moonstation n1lowstation n1lowlake n1sumiko n1nightshot n1oldmap n1lineday n1lineopen n1linedusk n1linewax n1linewane', window: 'n1lineday n1lineopen n1linedusk office n1redtrain n1redshut n1redwindow n1linewax n1linewane n1village n1moonwindow', 'piece of paper': 'n1staffonly', ruler: 'n1rulerback n1rulerchip', 'paw prints?': 'n1pawsheet n1railpaws', page: 'n1roster n1consentflat n1crewlist n1ledgerfixed', 'Mike|cat': 'n1nightshot', 'seal': 'n1roster n1consent', form: 'n1loanform', counter: 'kitchen', glass: 'glass n1jar', clock: 'n1clock013 clock alarm', Sasaki: 'n1grave n1consent', 'Gen': 'n1roster', list: 'n1roster n1crewlist', platform: 'n1village n1villagelight n1lowstation n1moonstation n1redtrain n1redshut', carriage: 'n1redtrain n1redshut', train: 'n1redtrain n1redshut', 'photo(graph)?': 'n1framedown n1frameback n1schoolphoto n1photocorner n1photoback n1sumiko', 'fish-shaped cake': 'n1redwindow n1sumiko n1halves', door: 'n1redtrain n1redshut n1sill n1lowhouse n1front n1fronthalf n1tophouse', phone: 'n1message n1receiver' })) { const k = Object.keys(SHOWN).find(k => k === word || k.replace(/\(.*|\|.*/, '') === word); SHOWN[k ?? word] = (SHOWN[k] || '') + ' ' + by; }
// Named in the words on purpose, but not in the picture: who somebody is pointing at, or what has just gone.
const UNSEEN = { 'n4-01.txt': [/The train has gone/] };
const drawn = x => { const all = new Set([x.bg, x.weather]), q = o => { if (!o) return; for (const v of [].concat(o.hold || [])) all.add(Array.isArray(v) ? v[0] : v); for (const k of ['wear', 'hat', 'feet', 'pose']) if (o[k]) all.add(o[k]); if (o.gloves) all.add('gloves'); };
  for (const p of x.prop || []) all.add(p[0]); for (const w of x.who || []) { all.add(w[0]); q(w[3]); } for (const t of x.steps) { if (t.t === 'prop') all.add(t.prop[0]); if (t.t === 'fig') { all.add(t.name); q(t.q); } if (t.t === 'weather') all.add(t.name); } return all; };
export function missing(x) { const all = drawn(x), out = []; for (const [word, by] of Object.entries(SHOWN)) { const m = x.alt.match(new RegExp(`(?<![\\w-])(?:${word})(?![\\w-])`)); if (m && !by.split(' ').some(n => all.has(n))) out.push(m[0]); } return out; }

for (const f of fs.readdirSync(DIR).filter(f => /^n\d.*\.txt$/.test(f))) test(`${f}: everything a scene's description names is in its picture`, () => {
  const m = parseStories(fs.readFileSync(new URL(f, DIR), 'utf8')).stories[0], scenes = [...m.scenes, ...(m.endings || []).flatMap(e => e.scenes), ...(m.always?.scenes || []), ...(m.next?.scenes || [])]; assert.ok(scenes.length > 10);
  assert.deepEqual(scenes.filter(x => !(UNSEEN[f] || []).some(r => r.test(x.alt))).map(x => [x.alt, missing(x)]).filter(([, l]) => l.length), []);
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
