# Loading progress from a file

Someone can save what they've learned in the website's demo, and add it to a server, the full app, or the demo in another browser. Files from a server or the full app work too. This page is the agreement between `server/progress-file.js`, which all of them share, the server's routes in `server/loading.js`, the full app (`mobile/inside/study.js`), the demo (`demo/server.js` in the website's repository) and the Rust server. `test/progress-file.json` has examples with the exact results.

Two rules explain the rest:

1. **It only adds.** Nothing that's already there is replaced by something lesser, and loading a file twice changes nothing the second time.
2. **It brings what someone knows, not what they've won.** Anyone can edit a file, so points, study days, stamps and test results are never taken from one.

Restoring a backup and connecting the app to a server are different. They move a whole account, and [JOINING.md](JOINING.md) covers them.

## The file

JSON in UTF-8. It's the same format 1 as **Export my data**, so there's only one kind of file to read. The demo leaves the parts that aren't learning empty:

```
{ "app": "Kakueki", "format": 1, "from": "demo", "version": "demo", "exported": "2027-01-09T10:00:00.000Z",
  "settings": { "level": "N5", "line": "N5" },
  "cards":    [{ "item", "skill", "s", "d", "last", "due", "reps", "lapses", "rating" }],
  "writing":  [{ "item", "stage", "clean", "tries", "ts" }],
  "journeys": [{ "id", "best", "total", "times", "last" }],
  "scenes":   { "<id>": { "<ending>": times } },
  "reviews": [], "exams": [], "wallet": [] }
```

- `from` is `demo`, or missing. Anything else counts as missing.
- `settings` from the demo only ever has `level`, `line`, `start`, `furigana`, `romaji` and `kanjiKana`.
- There's never a name, a password, an address or anything about the device.
- An export may also have `brought`: see "Marks".
- The first demos saved `cards`, `writing`, `journeys` and `wallet` as objects instead of lists. Those files are still read: the values are the rows, and the keys of `writing` and `journeys` are their `item` and `id`. A story without `last` gets 0.

## Checking it

In this order. The first thing that's wrong refuses the whole file, and nothing changes.

| Check | If not |
|---|---|
| It's text | `other` |
| At most 32,000,000 bytes, or 5,000,000 in the demo | `big` |
| At most 12 brackets (`{` or `[`) open at once, not counting any inside text. This comes before reading it as JSON | `damaged` |
| It's JSON | `damaged` when it starts with `{"app"`, `{"exported"` or `{"cards"`, otherwise `other` |
| It's an object with `cards` | `other` |
| `reviews`, `exams` and `wallet` are lists or missing. They're only counted, and what's in them is never read | `damaged` |
| It has `settings` | `other` |
| `format` is 1 or missing | `newer` for a higher whole number, otherwise `damaged` |
| Every row of `cards`, `writing`, `journeys` and `scenes` passes the checks in JOINING.md, with no row twice | `damaged` |
| There are no more rows than JOINING.md allows | `big` |
| For cards also: `s` at most 36,500, `reps` from 1 to 1,000,000, and `lapses` no more than `reps` | `damaged` |

If a name is in an object twice, the last one counts. Names such as `__proto__` are ordinary text. `exported` is only kept if it's a date.

## Adding it

`now` is the server's time. All of it happens in one transaction.

**Before comparing**
- Things renamed by `moves.txt` get their new names. A `-` changes nothing.
- A time in the future becomes now. Times are rounded to whole milliseconds.
- `due` becomes `last` plus the wait in the file (`due - last`, at least 0), but no more than the larger of 125 days and `3.5 * s` days.
- `best` is at most `total`. A scene's `last` is now.
- Things this person's course doesn't have are counted and left out: unknown items, stories, scenes or endings, and writing for anything that isn't kana or kanji. This is different from connecting, which keeps them.

**Which row stays**

