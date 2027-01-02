# How stamps work

This is for developers, and for anyone writing another server for Kakueki. Learners can read [Your stamp book](GUIDE.md#your-stamp-book), and owners can read [Your own stamps](SERVER.md#your-own-stamps).

- A stamp is a small piece of data. It's never markup or code. `client/stamp-format.js` checks it, and `client/stamp-draw.js` is the only thing that draws it.
- The server works out who has earned what, from progress it has already saved. Nobody can send it a stamp.
- A stamp that's been earned is never taken away, even if the rule, the course or the design changes.

| File | What it does |
|---|---|
| `client/stamp-list.js` | The list of Kakueki's own stamps, made from the course |
| `client/stamp-topics.js`, `stamp-words.js`, `stamp-anime.js`, `stamp-station.js`, `stamp-places.js` | The pictures and words for that list |
| `client/stamp-parts.js`, `stamp-draw.js` | The drawings, and putting them together |
| `client/stamp-format.js` | What's allowed in a stamp |
| `client/stamp-rules.js` | Who has earned what |
| `client/stamp-sync.js` | Exports, and putting two books together |
| `client/my-stamps.js`, `notebook.js`, `notebook-words.js`, `press.js` | The stamp book, its words in both languages, and the stamp that lands on the screen |
| `client/book/`, `scripts/paper.js` | The paper and the worn ink, and what makes them |
| `scripts/anime-stamps.js` | Writes `client/stamp-anime.js` from the episodes. Run it after adding one |
| `client/server-stamps.js` | The owner's stamp maker |
| `server/stamps.js`, `server/picture.js` | Saving, and uploaded pictures |

## A stamp

```js
{ id: 's:an-1', section: 'anime', group: 'Season 1',
  ja: '雨[あめ]の 駅[えき]', en: 'The station in the rain',
  how: 'Watch the first episode', story: 'Mike waited with the umbrella.',
  words: [['傘[かさ]', 'umbrella']], from: '#/anime/an-1', secret: true,
  earn: { when: 'scene', id: 'an-1' },
  design: { shape: 'round', border: 'double', ink: '#B3352B', ink2: '#0B6291', finish: 'gold',
    parts: [{ part: 'umbrella', x: 50, y: 52, size: 130, turn: -8, ink: 2 }],
    top: '雨の駅', bottom: 'EPISODE ONE' } }
```

| Field | Rule |
|---|---|
| `id` | See [Ids](#ids) |
| `section` | `lines`, `quests`, `talks`, `stories`, `radio`, `news`, `manga`, `anime`, `station`, `places`, `tests`, `express`, `daily`, `days`, `own` |
| `en` | Needed. Up to 60 letters |
| `ja` | Needed for Kakueki's own. Up to 40, not counting readings in `[ ]` |
| `how`, `story`, `group` | Optional. Up to 120, 300 and 40 |
| `words` | Up to 8 pairs of Japanese and meaning, 60 letters each |
| `from` | A page in the app, starting with `#/` |
| `secret` | `true` shows a question mark until it's earned |
| `server` | The name of the server an owner's stamp came from. Up to 40 |

The whole thing is at most 6,000 characters as JSON. Hidden letters and ones that change the direction of text are refused. Fields that aren't listed are dropped.

**The design**

| Field | Rule |
|---|---|
| `shape`, `border` | One of the names in `SHAPES` and `BORDERS` |
| `ink`, `ink2` | `#RRGGBB`, with a contrast of at least 3 to 1 on `#FFFBF0` |
| `finish` | Optional: `silver`, `gold`, `shimmer` or `foil`. `foil` is Kakueki's own only (`OUR_FINISHES`), for finishing a whole anime series. In an owner's stamp it's dropped or refused |
| `parts` | Up to 12. `part` is a name in `PARTS`. `x` and `y` are 0 to 100, `size` 30 to 300, `turn` -180 to 180. `ink: 2` uses the second ink. `mood` is for faces. `text` is up to 3 letters, for parts in `HOLDS` |
| `top`, `bottom`, `big` | Words, up to 14, 22 and 4 letters |
| `picture` | `{ id, look, size }` for an uploaded picture. `look` is `ink` or `color`, `size` is 30 to 200 |
| `drawn` | A finished drawing from `client/stamps.js`. Kakueki's own only |

**Special ink** is for real work and for surprises. It's never for luck, or for a date that won't come again. A test keeps it under one stamp in ten. The glints move only if the device allows motion.

## Ids

| Id | For |
|---|---|
| `s:<scene>` or `s:<scene>:<ending>` | Anything saved in `scenes` |
| `s:season:<series>:<n>`, `s:series:<series>` | A season of an anime, or the whole series. A series with one season has only the second |
| `j:<story>` | A story |
| `stop:<line>:<name>` | A stop. The name is in small letters with dashes, as `stopKey()` makes it. The stop's number isn't used, because it changes when another stop is added |
| `stop:own:<six>` | A stop that the owner made |
| `line:<line>` | A whole line |
| `days:<n>`, `day:<MM-DD>`, `words:<n>`, `write:<set>` | Study days, a date, things met, and characters written |
| `exam:<level>:<done or pass>`, `graded:<level>:<finish, pass or top>` | Tests. The overall test is `graded:ALL:finish` |
| `news:<level>:<topic>` | A newspaper topic |
| `place:<name>`, `place:region:<name>` | Somewhere in Japan, or a whole region |
| `own:<server>:<six>` | An owner's stamp. The server's number is 8 letters and digits, kept in `secrets` as `stamp-server` |

**Anime.** Every listed episode has a stamp, for either ending (`good` or `oops`). It comes from the row in `scenes` that finishing an episode saves. A row in `watched` never earns one, because anyone can mark an episode by hand. Until a stamp is earned, the book calls it "Episode 4", so its title gives nothing away. `n` in a season or series comes from `@ season` in `client/anime/series.txt`, and episode 0 isn't counted.

**Pictures keep clear of the words.** `clashes()` in `stamp-draw.js` lists any picture that runs into the lettering, the border or another picture. A test asks it about every stamp of ours, and one placed by hand that clashes is laid out again by `arrange()`.

## Earning

| `earn` | Earned when | Dated |
|---|---|---|
| `{ when: 'scene', id, ending }` | There's a row in `scenes`. Without `ending`, any will do | `last` |
| `{ when: 'any', of }` | There's a row for any of these scenes | The earliest |
| `{ when: 'all', of }` | There's a row for every one of these scenes, up to 200 | The last one |
| `{ when: 'season', of, n }` | `of` holds `n` scenes and there's a row for every one. While `of` is shorter than `n`, more episodes are still to come, and nobody can earn it. Kakueki's own only | The last one |
| `{ when: 'story', id }` | There's a row in `journeys` | `last` |
| `{ when: 'stop', id }` | Everything at the stop has been answered once, right or wrong | The last thing met |
| `{ when: 'met', of }` | Every one of these course items has been answered once, right or wrong, up to 200 | The last one met |
| `{ when: 'line', id }` | Every stop on the line has its stamp, except the owner's own | The last stop |
| `{ when: 'days', n }` | There are `n` rows `tap:<day>` in `wallet` | Noon on that day, UTC |
| `{ when: 'date', on }` | There's a tap on `MM-DD`, or `YYYY-MM-DD` | Noon on that day, UTC |
| `{ when: 'words', n }` | `n` different things are in `reviews`, leaving out places (`pl:`) | The `n`th first meeting |
| `{ when: 'writing', set }` | Every character in `hiragana` or `katakana` is at stage 3 | The last one |
| `{ when: 'exam', level, result }` | A practice test was finished, or `estimate.pass` is true | `ts` |
| `{ when: 'graded', level, stamp }` | `result.graded.stamp` is at least this good | `ts` |
| `{ when: 'hand' }` | The owner gives it | When given |

Owners can use `stop`, `story`, `scene`, `days`, `date` and `hand`. A date is never later than now.

The server looks for new stamps when it answers `GET /api/state`, `GET /api/stamps`, and the `POST` routes listed in `EARNS` in `server/index.js`. Lines are worked out after stops. Ids someone already has are skipped.

## Saving

```sql
stamps(user, id, ts, stamp, PRIMARY KEY(user, id))      -- stamp: a full copy as JSON
stamp_designs(id PRIMARY KEY, stamp, created, updated)  -- the owner's
stamp_pictures(id PRIMARY KEY, png, ts)                 -- uploaded pictures
```

- Every row in `stamps` has a copy of its stamp, so it can still be shown if the course drops it.
- An owner's stamp is shown from `stamp_designs` while it's there. Deleting it writes the last design into everyone's rows first.
- A picture that no stamp uses is deleted after a day.
- The phone app has the same in IndexedDB: `stamps`, `stampPictures`, and `met`, which is when each thing was first answered.

## Routes

| Route | Answer |
|---|---|
| `GET /api/state` | Gains `stamps: { id: ts }` and `ownStamps: { server, name, list, secret }`. `list` has the stamps the page can't know by itself. `secret` is how many of this server's surprises are left |
| `GET /api/stamps` | Just those two |
| `POST /api/stamps/picture { id }` | `{ id, png }`, in base64. 404 if it's gone. It only reads, but the apps can't carry a query |
| Any route that can earn one | Gains `newStamps: [{ id, ts, stamp }]` when there's something new. `stamp` is only there for an owner's |
| `GET /api/admin/stamps` | `{ server, name, most, designs: [{ stamp, created, updated, has }], people }`. `has` lists user ids |
| `POST /api/admin/stamp` | `{ do: 'save', stamp, id }` gives `{ stamp }`. `{ do: 'remove', id }` gives `{ ok }`. `{ do: 'give', id, users }` gives `{ given }` |
| `POST /api/admin/stamp-picture` | `{ png }` in base64 gives `{ id, png }` |
| `GET /api/admin/stamps/pack?stop=` | `{ lesson, stamps, pictures }` for one of the owner's lessons, by its stop's id. `?lesson=` takes its six letters instead |
| `POST /api/admin/stamps/unpack` | `{ stamps, pictures, stop }` gives `{ made }`. They become this server's own, with new ids, and belong to that stop. `{ pack, lesson }` works too |

The admin routes are for the owner. The ones that change something also need the password, like the rest of the server page. A server can have 300 stamps of its own.

## Where the pictures go

Kakueki's own stamps only say which pictures they have. `arrange()` in `stamp-draw.js` works out the places, so nothing touches the border, the words or another picture. A stamp that gives its own `x` and `y` keeps them, and so does every stamp an owner makes.

It needs to know how far each picture reaches, which is the `REACH` table at the end of `stamp-parts.js`. Each row has eight numbers, lines included: the smallest `x`, `y`, `x + y` and `x - y`, then the largest of each. After drawing or changing a picture, measure it again in a browser: walk along every shape with `getPointAtLength`, add half the line's width (times 1.414 for the two slanting numbers), and round. A picture that isn't in the table counts as 36 wide and 36 high.

## Uploaded pictures

The page turns a photo into a PNG before it's sent. The server then:

1. refuses anything over 1.4 MB, or that doesn't start as a PNG. SVG is never accepted;
2. checks every part's length and checksum, and that it's at most 2,000 dots each way, before it sets any memory aside;
3. unpacks no more than those dots need, so a small file can't swell up;
4. makes it at most 200 dots on the longer side, on white, and writes a new PNG with nothing else in it.

The id is the first 32 letters of the SHA-256 of `<width>x<height>:` and the dots, so the same picture is kept once. Pages show it as an image and nothing more.

## Moving between servers

- An export has `stamps: [{ id, ts, stamp }]` and `stampPictures: { id: base64 }`. Both can be missing, as in older files. `stamp` is left out for Kakueki's own.
- Joining a server, and bringing progress back to the app, take the stamps along. Neither ever removes one, even when one side's progress replaces the other's. `server/JOINING.md` has the rest.
- Scenes, stories and writing with a mark in `brought` came from a progress file. They earn nothing until they're done here, which takes the mark away. `server/PROGRESS-FILE.md` has the marks. A progress file's own `stamps` are never read.
- Two books become one with every id from both, and the earlier date.
- A stamp from another server is checked again and its picture is drawn again. It keeps that server's name.
- A server never takes its own stamps from a file, because it already knows who has them.
