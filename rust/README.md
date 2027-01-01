# Kakueki in Rust: a trial

This folder is a small test of one question: can a Rust app replace the Electron desktop app? It shows the same screens as always (`client/`, unchanged) in the web engine that comes with the system, using [Tauri 2](https://v2.tauri.app), and answers them from a small server written in Rust. It isn't released, and the Electron app in `desktop/` stays until a Rust app passes every test it does.

## The answer

**Go, with conditions.** On a Mac everything tried here works, the download is about 16 times smaller, it starts in about half the time and it uses about a quarter less memory. Nothing has been run on Windows or Linux yet, and Linux has the biggest open question, the microphone.

Conditions before Electron goes:

1. The `rust-trial` workflow passes on Windows and Linux, x64 and ARM.
2. A person tries "Say this" with a real microphone on a Mac, on Windows and on two kinds of Linux (Ubuntu and Fedora, say). If Linux fails, recording moves into Rust (see below) or Linux stays on Electron.
3. The rest of the server is moved over, and Node's own tests pass against it.

Moving the server to Rust is the large part of the work. The window is the small part.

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

"Works" means it ran here. **Not tested** means just that: what follows it comes from documentation, not from a run.

### 1. Microphone

- **Mac: works, with a pretend microphone.** `getUserMedia`, `MediaRecorder` (it gives AAC in MP4) and the live level all work. The app allows the microphone and refuses the camera. "Say this" accepted the right word six times out of six and turned down a different word. **Not tested:** a real voice, and the question macOS asks the first time, which needs a person. The text for that question is in `app/Info.plist`.
- **Windows: not tested.** WebView2 is Chromium, and Tauri passes its permission question to the same code in the app.
- **Linux: not tested, and the biggest doubt.** WebKitGTK [keeps media streams off unless an app turns them on](https://webkitgtk.org/reference/webkit2gtk/2.42.4/property.Settings.enable-media-stream.html), and Tauri doesn't. The trial turns them on and answers the permission question itself. [People have reported](https://github.com/tauri-apps/tauri/discussions/8426) Linux packages of WebKitGTK built without this at all. If so, no setting helps.

**If it fails on Linux:** record in Rust with `cpal` and send the sound to the page over the local server. This wasn't built, because the Mac didn't need it. It would take roughly 150–250 lines of Rust (choose a device, convert to 16 kHz mono, start, stop, send the level), a small change in `client/ear.js` to take sound from there, a Linux-only permission switch in the app, and tests with real devices. The grading needs no change: it already works on plain 16 kHz samples.

### 2. The voice

- **Mac: works.** MP3 clips play at 0.6, 0.75, 1 and 1.15 times the speed and the pitch stays put (329–334 Hz, 334 Hz as recorded). With pitch correction turned off on purpose it falls to 199 Hz, so the test can tell. Parts of a clip can be asked for (206). A clip starts after 24–50 ms, against about 1 ms in Electron, and the very first after 194 ms against 78 ms. One start took a second, with pitch correction off, which Kakueki never does.
- **Windows: not tested.**
- **Linux: not tested.** WebKitGTK plays sound through GStreamer. MP3 needs `gstreamer1.0-plugins-good` (`mpg123`) or `gstreamer1.0-libav`; changing speed without changing pitch needs `scaletempo`, in `plugins-good`; sound out needs `gstreamer1.0-pulseaudio`, `gstreamer1.0-alsa` or PipeWire's plugin; recording may need `plugins-bad`. The `.deb` asks for base and good. An AppImage has to carry them, which [Tauri says](https://v2.tauri.app/distribute/appimage/) takes it from a few MB to over 70 MB and is only fully supported when built on Ubuntu. So most of the size advantage may be lost there.

### 3. Japanese text and pictures

- **Mac: works.** Nine screens at three sizes, down to 380 × 560: nothing cut off, readings above the kanji, manga panels, bubbles and outlined sound words drawn properly, the built-in font loads and draws, animations run at 60 frames a second. The pictures were looked at, not only measured.
- **Windows, Linux: not tested.**

### 4. The sound-by-sound listening model

- **Mac: works both ways.** See the table. Sharing memory needs cross-origin isolation, which the Rust server turns on with the same headers as Node. WebKit accepts it at a `127.0.0.1` address.
- **Windows, Linux: not tested.** If WebKitGTK doesn't share memory, expect it to be about three times slower, as it was here.

### 5. Progress after a restart

- **Mac: works.** After closing and opening: same address, still signed in, progress, `localStorage` and a 2 MB IndexedDB entry all there.
- **Windows, Linux: not tested.** The workflow checks it.

### 6. Size, and running without installing

- **Mac: partly.** The app runs from anywhere and progress can sit beside it, but WebKit always keeps its own data (the sign-in and the offline copy) in `~/Library/WebKit`. On another Mac you would sign in again.
- **Windows: not tested.** Tauri lets an app choose the folder for web data, so a portable copy should be possible. It needs WebView2. [Microsoft says](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution) it comes with Windows 11 and is on most Windows 10 computers, but not all. The trial's installer downloads it if it's missing. A portable copy can't, so it must say what's needed, or carry a fixed version (well over 100 MB).
- **Linux: not tested.** An AppImage is portable, with the size problem above. The `.deb` needs WebKitGTK 4.1, so Ubuntu 22.04 or Debian 12 at the oldest.

### 7. The rest of the server

Done here: status, sign-up, sign-in and out, recovery and new passwords, state, content, settings, reviews, writing, tap, "I already know this", stories, scenes, the shop, practice tests, export, voices, tts, the listening files, stroke data and the client's own files. A test sends 176 requests to Node and to Rust and compares the answers, then opens each one's data folder with the other.

In this order, with the risky parts marked:

| Step | Routes | Notes |
|---|---|---|
| 1 | `known`, `journeys`, `export`, `report` | Small, one table each. |
| 2 | `scenes`, `buy` | Lists of quests, manga and shop items live in client JavaScript, so the build step has to hand them over. |
| 3 | `exam` (get, post) | Marking must match exactly. Compare every question with Node. |
| 4 | `recover`, `password`, `recovery-code` | **Risky:** a mistake locks people out. Same tests as sign-in. |
| 5 | Course changes: renamed items, newspaper, `content` with a server's own edits | **Risky:** renames touch saved progress. Also the last good course, when a new one is broken. |
| 6 | Downloads: voice, listening, extras | Resume, checks, disk full. Needs HTTPS, so choose the TLS crate with care for licence and size. |
| 7 | `listen` and other voice engines | Passes sound on to programs at home. |
| 8 | Admin: people, settings, log, reports | About 90 dense lines, many small routes. |
| 9 | Admin: backup and restore | **Risky:** it replaces the database while the app runs. |
| 10 | Lesson editor | **The hardest.** It needs the course parser (`content.js`, `course.js`, `lessons.js`, `talks.js`) in Rust, or JavaScript kept for it. |
| 11 | Finding the server at home, `kakueki.local` | Network code for each system, and the firewall question on Windows. |
| 12 | Updates | **Risky, and a new design:** Node swaps its own source files. A Rust program has to be replaced whole, which needs signed downloads. |

People who run Kakueki on a server with plain Node or Docker use steps 5–12 most. The desktop app can leave Electron after step 6, if the lesson editor and server page can wait there. Two servers in two languages shouldn't live side by side for long, so decide early whether the Node server goes too.

## How it's built

- `server/` is a library with no window in it. `Server::answer` takes a request and gives a response, and `http.rs` is a thin layer that puts it on a port. Phones or a plain server program could use the same library.
- `app/` is the window.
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
- `server/index.js`: `POST /api/reviews` answers 500 if the list has a `null` in it. Rust skips it. This is a small bug in Node today.
- `docs/DESKTOP.md`, the README and the release workflow, when Electron goes.
- Moving people over: the Rust app opens a copy of a 0.1.1 data folder with progress intact, and Node can open it afterwards. Nobody has yet written the part that finds the Electron app's folder. They'd have to sign in once more.

Not in the trial: connecting to another Kakueki server, the Electron app's menus, backups, updates and the server page.
