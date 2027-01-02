# Resetting progress and deleting an account

What belongs to a person, who may erase it, and the routes and storage behind both. The Rust server follows this page. The code is `server/erase.js`, and on the device `mobile/inside/study.js`.

## What belongs to a person

**In the database.** `id` is the account's number.

| Table | What it holds | Reset | Delete |
|---|---|---|---|
| users | name, password hash, salt, recovery and reset code hashes, settings, era | Row stays. `settings` loses `start` and `line`, and anything Mike or the card wears (`WORN` in `client/shop.js`) that isn't free. New `era` and `era_at`, and `era_why` is `reset`. | Row deleted |
| sessions | sign-ins, as hashes | Stay | Deleted |
| cards | memory of each word and character | Deleted | Deleted |
| reviews | every answer | Deleted | Deleted |
| journeys | stories finished | Deleted | Deleted |
| scenes | quests, manga, conversations, radio and news. Stamps come from here. | Deleted | Deleted |
| watched | which anime episodes they've watched, and where they stopped | Deleted | Deleted |
| brought | what came from a progress file and hasn't been done here yet | Deleted | Deleted |
| loads | what's needed to undo adding a progress file | Deleted | Deleted |
| writing | writing practice | Deleted | Deleted |
| wallet | study days, goals, gifts, purchases. Points and streaks come from here. | Deleted | Deleted |
| exams | practice tests | Deleted | Deleted |
| rooms | how My Room and My Station are arranged. What they own is in `wallet`. | Deleted | Deleted |
| sittings | graded tests that have been started and not finished | Deleted | Deleted |
| express | records in Express challenges, and places on the leaderboard | Deleted | Deleted |
| express_runs | races that have started or finished | Deleted | Deleted |
| changes | which rows changed, for syncing. Its keys say what was studied. | Deleted after all the others, because deleting those adds to it. Then `settings` is saved, which puts in the one row devices need. | Deleted |
| synced | ids of what devices have sent | Deleted | Deleted |
| setting_times | when each setting was last changed | Deleted | Deleted |
| outbox | desktop app: what its own server hasn't had yet | Deleted | Deleted |
| following | desktop app: the server it's connected to, its lessons and its recordings | Deleted, so it's disconnected | Deleted |
| stamps | the stamp book, with stamps the owner gave them. | Deleted | Deleted |
| joins | backups made when an app connected | `before` becomes null, rows stay | Deleted |
| reports | problem reports they sent | Stay | Deleted |
| controls | parental controls | Stay, or a reset would be a way around them | Deleted |
| erasures | requests to the owner | The `reset` row is deleted | Deleted |

Any other table with a `user` column is emptied by both. A new table needs `user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE`, and a row above. If it has another column with someone's number in it, such as who a message is from, that one needs `REFERENCES users ON DELETE CASCADE` or `SET NULL` too, and its row says what a reset does to it. `test/erase.test.js` fails until all of that is there, and until its `study()` puts something in the table.

**Pictures on stamps:** `stamp_pictures` has each picture once. Those that only this person's stamps used are deleted with them, straight away. Ones in the owner's designs, or in someone else's book, stay.

**Not anyone's tables:** `secrets`, `sync_seq`, `stamp_designs`, `stamp_pictures`. The last two are the owner's work for everyone. They go only when the one person in a desktop app deletes their account.

**Not anyone's files,** in the data folder: `server.json`, `lessons*`, `imported.json`, `last-good-course.json`, `voice/` (course lines made by a voice engine), `recordings/`, `listening/` and `engines/`. What people say into the microphone is never saved. The log is kept in memory only, and has no names.

**In memory:** wrong guesses, and how often an account has connected and synced, are forgotten on deletion, because account numbers are used again.

**In `backups/`:** whole copies of the database. Nothing is taken out of them. `auto-…` are the daily ones: the newest 7 are kept while daily backups are on. All others stay until the owner deletes them: `manual-`, `before-update-`, `before-restore-`, `before-removal-`, `before-return-`, `before-course-change-`. Restoring one brings the person's data back, and so does bringing back just that person (`server/bringback.js`), which gives them a new `era`, so a device that hasn't heard can't add anything from before.

