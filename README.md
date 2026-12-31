# Kakueki 各駅

Self-hosted Japanese, one station at a time. The server needs Node 22.13 or later and nothing else.

    node server/index.js

Open http://localhost:4649 and create your account. The first account closes sign-up. Installing on other systems and devices: `docs/INSTALL.md`.

| Setting | Default | Purpose |
|---|---|---|
| `PORT` | 4649 | Port |
| `HOST` | 127.0.0.1 | Use `0.0.0.0` to reach it from other devices |
| `DATA_DIR` | `./data` | Database and saved speech. Back this folder up |
| `ALLOW_SIGNUP` | off | `1` lets more people create accounts |
| `SECURE_COOKIE` | off | `1` when served over https |
| `TTS_URL` | none | VOICEVOX engine, such as `http://127.0.0.1:50021` |
| `STT_URL` | none | whisper.cpp server, such as `http://127.0.0.1:8090` |

## Natural voice and voice practice (optional)

Without these, Kakueki uses the Japanese voice built into each device, and Echo lets you record and compare by ear.

The easiest way is to use the voices and speech downloads on the [releases page](https://github.com/wittywilla/Kakueki/releases). [The install guide](docs/INSTALL.md#9-add-natural-voices-and-speech-recognition) shows how. The server then starts and stops them for you.

You can also collect the files yourself, in a `voice/` folder beside `server/`:

- `voice/voicevox/`: the [VOICEVOX engine](https://github.com/VOICEVOX/voicevox_engine/releases) for your system, unpacked.
- `voice/whisper/`: `ggml-kotoba-whisper-v2.0-q5_0.bin` from [Kotoba-Whisper](https://huggingface.co/kotoba-tech/kotoba-whisper-v2.0-ggml). You also need whisper.cpp's `whisper-server`, either in that folder or installed (`brew install whisper-cpp` on a Mac).

Set `VOICE_ENGINES=0` to leave them off. You can also run them yourself and point `TTS_URL` and `STT_URL` at them:

- **Speaking: VOICEVOX.** Run the desktop app, or its engine with Docker: `docker run --rm -p 127.0.0.1:50021:50021 voicevox/voicevox_engine:cpu-latest`. Its pitch accents can be set exactly, which Pitch check uses. VOICEVOX asks for a visible credit, which Settings shows. Its [engine and voice terms](https://github.com/VOICEVOX/voicevox_vvm/blob/main/TERMS.txt) allow it to be included with an app, and each voice has its own rules for the audio it makes. Kakueki doesn't offer the seven voices that ask for permission first for company use, commercial use or games.
- **Listening: Kotoba-Whisper v2.0** (Apache 2.0) on **whisper.cpp** (MIT): `whisper-server -m ggml-kotoba-whisper-v2.0-q5_0.bin -l ja --port 8090`. Recordings go only to your own server and are not stored.

## How progress is measured

*Learned* means studied at least once. *Retained* is the number of items you would probably recall right now, predicted by the FSRS memory model from your own answers. Percentages are taken against the estimated size of the whole level (the JLPT publishes no official lists), not just what is included here. Tokyo speech and daily life are counted separately, because the JLPT doesn't test them.

## Writing practice

Writing practice checks your stroke order with data from [KanjiVG](https://kanjivg.tagaini.net) (CC BY-SA 3.0), which is included in `third_party/kanjivg/`. The app credits it on the practice screen. If you add kanji of your own, import the data again to cover them:

1. Download the "main" zip from [KanjiVG's releases](https://github.com/KanjiVG/kanjivg/releases) and unzip it.
2. Run `npm run import -- strokes path/to/the/kanji/folder`.
3. Restart the server.

## Typing in Japanese

From N3 up, some questions ask you to type: a word, missing grammar, a whole sentence, or what you hear. Kanji and kana both count. In Settings you can have typing at every level, or never.

Your own keyboard always comes first. If your device doesn't have a Japanese one, the app opens its own, which can turn kana into kanji. Pick a layout under any typing question or in Settings: flick (12 keys), QWERTY, Godan or a kana chart. If you have a physical keyboard, romaji works as it is.

## Changing the course

You can edit lessons while people are using them. A mistake never takes the app down, and renaming something doesn't lose anyone's progress. [docs/COURSE-UPDATES.md](docs/COURSE-UPDATES.md) explains how.

## Adding content

See `docs/CONTENT.md`. To add word or kanji lists you have downloaded: `npm run import -- vocab N4 n4.csv` or `npm run import -- kanji kanji.json`. Practice questions are original and are not official JLPT material.

## Managing your server

The first account made on a server is its owner. They get **Settings > Manage this server**, with lessons, updates, accounts, backups, issue reports and the log. Lesson changes made there are kept in the data folder, so updates never overwrite them.

Kakueki contacts GitHub only when the owner checks for updates or installs one. **Report an issue** sends reports to the server's owner, never straight to GitHub.

## Taking part

New work goes to the `testing` branch. See [Release channels](docs/RELEASE-CHANNELS.md).

## License

The code is under [MPL 2.0](LICENSE). The lessons, stories and artwork are under [CC BY-SA 4.0](LICENSE-CONTENT). [CREDITS.md](CREDITS.md) lists what falls under each, the rules for the name and logo, and other people's work that Kakueki uses.
