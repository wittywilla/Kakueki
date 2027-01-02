# The vending machine

The vending machine games are at `#/vending`. The machine in them can be used anywhere in the app. It's our own design, and so is every drink in it. Please don't add real makers, drinks or machines.

## Just the picture

```js
import { machineAt, recyclingBox } from './vending-machine.js';
machineAt(x, y, k, o)        // inside any SVG. x is its middle, y is the ground, and at k = 1 it's 586 tall
recyclingBox({ x, y, k })    // the box for empty bottles and cans, 180 tall at k = 1
```

`o` can have `night: true`, `slots`, or a `machine` of your own. A real machine is about 183 cm tall, so an adult is a little shorter than it.

`vendingRoom(o)` in `client/vending-pics.js` is a whole street scene, 400 by 240, like the rooms in `client/art.js`. `kindPic(id)` draws ten other kinds of machine, such as `ticket`, `ice`, `capsule` and `locker`.

## One that works

```js
import { makeMachine } from './vending-machine.js';
const m = makeMachine({ slots: [{ id: 'mizu' }, { id: 'cocoa', hot: true }, { id: 'cola', state: 'out' }] });
m.insert(100); m.insert(10); m.press(0);   // { ok: true, id: 'mizu', change: [] }
m.takeDrink(); m.lever(); m.takeChange();
```

- `slots` has up to 12 places, four to a row. `state` is `'out'` (売切) or `'soon'` (準備中). Drinks are in `client/vending-goods.js`.
- `old: true` turns down the 2024 notes. `box` is the coins it has for change. With too few, the つり銭切れ lamp comes on. `card: false` makes it cash only.
- When something can't be done, the answer is `{ ok: false, why }`. The reasons are in `NOW` in `client/vending-kit.js`, with words for each.
- It has no drawing and no clock in it, so it can be tested on its own.

To put one on the screen with buttons over its parts, use `useMachine(k, m, { purse, card, on })` from `client/vending-kit.js`, where `k` comes from `table(title)`. A mouse, a finger, the keyboard and a screen reader all use the same buttons, and nothing needs dragging. `on` hears each thing that happens: `in`, `refused`, `sold`, `no`, `lever`, `took`, `change`, `look` and `read`.

Money is pretend. It never touches anyone's points, and no machine gives a random prize for points.

## Facts

Everything the games teach is in `client/vending-facts.js`, with its source, a link and the day it was read. If you can't find a reliable source for something, leave it out. When you check one again, change its date.

## Adding a round

Each game has its own rounds for every level, from newcomers to N1. They're in `vending-rounds.js`, `vending-talks.js` and `vending-quiz.js`. Every line is a pair, English and Japanese, and every kanji needs a reading. Words the course doesn't teach go in `vending-words.js`. `test/vending.test.js` plays each round and fails if one can't be won.
