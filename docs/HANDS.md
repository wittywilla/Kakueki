# Hands

The townspeople have paws, so close-ups of fingers use a set of human-style hands in the app's own style. Use them whenever fingers matter. For big arm movements, use the animals.

## Use one

```js
import { hand, handMove, tell, toneFor } from './hands.js';
el.innerHTML = hand('ring front', { tone: toneFor() });      // one picture
el.append(handMove('beckon side', { ja: true }));            // a movement: a play button, and its steps side by side
tell('ring front', ja);                                      // what it shows, in words, for screen readers
```

- `tone` is a skin tone from 0 to 4. Use `toneFor()` so every tone gets its turn. Both hands of one person always have the same tone. Two people need two: `hand('promise front', { tone: 1, tone2: 3 })`.
- `sleeve` is a color from 0 to 4. `held` is the color of what's in the hands. `flip: true` mirrors the picture, which turns a right hand into a left one.
- Every hand has a thin light edge, `RIM`, so it stays clear on dark backgrounds. It can't be seen on light ones. Lines are darker on the two deepest skin tones.
- A movement never starts by itself, and it stops after four rounds. With reduced motion on, only the numbered steps are shown.

## Names

"front" is what someone facing the person sees, "own" is what the person sees of their own hand, and "back" is the back of the hand. The backs of fists are seen from a little above, so the knuckles show.

| Name | What it is |
|---|---|
| `ring`, `money` | OK, and money |
| `flat`, `spread`, `fist`, `peace`, `pinky`, `thumb up`, `thumb down` | Plain hand shapes. Fist, peace and spread are also rock, paper and scissors |
| `show1` to `show4`, `show6` | Holding up a number for someone else |
| `in1` to `in5` | Counting on your own hand, folding fingers in. 6 to 9 are `in4` to `in1` again, and 10 is `spread`. Use the `own` view for a whole count, so the folded fingers can be seen |
| `beckon` (3 steps), `come` (2) | Come here, palm down in Japan and palm up elsewhere |
| `self`, `no` (3), `cut` (2), `quiet` | Pointing to yourself, "no, not me", cutting through a crowd, quiet. `self` has a nose to point at and `quiet` has lips behind the finger, both drawn in `FACES` in `client/hands.js` |
| `pray`, `sorry` | Both palms together, and one hand |
| `cross`, `promise`, `drink` (2), `flatter` (2), `give` | Crossed fingers as an X, a pinky promise, a drink, flattery, handing over a card |

## Make or change one

Every hand is the same jointed model, in `scripts/hands`:

1. `model.js` is the hand: a palm, a thumb, four fingers and a wrist, with real lengths and limits for each joint.
2. `poses.js` says how the joints bend and where you're looking from. Add a pose to `MAKE`, then a drawing to `SHOTS`.
3. `node scripts/hands/sheet.mjs folder name` draws it on a sheet. Look at it at three times its size.
4. `node scripts/hands/build.mjs` writes `client/hand-shapes.js`. Don't edit that file by hand.
5. Describe it in `TELLS` in `client/hands.js`, in both languages.

`test/hands.test.js` checks finger count and order, thumb side, joint limits, fingers sinking into each other, cuffs, mirrored hands, and that the built file matches the model.
