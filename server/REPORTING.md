# Problem reports

How a report looks, and what a server does with it. `client/reporting.js` is the same thing in code, and `test/reporting.json` has examples that every server has to answer in the same way.

## A report

```json
{ "v": 1, "id": "8 to 64 letters, digits, _ or -", "made": 1767225600000, "kind": "wrong", "detail": "mine", "text": "", "quotes": [], "place": { "area": "lesson", "level": "N5", "title": "Food", "id": "…", "step": "12" }, "tech": { "version": "…", "errors": ["…"] }, "picture": null }
```

`"ownerOnly": true` can be there too. See below.

- `kind`: `wrong` `confusing` `broken` `sound` `picture` `access` `english` `offensive` `idea` `other`. Older apps send `problem` (`broken`) and `lesson` (`wrong`). Anything unknown is `other`.
- `detail`: one of the follow-ups for that kind, or null.
- `place` and `tech` have only the keys in `PLACE` and `TECHS`. Values are text of up to 120 characters. `screen` in `place` may have 600. `errors` is the last 12 lines of up to 300. Each is cut to 1000 before anything is hidden in it, so a huge one can't keep a server busy. Other keys are dropped, and so are empty values.
- **Lengths count characters** (Unicode scalar values), not bytes or UTF-16 units, so one emoji is at least one. Text is trimmed first. Anything longer is cut, never refused. The app's own box stops people at the limit, so nobody loses words without seeing it.
- `text`: up to 2000 characters. `quotes`: up to 8 pieces of 80, which the person says come from Kakueki.
- `picture`: null, or a `data:image/jpeg;base64,` or `data:image/png;base64,` address of up to 400,000 characters in all, which is about 300 KB. What follows the comma must begin with `/9j/` (JPEG) or `iVBORw0KGgo` (PNG), which are their first bytes. A server never opens or resizes it: the app draws it again first, which leaves out the location and everything else hidden in a photo. Anything else gets 413, and the app then says that the picture couldn't go. It's a column, so backups have it. Only a server's owner ever gets it.
- Characters that can't be seen are taken out (`UNSEEN` in `client/reporting.js`; they become a space in one-line values). Email addresses, network addresses, sign-ins and folder names are hidden in `place` and `tech`, and so is the account's own name (`HIDE`, in order, ignoring the case of letters). The app has done the same before it shows what's sent, so a server finds nothing more to take out.

## The routes

| Route | Who | What |
|---|---|---|
| `POST /api/report` | Anyone signed in | Takes a report. `{ ok, id }`. The same `id` from the same person is kept once, and gets the same answer |
| `GET /api/reports/mine` | Anyone signed in | `{ passOn, reports: [{ id, status, read, reply, issue }] }`, for the last 200 |
| `GET /api/admin/reports` | The owner | `{ reports: [group], relay, passOn }`, from the last 1000. `picture` is only true or false here |
| `GET /api/admin/report-picture?id=` | The owner | `{ picture }` for one report, or null |
| `POST /api/admin/report` | The owner | `{ id, all }` with `read`, `done`, `reply`, `remove`, `send: "github"` or `write: text` |
| `GET /api/admin/issue?id=` | The owner | The issue as it would be posted: `{ title, text, body, url, page, relay, server, version }` |

`id` belongs to the person: two people can have the same one, and neither can tell. It's looked up before the language rules and the daily limit, so sending one again always gets the first answer and never counts. In the answer, `id` is the server's own number.

`POST /api/admin/report` changes the one report with that number, or with `all: true` every report in its group. That's true of `read`, `done`, `reply` and `remove`. The owner's page always sends `all`. `send: "github"` marks the whole group as sent. `read` never changes an earlier time, and `done` and `reply` count as reading.

**None of these asks for the password again.** Sending to GitHub shows the whole text and a warning first, and never has a name or a picture. Turning on `passOn` does ask for it, like every other setting.

Errors from `POST /api/report`, in the order they're checked: 400 it isn't a report, or an idea has no words. 413 the picture. 422 something is against the rules, with `found: [{ why, text }]`. 429 more than 30 in a day. 507 the server holds 20,000 already.

**With parental controls** it needs no PIN. It can only reach the server's owner.

**`ownerOnly: true`** is there when parental controls are on at the device, which the server may not know about. Such a report never goes on by itself, whatever `passOn` says, and a relay refuses it. Controls known to the server count too, both when a report arrives and again each time a waiting one is tried. The owner can still pass it on by hand.

The server decides where a report goes. It keeps every one for its owner, and ignores anything in it that says otherwise.

