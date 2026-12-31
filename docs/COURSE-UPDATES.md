# Changing the course

The course lives in plain text files in `content/`. You can edit them while people are studying. [CONTENT.md](CONTENT.md) covers the format; this page covers how to make changes safely.

## What's safe, and what needs care

| Change | What learners see | What you do |
| --- | --- | --- |
| Fix a meaning, note or example | The fix, next time they open the app | Just edit it |
| Add words, kanji, grammar or stories | Finished stops stay finished, with a "2 new" label | Just add them |
| Move something to another stop | The same: it waits at its new stop, marked "new" | Just move it |
| Rename a stop | The new name | Just rename it |
| Change a word, its reading, a grammar title or its level | Nothing: their progress moves across | Add a line to `content/moves.txt` |
| Remove something | It stops coming up | Add a line ending in `-> -` |

Progress is saved for each word, kanji and grammar point, not for each lesson. That's why you can rearrange lessons freely.

## From the server page

The owner can edit most lessons in the app, under **Settings > Manage this server > Lessons**. Each save is checked first, and progress moves with renamed words. Those edits are kept in the data folder, apart from `content/`. The rest of this page is for editing the files themselves.

## Small changes

1. Edit the files.
2. Run `npm run course -- check`. It lists any mistakes, and anything that would lose progress, with a suggested line for `moves.txt`.
3. That's it. The server picks up changes within a second or two. In Docker on Mac or Windows it might not notice, so restart it.

If a file has a mistake, the server keeps using the last version that worked, even after a restart. The mistake shows up in the server log and on the Settings page.

Before it moves anyone's progress, the server saves a copy of the database in `data/backups/`.

## Releases

Release when you've added enough to be worth telling people about:

```
npm run course -- release "Spring timetable" "Forty new N3 words and six new stories."
```

This records what's new in `course.json` and `course.lock.txt`. Learners see a small card on the map and can carry on as they were.

If you've reworked the course, add `--big`. The card then leads with the quiz that helps people find their place. "Carry on as I was" is always there too.

## How the quiz finds someone's place

1. **It starts with what they've studied.** For every stop, it estimates how much they still remember, using the same memory model as reviews.
2. **It asks the most useful question next.** Each question comes from the stop that will narrow things down most. There are between 8 and 25.
3. **It allows for lucky guesses.** "I don't know" counts as evidence, and a right answer isn't taken as proof.
4. **It leans towards the easier stop when it's unsure**, and never skips anything on luck alone.
5. **Nothing changes until they tap "Start here".** Earlier words they haven't studied here are then added to reviews, spread over several weeks. Existing progress is never overwritten.

In simulated tests, it lands within about two stops of the right place on average. It hasn't been tried with real learners yet. The code is in `client/placement.js`, and the numbers to adjust are at the top.

## Planning bigger changes

1. Copy `content/` somewhere else and work on the copy. To try it, start a second server with `CONTENT_DIR=path/to/copy DATA_DIR=path/to/test-data PORT=4660 npm start`.
2. Run `CONTENT_DIR=path/to/copy npm run course -- check` as you go.
3. Take the quiz on the test server as a beginner, as someone halfway through, and as someone near the end.
4. Copy the files back, run `npm test`, then release.

To undo a release, put the old `content/` folder back. If you renamed anything, also restore the matching database from `data/backups/`. Anything studied since that backup will be lost, so check first.