| | Same row if | The file's row is used when |
|---|---|---|
| cards | item and skill match | there's none here, or it's better informed |
| writing | item matches | there's none here, or its `stage` is higher. `tries` is then the higher of the two |
| journeys | id matches | there's none here |
| scenes | id and ending match | there's none here |

**Better informed.** A card with `reps` 1 and `s` of 20 or more is a guess: it comes from "I already know this", not from an answer. A guess in the file never replaces anything. A guess here gives way to any card in the file that isn't one, even if that card is weaker. Otherwise the file's card needs both more `reps` and a higher `s`.

**Settings** fill gaps and never replace a choice: `level` if it's N5 to N1, `line` if the course has that line, `start` if it's a word or character in one of the course's stops (an item's id such as `c:あ`, not a stop's id; an id that has changed is followed to its new one first), `furigana` if it's `smart`, `always` or `never`, and `romaji` and `kanjiKana` if they're true or false. They're only used if the file adds something.

**Nothing else changes.** There are no new rows in `reviews`, `wallet` or `exams`. Anything competitive should count from those three, and then a file can't touch it.

## Marks

What a file added in writing, stories and scenes is marked in the table `brought(user, mark)`: `w:<item>`, `j:<story id>` or `s:<scene id>:<ending>`. Cards need no mark, because points and stamps count answers, not cards.

- **A marked thing gives no points and no stamp.** Points for stories are `30 * (stories - marked stories)`.
- **Doing it here removes the mark,** in `POST /api/journeys`, `/api/scenes` and `/api/writing`. It then counts like any other.
- An export has the marks as `brought`, a list of up to 30,000, and leaves it out when there are none. Restoring keeps them.
- When connecting, a story or scene stays marked only if every side that has it has it marked. For writing, the row that stays decides.
- A name changed by `moves.txt` changes in the mark too.

## Undo

The table `loads(user, id, ts, note)` keeps the newest three. `note` is JSON with every row as it was before (`was`) and as it was written (`put`), the settings that were filled in, the new marks, and the counts to show. That's the copy from before, and it holds only what the file touched.

Only the newest can be undone, and then the one before it. Each row that's still exactly as the file wrote it goes back to how it was, or is removed if it was new. A row that has changed since then stays. Settings that still have the file's value are removed. The marks of the rows that went back go too.

## Routes

All need a signed-in account. Errors are `{ "error": "text for the person" }`.

**`GET /api/load`**: `{ last }`, the newest one that can be undone, or null: `{ id, ts, from, new, better }`.

**`POST /api/load`** with `{ file, check: true }` changes nothing and answers with the summary:

```
{ "from": "demo" or "kakueki", "exported": date or null,
  "new":    { "words", "writing", "stories" },   not here before
  "better": { "words", "writing", "stories" },   here, and improved. For a story, another ending
  "same":   { "words", "writing", "stories" },   here, and staying as it is
  "left":   { "words", "writing", "stories", "answers", "tests", "shop": true or false },
  "stops":  { "before", "after" },               stops where every item has a card
  "changes": true or false }
```

Each thing is counted once: a word with two skills is one word. `stories` counts stories and scenes.

**`POST /api/load`** with `{ id, file }` adds it: `{ ok: true, summary, last }`. `id` is 8 to 64 of `A-Z a-z 0-9 _ -`, new for each attempt and the same for each retry. If that `id` is one of the three kept, nothing happens and the answer has `again: true`. If the file changes nothing, nothing is kept.

**`POST /api/load/undo`** with `{ id }`, which must be the newest: `{ ok: true, stayed, last }`. `stayed` is how many rows were kept because they've changed since. Otherwise 404.

The body of `/api/load` may be 40 MB. Each account on a server gets 60 tries an hour, checks included, and then 429.

## In the demo

The same functions run in the page, and nothing is sent anywhere. The demo's course is what limits it: kana, N5 and the two extra lines. A file from a full server loads what the demo has, says how much it left out, and isn't changed. If the browser has no room, everything goes back to how it was.