**The table.** New columns are added at start, and all may be NULL: `uid`, `detail`, `place`, `tech`, `quotes`, `picture`, `grp`, `reply`, `issue` (text), `seen` and `pass` (whole numbers). `place`, `tech` and `quotes` are JSON. (`user`, `uid`) is unique where `uid` isn't NULL. Restoring a backup restarts the server, so an older one gets the columns too. Bringing one person back leaves their reports out.

## Groups

`groupKey` joins these with `|`, in this order: kind, area, level, then id and item, then card. If there's no id and no item, the title (or the page, if there's no title) and the kind of question stand in their place. Each part is made one line, cut to 60 characters, A to Z made small, and any `|` in it becomes `/`. A missing part is empty. `|` at the very end is taken off.

    wrong|lesson|n5|n5:food|v:taberu 食べる
    wrong|map
    wrong|story||a/b É|listening

Older reports, which have no place, are never grouped.

## The language rules

`client/kind-words.json` has every word, pattern and table. The patterns use nothing but what simple engines have: no looking ahead or behind, no back-references, no `\p{…}`. `\d`, `\b` and `\w` mean ASCII only. `test/reporting.json` has examples, with Japanese, accents and emoji.

**1. Level the text**, and remember where each character came from, so the person's own words can be shown.

- If two characters in a row are in `wide` (half-width kana with its mark), use that. Otherwise, if the one is, use that.
- U+FF01 to U+FF5E become U+0021 to U+007E.
- U+00A0, U+1680, U+2000 to U+200A, U+202F, U+205F and U+3000 become a space.
- A to Z become a to z. Nothing else changes case, and accents stay.

**2. Look for patterns**, in this order: `private`, `ja`, `jaAlone`, `enPhrases`. Each has three groups: before, the words, after. Only the middle one counts. After a match, go on from the end of the middle group.

- `private` is `[why, pattern, rule]`. `phone`: 9 to 15 digits, and it starts with `+`, `0` or `(0`, or is `ddd ddd dddd`. `ip`: every part is under 256.
- `ja` is `[word, not after, not before]`. Each letter in the last two stands for one of the `sets`, and anything else for itself. So before: `(^|[^…])`, the word: `((?:word)+)`, because it may be written several times in a row, and after: `($|[^…])`.
- `jaAlone` only counts as a whole sentence: `((?:^|[\n。!?])\s*)((?:a|b)+[ーっッ]*)([\s。!]*(?:$|[\n。!?]))`.
- `enPhrases` is a list of choices for each place, joined by one or more spaces: `(^|[^a-z'])((?:a|b) +(?:c|d))($|[^a-z'])`.

**3. Look at each English word**: every longest run of `a-z 0-9 @ $ * !` with at least one that isn't a digit or `!`. Take `!` off its end, and skip it if fewer than 3 characters are left. It's a hit if any of these is true:

- With 1 ! → i, 3 → e, 0 → o, @ → a, $ 5 → s, 4 → a, 7 → t, it's in `en`. Words in `swear` may also end in s, ed, er, ers or ing, and the others in s.
- It has a `*`, starts and ends with a letter, has only letters and `*`, and shows at least 2 letters, and a word in `en` of more than 3 letters has the same length and the same letters.
- The same letter comes 3 times or more in a row, and with every repeated letter made single, it equals a word of more than 3 letters made single in the same way, with or without one of those endings.
- `jap` followed by a full stop is an abbreviation, and isn't a hit.

**4. Put them together.** One that overlaps an earlier find is left out. Spaces at either end don't count. Sort by where they start.

**5. Let quotes through.** One that's inside a quote, or the words on screen, once those are leveled too, isn't a problem. Email addresses, phone numbers and addresses only get through if they were on screen.

Anything public has all of them covered, quotes as well: private ones become `[email]`, `[phone]` or `[address]`, and words become their first letter and `●●●`.

## Passing on to GitHub

Off to begin with (`passOn` in `server.json`). When it's on, and the relay is set up, `broken`, `sound`, `picture` and `access` go by themselves, and are tried again later if they can't. Never for an account with parental controls. Names and pictures never go.

**How it's sent.** One `POST` to the relay with the report as JSON, without `picture`, and with `quotes` empty. It waits 20 seconds at most, and a redirect is a failure. Any 2xx counts as sent. `issue` in the answer is only kept if it's `https://github.com/…/…/issues/…`. 400 and 422 stop it from being tried again by itself. Anything else can be tried later, every hour.

**Never twice.** A report with an `issue` isn't sent again, and one group is only sent once at a time. If the answer got lost, the relay knows the `id`, and counts it once.

**What the owner sees first.** `GET /api/admin/issue` has the whole issue. The account's own name is taken out of the words, and stays out unless the owner types it back in. Everyone reads on the form that the owner may pass a report on without their name, and that it would then be public. Where `passOn` is on, the form says that it's public from the start.
