# My Room: how it works

My Room is a small Japanese house to look around and decorate. Everything in it teaches its own word. This page sets out how things are earned, saved and placed, for anyone who wants to know, for server owners who'd like to add objects, and for anyone building another version of Kakueki that has to match.

Nothing in the course depends on My Room. Points come only from studying and can't be bought. Nothing is random, nothing runs out, nothing is taken back after a break, and things that suit a season can be had all year.

| File | What's in it |
|---|---|
| [`client/things.js`](../client/things.js) | The objects for the house: names, prices, sizes, where they can go, notes |
| [`client/goods.js`](../client/goods.js) | Clothes, looks for the room, card extras, things for the station |
| [`client/shop.js`](../client/shop.js) | `SHOP`, the full list of what can be owned, and what studying earns |
| [`client/house.js`](../client/house.js) | The seven rooms, what's built into them, and the guided walks |
| [`client/house-ja.js`](../client/house-ja.js) | The same notes in Japanese, easier and fuller, and the page's own words in Japanese |
| [`client/panels.js`](../client/panels.js) | The five appliance panels: their buttons, what each does, and small jobs to try |
| [`client/homes.js`](../client/homes.js) | The three kinds of home: plans, facts and what's different in each |
| [`client/room-rules.js`](../client/room-rules.js) | Every rule: places, overlaps, tidying a saved room, counting what's earned |
| [`server/rooms.js`](../server/rooms.js) | Saving on the server. The phone app does the same in `mobile/inside/study.js` |

The page, the server and the phone app all run `room-rules.js`, so they can't disagree.

## Pages, levels and Japanese only

| Address | Page |
|---|---|
| `#/room` | The tatami room |
| `#/room/<genkan, bedroom, kitchen, bath, toilet or balcony>` | The other rooms |
| `#/room/panels/<bath, rice, aircon, washer or toilet>` | A panel, button by button |
| `#/room/homes/<apartment, modern or older>` | A kind of home |
| `#/room/things`, `#/room/wear` | The collection, and Mike's wardrobe |

The level (`kk-ride-level`) and the Japanese-only switch (`kk-only-ja`) are shared with My Station and stay on the device. Each note in `house-ja.js` has two versions: an easy one for N5 and N4, and a fuller one for N3 and up. Every sound goes through `sfx()` in `client/sound.js`. One that this version doesn't have is silent, and its button isn't shown.

## Points and prices

| Studying | Points |
|---|---|
| An answer, right or wrong | 1 |
| Tapping in for the day | 10 |
| 20 answers in a day | 15 |
| A story | 30 |
| A new ending in a side quest | 15 |
| A practice test | 20 |

That comes to around 110 points a week for somebody who studies three short days, 310 for a steady quarter of an hour a day, and 780 for somebody very keen. Prices are set from those numbers:

- About 75 things cost 60 points or less, so there's a choice on the first day.
- There's always something new a little further on. A test checks that no gap is wide.
- Nothing costs more than 2,500 points.
- Everything together costs about 52,000 points, which is three years of steady study. About 30 more things can't be bought, only earned.

## What's saved

Two tables hold it all.

**`wallet(user, key, amount, ts)`**, with the primary key `(user, key)`. It's the same table that holds the other points.

| Key | Amount | Meaning |
|---|---|---|
| `buy:<id>` | minus the price | Bought |
| `gift:<id>` | 0 | Earned |

Somebody owns a thing if either row exists. There's one row for each thing for ever, so paying twice isn't possible, whether from a double tap, a second device or a message sent again.

**`rooms(user, place, name, look, things, ts)`**, with the primary key `(user, place)`.

| Column | Contents |
|---|---|
| `place` | `room` is the house as it is now, `room:1` to `room:6` are saved arrangements, and `station` is My Station |
| `name` | Up to 40 characters, with runs of spaces made into one |
| `look` | JSON: any of `mats`, `walls`, `doors`, `garden` and `view`, each with the id of an owned look. A missing one means the free look |
| `things` | JSON: a list of `[id, rail, x]`, at most 300. For the station, `[id, place, 0]` |
| `ts` | When it was arranged, in milliseconds |

What Mike wears and what's on the card are in the user's settings, under the kind of thing: `hat`, `outfit`, `glasses`, `neck`, `bag`, `design`, `case`, `charm`, `beep` and `gate`. Only buying can change these. `POST /api/settings` ignores them.

## Requests

All of them need a signed-in user, and each one runs in a single transaction.

### `POST /api/buy` with `{ id }`

1. If the id isn't in `SHOP`, the answer is 404.
2. If it's a gift for study days (`days`) or earned (`earn`) and isn't owned yet, the answer is 400.
3. If it has a price, isn't free and isn't owned, the points are counted. If there are too few, the answer is 400. Otherwise `buy:<id>` is added with the price taken off.
4. If it's a kind that can be worn or used, it goes into the settings. So buying something owned or free simply puts it on, at no cost. The free `bare-<kind>` things take something off.

