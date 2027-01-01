# Problem reports

How a report looks, and what a server does with it. `client/reporting.js` is the same thing in code, and `test/reporting.json` has examples that every server has to answer in the same way.

## A report

```json
{ "v": 1, "id": "8 to 64 letters, digits, _ or -", "made": 1767225600000, "kind": "wrong", "detail": "mine", "text": "", "quotes": [], "place": { "area": "lesson", "level": "N5", "title": "Food", "id": "…", "step": "12" }, "tech": { "version": "…", "errors": ["…"] }, "picture": null }
```

- `kind`: `wrong` `confusing` `broken` `sound` `picture` `access` `english` `offensive` `idea` `other`. Older apps send `problem` (`broken`) and `lesson` (`wrong`). Anything unknown is `other`.
- `detail`: one of the follow-ups for that kind, or null.
- `place` and `tech` have only the keys in `PLACE` and `TECHS`. Values are text of up to 120 characters. `screen` in `place` may have 600. `errors` is up to 12 lines of 300. Other keys are dropped, and so are empty values.
- `text`: up to 2000 characters. `quotes`: up to 8 pieces of 80, which the person says come from Kakueki.
- `picture`: a `data:image/jpeg` or `data:image/png` address of up to 400,000 characters, or null. Only a server's owner ever gets it.
- Characters that can't be seen are taken out. Email addresses, network addresses, sign-ins and folder names are hidden in `place` and `tech`, and so is the account's own name.

## The routes

| Route | Who | What |
|---|---|---|
| `POST /api/report` | Anyone signed in | Takes a report. `{ ok, id }`. The same `id` from the same person is kept once, and gets the same answer |
| `GET /api/reports/mine` | Anyone signed in | `{ passOn, reports: [{ id, status, read, reply, issue }] }`, for the last 200 |
| `GET /api/admin/reports` | The owner | `{ reports: [group], relay, passOn }` |
| `POST /api/admin/report` | The owner | `{ id, all }` with `read`, `done`, `reply`, `remove`, `send: "github"` or `write: text` |
| `GET /api/admin/issue?id=` | The owner | The issue as it would be posted: `{ title, text, body, url, page, relay, server, version }` |

Errors from `POST /api/report`: 400 it isn't a report, or an idea has no words. 422 something is against the rules, with `found: [{ why, text }]`. 429 more than 30 in a day. 507 the server holds 20,000 already.

**With parental controls** it needs no PIN. It can only reach the server's owner.

## Groups

Reports with the same kind, area, level, id, item and open card are one entry (`groupKey`). Without an id or an item, the title and the kind of question count instead. `all: true` changes every report in the group.

## The language rules

`client/kind-words.json` is the list. `en` words also match with capitals, wide letters, stretched letters, stars and digits for letters. Only `swear` takes the endings s, ed, er, ers and ing. `ja` is `[word, not after, not before]`, where a letter stands for one of the `sets`. `jaAlone` counts only as a whole sentence.

Nothing that's on the screen, or marked as a quote, counts. Email addresses, phone numbers and addresses still do. Anything public has all of them covered.

## Passing on to GitHub

Off to begin with (`passOn` in `server.json`). When it's on, and the relay is set up, `broken`, `sound`, `picture` and `access` go by themselves, and are tried again later if they can't. Never for an account with parental controls. Names and pictures never go.
