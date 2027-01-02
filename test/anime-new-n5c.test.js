// The same check as anime-scenes.test.js, for five N5 series: what a scene's description names is in its picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseStories } from '../client/story-text.js';
const DIR = new URL('../client/anime/', import.meta.url), MINE = /^(snow-day-sun-day|the-little-zoo-next-door|can-you-swim|wheres-my-right|one-photo-left)-\d\d\.txt$/;
// A thing a description can name, and what draws it: a prop, a thing held or worn, a figure, a pose or a place.
const SHOWN = {
  'Penda(?!\'s)': 'penda xn5cfeetup xn5cglide xn5cglidejoy xn5cphonephoto xn5cpendafloat xn5cpendafloatjoy', 'whistle': 'xn5cwhistle xn5cnewspage', 'pink mat': 'xn5cmat xn5cmatbare xn5cmatroll', 'heap of yellow sand': 'xn5csand', 'Emi': 'emi', 'Noa(?!\'s)': 'noa xn5cnoaswim xn5cnewspage', 'Shizu': 'who:Shizu xn5cbackhat', 'Coach Kai': 'who:Coach#Kai',
  'Mr\\. Koga': 'who:Mr.#Koga', 'shadows?': 'xn5cphplatform xn5cshadowmei xn5cdot', 'small child': 'hina', 'yellow line': 'xn5cphplatform xn5chalt',
  'Ms\\. Sumi': 'who:Ms.#Sumi', '(?:small )?red bicycle|small red one': 'xn5cphbicycle xn5credbike xn5cnameplate', 'green bicycle': 'xn5cgreenbike', 'empty platform': 'xn5cphplatform xn5cspread',
  'bags? of bread': 'xn5cbreadbag', 'second kind of bread|roll': 'xn5csweetbun xn5cloaf', 'loaf of bread': 'xn5cloaf xn5cphbread', 'next photo': 'xn5cphbicycle xn5cphplatform',
  'Mei(?!\'s)': 'mei who:Little#Mei', 'Grandpa': 'jii hair=side,black;skin=2;top=jacket,green,white;legs=pants,brown;shoes=brown;beard=moustache;looks=masculine xn5clowroom xn5cpostnow', 'Yū': 'who:Yū', 'round man|Mr\\. Ōta': 'who:Mr.#Ōta', 'dog(?!\'s)': 'xn5cdog xn5cdogback', 'laptop|parcels': 'xn5cmeiroom', '(?:old )?camera(?!, close)': 'xn5cfilmcam xn5ccounter xn5cphplatform xn5clegs', 'big machine': 'xn5cphotoshop', 'photos|Photos': 'xn5cspread xn5cphshoes xn5cphbread', 'brown shoes': 'xn5cbakerfeet xn5cphshoes', 'loaf': 'xn5cbakery xn5cphbread xn5cloaf', 'black and white floor': 'xn5cbakery xn5cphshoes',
  'mane': 'xn5cmane xn5cleowave', 'big cushion|cushion': 'xn5clionroom', 'postcards? (?!on|of)': 'xn5cpostcard xn5cpostcardtwo xn5ccard', 'mailbox': 'xn5cmailbox', 'new sign': 'xn5cleosign xn5csleepsign xn5cpersonsignnew', '(?<!brush )pen': 'pen',
  'paper ears': 'xn5cpaperears', 'cards': 'xn5cnotes', 'bench': 'bench xn5cshelter xn5csheltersun xn5cshelterlow', '(?<!empty of )visitors': 'xn5cfamily xn5cvisitors xn5cfamilyback', 'rabbit\'s house': 'xn5czoopath', 'book': 'book', 'a light is on': 'xn5cdoorlight',
  'drawing': 'xn5clefnotefull xn5clefnote xn5cdrawbear xn5cdrawman', 'pillow': 'xn5cpillow',
  'Taku(?!\'s)': 'haru', 'Kumada(?!\'s)|bear(?!\'s)': 'kumada xn5cdrawbear', 'Mimi(?!\'s)|rabbit(?!\'s)': 'mimi', 'Maimai(?!\'s)|snail': 'maimai', '(?:T|t)he director': 'boss', 'robot|Ponkotsu': 'ponkotsu',
  'ticket window': 'xn5cbooth', 'gate': 'xn5czoogate xn5cbearyard', 'chair': 'chair', 'boxed lunch': 'bento xn5cdrawman', 'people': 'xn5clookers xn5cvisitors xn5cfamily', 'fence': 'xn5cfence xn5cpen', 'cave|rocks': 'xn5cbearyard xn5cpostcard', 'bell': 'xn5ccrutchbell xn5cgoldbell xn5ccollection xn5ccollectiongap xn5cbell', 'blue coat': 'overcoat', 'notebook': 'xn5clog', 'apartment house': 'xn5cflats xn5cyardwinter', 'lion\'s house': 'xn5czoopath xn5czoonight', 'key': 'xn5ccollection xn5ccollectiongap key',
  'Sora': 'kid', 'Mr\\. Kita(?!\'s)': 'jii', 'Ms\\. Hayashi(?!\'s)': 'gran xn5cpeek',
  'snowman': 'xn5cmeeting xn5csnowsun xn5cdrip xn5ccoldtin xn5cfishbox xn5cfromtop xn5csnowman xn5csnowmanbare xn5cmini xn5cmelted', 'cardboard boxes': 'xn5cboxes xn5cfourboxes', 'ball of snow|balls of snow': 'xn5cball xn5csnowballs', 'bucket': 'xn5csnowman xn5cmelted', 'wet heap': 'xn5cmelted',
  '(?:round )?blue tin|tin': 'xn5ctinpaper xn5ccoldtin xn5ctin xn5ctinopen xn5ctinempty', 'letter(?!s)|sheet of paper': 'xn5cletter xn5cbrush xn5coldletter xn5ctinopen xn5czoomap xn5cnewpaper', 'warm hat': 'ears', 'cup of tea': 'tea xn5cteacup', 'flowerpots|pots': 'xn5cflowers', 'shelf': 'xn5cnotewall xn5clefts xn5csill xn5cshelf xn5cflowers xn5ckita xn5cfreezer', 'fridge': 'xn5cfridge xn5cfridgeopen', 'plate': 'xn5cdrip xn5cmeeting', 'white box': 'xn5cfishbox xn5cfishboxshut', 'fish': 'xn5cfishbox', 'cups? of ice cream|ice cream cups': 'xn5cicecups xn5cemptycups xn5cfreezer', 'seed': 'xn5cseed', 'cherry tree': 'xn5cyardspring', 'black umbrella': 'xn5cumbrella xn5cblackup', 'yellow umbrella': 'xn5cyellowup xn5cyellowshut', 'dark blue umbrella': 'xn5cnavyup', 'plant': 'xn5cyoung xn5cstem xn5csprout', 'shopping bag': 'xn5cshopping', 'waters': 'xn5ccan xn5cfromisland', 'hole': 'xn5chole', 'poster': 'xn5cposter xn5cswimposter', 'brush pen': 'xn5cbrushpen', 'photo(?! shop|\\.)': 'xn5cphrain xn5cphplatform xn5cphbread xn5cphbicycle xn5cphshoes xn5cspread xn5cbakerfeet xn5cphotohana xn5cphotokita', 'footprints': 'xn5cprints', 'scoop': 'xn5cscoop', 'low table': 'xn5clowtable', 'ice cream(?! cups)': 'xn5cfreezer xn5ccoldtin xn5cicecups', 'freezer': 'xn5cfreezer xn5cmini', 'sunflower(?! on)': 'xn5cmeeting xn5csnowsun xn5cstem xn5csunflower xn5csunback xn5cphotohana xn5cposter xn5cswimposter xn5cdry',
  'snow': 'xn5cabove xn5cyardwinter xn5csnowclose xn5cyardthaw', 'garden': 'xn5cyardrainy xn5csoil xn5cabove xn5cflowers xn5cyardwinter xn5cyardthaw xn5cyardspring xn5cyardsummer nightroom', '(?<!ticket |little )window(?!\\.)': 'xn5csill xn5cphrain xn5cpane xn5cflowers xn5ckita xn5cyardwinter xn5cyardthaw xn5cyardspring xn5cyardsummer xn5cmeiroom room nightroom xn5cstaff xn5cstaffrain xn5cdrawman xn5cpersonhouse xn5cpersonwall xn5cgramproom xn5clowroom',
  'bows?': 'bow', 'crouch(?:es|ing)?': 'crouch',
};
const names = x => { const all = new Set([x.bg, x.weather]), q = o => { for (const v of [].concat(o?.hold || [])) all.add(Array.isArray(v) ? v[0] : v); for (const k of ['wear', 'hat', 'pose']) if (o?.[k]) all.add(o[k]); };
  for (const p of x.prop || []) all.add(p[0]); for (const w of x.who || []) { all.add(w[0]); q(w[3]); }
  for (const t of x.steps) { if (t.t === 'prop') all.add(t.prop[0]); if (t.t === 'fig') { all.add(t.name); q(t.q); } if (t.t === 'weather') all.add(t.name); } return all; };