It answers `{ wallet, settings }`.

### `POST /api/gifts` with `{}`

Counts what's been done from the saved rows, adds `gift:<id>` for everything earned and not yet saved, and answers `{ fresh, tally, wallet }`. `fresh` lists the new ids. Nothing the page sends is counted.

### `POST /api/room` with `{ place, name, look, things, ts }`

`tidyRoom` keeps only things and looks that the user owns, each one once, in the right shape. An unknown place gets 400. A `ts` in the future becomes now. The row is replaced only if the new `ts` is the same or later, so the newest arrangement wins, and one that arrives late from a device that was offline changes nothing. It answers `{ rooms }`, with every saved place.

`GET /api/state` has `rooms` too, and so does the export.

### Without a connection

Arranging works offline. The page keeps the arrangement on the device and sends it when it can. Buying needs the server's answer, because only the server knows whether another device has just spent the same points. In the phone app the "server" is inside the app, so buying always works.

What waits on a device is tagged with the `era` it was made in, so nothing from before a reset comes back.

**Syncing** ([SYNCING.md](../server/SYNCING.md)) carries `buy` and `room` as events, and `rooms` is one of the tables that's followed. An event's own time decides which arrangement is newest. Whatever's been earned is given again on each side after the events, so both agree.

**A reset** empties `rooms` and `wallet`, and takes off anything that isn't free ([ERASING.md](../server/ERASING.md)).

**Joining** a server keeps the newest arrangement of each place, gives earned things again, then leaves out anything the person doesn't own.

Things that came from a progress file count toward nothing that's earned until they're done here, as with stamps and points. Words are the exception: they count as soon as they're known.

A backup comes back exactly as it was. One from an older server has no wallet, so points are worked out again from what was studied, earned things are given again, and points that were spent are free to spend again.

## What counts as earned

`earn: { what, n, of }` is one of these. `n` is 1 if it's left out.

| `what` | Counts |
|---|---|
| `words`, `kanji`, `kana`, `grammar` | Things with a *recognise* card. Phrases count as words |
| `days` | Days tapped in, in total. Gaps don't matter |
| `answers` | Answers, right or wrong |
| `stories`, `quests`, `endings`, `talks` | Finished at least once. `endings` counts different ones |
| `exams`, `writing` | Practice tests taken, characters practiced |
| `people` | 1 after talking to somebody at My Station, 12 after meeting everybody |
| `stops`, with or without `of` | Finished stops, on one line or on all of them |
| `line`, with `of` | 1 once every stop on that line is finished |

## Where things go

The picture is 1400 units across and 640 down. A thing stands on the middle of its bottom edge, or hangs from the middle of its top edge.

Everywhere something can go is a **rail**: a line at a fixed height with two ends. Things slide along it in steps of 10, so nothing floats or sinks. A table brings a rail of its own, called `on:<id>`, and what's on the table moves with it. Something fits if all of these are true:

- its `at` list includes the kind of rail;
- it isn't taller than the rail allows;
- it's between the two ends;
- it doesn't touch anything else on the same rail;
- it doesn't hide more than about a third of anything behind it, or get hidden that much itself.

`repair` runs on every saved room as it's opened. Anything that no longer fits, perhaps after an update, moves to the nearest free place. If there isn't one, it goes back into the cupboard. It's still owned.

Footwear only suits the entrance step and the garden, so it can never end up on the floor of the house.

## Adding an object

1. Add a line to `things.js`, in the section it belongs to:

   ```js
   T('kokeshi', 'こけし', 'Kokeshi doll', 'shelf toko table', 34, 72, 90, 'home', 'A note about real life.', ['例文[れいぶん] 。', 'What it means.'], { art: 'home' }),
   ```

   That's the id, the Japanese with its readings, the English name, the kinds of rail it suits with the best one first, its width and height, its price (or an `earn` object), its section, a note, and a sentence with its meaning. `season`, `rare`, `sound` and `top` are optional.
2. Draw it in the matching `client/room-art-*.js`, with (0, 0) at the middle of the bottom edge, or the top edge if it hangs.
3. Run `node --test test/room.test.js`. It checks that the id is new, every kanji has a reading, there's a drawing, and it fits somewhere.

**Never change or reuse an id.** It's how the server remembers what somebody owns. Names, notes and drawings can change freely, and a lower price is fine.

Drawings have to be original. Real brands, railways, cards and characters can't be used.

## Adding clothes

Mike is drawn in a 200 by 200 square. The body is between 65 and 135 across and 140 and 195 down, and the eyes are at 73 and 127 across, 108 down. Clothes live in [`client/wear.js`](../client/wear.js). Each has a `shape`, which gets Mike's outline, and a `detail` on top. An outfit's `sleeve` is a color: the sleeves are drawn along the arms, wherever they are, so they fit every pose.
