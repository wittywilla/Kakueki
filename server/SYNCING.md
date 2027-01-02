# Auto-sync for offline progress

How the full app and a server keep one person's progress in step. This page is the agreement between `client/rounds.js`, `client/sync.js`, `server/sync.js`, the device's half (`server/follow.js`, used by `mobile/inside/study.js` and `server/desk.js`) and the Rust server. `test/syncing.json` has examples with exact results. `JOINING.md` covers connecting.

## The idea

- The full app **always runs its own pages from the device's own progress**, connected or not. Everything works offline.
- While it's connected, each finished piece of study is also put on a list on the device, as an **event** with its own id.
- To sync, the app sends those events. The server applies each one by its own rules, and sends back every row that changed. **The server's answer wins**, so all devices end up the same.
- One server at a time.

Requests are carried as in `JOINING.md`.

## Which copy: era and mark

- `users.era` is account-removal's: random text, or nothing for an older account. `users.era_at` is when it changed. `users.era_why` is new: `reset` or `replaced`.
- It changes when progress is reset, and when the server's copy is replaced (`how: replace` or `undo` where there was something to replace).
- `mark` is random text for the whole server, in `secrets` as `mark`. Restoring a backup of the server makes a new one.
- `copy` is `<era>.<mark>`. Devices store it and send it back without looking inside.

## Events

`{ id, kind, at, zone, body }`

- `id`: 8 to 64 of `A-Z a-z 0-9 _ -`, made once on the device.
- `kind`: the name of the route that saves it: `reviews`, `known`, `tap`, `writing`, `scenes`, `journeys`, `exam`, `buy`, `room`, `settings`, `express/finish`, `watched`.
- `at`: when it happened, by the device's clock. `zone`: `getTimezoneOffset()`, a whole number from -900 to 900.
- `body`: what that route takes. Any `day` in it is ignored: the server works the day out from `at` and `zone`.
- A device writes the event in the same transaction as the progress itself, so there's never one without the other.

**Adding a kind:**
1. In `server/index.js`, use `clock()` in place of `Date.now()` in the route. It's the time of the event while one is being applied. `synced` is set then, so the route can be lenient about lessons this server doesn't have, and skip working out an answer.
2. Add the name to `KINDS` in `server/carried.js`, and to `ONCE` if the same thing sent twice would count twice.
3. A new progress table goes in `TRACKED` in `server/sync.js`, `COLUMNS` in `server/join.js`, `SYNCED` in `mobile/inside/study.js`, `KEY` in `server/follow.js`, and the lists in `server/carried.js`.
4. If the server needs more than the route's body, such as a sheet drawn on the device, add it where the event is noted: `note()` in `mobile/inside/study.js` and `log()` in `server/desk.js`. `exam` and `express/finish` do this.
5. Points that depend on "once in 20 hours" use `clock()` too.

## POST /api/sync (signed in)

Body: `{ copy, now, events, pull }`. At most 4 MB, 500 events and 60 requests a minute for each account (429).
- `now`: the device's clock as it sends.
- `pull`: null to send only, or `{ since, touched, own }`. `since` is the `seq` from last time, or 0 for everything. `touched` lists `[table, key]` for each row the device changed itself, at most 20,000. `own` is the tag of the server owner's stamps the device already has, or `''`.

