# Connecting the full app to a server

The full app keeps progress on the device. Its owner can connect it to a Kakueki server at any time, and the two then sync. `SYNCING.md` describes that part. This page is the agreement between the pages (`client/join.js`), the server (`server/join.js`, `server/carried.js`), the apps, and the Rust server. `test/joining.json` has examples with the exact results.

## What happens

1. The device's own pages ask for the server's address, look at it, and sign in or create an account.
2. They show what's saved on each side, what's different about the lessons, and the choices.
3. They send the progress. The server saves all of it or none of it.
4. The device gets everything the server now has, after a backup of its own. From then on they sync.

The app always shows its own pages, from the progress on the device, whether it's connected or not.

## The server's routes

Errors are `{ "error": "text for the person" }` with a 4xx or 5xx status. A POST body is JSON.

**`GET /api/status`** (open) also has `join: 1`, and `name` if the owner set one. The version is only told to people who are signed in. Without `join`, the server is older. Above 1, it needs a newer app.

**`GET /api/join`** (signed in): `{ join, name, version, sync, copy, mine, course, kept }`.
- `sync: 1`, and `copy`: see `SYNCING.md`.
- `mine`: `{ lessons, words, answers, days, points, last }`. `lessons` is how many of the course's lessons have a card for everything in them. `words` is the number of cards with the skill `recognise`, `days` the number of `tap:` rows, and `last` the newest time in cards, writing and tests, or null.
- `course`: see "Customized lessons".
- `kept`: the backups, newest first: `{ id, ts, how }`.

**`POST /api/join`** (signed in): `{ id, how, file, of, key, lessons }`.
- `id`: 8 to 64 of `A-Z a-z 0-9 _ -`, new for each attempt and the same for each retry of it. If this account has used it already, nothing is done and the answer has `again: true`.
- `how`: `combine`, `replace` or `undo`.
- `copy`, optional: the `copy` they were looking at when they chose. If it isn't the current one, nothing is saved: 409 `{ error, changed: true }`. Without this, progress that was reset in between would be copied back in. A repeated `id` is answered first.
- `of`: for `undo`, the `id` of the backup to put back. 404 if it's gone.
- `key`: the password, worked out as for signing in. `replace` and `undo` need it if this account has any progress: 403 without it or if it's wrong.
- `file`: for the others, the text of an export. At most 32 MB. The whole body may be 40 MB.
- `lessons`: `original` or `server`, optional. `original` is ignored unless the owner allows it.
- At most 20 attempts an hour for each account, then 429. Retries with a known `id` don't count.
- The answer is `{ ok: true, copy, mine }`. After `replace` or `undo`, `copy` is a new one, so the account's other devices notice.

**`GET /api/join/kept?id=`** (signed in): that backup, as an export. 404 if it's gone or someone else's.

**`POST /api/join/device`** (signed in): `{ id, name }` lets this device use the server away from home. `id` is the device's public key, 64 hex digits. Only where `GET /api/join` says `remote: 1`, which ordinary servers don't yet (`remote/README.md`).
- It works only at home: 403 from anywhere else. 409 if it's turned off, or if this account has 20 devices already.
- The answer is `{ server: { id, at, out } }`, which the page hands to the app as it is.
- `{ id, leave: true }` takes the device off the list. That works from anywhere.
- `GET /api/join` also has `devices`, the ids of this account's own devices.

**`GET /api/export`** has `app`, `format: 1`, `version` and `wallet` too, like the app's own export. Without the wallet, things bought in the shop would be lost on the way back.

## Checking the file

Nothing in it is trusted. `readBackup` checks every row of every table for its type and range, for the same row twice, and for too many rows: 60,000 cards, 500,000 answers, 5,000 each of stories, scenes, tests and challenges, 10,000 marks on episodes, 20,000 writing rows and 40,000 wallet rows. One bad row refuses the whole file. An item this course doesn't have is not an error.

## Combining

Everything below happens in one transaction. With `replace` and `undo`, the server's side counts as empty, and all its rows are deleted first, except stamps.

**Before comparing:** a time in the future becomes now. An item, story or scene renamed by this course's `moves.txt` gets its new name. A `-` in `moves.txt` changes nothing.

| Table | The same row if | Which one stays |
|---|---|---|
| cards | item and skill match | the higher of: `s`, then `last`, `due`, `reps`, `lapses`, `rating`, `d` |
| reviews | `id` matches | the server's. All others from both sides are kept. |
| writing | item matches | the higher of: `stage`, then `ts`, `clean`, `tries` |
| journeys | `id` matches | the higher of: `best / max(total, 1)`, then `total`, `best`. `times` and `last` are the higher of the two. |
| scenes | id and ending match | `times` and `last`: the higher of the two |
| exams | level, `ts` and `seconds` match | the server's |
| express | scope matches | the quicker run, and the higher `tier`, `runs` and `last`. `board` is the server's, because a place on a leaderboard is only won there. |
| wallet | key matches | the server's |
| watched | id and `what` match | the newest `ts` |
| stamps | `id` matches | the server's, with the earlier `ts` |
| express | `scope` matches | the lower `even` with its times, the higher `tier`, `runs` and `last`. `board` is always the server's: a leaderboard only takes times it measured itself |

**Stamps** are never lost. With `replace`, the server's stamps stay and the file's are added. `stamps` and `stampPictures` in the file are checked as `docs/STAMPS.md` says, and an older file without them is fine. What's marked as coming from a progress file gives no stamp until it's done here.

If everything compared is equal, the server's stays. `times` is never added up, so combining twice changes nothing.