**In each browser or app:** `localStorage` has `kk-state` (a copy for studying offline), `kk-queue-<name>`, `kk-writing-<name>`, `kk-today-<name>`, `kk-later-<name>`, `kk-express-<name>` and `kk-rooms-<name>` (not sent yet), `kk-ghosts-<name>` (your own best races, to run against), `kk-place-<name>` (a placement quiz you haven't finished), `kk-graded-<test>` (answers in a graded test you haven't finished), `kk-code-unsaved` (a reminder to save your recovery code), `kk-station-<name>` (who you've met at My Station, and what you've talked about), `kk-reports-<name>` (problem reports, waiting and sent), `kk-lesson-notes-<name>` (which changes to lessons you've read about), `kk-watched-<name>` and the older `kk-anime` (anime marks, not sent yet), `kk-food-card-<name>` (the card that says what you can't eat), `kk-psa-<name>` (which public notices you've finished), `kk-deck`, the database `kakueki-stamps` (pictures on stamps, fetched again when they're needed), and `kk-content` (the course, from older versions). The device that did it clears them. `kk-draft:<name>:<file>` (a lesson being written, not published yet) isn't progress, so only deleting the account clears it. Another device loses `kk-state` the next time it opens, and its unsent answers can never be sent. They stay in that browser until its data is cleared. Everything else there is about the device, and listed as `DEVICE` in `test/erase.test.js`, which fails for a new one until it's in either list.

**In the app with everything inside:** every store in `KEYS` in `mobile/inside/store.js` is emptied by both. In `about`, a reset keeps `settings`, `course` and `controls`, and deleting keeps `course`. Everything else there goes: backups, the connection to a server, its lessons and its recordings.

## Really gone

`PRAGMA secure_delete = ON` is set each time the database opens. After either action: `VACUUM`, then `PRAGMA wal_checkpoint(TRUNCATE)`. If that fails, such as on a full disk, the action still counts, and the log says so.

## The era

`users.era TEXT`, `users.era_at INTEGER` and `users.era_why TEXT` (`reset`, or `replaced` when a person is brought back from a backup, or one copy took the place of another). A new account gets a random era of 16 letters a to f and digits. Accounts from before this have null, which is `''` everywhere. A reset sets a new one, and `era_at` to the time in milliseconds.

- `GET /api/state` has `era`.
- Every `POST /api/…` needs the same `era` in the body, apart from `admin/…`, `controls/…`, `sync`, `sync/…`, `join`, `signup`, `salt`, `login`, `recover`, `logout`, `password`, `recovery-code`, `settings`, `report`, `carry`, `erase` and `erase/withdraw`. A route added later is checked too, unless it's added to that list. If the era differs: 409 `{ error, reset: true }`, and nothing is saved. Without any `era`, it's accepted only while `era_at` is null.
- `sync` and `join` go by `copy` instead, which has the era in it ([SYNCING.md](SYNCING.md)). A `join` with a `copy` that isn't the current one is refused: 409 `{ error, changed: true }`. One with an `id` that's been used before changes nothing, even after a reset.
- The account is looked up again after the body has arrived, so a reset or deletion in between counts.
- A device tags each row it can't send yet with its `era`, and drops rows from another one.

So nothing from before a reset comes back by itself, whatever a device's clock says. In a browser, answers given offline afterwards, on a device that hadn't heard of the reset, are dropped too. The full app asks what to do with them.

## The owner's settings

In `server.json`, and in `GET /api/admin` and `POST /api/admin/settings`: `resetProgress` and `deleteAccount`, each `self` (the default), `ask` or `off`. Any other value is ignored.

