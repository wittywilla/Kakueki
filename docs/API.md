# Server API

What the app asks a Kakueki server, and what comes back. It's here for people who work on Kakueki, or who want to read their own data.

> [!WARNING]
> This isn't a promise. Kakueki is an early version, and any of this can change between releases without notice.

- [The basics](#the-basics)
- [Signing in yourself](#signing-in-yourself)
- [Without signing in](#without-signing-in)
- [For anyone signed in](#for-anyone-signed-in)
- [For the owner](#for-the-owner)
- [Files and pages](#files-and-pages)

## The basics

- Every address starts with `/api/`. Bodies and answers are JSON, unless it says otherwise.
- A `POST` needs the header `Content-Type: application/json`, and can be up to 2 MB.
- Signing in sets a cookie called `kakueki_` and the port, such as `kakueki_4649`. It lasts 90 days.
- A mistake comes back as `{ "error": "What went wrong" }`, written for people to read.

| Status | Meaning |
|---|---|
| 400 | Something in the request was wrong |
| 401 | You need to sign in |
| 403 | You're signed in, but not allowed to do this |
| 404 | There's nothing at this address |
| 409 | That name is taken, or an update is already running |
| 413, 415 | Too big, or the wrong kind of content |
| 423 | The owner has to confirm their password first |
| 429 | Too many tries. Wait a little |
| 502 | The voice program didn't answer |

To see if a server is up:

```bash
curl http://localhost:4649/api/status
```

```json
{ "user": null, "needsSetup": false, "signup": false }
```

## Signing in yourself

The server never accepts a password. You send a key made from it, as [Accounts and security](SECURITY.md#signing-in) explains. In Node:

```js
import { pbkdf2Sync } from 'node:crypto';
const at = 'http://localhost:4649/api/', post = (path, body) => fetch(at + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const { salt } = await (await post('salt', { name: 'Your name' })).json();
const key = pbkdf2Sync('your password'.normalize('NFKC'), Buffer.from(salt, 'hex'), 600000, 32, 'sha256').toString('hex');
const cookie = (await post('login', { name: 'Your name', key })).headers.get('set-cookie').split(';')[0];
console.log(await (await fetch(at + 'export', { headers: { cookie } })).json());
```

## Without signing in

| Address | What it does |
|---|---|
| `GET /api/status` | Says whether someone is signed in, whether the server has an owner yet, and whether it's taking new accounts |
| `POST /api/signup` | Makes an account: `name`, `salt`, `key`, `recovery`. The first one becomes the owner |
| `POST /api/salt` | Gives the salt for a `name`. A name that doesn't exist gets a believable one too |
| `POST /api/login` | Signs in: `name`, `key` |
| `POST /api/recover` | Sets a new password with a recovery or reset code: `name`, `code`, `salt`, `key`, `recovery` |
| `POST /api/logout` | Signs this device out |
| `POST /api/join/arrive` | Finishes moving progress from a device to a new account here |

## For anyone signed in

| Address | What it does |
|---|---|
| `GET /api/state` | Your settings, progress, points and everything you've finished |
| `GET /api/content` | The whole course, compressed. Send back its `ETag` to avoid downloading it again |
| `POST /api/reviews` | Saves answers: `reviews`, a list of up to 2,000. Each has an `id` of its own, so sending one twice is safe |
| `POST /api/known` | Marks `items` as already known |
| `POST /api/tap` | Taps in for a `day` |
| `POST /api/writing` | Saves writing practice: `rows` |
| `POST /api/scenes` | Saves an `ending` for a quest, manga, conversation, article or programme, by `id` |
| `POST /api/journeys` | Saves a story: `id`, `score`, `total` |
| `POST /api/buy` | Gets something from the shop with points, by `id`, and starts using it |
| `POST /api/settings` | Changes settings. Unknown names are ignored |
| `GET /api/exam` | The questions for a `level`, without the answers |
| `POST /api/exam` | Marks a test: `level`, `ids`, `answers`, `seconds` |
| `GET /api/export` | [Your data](FILES.md#an-exported-file), as a file |
| `POST /api/password` | Changes your password: `key`, `salt`, `next` |
| `POST /api/recovery-code` | Replaces your recovery code: `key`, `recovery` |
| `POST /api/report` | Sends the owner an issue report: `kind`, `text`, `logs` |
| `GET /api/voices` | The voices there are, and whether the server can recognise speech |
| `GET /api/tts` | Speech for some `text`, as sound. It can send part of a file |
| `POST /api/listen` | Sends a WAV recording of up to 3 MB to be recognised. It isn't kept |
| `GET /api/listening` | Whether the files for sound-by-sound listening are here |
| `GET /api/listening/…` | One of those files |
| `POST /api/watched` | Marks anime episodes as watched, or keeps your place: `rows` |
| `GET /api/stamps` | Your stamp book, with any stamps you just earned |
| `POST /api/stamps/picture` | The picture for a stamp this server's owner made, by `id` |
| `POST /api/gifts` | Gives you anything for My Room that you've earned but don't have yet |
| `POST /api/room` | Saves how a room is arranged |
| `POST /api/express/start` | Starts a timed challenge |
| `POST /api/express/finish` | Marks a timed challenge, and gives its points |
| `GET /api/express/board` | The fastest times for a `scope`, if you chose to be on the board |
| `GET /api/graded` | The graded tests for a `level`, and how you did |
| `POST /api/graded/start` | Starts a graded test, or picks it up again |
| `POST /api/graded/save` | Saves your answers so far |
| `POST /api/graded/next` | Goes on to the next part |
| `POST /api/graded/finish` | Hands the test in, and marks it |
| `GET /api/graded/result` | One result by `id`, with every question |
| `GET /api/reports/mine` | The reports you sent, and the owner's replies |
| `POST /api/sync` | Sends what a device studied, and gets what it's missing: `copy`, `now`, `events`, `pull` |
| `POST /api/carry` | Only in the apps: passes a request on to the server they're connected to |
| `POST /api/remote` | Only in the apps: turns connecting from away from home on or off |

## For the owner

These work only for the first account. The second table also needs the password from the last 15 minutes. Without it, they answer 423, and `POST /api/admin/unlock` with your `key` opens them.

**Looking**

| Address | What it does |
|---|---|
| `GET /api/admin` | Everything on the server page |
| `GET /api/admin/nearby` | The address a phone at home could use |
| `GET /api/admin/voice` | Which voices are here, and how downloads are going |
| `GET /api/admin/lesson` | One lesson `file` |
| `GET /api/admin/lessons` | Your lessons and changes. With a `key`, one of them next to the original |
| `GET /api/admin/lesson-find` | Looks for `q` in every lesson |
| `POST /api/admin/lesson-check` | Checks a lesson without saving it |
| `GET /api/admin/lesson-voice` | What in a lesson `file` has a recording, and what doesn't |
| `POST /api/admin/lesson-voice-look` | The same, for a lesson that isn't saved yet |
| `GET /api/admin/lesson-clip` | One recording from a lesson, by `file` and `key` |
| `GET /api/admin/reports` | Issue reports |
| `GET /api/admin/issue` | One report by `id`, with private details hidden, ready to post |
| `GET /api/admin/report-picture` | The picture sent with a report, by `id` |
| `GET /api/admin/erasures` | Who is waiting to reset their progress or delete their account |
| `POST /api/admin/report` | Marks a report as done, or removes it |
| `POST /api/admin/check-update` | Asks GitHub for a newer version |
| `POST /api/admin/get-voice` | Starts downloading the voice |
| `POST /api/admin/get-listening` | Starts downloading sound-by-sound listening |
| `POST /api/admin/get-extra` | Starts downloading a `part`: `voices` or `speech` |
| `POST /api/admin/unlock` | Confirms the password for 15 minutes: `key` |
| `POST /api/admin/controls` | Changes parental controls for the account with this `id` |

**Changing**

| Address | What it does |
|---|---|
| `POST /api/admin/settings` | `channel`, `signup`, `autoBackup`, `home` |
| `POST /api/admin/lesson` | Checks and saves a lesson file, or undoes the last save |
| `POST /api/admin/user` | Makes a reset code for someone, or removes them |
| `POST /api/admin/erasure` | Answers a request to reset progress or delete an account |
| `POST /api/admin/lessons` | Turns a changed lesson on or off, or brings back the original or an earlier one |
| `POST /api/admin/lesson-voice` | Makes, fixes or swaps the recordings for a lesson |
| `POST /api/admin/remote` | Changes how people connect from away from home |
| `POST /api/admin/backup` | Makes, restores or deletes a backup |
| `GET /api/admin/backup` | Downloads a backup by `name` |
| `POST /api/admin/install-update` | Tries the new version, then installs it |
| `POST /api/admin/go-back` | Goes back to the version before |
| `POST /api/admin/restart` | Restarts Kakueki |

## Files and pages

| Address | What's there |
|---|---|
| `/` | The app |
| `/docs/` | These guides |
| `/strokes/N5.json` | Stroke order for a level. Also `hiragana` and `katakana` |