Answer: `{ copy, done, refused, rows, gone, seq, more, counts, course, controls, name, version, now, own }`.
- `done`: ids that are saved, now or before. `refused`: `[{ id, why }]` for ones that can never be saved. `why` is `unknown` (a kind this server doesn't have) or `bad`.
- `rows`: `{ table: [row, …] }` as they are now. `gone`: `[[table, key], …]` that don't exist.
- `seq`, `more`: where this page of changes ends, and whether there are more.
- `counts`: how many rows each table has, only when `more` is false.
- `controls`: the account's parental controls, without anything secret. `server/PARENTAL.md` says what a device does with them. Its own controls only ever get stricter.
- `own`: `{ tag, server, name, list, secret }`, the stamps this server's owner made. Only when `more` is false and they've changed. See "Stamps".
- `course`: the tag of the customized course this person follows, or `''` for the one everybody has.

Everything in one request is one transaction.

**Another copy:** if `copy` isn't the current one, or `since` is higher than any `seq`, nothing is saved: 409 `{ error, reset: true, why, at, copy }`. `why` is `reset`, `replaced` or `restored`.

### Time
1. `shift` is the server's clock minus `now`, if that's more than 5 minutes either way, otherwise 0. It's added to `at`, and to the times in `reviews` and `writing`.
2. A time in the future becomes now. A time before 1 January 2025 also becomes now.
3. The day is the date of `at - zone × 60000` in UTC.

### Applying events
In the order sent. An event whose kind is in `ONCE` is skipped if its id is in `synced(user, id, ts)`, and is written there otherwise. `ONCE` is `scenes`, `journeys`, `exam`, `express/finish`.

Items, stories and endings this server doesn't know are kept if they look right (1 to 200 characters). It's progress for a lesson that isn't here now, and it comes back with the lesson.

| Kind | Rule |
|---|---|
| `reviews` | One already saved is skipped. If all the new ones for a card are at or after its `last`, they're applied in order as usual. If one is older, see "Late answers". |
| `known` | Only things without a card. `bad` if parental controls lock the level. |
| `tap` | The day counts. |
| `writing` | The newest row wins. |
| `scenes`, `journeys` | As the route does, with `last` never going back. |
| `exam` | Marked again here if this server has all the questions. Otherwise `body.result` is checked like an export and kept. One with the same level, time and seconds is skipped. |
| `express/finish` | `body.run` is the race as it was drawn: `{ scope, questions, input, pace }`. The server decides the result itself. Without the lesson it's refused as `bad`, and the answers are still saved. A race run on a device never gets a place on the leaderboard. |
| `buy` | Nothing if it's owned already. Otherwise it costs its price, or whatever points are left if that's less. It's never refused for points. |
| `room` | The arrangement of one place, with only what the person owns. The newest wins, by the time of the event. |
| `settings` | For each setting, the newest `at` wins (`setting_times(user, key, ts)`). What parental controls lock is left out, unless the PIN was just given. |

Something earned (`earn` in `client/things.js`) that's put on or placed is counted again first, so it's there when it's needed. After the events, and before the answer's rows are looked up, everything earned for My Room is given: one wallet row `gift:<id>` each, worth 0. `POST /api/join` does the same after the rows are saved. Doing it twice changes nothing.

Streak rewards and the daily goal are worked out after each event, from everything that's saved. Two devices with 10 answers each on the same day make a goal of 20 together, once.

**Anything spent or used up** needs a wallet row with its own key for each use. Nothing works by changing a number.

**Late answers.** Another device has already answered this card later. Every answer is kept, with its real time. Then:
- If the card's `reps` is the number of answers saved for it before these, its memory is worked out again from all of them, by time and then id. The gaps are corrected too.
- Otherwise (it was marked as known, or came from merging) the later ones are applied as usual, and older ones only add to `reps`, and to `lapses` if they were wrong.

## Knowing what changed
Triggers write to `changes(user, tab, key, seq)`, key user+tab+key, for every insert, update and delete in a progress table, and for `users.settings`. `seq` counts up for the whole server and never goes back. So any route, now or later, is covered by adding its table to `TRACKED` in `server/sync.js`.

Keys are the table's own key with a newline between parts. `exams` is the exception: level, ts and seconds, because its `id` differs on each side. Exam rows are sent without `id`. Settings are one row, `['settings', '']`, with the whole object.

## On the device
Two editions have the same local routes: the phone apps (`mobile/inside`, IndexedDB) and the desktop app (its own server, SQLite).

- `GET sync`: `{ link, waiting, rev, mine, kept }`. `link` is null, or the server in use: `{ url, name, user, cookie, copy, since, auto, last, state, why, course, using, version, told, lost }`. `state` is `ok`, or `apart` while syncing waits for a choice.
- `POST sync/link`: changes some of it. With parental controls, connecting, leaving, another server and turning `auto` off need the PIN. `{ link: null }` disconnects, and empties the list.
- `POST sync/out`: the next body for `/api/sync`. `pull` is only there once nothing else is waiting to be sent.
- `POST sync/in`: the server's answer. Rows are applied only if nothing new was added meanwhile. Otherwise the same question is asked again.
- `POST sync/take`: `{ rev, link, pages, keep, id }` replaces everything on the device with the server's answers from `since: 0`, in one transaction. `rev` must still match, or it's 409. `keep` is `backup`, `skip` (a repair) or `wipe` (after a reset, when older backups go too).
- `POST sync/use`: the customized lessons to use, or `{ tag: '' }` for the app's own.
- `POST sync/undo`: puts a backup back. With parental controls, it needs the PIN.

An event stays on the list until its rows have come back. One the server doesn't know (`unknown`) waits until the server has a new version, and its rows are left alone. One that's `bad` is dropped, and Settings says so. The link and the list are never in an export, and a restored file starts neither.

## When it syncs
When the app opens, 5 seconds after something is saved, when the connection returns, when the app comes back to the front, and every 5 minutes while it's open. After a failure: 30 seconds, doubling up to 10 minutes. **Only while the app is open.** No system reliably lets it run afterwards, and the page says so.

## When the server has another copy
- Nothing waiting, and it was replaced or reset: the device takes the server's copy and says so. It keeps a backup, except after a reset.
- Something waiting: syncing pauses and the app asks. "Use the server's copy" or "Add what this device hasn't synced". Nothing old is ever sent without that press.
- The server itself went back to a backup: syncing pauses, and the app offers all three choices.

## Choosing which copy to keep
- **Merge both**: `POST /api/join` with `combine`, then a full pull.
- **Keep the server's copy**: a full pull.
- **Keep this device's copy**: `POST /api/join` with `replace`, then a full pull. It needs `key`, the password worked out as for signing in, if there's anything to replace (403 if wrong). Every other device on the account then follows.
- **Undo**: each side keeps its last three backups. On the server, `how: 'undo', of: <backup id>, key`. On the device, `sync/undo`, after which syncing pauses until they choose again.

## Customized lessons
`POST /api/sync/course { have }` gives `{ same: true }`, or `{ tag, course, content }` for the device to use in place of its own. `POST /api/sync/line { text, kana, role }` gives `{ type, data }` (base64) for a line the device has no recording of. The device keeps it, so it plays offline next time.

## Stamps
Stamps are never sent as events. Each side works out what has been earned from the progress it has, and a stamp is never taken away by syncing.

- The server works them out after the events, before it looks for changes. It also does so when `since` is 0. New ones come back in `rows` as `{ id, ts, stamp }`, and the server's date wins. `stamp` is a copy of the design if this server's owner made it, otherwise null.
- A device ignores `gone` for `stamps`, and leaves them out of its own `counts`. So a stamp that only the device has stays there, and doesn't make it fetch everything again. The server gets it the next time it works them out, or when the two are merged.
- **Joining:** `POST /api/join` adds the stamps in the file, whichever way it's done: `combine`, `replace` or `undo`. The earlier date stays.
- **Taking the server's copy** (`sync/take`): the device's stamps stay, except after a reset (`keep: 'wipe'`), or when it's a server or a person the device wasn't connected to before. Then they're cleared first, if the server sent a count for `stamps`. An older server doesn't, and nothing is cleared. The device's backup has them.
- **The owner's own stamps** come in `own`, so they're in the book before they're earned. Disconnecting removes them, and keeps any that were earned.
- **Pictures:** `GET sync/pictures` on the device gives `{ want: [id, …] }`. The page fetches each with `POST /api/stamps/picture { id }`, which gives `{ id, png }` in base64, and saves it with `POST sync/picture`. One that can't be fetched is skipped, and syncing carries on.

## Limits
Rows for one account as in `MOST` (JOINING.md). A request that would go past them is refused whole: 413.

## The desktop app between a phone and a server

A phone can sync with the desktop app while that app syncs with a server. What the phone sends is noted for the server too, and what comes from the server reaches the phone.
