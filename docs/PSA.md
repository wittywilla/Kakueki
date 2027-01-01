# Town notices

Posters, announcements and short ads about trash, for any page in the app. They never open or make a sound by themselves, and nobody has to answer them.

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

## Adding one

Add it to `client/psa-list.js` with all six levels, draw it in `client/psa-art.js`, and put what it says about the real world in `client/psa-facts.js` with the official page, the place and the day you read it. `test/litter.test.js` checks the rest. Don't copy a real campaign, slogan or mascot.

## Trash stories

They're in `client/litter-bag.js` and play at `#/psa/story/<id>`. Each choice leads to another scene or an ending, and every ending says what happened, why it matters and what the rule is. Endings are only ever added. Nothing takes away points, streaks, stamps or progress.