Each account has a mode for each action. For the owner's own account, a reset is always `self`, and deleting is `owner`, which means it can't be done. In the desktop app (`KAKUEKI_DESKTOP=1`), when the owner's is the only account, deleting is `self`, and erases every backup too.

`erasures(user INTEGER NOT NULL REFERENCES users ON DELETE CASCADE, what TEXT NOT NULL, ts INTEGER NOT NULL, status TEXT NOT NULL, PRIMARY KEY(user, what)) WITHOUT ROWID`. `what` is `reset` or `delete`, and `status` is `waiting` or `declined`.

## Routes

Errors are `{ "error": "text for the person" }`.

**`GET /api/erase`** (signed in): `{ reset, delete, has, backups, wipes }`
- `reset` and `delete`: `{ mode, request }`. `mode` is `self`, `ask`, `off` or `owner`. `request` is `{ ts, status }` or null.
- `has`: `{ words, answers, days, stories, writing, tests, races, reports }`, all numbers. `stories` is the rows in journeys plus the different ids in scenes.
- `backups`: `{ daily, days, other }`. `daily`: there are daily backups. `days`: 7, or null if they're switched off. `other`: there are others.
- `wipes`: deleting erases the backups too.

**`POST /api/erase`** (signed in): `{ what, mode, key }`
- `mode` is what the page told the person. `key` is made from the password, as for signing in.
- In this order: 400 if `what` or `key` is malformed. 403 with `changed: true` if the mode is `owner` or `off`. 409 with `changed: true` if it isn't the `mode` sent. Then the password: 403 if it's wrong, and 429 after too many. Then the mode is checked again.
- Wrong guesses count towards 8 a minute for the account, and towards the limits for signing in: 10 a minute for the address, and 20 in 15 minutes for the name.
- `self`: it's done. `{ done: true, era }` for a reset. `{ done: true, gone: true }` for a deletion, and the cookie is cleared.
- `ask`: `{ waiting: { ts, status } }`. Asking again while one is waiting changes nothing. After a declined one, it's a new request.

**`POST /api/erase/withdraw`** (signed in): `{ what }`. Removes the request. Always `{ ok: true }`.

**`GET /api/admin`** also has `resetProgress`, `deleteAccount` and `erasures`, the number waiting.

**`GET /api/admin/erasures`** (owner): `{ waiting: [{ user, name, what, ts, has }] }`, oldest first.

**`POST /api/admin/erasure`** (owner, unlocked): `{ user, what, ts, do }`. `do` is `approve` or `decline`, and `ts` is the request's. 404 if that exact request isn't waiting any more. An approved one is carried out at once, without making a backup. A declined one stays, so the person can see it.

Changing a setting leaves waiting requests as they are. The owner can still answer them, and the person can still withdraw.

**The log** says what happened and never who: asked, withdrew, approved, declined, reset, deleted, or a changed setting.

## While the full app is connected to a server

There are two copies, and Settings shows three buttons. The first two are about the server's, and use its own `GET` and `POST /api/erase`, carried as in [JOINING.md](JOINING.md), with the password of the account there.

1. **Reset my progress** resets the server first. Then the device takes the server's empty copy with `POST sync/take` and `keep: 'wipe'`, so its own backups go too (`follow()` in `client/rounds.js`). If the connection is lost in between, the next sync does it. Other devices follow when they sync, or ask first if they have something they haven't sent.
2. **Delete my account on …** deletes the account there. The device then disconnects, and keeps its progress.
3. **Erase everything on this device**, or in the desktop app **Delete my account on this computer**, is the device's own `POST erase`. It disconnects, and the server's copy stays.

Where there are parental controls, the PIN is needed on the side that changes. Controls a device borrowed from its server stay when it's reset, and go when everything on the device is erased.

## Without a server

The same `GET` and `POST /api/erase`, answered on the device. There's no password, so `key` is replaced by `sure: true`, and the page asks for a word to be typed first. `reset` empties every store, the backups in `kept`, and `start` and `line`. `delete` also puts the settings back to the beginning. Both set a new `era` in `about`.