const missing = (x, cast = {}) => { const all = names(x); for (const c of Object.values(cast)) if (all.has(c.figure)) all.add(`who:${c.en?.replace(' ', '#')}`); return Object.entries(SHOWN).flatMap(([word, by]) => { const m = x.alt.match(new RegExp(`(?<![\\w-])(?:${word})(?![\\w-])`)); return m && !by.split(' ').some(n => all.has(n)) ? [m[0]] : []; }); };

const files = fs.readdirSync(DIR).filter(f => MINE.test(f));
for (const f of files) test(`${f}: what the descriptions name is in the picture, and no scene is silent by accident`, () => {
  const m = parseStories(fs.readFileSync(new URL(f, DIR), 'utf8')).stories[0], scenes = [...(m.before?.scenes || []), ...m.scenes, ...m.endings.flatMap(e => e.scenes), ...m.always.scenes, ...m.next.scenes]; assert.ok(scenes.length > 10);
  assert.deepEqual(scenes.map(x => [x.alt, missing(x, m.cast)]).filter(([, l]) => l.length), []);
  assert.deepEqual(scenes.filter(x => !x.steps.some(t => t.t === 'noise')).map(x => x.alt), []);
});
test('the check notices a thing that was left out', () => assert.deepEqual(missing({ alt: 'Sora holds a letter.', bg: 'room', who: [['kid', 170, 'plain', {}]], steps: [] }), ['letter']));
test('no drawing of mine replaces an earlier one with the same name', async () => {
  const src = await (await import('node:fs/promises')).readFile(new URL('../client/anime-sets-new-n5c.js', import.meta.url), 'utf8');
  const names = [...src.matchAll(/\badd\('(\w+)'|N5C_PLACES\.(\w+) =/g)].map(m => m[1] || m[2]);
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), []);
});
