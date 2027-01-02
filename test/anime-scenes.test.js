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
  'armchair': 'armchair', 'low table': 'lowtable', 'desk': 'desk stampdesk tabletop', 'bench': 'bench', 'counter|drinks? stand': 'stall stand counter tabletop', '(?:drinks|vending) machine': 'vending', 'ink pad': 'inkpad stampdesk',
  'book(?!s|case)': 'stampbook openbook pawold pawpage lastpage book sketchbook', 'sketchbook': 'sketchbook', 'paw prints?': 'pawold pawpage', 'page': 'openbook pawold pawpage lastpage', 'ledgers': 'ledgers', 'photo(graph)?': 'classphoto',
  'envelope': 'resignation resignback envelope', 'letter, unfolded': 'rejected', 'red pen(?!cil)': 'rejected', 'tray': 'tray', 'mailbag': 'mailbag envelopebag', 'form': 'form formflat formblankflat formsealedflat formsealed', 'seal': 'hanko form', 'list': 'slip namelist', 'floor plan': 'trainplan',
  'diagram|slanting lines|huge sheet': 'diagram', 'ruler': 'ruler', 'red pencil': 'redpencil', 'map': 'lakemap map', 'finger': 'finger finger2', 'ticket(?! gate)': 'ticket oldticket', 'lamps?(?!s)': 'lamp oldcarriage', 'cardboard boxes': 'box',
  'cups?': 'papercup papercuphot tea', 'bowl of tea': 'teabowl', 'tea': 'tea teabowl', 'fish-shaped cake': 'taiyaki', 'suitcase': 'suitcase', 'briefcase|bag': 'bag taiyakibag mailbag', 'phone': 'phone', 'umbrellas?': 'umbrella lostoffice', 'newspaper': 'news', 'piece of paper|sign': 'memo sketchbook', 'watch(?!es)': 'stopwatch', 'clock': 'clockfive clockeight',
  'hat': 'sun hat', 'scarf': 'scarf ears', 'flat cap': 'flat', 'station(master\'s)? cap': 'mike', 'coat': 'overcoat coat', 'apron': 'apron', 'uniform': 'uniform', 'suit(?!case)': 'boss', 'tie': 'penda', 'gloves?': 'gloves finger2 oldticket', 'slippers': 'slippers', 'glass(?!es)': 'lasttrainwindow',
  'train(?! to| has gone|\'s train)': 'train trainopen trainshut lasttrain lasttrainopen lasttrainwindow carriage trainplan cab', 'doorway': 'doorway', 'door(?!way|s)': 'doorway shutdoor lostoffice', 'doors': 'trainopen trainshut lasttrain lasttrainopen lasttrainwindow', 'window': 'library oldline oldlineopen carriage window', 'shelves': 'lostoffice library', 'track(?!s)|rails': 'track oldline oldlineopen', 'gate': 'gate', 'lake': 'lake', 'beach|sea': 'beach', 'park': 'park carriage', 'platform': 'station platform trainopen lasttrain cab', 'corridor': 'corridor', 'library': 'library', 'carriage': 'carriage oldcarriage',
  'rain(y)?': 'rain', 'petals': 'petals', 'gust': 'wind', 'snail|Maimai': 'maimai', 'robot|Ponkotsu': 'ponkotsu', 'Mike|cat': 'mike', 'Penda': 'penda', 'Kumada|bear': 'kumada', 'Mimi|rabbit(?! on)': 'mimi', 'Haru(?!\'s feet)': 'haru', 'Grandma': 'gran', 'Mei(?!\'s side)': 'mei', 'Gen': 'jii', 'Sasaki|Ōgami': 'boss', 'Tadokoro': 'attendant', 'Tsukishima': 'mei', 'Aoki|Ken': 'ken',
};
// Drawn in anime-sets-zero.js, for people new to Japanese.
const ZERO = { newspaper: 'x0news x0newssnow x0newslap', quilt: 'x0quilt x0lapquilt x0quiltsnow x0folded x0foldquilt', '(?<!something )orange': 'x0mikan n3mikan n3mikanbag n3casemikan n3notes', 'snow cat': 'x0snowcat', moon: 'x0moon', bird: 'bird', tea: 'tea', scarf: 'x0scarf x0scarfon x0folded', 'Yamada': 'boss', bear: 'kumada', 'piece of paper|sign': 'x0sign', 'child(?!\'s| was)': 'kid', 'coat': 'overcoat', 'cups?': 'tea' };
for (const [word, by] of Object.entries(ZERO)) SHOWN[word] = [SHOWN[word], by].filter(Boolean).join(' ');
// Drawn for the N3 series (anime-sets-n3.js).
for (const [word, more] of Object.entries({ 'umbrellas?': 'n3redumbrella n3redheld n3rackone n3racksignone n3handle n3rack n3racksign n3sign', 'piece of paper|sign': 'n3sign n3signdown n3racksign n3racksignone n3number', 'tea': 'papercup papercuphot', 'briefcase|bag': 'n3mikanbag', 'phone': 'n3ringing n3phonetable' })) SHOWN[word] += ' ' + more;
// Drawn in anime-sets-n5.js.
const N5 = {
  'piece of paper|sign': 'n5quiet n5lunch n5over n5farover n5hashisign n5starsign', 'book(?!s|case)': 'n5page2 n5fishbook n5last4 n5last5 n5last5b n5last6 n5last7 n5last7b n5last8 n5last8b n5last9 n5last9b n5last10 n5last10b n5last11 n5last11b n5last11c n5deskbook', 'Mike|cat': 'n5rock n5othercat n5eyesother n5notekenzo', 'tunnel': 'n5deep n5dark n5page7', 'Haru(?!\'s feet)': 'n5paper n5last4 n5last5b n5last7 n5eyesharu n5noteharu', 'briefcase|bag': 'n5othercat', 'photo(graph)?': 'n5longago', 'page': 'n5last3 n5last4 n5page2 n5page3 n5page3oil n5page4 n5page4old n5last3 n5last4 n5page5 n5last5 n5last5b n5page6 n5last6 n5page7 n5last7 n5last7b n5page8 n5last8 n5last8b n5page9 n5last9 n5last9b n5page10 n5last10 n5last10b n5last11 n5page11 n5erased n5last11b n5last11c n5waiting n5notemei n5noteharu n5notestamp n5notekenzo n5lastasked',
  'desk': 'n5snowdesk n5over n5farover n5atschool', 'clock': 'n5school', 'gate': 'n5school', 'corridor': 'n5hall', 'foot bath': 'n5pool', 'hourglass': 'n5sand n5sandlow', 'flat stone': 'n5stone', 'basket': 'n5basket', 'pink shell': 'n5shell n5sandmap', 'train(?! to| has gone|\'s train)': 'n5seatrain n5sandline n5localfar n5express n5hilltrain n5tunneltrain n5startrain', 'iron bridge': 'n5bridge', 'lamps?(?!s)': 'n5starstop', 'door(?!way|s)': 'n5house n5houseopen', 'platform': 'n5starstop n5hashi', 'shovel': 'n5shovel', 'sand railroad|railroad made of sand': 'n5sandline n5sandmap', 'notebook': 'n5knote n5notemei n5noteharu n5notestamp n5notekenzo', 'trees?': 'n5snow n5orchard n5bigtree n5notestamp', 'apples?': 'n5cutapple n5orchard n5basket n5notemei n5noteharu n5notekenzo apple', 'tray': 'n5stall n5oilystamp', 'stall': 'n5stall', 'bench': 'n5kids', 'coins': 'n5coins', 'river': 'n5river n5riverfar n5midriver n5shore n5page4 n5page4old', 'beach|sea': 'n5sea n5sandmap n5page9', 'bank': 'n5river n5riverfar n5shore', 'boat': 'n5boat n5farboat n5page4', 'life jackets?': 'n5vest n5vestbig n5vestcat', 'wooden box': 'n5box n5boxopen', 'window': 'nightroom room n5hilltrain n5startrain n5house n5houseopen', 'scarf': 'n5snailscarf scarf',
  'croquettes?': 'n5waiting n5croquette n5half n5halves n5stall n5oilystamp n5page3', 'taiyaki': 'taiyaki', 'plant': 'n5bigplant n2bush', 'mountain of books': 'n5books', 'notepad': 'n5pad',
};
// Words that only My First Local Train checks. In another series, a tree or a notebook is drawn by something else.
const JUST5 = Object.keys(N5).filter(w => !Object.hasOwn(SHOWN, w));
for (const [word, by] of Object.entries(N5)) SHOWN[word] = [SHOWN[word], by].filter(Boolean).join(' ');
// Drawn for the N4 series (anime-sets-n4.js).
for (const [word, more] of Object.entries({ 'form': 'n4resume', '(?<!something )orange': 'n4canmikan', 'piece of paper|sign': 'n4wet n4poster n4rain n4heard', 'hat': 'n4torn n4lining n4grabhat n4flaps ears oneear', 'sketchbook': 'n4bookback', 'window': 'n4bridge', 'lamps?(?!s)': 'n4lamp', 'page': 'n4hear n4creased n4board n4board2 n4board3', 'umbrellas?': 'n4inside n4closed n4yellow n4umbrellas' })) SHOWN[word] = [SHOWN[word], more].filter(Boolean).join(' ');
SHOWN['briefcase|bag'] += ' n2case';
// The things drawn for one series, in client/anime-sets-n1.js and the others like it.
for (const [word, by] of Object.entries({ map: 'n1oldmap', tea: 'n1coldtea', 'cups?': 'n1coldtea', moon: 'n1village n1moonbook n1moonred n1linewax n1linewane n1villagelight n1moonwindow n1moonstation n1bankmoon n1moonhouse n1lineopen', stall: 'n1fishstall', child: 'n1card n1boxlabel', lake: 'n1lowlake n1bellbank n1fogbank n1bankmoon', track: 'n1moonstation n1lowstation n1lowlake n1sumiko n1nightshot n1oldmap n1lineday n1lineopen n1linedusk n1linewax n1linewane', window: 'n1lineday n1lineopen n1linedusk office n1redtrain n1redshut n1redwindow n1linewax n1linewane n1village n1moonwindow', 'piece of paper': 'n1staffonly', ruler: 'n1rulerback n1rulerchip', ledgers: 'n1ledger', 'book(?!s|case)': 'n1ledger n1ledgeropen', 'red pencil': 'redpencil', 'paw prints?': 'n1pawsheet n1railpaws', page: 'n1roster n1consentflat n1crewlist n1ledgerfixed n1stoplog', 'Mike|cat': 'n1nightshot', 'seal': 'n1roster n1consent', form: 'n1loanform', counter: 'kitchen', glass: 'glass n1jar', clock: 'n1clock013 clock alarm', Sasaki: 'n1grave n1consent', 'Gen': 'n1roster', list: 'n1roster n1crewlist', platform: 'n1village n1villagelight n1lowstation n1moonstation n1redtrain n1redshut', carriage: 'n1redtrain n1redshut', train: 'n1redtrain n1redshut', 'photo(graph)?': 'n1framedown n1frameback n1schoolphoto n1photocorner n1photoback n1sumiko', 'fish-shaped cake': 'n1redwindow n1sumiko n1halves', door: 'n1redtrain n1redshut n1sill n1lowhouse n1front n1fronthalf n1tophouse', phone: 'n1message n1receiver' })) { const k = Object.keys(SHOWN).find(k => k === word || k.replace(/\(.*|\|.*/, '') === word); SHOWN[k ?? word] = (SHOWN[k] || '') + ' ' + by; }
SHOWN['umbrellas?'] += ' n2newopen n2oldopen n2oldshut'; SHOWN['red pen(?!cil)'] += ' n2redpen n2redpenbig'; SHOWN.envelope += ' n2letterfront'; SHOWN['child(?!\'s| was)'] += ' kidcap'; // Drawings of our own in Section Chief Penda Works Late.
// Named in the words on purpose, but not in the picture: who somebody is pointing at, or what has just gone.
const UNSEEN = { 'n4-01.txt': [/The train has gone/] };
// The new N2 series have their own things, in client/anime-sets-new-n2.js.
// Each new series has words of its own: a box in one is a ballot box in another. A file called anime-words-something.json holds { series: { word: 'what can draw it' } }.
const OWN = Object.assign({}, ...fs.readdirSync(new URL('.', import.meta.url)).filter(f => /^anime-words-.*\.json$/.test(f)).map(f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'))));
// What can draw a word in a new series: its own things, and everything the list above has for that word.
const withOwn = more => { const all = { ...SHOWN }; for (const [k, v] of Object.entries(more)) { const same = Object.keys(SHOWN).filter(w => new RegExp(`^(?:${w})$`).test(k)); for (const w of same) all[w] += ' ' + v; if (!same.length) all[k] = v; } return all; };
const forFile = f => { const all = /^(n\d|hello-mike-)/.test(f) ? SHOWN : withOwn(OWN[f.replace(/-\d+\.txt$/, '')] || {}); return /^n5-\d/.test(f) ? all : Object.fromEntries(Object.entries(all).filter(([w]) => !JUST5.includes(w))); };
const drawn = x => { const all = new Set([x.bg, x.weather]), q = o => { if (!o) return; for (const v of [].concat(o.hold || [])) all.add(Array.isArray(v) ? v[0] : v); for (const k of ['wear', 'hat', 'feet', 'pose']) if (o[k]) all.add(o[k]); if (o.gloves) all.add('gloves'); };
  for (const p of x.prop || []) all.add(p[0]); for (const w of x.who || []) { all.add(w[0]); q(w[3]); } for (const t of x.steps) { if (t.t === 'prop') all.add(t.prop[0]); if (t.t === 'fig') { all.add(t.name); q(t.q); } if (t.t === 'weather') all.add(t.name); } return all; };
// Somebody built inside a script has no figure name, so they count under the last word of their English name: 'Nishi' is nishi, and 'The mayor' is mayor.
export function missing(x, list = SHOWN, cast = {}) { const all = drawn(x), out = []; for (const c of Object.values(cast)) if (all.has(c.figure)) all.add(c.en.split(' ').pop().toLowerCase()); for (const [word, by] of Object.entries(list)) { const m = x.alt.match(new RegExp(`(?<![\\w-])(?:${word})(?![\\w-])`)); if (m && !by.split(' ').some(n => all.has(n))) out.push(m[0]); } return out; }

for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.txt') && !/^(new-\d+|series)\.txt$/.test(f))) test(`${f}: everything a scene's description names is in its picture`, () => {
  const m = parseStories(fs.readFileSync(new URL(f, DIR), 'utf8')).stories[0], scenes = [...m.scenes, ...(m.endings || []).flatMap(e => e.scenes), ...(m.always?.scenes || []), ...(m.next?.scenes || [])]; assert.ok(scenes.length > (f.startsWith('hello-mike-') ? 7 : 10));
  assert.deepEqual(scenes.filter(x => !(UNSEEN[f] || []).some(r => r.test(x.alt))).map(x => [x.alt, missing(x, forFile(f), m.cast)]).filter(([, l]) => l.length), []);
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
