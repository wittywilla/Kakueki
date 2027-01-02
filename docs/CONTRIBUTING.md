# Contribute

Thank you for helping. You don't have to write code: fixing a sentence counts, and so does telling us that one sounds wrong.

> [!NOTE]
> The server and the desktop app are moving from Node and Electron to Rust. Until that's released, this guide describes the code as it is today.

- [Ways to help](#ways-to-help)
- [Run it](#run-it)
- [Find your way around](#find-your-way-around)
- [Test it](#test-it)
- [How the code is written](#how-the-code-is-written)
- [Write a guide](#write-a-guide)
- [Send a change](#send-a-change)

## Ways to help

- **Check the lessons.** If you speak Japanese well, this is the most useful thing you could do. No native speaker has checked them yet. [Open an issue](https://github.com/wittywilla/Kakueki/issues) with the sentence, and what you'd say instead.
- **Fix or add a lesson.** They're plain text. See [Write lessons](CONTENT.md).
- **Try it with a screen reader,** an old phone or a very wide screen, and say what gets in your way.
- **Write code.** Keep reading.

## Run it

You need [Node.js](https://nodejs.org/en/download) 22.13 or later and Git. There's nothing else to install, and no build step.

```bash
git clone https://github.com/wittywilla/Kakueki.git
cd Kakueki
npm start
```

Then open <http://localhost:4649>. To keep your test accounts apart from real ones, give the server another folder and port:

```bash
DATA_DIR=/tmp/kakueki-test PORT=4660 npm start
```

Changes in `client` show up when you reload the page. Changes in `server` need a restart. Changes in `content` are picked up within a second or two.

## Find your way around

| Folder | What's in it |
|---|---|
| `client` | The app people see: plain JavaScript and CSS, sent to the browser as it is |
| `server` | The Node server. `server/index.js` answers requests, and everything else is used by it |
| `content` | The course, as [plain text](CONTENT.md) |
| `docs` | These guides, and the code in `docs/site` that turns them into web pages |
| `desktop` | The [desktop app](BUILD.md#the-desktop-app) around the server |
| `mobile` | The [phone and tablet apps](BUILD.md#the-phone-and-tablet-apps) |
| `scripts` | Commands for the course, imports, voice recording and the guides |
| `deploy` | Settings for Caddy and systemd |
| `test` | Tests for the server, the client and the course |
| `third_party` | Stroke order data made by other people. [CREDITS.md](../CREDITS.md) lists it all |

Good places to start reading:

- `client/app.js` has the map, the settings page and the list of pages.
- `client/core.js` has what every page shares: making elements, asking the server, and saving answers offline.
- `client/learn.js` runs lessons and reviews.
- `server/fsrs.js` decides when a word comes back. It's [FSRS-5](https://github.com/open-spaced-repetition/fsrs4anki), which estimates how long each memory lasts.
- [Server API](API.md) lists what the two halves say to each other, and [Files and data](FILES.md) what's saved.

## Test it

```bash
npm test
```

It takes a few minutes. To run one file:

```bash
node --test test/docs.test.js
```

The phone and desktop apps have their own tests, in `mobile` and `desktop`. Run `npm test` in each of those folders.

## How the code is written

- **No packages** in `client` and `server`. If you think you need one, ask first.
- **Compact, and like the code around it.** Comments say why, not what.
- **Everyone can use it.** Everything works by keyboard and with a screen reader, in light and dark, with text at twice its size, and from 320 pixels wide to a 32:9 monitor. Buttons are at least 44 pixels high.
- **Old phones too.** The apps go back to iOS 15.0, so newer CSS and JavaScript needs something older to fall back on.
- **Every kanji has a reading.**
- **Plain, friendly English.** Short sentences. Say what to do before you say why.
- **No tracking,** and nothing that contacts another computer without being asked.

## Write a guide

The guides are Markdown files in `docs`. Each one is written once and shown in three places: on GitHub, on the website, and at `/docs/` on every server. To see yours as people will:

```bash
node scripts/docs.mjs --preview
```

Then open <http://localhost:4755/docs/>. Change a file and reload. If something's wrong, the page says which file and line.

- Add a new guide to a list in `docs/README.md`. That list decides the order, and who it's for.
- Use headings, lists, tables, **bold**, *italics*, `code`, links, pictures, `<details>`, and notes such as `> [!TIP]`. Anything else stops with an error, so that it can't look right in one place and wrong in another.
- Write a kanji with its reading: `<ruby>駅<rt>えき</rt></ruby>`.
- Write buttons and settings in **bold**, exactly as they appear. The tests check that each one still exists.
- Link to [Download Kakueki](DOWNLOAD.md) for any file, never to the releases page. That way, the address is in one place.
- Don't rename a heading lightly, because other pages link to it. If you have to, leave a heading behind that points to the new one.
- Pictures go in `docs/images` as WebP, in light mode, with a made-up name and made-up progress. Describe each one in `alt`.

The short answers inside the app are in `client/help-answers.js`.

## Send a change

1. Make a branch from `testing`.
2. Make your change, with a test if it changes how something works.
3. Run the tests, and add a line to `CHANGELOG.md` if people will notice the difference.
4. Open a pull request to `testing`, and say how you checked it.

[Release channels](RELEASE-CHANNELS.md) explains what happens next. Don't put real names, addresses or anyone's progress in code, guides or screenshots.
