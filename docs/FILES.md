# Files and data

What Kakueki saves, and how it's laid out. This is for people who want to read their own data, move it, or work on the code.

> [!WARNING]
> Stop Kakueki before you change anything in its data folder, and [make a copy](INSTALL.md#5-back-up-and-restore) first.

- [The data folder](#the-data-folder)
- [The database](#the-database)
- [An exported file](#an-exported-file)
- [Course files](#course-files)
- [Files Kakueki downloads](#files-kakueki-downloads)
- [What a browser keeps](#what-a-browser-keeps)

## The data folder

It's `data` in the Kakueki folder, unless you set [`DATA_DIR`](SERVER.md#settings). The desktop app has [a folder of its own](DESKTOP.md#3-where-your-progress-is), with `data` inside it.

| File or folder | What's in it |
|---|---|
| `kakueki.db` | The [database](#the-database). `kakueki.db-wal` and `kakueki.db-shm` are part of it while Kakueki is running |
| `backups/` | Copies of the database. The name says why each was made, such as `auto-`, `manual-` or `before-update-` |
| `server.json` | The update channel, and whether sign-ups, daily backups and the home network are on |
| `lessons/` | The lesson files the owner has changed, whole |
| `lessons-own/` | Lessons the owner has made, one file each |
| `lessons.json` | Which original each of those started from |
| `lessons-history/` | Up to 20 earlier versions of each, for **Go back to the version before** |
| `lessons-live/` | The built-in course with those changes on top. It's made again whenever it's needed |
| `last-good-course.json` | The last course that had no mistakes, in case an edit breaks the next one |
| `imported.json` | Word and kanji lists added with `npm run import` |
| `strokes.json` | Stroke order you've imported, if any |
| `recordings/` | Kakueki's voice |
| `listening/` | The two files for sound-by-sound listening |
| `engines/` | Extra voices and speech recognition, if the server downloaded them |

## The database

One [SQLite](https://sqlite.org) file. Times are milliseconds since 1970, in UTC.

| Table | One row for each |
|---|---|
| `users` | Person: name, settings, and hashes of their sign-in key and codes. Never a password |
| `sessions` | Signed-in device, as a hash. They last 90 days |
| `cards` | Word, kanji, kana or grammar point someone has studied, and how well they remember it |
| `reviews` | Answer: what it was, how it went, and how many days since the last time |
| `journeys` | Story finished, with the best score |
| `scenes` | Side quest ending, manga, conversation, article or programme finished |
| `writing` | Character practised by hand |
| `exams` | Practice test, with its answers |
| `wallet` | Points from tapping in, goals and gifts, and what was spent |
| `reports` | Issue report |
| `secrets` | The server's own random secret, used when someone types a name that doesn't exist |

In `cards`, `s` is the number of days until there's a 90% chance of remembering it, and `d` is how hard it is for that person, from 1 to 10. `skill` is `recognise` (Japanese to English) or `produce` (the other way). `rating` runs from 1, missed, to 4, easy.

**Names of things in the course.** Each item has an id, which progress is saved under. That's why renaming a word needs [a line in moves.txt](COURSE-UPDATES.md).

| Kind | Id | Example |
|---|---|---|
| Word | `v:word:kana` | `v:会う:あう` |
| Grammar | `g:level:title` | `g:N3:〜っけ` |

## An exported file

**Export my data** saves one person's progress as JSON. From a server it's called `kakueki-export.json`, and looks like this:

```json
{
  "exported": "2027-01-01T09:00:00.000Z",
  "settings": { "furigana": "smart", "retention": 0.9 },
  "cards": [{ "item": "v:名前:なまえ", "skill": "recognise", "s": 20, "d": 5, "last": 1798790400000, "due": 1800518400000, "reps": 1, "lapses": 0, "rating": 3 }],
  "reviews": [],
  "journeys": [],
  "exams": [],
  "scenes": {},
  "writing": []
}
```

The lists hold the columns of the tables above. In `exams`, `result` is a piece of JSON kept as text. `scenes` is an object: each id, then each ending and how often it was reached.

It has no name, password or session in it, but it does hold someone's study history, and it isn't encrypted. Points aren't included. A server can't load this file. [Kakueki for phones and tablets](MOBILE.md#keep-your-progress-safe) can.

## Course files

The course is in `content`, as plain text. [Write lessons](CONTENT.md) explains each format.

| File | What it's for |
|---|---|
| `course.json` | The name and date of each version of the course |
| `course.lock.txt` | Every id in the last release, and where it was. It's how Kakueki notices that something has gone missing |
| `moves.txt` | Where progress goes when something is renamed or removed |

`npm run course -- release` writes the first two. Don't edit them by hand.

## Files Kakueki downloads

Each one is checked against a SHA-256 fingerprint before it's used. The addresses and fingerprints are in the code:

| File | What it lists |
|---|---|
| `server/voice-file.json` | Kakueki's recorded voice |
| `server/listening.json` | Sound-by-sound listening |
| `server/extras.json` | Extra voices and speech recognition, for each system |

## What a browser keeps

For studying offline, a browser keeps the app's own files, the course, and your last known progress. Answers wait there until the server can be reached. Signing out removes the progress. A few choices, such as **Sound** and the keyboard, belong to the device and are never sent.