**Points** are worked out from answers, stories, tests and the wallet. The file's amounts aren't believed:
- `tap:` 10, `goal:` 15, `scene:` 15, `gift:` 0, `express:` as in `client/express-rules.js`. `streak:` has its own amount, or 0 if there's no such streak. `buy:` is minus the price in the shop. Something the shop doesn't know costs what the file says, and never gives points.
- `tap:` and `goal:` need a real date, at most 1.6 days ahead.
- An `express:` row counts only if the file has that challenge at that tier. `express:day:` rows need a real day and a number from 1 to 3.
- A file without a wallet comes from an older server. Its days are worked out from its answers, in this computer's time zone: a day with answers is a `tap:`, and one with 20 or more is also a `goal:`. Each scene gives its `scene:` row, and each Express tier its points.
- Then the days are counted, and streaks reached are added.
- Last come purchases the server doesn't have, oldest first, then by key. Each costs its price or whatever points are left, if that's less. Both sides may have spent the same points, and nobody should end up below zero or lose what they bought.

**Settings:** with `combine`, the server's stay and the file fills gaps. With `replace`, the file's win. `course`, `courseAsked` and `lessons` never come from the file. A hat or card design must be free or owned.

**Backups:** before the first change, the account's own export is stored in the table `joins(user, id, ts, how, before)`. If the account had nothing, `before` is null. The newest three are kept, and older ones have `before` set to null, so their `id` is still known. They're deleted with the account. The device does the same before its own progress is replaced.

## Customized lessons

`course` compares the server's own built-in course with the one it uses, so a different version of Kakueki never looks like a customized course:

`{ version, etag, added, changed, off, more: { added, changed, off }, stories, original }`

- `added`: stations the built-in course doesn't have. `off`: built-in stations that are missing. `changed`: the name, the order of lessons, or any item in it differs. Each is `{ id, line, name, jp }`, at most 50, and `more` counts the rest.
- `stories`: how many stories, conversations, radio shows, news items and briefs were added, changed or removed.
- `original`: the owner allows the original lessons (`original` in `POST /api/admin/settings`, off by default).

If allowed, someone whose setting `lessons` is `original` gets the built-in course plus the owner's own lessons. Answers are accepted for items in either course. If the owner stops allowing it, everyone follows the server's course again from the next request.

Progress for a lesson that isn't in the course is kept and not shown. It returns with the lesson.

## What the apps do

The pages can't reach another address, so the app carries their requests. It says it can with `KakuekiJoin/1` in its user agent. Without that, and for a server older than joining, the pages offer `kakueki-app:server`, as before.

**Carry a request**, for the device's own pages only, never for a server's:

- In: `{ url, method, path, body, cookie }`. Out: `{ status, url, body, cookie }` or `{ failed }`.
- `url` must follow the address rule: https anywhere, http only at home.
- `method` and `path` must be one of: `GET /api/status`, `POST /api/salt`, `POST /api/login`, `POST /api/signup`, `POST /api/recover`, `POST /api/logout`, `GET /api/export`, `GET /api/join`, `POST /api/join`, `POST /api/sync`, `POST /api/sync/course`, `POST /api/sync/line`, `POST /api/report`, `GET /api/reports/mine`, `GET /api/controls`, `POST /api/controls/on`, `POST /api/controls/open`, `POST /api/controls/stricter`, `POST /api/controls/change`, `POST /api/controls/need`, `POST /api/controls/close`, `GET /api/erase`, `POST /api/erase`, `POST /api/erase/withdraw`, `POST /api/stamps/picture`. A server that doesn't have one answers 404.
- `cookie` is the `kakueki_…=…` part of the sign-in, and the only cookie sent. Keep none.
- Don't follow redirects. `url` in the answer is where one points, or the server's address.
- At most 40 MB each way and 120 seconds.
- `failed` is one of the reasons in `client/address.js`.

| | How |
|---|---|
| iOS | `webkit.messageHandlers.kakuekiJoin.postMessage({ what: 'call', … })` resolves to the answer |
| Android | `KakuekiJoin.ask({ what: 'call', … })` gives a promise of the answer |
| Desktop | the local server's `POST /api/carry`, for its owner only, and only in the desktop app (`server/carrier.js`) |

Every app also answers `{ what: 'remote' }`. It gives `{ id, name, server, url, ever, state }`, where `state` is `off`, `looking`, `home`, `away` or `removed`, or `{}` if this app can't connect from away. `server: {…}` remembers a server that has just approved this device, and `server: null` forgets it. On a desktop that's `POST /api/remote`. While it's connected, `call` goes that way first, and the ordinary way only if nothing was sent.

Phones also answer `{ what: 'can' }` with `{ camera }`, and `{ what: 'scan' }` with `{ text }` or `{}`.

Permission for the local network is only asked for when someone connects to a server at home, and the camera only when they press **Scan a code**. A failed connection is only put down to a permission if the system says it's refused.

## Parental controls

`server/PARENTAL.md` has the whole of it. For connecting and disconnecting:

- On a device with controls, both need the PIN, and so does turning auto-sync off.
- `combine` never needs a PIN, so copying progress works for a child. `replace` and `undo` do.
- Controls are never in an export. Settings that are locked stay as they are, whatever the file says.
- When connecting, the device and the account end up with everything that's locked on either side.

## When something goes wrong

- **The connection drops while progress is sent:** the page can't know if it arrived, and says so. Trying again uses the same `id`, so it's only done once.
- **The server fails halfway:** the transaction is undone.
- **They give up:** the device hasn't changed. An account they made stays.
- **The server can't be reached when disconnecting:** the page says how much hasn't reached the server. It stays on the device.
