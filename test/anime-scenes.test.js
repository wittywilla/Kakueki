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
// Drawn in anime-sets-zero.js, for people new to Japanese. Used for those episodes only, so that their simple words don't get in anybody else's way.
const ZERO = { newspaper: 'x0news x0newssnow x0newslap', quilt: 'x0quilt x0quiltsnow x0folded x0foldquilt', orange: 'x0mikan', 'snow cat': 'x0snowcat', moon: 'x0moon', bird: 'bird', tea: 'tea', scarf: 'x0scarf x0scarfon x0folded', 'Yamada': 'boss', bear: 'kumada', 'child': 'kid', 'coat': 'overcoat', 'cups?': 'tea', 'counter|drinks stand': 'x0counter x0counterback', shelves: 'shop', 'wooden box|box': 'x0crate x0cratebits', stool: 'x0stool x0stoolbits', 'ruler': 'x0rule x0rulefold', steps: 'x0steps x0stepsquilt x0stepswonky x0stepstall', cloth: 'x0undercloth', saw: 'x0saw', coins: 'x0coins x0coinhill', cushions: 'x0cushions', pot: 'x0tower x0spill', ball: 'x0tower x0ball', 'books?(?!s|case)': 'x0tower x0spill book', guitar: 'guitar', rocket: 'rocket', snowman: 'snowman', 'little tree': 'bonsai', 'Yu(?!\'s)': 'kid x0stepstall', 'old man(?!\'s)|Oki': 'jii', basket: 'basket', 'kitten|gray ears|gray tail|Nini': 'x0kitten x0kittenglad x0kittensad x0kittenpeek x0kittentail x0kittenduck x0kittencap', fish: 'x0fishplate fish', plates: 'x0fishplate x0plate', ducks: 'x0duck x0duckb', bread: 'bread', bush: 'x0bush', 'tree': 'tree bonsai x0sapling x0appletree x0appletreeone', lantern: 'lantern', 'umbrellas?': 'umbrella x0sprouthat', bowls: 'x0twobowls x0noodles x0hotnoodles x0strangebowl x0emptybowl', bowl: 'x0onebowl bowl x0noodles x0hotnoodles x0strangebowl x0emptybowl', 'noodles?': 'x0noodles x0hotnoodles x0strangebowl', 'noodle stall|stall': 'x0stall', 'shaved ice|dish of ice|ice': 'x0ice', 'little roof': 'x0stallback', kettle: 'kettle', 'jug': 'jug', 'red peppers?': 'x0hotnoodles', 'green can': 'x0oilcan', chameleon: 'x0chamred x0chamblue x0chamyellow x0chamwhite x0chamgreen x0champink x0chamgray x0chamrainbow x0hidered x0hidewhite x0hideyellow', 'round eye': 'x0chameyes x0wallredeyes x0chamgreen', flashlight: 'x0flashlight x0dark', 'cups?': 'x0teacup', tea: 'x0teacup', apple: 'apple x0apple x0slices x0appletreeone', 'seed|heap of earth|heaps of earth': 'x0mound x0sprout', 'watering can': 'x0can x0canbow', 'little plant|green plant|plant': 'x0sprout x0sproutdry x0sprouthat x0sapling', 'gloves?': 'gloves x0glove', pudding: 'pudding x0puddingcup', puddle: 'x0flood', hat: 'flat x0cap hat x0hatflat sun', 'plate(?!s)': 'x0plate x0fishplate', phone: 'phone', caps: 'x0kittencap', chopsticks: 'chopsticks', 'piece of paper|sign': 'x0closed' };
const NEWCOMER = f => /^(hello-mike|yes-no|one-two-cat|here-you-are|what-color|delicious)-/.test(f);
// Drawn for the N3 series (anime-sets-n3.js).
for (const [word, more] of Object.entries({ 'umbrellas?': 'n3redumbrella n3redheld n3rackone n3racksignone n3handle n3rack n3racksign n3sign', 'piece of paper|sign': 'n3sign n3signdown n3racksign n3racksignone n3number', 'tea': 'papercup papercuphot', 'briefcase|bag': 'n3mikanbag', 'phone': 'n3ringing n3phonetable' })) SHOWN[word] += ' ' + more;
// Named in the words on purpose, but not in the picture: who somebody is pointing at, or what has just gone.
const UNSEEN = { 'n4-01.txt': [/The train has gone/], 'yes-no-01.txt': [/The box is gone/] };
const drawn = x => { const all = new Set([x.bg, x.weather]), q = o => { if (!o) return; for (const v of [].concat(o.hold || [])) all.add(Array.isArray(v) ? v[0] : v); for (const k of ['wear', 'hat', 'feet', 'pose']) if (o[k]) all.add(o[k]); if (o.gloves) all.add('gloves'); };
  for (const p of x.prop || []) all.add(p[0]); for (const w of x.who || []) { all.add(w[0]); q(w[3]); } for (const t of x.steps) { if (t.t === 'prop') all.add(t.prop[0]); if (t.t === 'fig') { all.add(t.name); q(t.q); } if (t.t === 'weather') all.add(t.name); } return all; };
export function missing(x, file = '') { const all = drawn(x), out = [], words = { ...SHOWN }; if (NEWCOMER(file)) for (const [word, by] of Object.entries(ZERO)) words[word] = [words[word], by].filter(Boolean).join(' '); for (const [word, by] of Object.entries(words)) { const m = x.alt.match(new RegExp(`(?<![\\w-])(?:${word})(?![\\w-])`)); if (m && !by.split(' ').some(n => all.has(n))) out.push(m[0]); } return out; }

for (const f of fs.readdirSync(DIR).filter(f => /^(n\d|hello-mike-|yes-no-|one-two-cat-|here-you-are-|what-color-|delicious-).*\.txt$/.test(f))) test(`${f}: everything a scene's description names is in its picture`, () => {
  const m = parseStories(fs.readFileSync(new URL(f, DIR), 'utf8')).stories[0], scenes = [...m.scenes, ...(m.endings || []).flatMap(e => e.scenes), ...(m.always?.scenes || []), ...(m.next?.scenes || [])]; assert.ok(scenes.length > 7);
  assert.deepEqual(scenes.filter(x => !(UNSEEN[f] || []).some(r => r.test(x.alt))).map(x => [x.alt, missing(x, f)]).filter(([, l]) => l.length), []);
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
