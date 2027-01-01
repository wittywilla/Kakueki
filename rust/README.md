# Kakueki in Rust

This folder is where Kakueki moves from Node and Electron to Rust. It shows the same screens as always (`client/`, unchanged) in the web engine that comes with the system, using [Tauri 2](https://v2.tauri.app), and answers them from a server written in Rust. It began as a trial to see if that works. It does, and the move is decided. Nothing here is released yet: `server/` and `desktop/` stay until this matches them.

## Where it stands

GitHub built it and tried its window on six kinds of computer on 1 January 2027 ([the run](https://github.com/wittywilla/Kakueki/actions/runs/53187284130)):

| System | Window test | Download | Problems found |
|---|---|---|---|
| Mac, M-series | passed | 7.8 MB `.dmg` | none |
| Mac, Intel | passed | still being built when this was written | none so far |
| Windows x64 | passed | 7.0 MB installer | no microphone on that machine, so recording wasn't tested |
| Windows ARM | passed | 6.7 MB installer | the same |
| Linux x64 | passed, with one failure | 8.1 MB `.deb`, 133.5 MB `.AppImage` | the page couldn't save a file; no shared memory |
| Linux ARM | passed, with one failure | 8.1 MB `.deb`, 128.8 MB `.AppImage` | the same |

"Passed" covers the first screen, an account, a saved answer, three window sizes, links, no commands for the page, one copy at a time, and everything still there after a restart. That run played no sound, because it was given no voice.

Since then, and **not yet run on Windows or Linux**:

- Saving a file on Linux should work. The app was refusing the link, so "save your recovery code as a file" would have done nothing.
- The window test now fails if anything doesn't work. It also records from a pretend microphone, plays an MP3, and checks that slowed sound keeps its pitch.

Still to solve on Linux:

- **The portable app is as big as Electron's**, because an AppImage has to carry WebKitGTK and GStreamer. A plain `.tar.gz` that uses the system's own WebKitGTK would be about 8 MB, but that has to be installed first.
- **The listening model can't share memory**, so it uses one processor core. On the Mac that made it three times slower. Running the model in Rust would avoid it.

## Measured on one Mac

An M3 Pro with 12 cores and macOS 27.2, against the Electron app built from the same commit. The computer was busy with other work, so the two apps took turns and the middle value is given.

| | Rust trial | Electron |
|---|---|---|
| Disk image | 7.8 MB | 122.0 MB |
| Zip, to run without installing | 7.6 MB | 122.0 MB |
| App, unpacked | 12.6 MB | 269.6 MB |
| Start to first paint, 7 starts each | 400 ms (387–462) | 818 ms (769–1087) |
| 5 starts each | 377 ms (368–389) | 753 ms (696–1244) |
| 6 starts each, with the computer at its busiest | 550 ms (478–2045) | 990 ms (937–2782) |
| Memory on the map | 265–295 MB | about 400 MB |
| Memory after nine screens | 453–496 MB | 569–611 MB |
| 20 seconds later | 447–541 MB | 524–648 MB |
| Listening model, a 1-second word, memory shared | about 0.40 s | about 0.33 s |
| The same, memory not shared | about 1.2 s | not measured |

Neither has the voice in it. The trial's server does less than Node's, which helps its size and start a little.

**About memory.** It counts every helper process, over eight or so runs. WebKit's helpers are listed apart from the app on a Mac, so the app alone looks like 40 MB, and that number means nothing. Electron fell to about 300 MB in some runs, most likely when other windows covered it, because Chromium then lets go of its pictures. The test build of the trial is told to act as if it's always in view, so what it uses when covered is **not tested**.

## The seven questions

"Works" means it ran. **Not tested** means just that: what follows it comes from documentation, not from a run.

### 1. Microphone

- **Mac: works, with a pretend microphone.** `getUserMedia`, `MediaRecorder` (it gives AAC in MP4) and the live level all work. The app allows the microphone and refuses the camera. "Say this" accepted the right word six times out of six and turned down a different word. **Not tested:** a real voice, and the question macOS asks the first time, which needs a person. The text for that question is in `app/Info.plist`.
- **Windows: not tested.** The GitHub machines had no microphone, so `getUserMedia` answered `NotFoundError`. The next run uses Chromium's pretend one.
- **Linux: allowed, with a pretend microphone.** On Ubuntu 22.04, x64 and ARM, WebKitGTK has media streams and the app gets a sound track. It works only because the app [turns them on](https://webkitgtk.org/reference/webkit2gtk/2.42.4/property.Settings.enable-media-stream.html) and answers the permission question itself, which Tauri doesn't do. **Not tested:** hearing and recording, a real microphone, and other kinds of Linux. [People have reported](https://github.com/tauri-apps/tauri/discussions/8426) packages built without media streams.

**The way round, if it's needed:** record in Rust with `cpal` and send the sound to the page over the local server. It would take roughly 150–250 lines of Rust (choose a device, convert to 16 kHz mono, start, stop, send the level), a small change in `client/ear.js` to take sound from there, a Linux-only permission switch in the app, and tests with real devices. The grading needs no change: it already works on plain 16 kHz samples.

### 2. The voice

- **Mac: works.** MP3 clips play at 0.6, 0.75, 1 and 1.15 times the speed and the pitch stays put (329–334 Hz, 334 Hz as recorded). With pitch correction turned off on purpose it falls to 199 Hz, so the test can tell. Parts of a clip can be asked for (206). A clip starts after 24–50 ms, against about 1 ms in Electron, and the very first after 194 ms against 78 ms. One start took a second, with pitch correction off, which Kakueki never does.
- **Windows: not tested.**
- **Linux: not tested.** WebKitGTK plays sound through GStreamer. MP3 needs `gstreamer1.0-plugins-good` (`mpg123`) or `gstreamer1.0-libav`; changing speed without changing pitch needs `scaletempo`, in `plugins-good`; sound out needs `gstreamer1.0-pulseaudio`, `gstreamer1.0-alsa` or PipeWire's plugin; recording may need `plugins-bad`. The `.deb` asks for base and good. An AppImage has to carry them, and that, with WebKitGTK, makes it about 130 MB.

### 3. Japanese text and pictures

- **Mac: works.** Nine screens at three sizes, down to 380 × 560: nothing cut off, readings above the kanji, manga panels, bubbles and outlined sound words drawn properly, the built-in font loads and draws, animations run at 60 frames a second. The pictures were looked at, not only measured.
- **Windows, Linux:** three screen sizes had nothing cut off, and Japanese letters can be drawn. Windows uses its own font. The Linux machines had none and used the built-in one. **Not tested:** readings, manga and animations.

### 4. The sound-by-sound listening model

- **Mac: works both ways.** See the table. Sharing memory needs cross-origin isolation, which the Rust server turns on with the same headers as Node. WebKit accepts it at a `127.0.0.1` address.
- **Windows:** shares memory. Speed not tested.
- **Linux:** WebKitGTK gives the page isolation but no `SharedArrayBuffer`, so expect about three times slower. Speed not tested.

### 5. Progress after a restart

- **Mac: works.** After closing and opening: same address, still signed in, progress, `localStorage` and a 2 MB IndexedDB entry all there.
- **Windows, Linux: works**, with the same test.

### 6. Size, and running without installing

- **Mac: partly.** The app runs from anywhere and progress can sit beside it, but WebKit always keeps its own data (the sign-in and the offline copy) in `~/Library/WebKit`. On another Mac you would sign in again.
- **Windows: the installer builds, and nobody has run it.** Web data sits beside the progress, as the window test shows, so a portable copy should be possible. It needs WebView2. [Microsoft says](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution) it comes with Windows 11 and is on most Windows 10 computers, but not all. The trial's installer downloads it if it's missing. A portable copy can't, so it must say what's needed, or carry a fixed version (well over 100 MB).
- **Linux: both files build, and nobody has installed them.** The AppImage is portable but about 130 MB. The `.deb` needs WebKitGTK 4.1, so Ubuntu 22.04 or Debian 12 at the oldest.

### 7. The rest of the server

Done here: status, sign-up, sign-in and out, recovery and new passwords, state, content, settings, reviews, writing, tap, "I already know this", stories, scenes, the shop, practice tests, export, voices, tts, the listening files, stroke data and the client's own files. A test sends 176 requests to Node and to Rust and compares the answers, then opens each one's data folder with the other.

What's left is under "What comes next".

## What comes next

Each row can have its own branch. Rows A to E can all be done at the same time, because each owns its files. The slots are already there: `server/src/lib.rs` passes any request it doesn't know to `admin.rs`, `downloads.rs` and `engines.rs`, and `Server::teach` swaps the course while it runs.

| | Stage | Owns | Risky parts |
|---|---|---|---|
| A | The course parser: text files to the same JSON Node makes, byte for byte | a new crate, `course/` | The largest piece. It includes talks, news, briefs, tests, and the checks that stop a broken lesson. |
| B | Downloads: the voice, the listening model, the extras | `server/src/downloads.rs`, `fetch.rs`, `voice.rs` | Carrying on after a break, checksums, a full disk. Brings in HTTPS, so mind its licence and size. |
| C | The owner's page: people, reset codes, settings, log, reports, backup and restore | `server/src/admin.rs`, `backups.rs` | Restore replaces the database while it's in use. |
| D | Voice programs and "Say this" on the server; finding Kakueki at home | `server/src/engines.rs`, `beat.rs`, `home.rs` | Starting other programs, and the network code for each system. |
| E | The desktop app: everything in `docs/DESKTOP.md` | `app/`, the workflow | Carrying over people's progress from the Electron app without touching the original. Listening in Rust for Linux. |
| F | The lesson editor and changing lessons while it runs | `server/src/lessons.rs` | Needs A and C. Renamed items move saved progress. |
| G | One program file for servers, and updates | a new crate, `program/` | Needs B and C. Node swaps its own source files; a program has to be replaced whole, and checked first. |
| H | Node's own tests, all of them, against the Rust server | `test/` | Needs everything. Then `server/` and `desktop/` can go. |

Rules that keep them apart: each stage adds its own `test/<stage>.test.js`, using `test/pair.mjs`. Only `mod` lines, `Cargo.toml` and `Cargo.lock` are shared, and those are easy to merge. Anything else needed in `lib.rs`, `study.rs`, `learn.rs` or `accounts.rs` goes through whoever owns the main branch of this work.

## How it's built

- `server/` is a library with no window in it. `Server::answer` takes a request and gives a response, and `http.rs` is a thin layer that puts it on a port. Phones or a plain server program could use the same library.
- `app/` is the window.
- `lite/` is [Kakueki Lite](lite/README.md), a small window for someone's Kakueki server. It uses nothing from `server/` or `app/`.
- `device/` has permissions and lesson reminders, for both desktop apps.
- `tools/course.mjs` **is JavaScript.** It reads the course with the code Node uses and writes it to one JSON file at build time. No JavaScript from `server/` is in the app. This is a shortcut: lessons can't be changed in the app until the parser is moved.

**A random local port, not an address of our own.** The page is at `http://127.0.0.1:2xxxx`, like the Electron app, and the port is remembered because the browser keeps its data by address. Sign-in cookies, the offline copy and isolation all work there without changing the client. An address like `kakueki://` would hide the port from other programs on the computer, but cookies and service workers aren't dependable there in WebKit, and each system treats it differently. Other programs can reach the port, as they can today, and still have to sign in.

**Safety.** The page can't use any of the app's commands, and the tests try seven. Links open in the browser, other pages can't load inside the window, only the microphone is allowed, and a second start shows the first window.

**Licences.** All 428 crates in the lock file, for every system, allow use in an MPL-2.0 project: MIT, Apache-2.0, BSD, ISC, Zlib, Unicode-3.0, MPL-2.0 and similar. A release would have to list them.

## Build and run it

You need Rust 1.95, Node 24 and, on Linux, the packages named in `.github/workflows/rust-trial.yml`. From this folder:

```bash
npm ci
npm run course
npm run tauri -- build --bundles app
```

On a Mac the app is then in `target/release/bundle/macos`. It's called Kakueki Trial and keeps its own data, apart from a real Kakueki. It has no voice in it. To run only the server: `cargo run --example serve`.

The tests:

```bash
cargo test
node --test test/compare.test.js
cargo build --release -p kakueki-trial --features drive,tauri/custom-protocol --target-dir target/drive
node test/smoke.mjs --app target/drive/release/kakueki-trial
```

`test/deep.mjs` measures the voice, "Say this", the listening model and the screens, and `test/measure.mjs` measures start time and memory on a Mac. The `drive` feature is a way in for tests: it's muted, uses a pretend microphone, and is never in the real app.

## What other folders would need

Nothing outside this folder was changed. A real move would need:

- `client/speak.js`: the advice for a blocked microphone looks for `Electron/` in the browser's name, so a Tauri app gets the advice for browsers. `status` already says `desktop: true`, which is a better sign.
- `client/`: hide the server page's links when the server hasn't got those routes yet.
- `server/index.js`: two small bugs in Node today. `POST /api/reviews` answers 500 if the list has a `null` in it, and `POST /api/exam` does for the level `constructor`. Rust skips the first and answers 404 to the second.
- `docs/DESKTOP.md`, the README and the release workflow, when Electron goes.
- Moving people over: the Rust app opens a copy of a 0.1.1 data folder with progress intact, and Node can open it afterwards. Nobody has yet written the part that finds the Electron app's folder. They'd have to sign in once more.

Not in the trial: connecting to another Kakueki server, the Electron app's menus, backups, updates and the server page.
