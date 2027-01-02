# Parental controls: the exact rules

For anyone writing another Kakueki server or app, including the Rust ones. `client/locks.js` has the shared rules, `server/parental.js` the server, `mobile/inside/study.js` the app with everything inside, and `client/parental.js` the page. `server/follow.js` is what a device does with a server's answer. `test/parental.test.js`, `test/family.test.js` and `mobile/test/parental.test.js` check all of this. The guide for parents is [docs/PARENTS.md](../docs/PARENTS.md).

## Locks

- Always, while controls are on: `controls` `reset` `delete` `server` `restore` `account` `import` `links`.
- Chosen, kept in this order: `level` `study` `sound` `speaking` `reminders` `reports`. Unknown names are dropped.
- Ticked to begin with: `level` `speaking` `reminders` `reports`. A child's account on a server adds `study`.
- `most`: `N5` `N4` `N3` `N2` or null. Harder journeys, manga, conversations, radio and news are hidden by the page. The content itself is still sent, because it's about difficulty.

- `topics`: what a parent chose to show, in the order of `TOPICS`. Unknown names are dropped. While controls are on, every topic that isn't in it is hidden, so new ones start hidden. With controls off, everything shows. So far there's one: `smoking-alcohol`. The page does the hiding, with `topicShown`, and nothing shows before the controls are known. Who people are is never a topic: nothing may hide LGBTQ+ people.

| Lock | Saved settings it covers |
|---|---|
| `level` | `level` `start` `course` `lessons` |
| `study` | `furigana` `follow` `kanjiKana` `romaji` `typing` `retention` `goal` |
| `sound` | `vox` |
| `speaking` | `speaking` |
| `reports` | `expressBoard`, apart from setting it to false, which is always allowed |

A settings change is refused whole if it would change any covered value. Sending the value that's already there is fine. A `settings` event that arrives through `/api/sync`, or a body with `synced: true`, leaves the locked values out and saves the rest, unless things are open for that sign-in. So it's never refused and sent again for ever. Mute, sound effects and reminders are only kept on the device, so only the page can lock them.

## The PIN and the code

- A PIN is 4 to 8 ASCII digits. The page turns it into a key exactly as it does a password: PBKDF2, SHA-256, 600,000 rounds, a random 16-byte salt, 32 bytes out, as lower-case hex. Only the key is sent. See `passwordKey` in `client/secret.js`.
- The server keeps `hashKey(key)`: scrypt with its own salt, the same as for a password.
- The app with everything inside keeps `sha256('pin:' + key)` as hex. The slow part is already in the key.
- The recovery code is 20 letters and numbers, about 99 random bits. `codeKey(code)` is sent, and `sha256('code:' + codeKey)` is kept on both sides.
- Neither hash of the PIN is ever sent back. Someone who can read the files can still try every short PIN, which nothing but a longer PIN helps with.

## Guessing

`wrong` and `until` are stored with the controls, so they survive a restart and count for every device. Each guess is counted **before** it's looked at. Four wrong ones are free, then each costs 1, 5, 15 and 60 minutes, and 60 from then on. The right PIN sets both to 0. What's left of a wait is never more than that step's full length, so a clock that's put back can't lock anyone out. The recovery code isn't limited, because it can't be guessed.

## Opening

The right PIN opens every lock for five minutes. That's only ever kept in memory: for one sign-in on a server, and for one running page in the app. A restart or reload closes it. The page sends `controls/close` when it's hidden, and the app's own code does so too.

## Storage

Server:

```sql
CREATE TABLE controls(user INTEGER PRIMARY KEY REFERENCES users ON DELETE CASCADE, salt TEXT NOT NULL, pin TEXT NOT NULL, code TEXT, locks TEXT NOT NULL, most TEXT, "by" TEXT NOT NULL, since INTEGER NOT NULL, wrong INTEGER NOT NULL DEFAULT 0, until INTEGER NOT NULL DEFAULT 0, topics TEXT NOT NULL DEFAULT '[]')
```

An older database gets the `topics` column added. `locks` and `topics` are JSON lists, `by` is `self`, `owner` or `server`, and the times are milliseconds. An empty `pin` means the controls are borrowed (see below), which only happens on a device. In the app, the same fields are one object under the key `controls` in the `about` store. `user` isn't there.

Resetting progress, restoring, combining and importing never touch controls. They're never in an export. Deleting the account removes them.

## Routes

Every route answers JSON and needs a sign-in on a server. Where a **view** is given back, it's `{on:false}` or:

`{on:true, by, locks, most, topics, since, code, open, wait, salt, codeHash?, borrowed?}`. `code` says whether there is one. `open` and `wait` are seconds. `codeHash` is there only while things are open and there is a code.

| Route | Body | Does |
|---|---|---|
| `GET /api/controls` | | The view. `GET /api/state` has it too, as `controls` |
| `POST /api/controls/on` | `{salt, key, recovery, locks, most, topics?}` | Turns them on and opens them. `codeHash` can take the place of `recovery`, to share another device's code |
| `POST /api/controls/need` | `{lock}` | `{ok:true, on}` if it's allowed now, and 423 if not |
| `POST /api/controls/open` | `{key}` | Opens everything for five minutes |
| `POST /api/controls/close` | `{}` | Locks again |
| `POST /api/controls/change` | `{locks?, most?, topics?}` | Changes the choices. Must be open |
| `POST /api/controls/change` | `{key, salt, next, recovery?}` | A new PIN, and a new code if `recovery` is there. Must be open, and needs the old PIN's key again |
| `POST /api/controls/off` | `{key}` | Turns them off. Always needs the key |
| `POST /api/controls/stricter` | `{locks, most, topics?}` | Adds locks and hides topics, and never the other way, so it needs no PIN. Without `topics`, those stay as they are |
| `POST /api/controls/forgot` | `{code, salt, key, recovery}` | A new PIN and a new code, with the old code's key |

