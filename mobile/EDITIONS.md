# The two phone and tablet apps

| | **Kakueki** (`full`) | **Kakueki Lite** (`lite`) |
|---|---|---|
| What's inside | The whole course, the recorded voice and sound-by-sound listening | Only the app itself |
| Server | Optional | Required, and its first screen says so |
| Internet | Never needed | Needed to reach the server |
| App id, both systems | `app.kakueki` | `app.kakueki.client` |
| First launch | Opens the course straight away | Opens "Connect to your server" |
| Download name | `Kakueki-<version>-android-test.apk` | `Kakueki-Lite-<version>-android-test.apk` |

Both can be installed at once. This page is the agreement between their parts. Change it only together with every part that relies on it.

## The bundle

`node mobile/tools/pack.mjs` writes everything `full` carries to `mobile/build/inside/`, which git ignores. Each app copies that folder in, unchanged. `--no-voice` leaves out the two big parts, for quick tests and CI.

```
index.html, app.js, ...    client/, at the same paths a server uses
local/                     the stand-in for the server, and the course it serves
voice.bin                  the recorded voice, about 380 MB (server/voice-file.json)
listening/sounds.onnx      about 123 MB (server/listening.json)
listening/runtime.wasm     about 15 MB
files.json                 { "version", "voice": true|false, "files": [{ "path", "bytes" }] }
```

Big files are downloaded from the addresses in those two JSON files, checked against their SHA-256, and kept in `mobile/build/cache/`.

## What each app does with it

- **Address.** Android serves the folder at `https://kakueki.invalid/`, and iOS at `kakueki-inside://app/`. `/` is `index.html`. The address must never change, because progress is stored under it. Nothing is ever fetched from the network for it.
- **Answers.** The right `Content-Type`; 404 for anything missing; `..` refused. `Range: bytes=a-b` gets a 206 with `Content-Range` and only those bytes, read from disk without loading the whole file. Every answer has `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp` and `X-Content-Type-Options: nosniff`. HTML has the policy from `CSP` in `server/index.js`.
- **Name.** The user agent ends with `KakuekiApp/<version> (<store>) KakuekiInside/1`. When `full` or `lite` shows a server instead, it ends with `KakuekiClient/1`, as before.
- **Microphone.** Allowed for the bundle's own address, as for a server.
- **Saving a file.** The bundle's page, and no other page from anywhere, can call `KakuekiFiles.save(name, text)` on Android or post `{ name, text }` to `webkit.messageHandlers.kakuekiFiles` on iOS. The app then asks where to put the file. Choosing a file uses an ordinary `<input type="file">`.
- **Going to a server.** A link to `kakueki-app:server` opens the connect screen, in both apps and from both kinds of page.

## The connect screen (`mobile/shared`)

`start` also answers `edition: "full"` or `"lite"`, and in `full`, `inside: true`. In `full` the screen says a server is optional and has a **Study on this device** button, which sends `{ what: "inside" }`. The app then forgets the server and opens the bundle. If a saved server can't be reached, `full` offers the same button.

This screen opens a server's own pages, where progress is separate from the device's. The full app's own pages can also connect to a server and sync with it, without leaving the device: `server/JOINING.md` and `server/SYNCING.md`.

## The stand-in server (`local/`)

It answers the app's `/api/` and `/strokes/` requests inside the page, with the real scheduler, progress and exam code from `server/`. There's no account and no password. `status` and `state` have `inside: true` on the user, and the app hides everything about accounts, servers and downloads. Progress is in IndexedDB, written before each answer returns. **Export my data** and **Restore my data** keep a copy outside the app.
