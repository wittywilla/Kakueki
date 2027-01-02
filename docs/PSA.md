# Town notices

Posters, announcements and short ads about everyday life, for any page in the app, and stories where your choices have consequences. They never open or make a sound by themselves, and nobody has to answer them.

## Showing one

```js
import { psa } from './psa.js';
const notice = psa('poster', 'station'); // a button with the picture in it, or null
if (notice) page.append(notice);
```

`psa(form, place)` gives back `null` when there's nothing new to show today, so leave no empty space for it. Pressing the button opens the notice, with its words at the learner's level, a small question, and where the facts come from.

- **form**: `poster` (300 × 420), `board` (a screen or announcement, 400 × 240), `ad` (400 × 240), or `any`.
- **place**: `station`, `train`, `street`, `park`, `screen` or `home`. Leave it out for any place.

If your scene is one big SVG, use `psaFor(form, place)` instead. It gives `{ id, form, w, h, svg, title }` or `null`. Draw `svg` where you like, put your own button over it with `title` as its name, and call `openPsa(id)` when it's pressed.

Call either one once each time your page is drawn, because what it gives back counts as shown. Notices that nobody has seen come first, and the same one doesn't come back within a day.

At the end of a lesson or an activity, use `psaBreak('station', 'street')`. It picks any form for one of those places, and gives `null` if one was shown at the end of something in the last two hours. Lessons and side quests already do this.

## A small trash moment inside a quest

`client/litter-moments.js` has short scenes that can happen in the middle of something else: a wrapper in the wind (`wind`), an empty bottle with no trash can (`nobin`), a full trash can (`full`) and a friend with an empty can (`friend`). In a side quest's script, write:

```js
await s.trash('wind');
```

Elsewhere, call `playMoment(id, { panel, foot, live, mood, en })` from `client/psa-moment.js`. There's one a day at most across the whole app, it can always be skipped, and it's never scored. Put it where the scene fits: `wind` outside a shop, `nobin` on a train, `full` in a street, `friend` in a park with Haru.

## Adding your own

Everything comes in sets. Bring your own files, then add your set in two places:

1. **`client/psa-sets.js`**: import your data and add one line to `SETS`.

   ```js
   { id: 'mine', notices: MY_NOTICES, stories: MY_STORIES, heading: { en: 'My stories', ja: 'わたしの 物語[ものがたり]' }, facts: MY_FACTS, who: MY_NAMES, voices: { 部長: 'G' }, words: MY_WORDS, stamps: { art: myArt, shapes: myShapes } },
   ```

2. **`client/psa-pictures.js`**: import your drawings and add `mine: { poster, board, ad, scene }` to `PICTURES`. Leave out the kinds you don't have.

Also put your files in `SHELL` in `client/sw.js` and raise its number. The lists, the look-back page, side quests, stamps, word help, the recording list and the tests in `test/litter.test.js` follow from that.

`stories`, `heading`, `voices` and `stamps` are only needed if you have stories. Start your ids with letters of your own, such as `my-`. Names and facts are shared, so the same key can't mean two things. Words are shared too, and a later set's meaning is the one that's shown.

### A notice

```js
{ id: 'my-one', topic: 'litter', form: 'poster', art: 'my-one', where: ['station'], facts: ['my-rule'],
  title: { en, ja }, alt: { en, ja },           // alt describes the picture
  levels: { NEW: { lines: [[who, ja, en]], ask: { q: { en, ja }, o: [[ja, en], [ja, en, why, whyJa], …], why: { en, ja } } }, N5: …, N4: …, N3: …, N2: …, N1: … } }
```

- Japanese inside English needs readings as well, written as `手伝[てつだ]います` without spaces. So do the titles of official pages in `src`.
- The first answer in `o` is the right one. They're mixed up when they're shown. Every other answer ends with its own short reason, in English and in Japanese, and at least one of them should be tempting.
- `who` is `''` when nobody in particular is speaking.
- An `ad` has one line for each picture.
- With no facts behind it, use `facts: []`. The sources then don't show.

### A fact

`my-rule: { kind, place: [en, ja], en, ja, full, src: [title, url], on, phrase }`. `kind` is `nation` (a law for all of Japan), `law` (a local ordinance), `rule`, `advice` or `number`. `ja` is for N4 and below, and `full` for N3 and above. `on` is the day you read the page, and `phrase` is the words on it that say so. Only use official pages.

### A story

`{ id, topic, page: '#/psa/story/' + id, scene, icon, title, en, place, cover, about, names, endings, story: { start, nodes } }`. `client/litter-bag.js` is a complete example. A node is one of these:

- **A choice**: `{ art, lines, ask, options: [{ say, full, to }] }`. `lines` has all six levels. `say` is for N4 and below, and `full` for N3 and above, each `[ja, en]`. `to` is the next node.
- **Paying**: `{ art, lines, pay: { yen, sound }, to }`. It pays with the story card from `client/story-card.js`: pretend yen, never points, starting again at ¥1,480 each time. Only use it where a card really works. Trash tickets, for example, are usually paid for in cash.
- **A bad ending**: `{ end, sound, art, tone, lines, happened, why, facts, instead, mend }`. `tone` is `light`, `funny` or `serious`. It's explained under these headings: What happened, Why it matters, The rule, What to do instead.
- **A good ending**: `{ end, sound, good: true, art, lines, happened, facts }`.

`mend` is how to make it right: `{ art, prompt, options: [{ ok: true, say, full }, { say, full, note }, …], reply }`. One option is right, and `note` says kindly what's wrong with each of the others. `reply` has all six levels. `done` is a picture for after the right answer, and `then: { art, line }` adds one last scene. Both are optional. Going back to choose again works by itself.

Anyone holding something needs a paw on it. `person()` and `folk()` take `arms`, as `client/arms.js` explains, and `worker()` also takes what's held in front.

## Topics, and hiding them

Every notice and story has a `topic`. `OPEN` in `client/psa-sets.js` lists the topics everyone sees, and `CARE` the ones a child's account can hide, with the name parental controls use for each. A notice can have more than one, as in `topic: ['litter', 'smoking']`: then it's only shown where all of them may be.

- A hidden topic shows nowhere: not in the notices, the look-back page, side quests, suggestions, stamps or totals, and its links lead back to the list.
- It follows the parental controls by itself. Until they've said whether they're on, a topic in `CARE` stays hidden.
- To show one while you build without them, run `(await import('/core.js')).S.data.controls = { on: false }` in the browser's console and open the page again.
- New code that lists or opens quests should use `shown(x)` from `client/psa-topics.js`, or `counted(list)` for suggestions and totals.

`optional: true` means it never counts: no "Not seen yet" space, no suggestion and no part in a total. Optional notices are listed under "Only if you'd like". They can still turn up through `psa()`.

## Rules for all of them

- Nothing takes away points, streaks, stamps or progress. Endings are only ever added.
- Nobody is scolded, and foreigners are never shown as the ones who get it wrong.
- Write it yourself. Don't copy a real campaign, slogan or mascot.