| Answer | When |
|---|---|
| 423 `{error, need:'pin', lock}` | It needs the PIN. Ask, open, then send the same request once more |
| 403 `{error, wait}` | That wasn't the PIN. `wait` is 0 or the seconds to wait now |
| 429 `{error, wait}` | Still waiting. Nothing was checked |
| 403 `{error}` | That wasn't the recovery code |
| 409 | They're on already, or off. With `borrowed: true`, only the server can check this PIN |
| 400 | Something was missing or malformed |

## What checks a lock

| Lock | Routes |
|---|---|
| `account` | `logout`, `password`, `recovery-code` |
| `restore` | `join` with `how: 'replace'` or `'undo'`, and `sync/undo` and `restore` on the device. The page also asks before "Keep the server's progress". Looking at a file first (`check`) is free |
| `server` | On the device, `sync/link` and `sync/take` when they'd connect, disconnect, change the server's `url` or `user`, or turn `auto` off. On a server, every `/api/admin/` route on an account with controls, apart from looking, unlocking, the nearby list and the voice's progress |
| `level` | `known`, also as an event, and the settings above |
| `reports` | the setting above. `report` needs no PIN: with controls on, it only ever reaches the server's owner (REPORTING.md) |
| `import` | Covered by `server` for the owner's lessons. Anything new that takes in a file asks for it |
| `reset`, `delete` | `erase`, with the same `what`. See [ERASING.md](ERASING.md) |
| `links` | The page only. `tel:` links are never locked, because someone may need the police or a helpline |

`join` with `how: 'combine'` is free, so syncing works for a child. `carry` is free too, because every sync goes through it. `sync/take` is how ordinary syncing follows another copy, so the route itself is only locked when it brings a new server. Settings that are covered by a lock keep the value they had, unless it's open. A device that only follows one, after a reset or a replacement elsewhere, doesn't ask.

## The owner

`POST /api/admin/controls`, after `POST /api/admin/unlock` with the owner's password:

| Body | Does |
|---|---|
| `{id, do:'on', salt, key, locks, most, topics?, recovery?}` | Turns them on for an account |
| `{id, do:'change', locks?, most?, topics?}` | Changes the choices |
| `{id, do:'pin', salt, key}` | Sets a new PIN, clears any wait, and locks every device. The old code still works |
| `{id, do:'off'}` | Turns them off |

`GET /api/admin` has `controls: {locks, most, topics, by, since}` or null for each person. The owner can do this for their own account too. Their password is the way back in, so there's no other.

## When a device meets a server

**The stricter wins:** the locks of both, the easier `most`, and only the topics that both show. A side that sends no `topics` is from before there were any, and has no say in them. The page does this when it connects. It looks at both sides afresh each time, so trying again after a lost connection is safe:

1. Both on: each sends the other its choices with `controls/stricter`. Both keep their own PIN.
2. Only the device: it asks for its PIN and sends the same `salt`, `key` and `codeHash` to the server with `controls/on`. This comes before any progress is sent.
3. Only the server: it asks for the account's PIN, then turns on the same controls on the device.

## While they're connected

Every answer from `POST /api/sync` has `controls`: `{on:false}`, or `{on:true, salt, locks, most, topics, since}`. The device applies it in the same transaction as the rows, before them (`met` in `client/locks.js`):

| The device has | The server says | The device |
|---|---|---|
| its own PIN | on | adds the server's locks, keeps the easier `most`, and hides topics the server hides |
| its own PIN | off, or nothing | changes nothing |
| none | on | **borrows** them: the same `salt`, `locks`, `most` and `topics`, `by: 'server'`, and an empty `pin` |
| borrowed | on | takes the server's choices and `salt` as they are now |
| borrowed | off | removes them. An answer that never came, or an older server that says nothing, changes nothing |

Borrowed controls lock as usual, and nothing on the device opens them. When a grown-up enters the PIN, the page sends it to the server with `controls/open`. If that's right, it calls `controls/on` on the device, which then has a PIN of its own. That's allowed in place of borrowed controls only, can't take any lock away, and needs no recovery code. `controls/on` can't tell that the server was asked, so someone who can send their own requests to the device could skip it. They could change its files too.

**Settings that come from the server** are taken as they are for locks the server has as well, because they got past its PIN. For locks only the device has, the device's values stay.

**The PIN opens both sides.** When it's entered on a connected device, the page also sends `controls/open` to the server. Otherwise a parent's own change would be left out there, and the device would follow. If the server can't be reached, the page says that the change may not last. If the server has a different PIN, the page remembers its `salt` in `link.otherPin` and doesn't try again, so it can't use up guesses. When a request then needs that PIN, the page asks for it.

**A parent's choices on a connected device** go to the server first, with `controls/change`, and then to the device. Otherwise the next sync would undo anything they'd just unlocked. If the server can't be reached, the page says so. Another device with a PIN of its own still has to be changed there.

Disconnecting needs the PIN and leaves the device's controls on.

Restoring an older copy of a server's database puts back the controls that were there just before, for every account with the same name and date of joining.
