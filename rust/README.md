# Kakueki in Rust

This folder is where Kakueki moves from Node and Electron to Rust. It shows the same screens as always (`client/`, unchanged) in the web engine that comes with the system, using [Tauri 2](https://v2.tauri.app), and answers them from a server written in Rust. It began as a trial to see if that works. It does, and the move is decided. Nothing here is released yet: `server/` and `desktop/` stay until this matches them.

## Where it stands

The course parser, downloads, the owner's page and the voice programs (stages A to D below) are joined with the desktop app, along with permissions and lesson reminders. On 1 January 2027 that passed on two computers: a Mac with an M-series chip, and Fedora 45 x64 on a pretend screen. Both ran all the Rust tests, the comparisons with Node and every window test. Fedora also opened the app from its own `.deb`. **GitHub hasn't run the joined version yet**, but a real Windows 11 computer has: everything builds, and the 89 server tests that can run there and every window test pass. It's reached without a screen, so nobody has looked at it yet.

The last version GitHub ran was the desktop app before the joining ([the run](https://github.com/wittywilla/Kakueki/actions/runs/53197234331)):

| System | Result |
|---|---|
| Mac, M-series and Intel | everything passed, including the finished apps and a real question box |
| Linux x64 and ARM | the window tests, a real question box and the AppImage passed. On a clean Ubuntu 22.04 the `.deb` took the Electron version's place, but couldn't record |
| Windows x64 and ARM | failed: the server started, but never answered |

Both failures have a fix. GitHub still has to try them:

- **Windows:** the app and the one-file server used a copy of their listener, so that the port stays theirs through a restart. The likely cause is that a copy doesn't work on Windows, because the trial had none and did. Now one listener serves every server in turn, and on a real Windows computer it answers, also after a restart.
- **Windows, found since:** if the app stopped before it had a window (no WebView2, or the older Kakueki still open), it stayed open unseen, and opening it again did nothing. Now it ends. A second saved file was also refused without a word, because Edge asks the app about it. Now it's allowed.
- **Recording on a clean Linux:** WebKitGTK needs `gstreamer1.0-plugins-bad`, which the package now asks for.

Not tried anywhere yet: a real notification or a real question from the system, permissions and reminders on Windows, or on a real Linux desktop, how the app looks on a Windows screen, the Windows installer, installing over the Electron version on Windows, a Flatpak or Snap, and a real person's microphone in a finished app.

Still to solve on Linux:

- **The portable app is as big as Electron's**, because an AppImage has to carry WebKitGTK and GStreamer. A plain `.tar.gz` that uses the system's own WebKitGTK would be about 8 MB, but that has to be installed first.
- **The listening model can't share memory**, so it uses one processor core. On the Mac that made it three times slower. Running the model in Rust would avoid it.

## The desktop app

It does what `docs/DESKTOP.md` says the Electron app does, with the same words and the same file names: an installed and a portable version, the menus, another Kakueki server, the window's place and size, and the same questions when something is wrong.

**Its name and its folder.** It's called Kakueki, and its id is `app.kakueki.desktop`, the same as before, so a Mac sees a new version of the same app. Its data goes in a folder named after the id, which is never the Electron app's folder, `Kakueki`:

| | This app | The Electron app |
|---|---|---|
| Mac | `~/Library/Application Support/app.kakueki.desktop` | `~/Library/Application Support/Kakueki` |
| Windows | `%APPDATA%\app.kakueki.desktop` | `%APPDATA%\Kakueki` |
| Linux | `~/.local/share/app.kakueki.desktop` | `~/.config/Kakueki` |
| Portable | `Kakueki Data`, next to the app | the same folder |

**Moving from Electron.** The first time it opens with no progress of its own, it looks for the old folder. It copies everything in `data` to a new place, checks the copy for damage, and only then uses it. The old folder is only read, and a test compares every file before and after. If the old app is open, it asks for it to be closed first. Accounts, passwords, progress and the voice come over. People sign in once more, because sign-ins belong to the old browser engine. Settings kept by the page itself, and the listening model, are fetched or chosen again.

A portable folder is used where it is. Before the first start with it, a copy called `before-the-new-app.db` goes with the other backups.

**Installing over Electron.** The Windows installer (it builds, but hasn't been run) and the `.deb` take the old app away and leave its folder of progress. On a Mac, the new app replaces the old one in Applications.

**Restarting.** Restart and Restore on the owner's page work in the app. A new server opens only when the old one has closed its files, because two with the same progress open could damage it. Connections hold the server loosely, so a request that never finishes arriving can't keep the old one alive.

**In a Flatpak or Snap** the app can't see Downloads, so it asks where a file should go, through the system's own box. A Flatpak that may read `~/.config/Kakueki` can bring the Electron app's progress over. In a Snap, someone would have to download a backup from the old app, put it in `data/backups` in the new app's folder, and restore it on the owner's page. None of this has been tried yet.

**Permissions and lesson reminders.** The code is in `device/`, and Kakueki Lite uses the same. The app's own pages get `window.kakuekiDevice`, as agreed in `permissions.md`. Another server's page doesn't get it, so reminders are turned off when someone connects to one.

| | Mac | Windows | Linux |
|---|---|---|---|
| Notifications | macOS asks, when someone turns reminders on | on until someone turns them off | on, if the desktop shows notifications |
| Microphone | macOS asks, when "Say this" first needs it | follows the privacy switches | not asked: the app allows only its own window |
| Home network | not needed: the server only answers this computer | the same, so there's no firewall question | the same |
| Downloads folder | macOS asks, the first time a file is saved | not asked | not asked. A Flatpak or Snap asks where each file goes |
| Camera | not used | not used | not used |

After a no, a Mac doesn't ask again, so the page can open the right settings page instead. Windows has one too. On Linux that only works for notifications, in GNOME and KDE, and not from a Flatpak or Snap.

The home network will need an answer when stage G lets other devices connect.

**Reminders only come while Kakueki is open**, and the page is told so. Closing the window closes the app. Nothing starts at sign-in or stays behind. A choice to do that could be added later, off by default: "Keep Kakueki open for reminders" would leave a small icon in the menu bar or tray when the window closes, with Open and Quit in its menu. Starting at sign-in would be a second choice under it. Neither is built.

**"Fix permissions" in Settings.** The button is in `client/permissions.js`, which isn't on this branch yet, so `inside.mjs --only fix` tries it when those pages are there. With `first-run`'s pages it asks again, opens the system's settings, notices when the person is back, and sets reminders again. Only a person can check these:

- that each system really shows its question, and that the settings button opens the right page
- that a switch changed in the settings counts straight away. macOS may ask to quit and reopen Kakueki for the microphone. Kakueki doesn't say so itself, because nothing tells it
- that a real reminder appears, and pressing it brings Kakueki to the front

**What signing would change on a Mac.** Our builds are only signed for the computer itself, so macOS can take each new version for a different app, and may ask about the microphone again or forget the answer. With a Developer ID, answers should last from version to version. This is from Apple's rules and hasn't been tested.

**What differs from Electron:**

- A portable copy on a Mac keeps its progress beside it, but WebKit keeps the sign-in in `~/Library/WebKit`. On another Mac you sign in again.
- Windows needs WebView2. The installer fetches it if it's missing. The portable version can't, so it says what's needed and offers Microsoft's page.
- The server is part of the app, not a program beside it. If it can't open its files, the app says so and leaves them as they are.
- The right-click menu is the system's own.
- On Linux, WebKitGTK sometimes starts on Kakueki's own page and never gets there, after another server on the same computer has gone away. Its service worker seems to be the cause. The app notices after six seconds and asks again, which worked all eight times it was needed.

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
- **Windows: works, with a pretend microphone.** It hears and records, as WebM with Opus. **Not tested:** a real microphone, and the question Windows may ask.
- **Linux: works, with a pretend microphone.** On Ubuntu 22.04, x64 and ARM, WebKitGTK hears and records, as AAC in MP4. It works only because the app [turns them on](https://webkitgtk.org/reference/webkit2gtk/2.42.4/property.Settings.enable-media-stream.html) and answers the permission question itself, which Tauri doesn't do. **Not tested:** a real microphone, and other kinds of Linux. [People have reported](https://github.com/tauri-apps/tauri/discussions/8426) packages built without media streams.

**The way round, if it's needed:** record in Rust with `cpal` and send the sound to the page over the local server. It would take roughly 150–250 lines of Rust (choose a device, convert to 16 kHz mono, start, stop, send the level), a small change in `client/ear.js` to take sound from there, a Linux-only permission switch in the app, and tests with real devices. The grading needs no change: it already works on plain 16 kHz samples.

### 2. The voice

- **Mac: works.** MP3 clips play at 0.6, 0.75, 1 and 1.15 times the speed and the pitch stays put (329–334 Hz, 334 Hz as recorded). With pitch correction turned off on purpose it falls to 199 Hz, so the test can tell. Parts of a clip can be asked for (206). A clip starts after 24–50 ms, against about 1 ms in Electron, and the very first after 194 ms against 78 ms. One start took a second, with pitch correction off, which Kakueki never does.
- **Windows: works.** An MP3 plays, and slowed sound keeps its pitch.
- **Linux: works**, with the same test, and a pretend loudspeaker. WebKitGTK plays sound through GStreamer. MP3 needs `gstreamer1.0-plugins-good` (`mpg123`) or `gstreamer1.0-libav`; changing speed without changing pitch needs `scaletempo`, in `plugins-good`; sound out needs `gstreamer1.0-pulseaudio`, `gstreamer1.0-alsa` or PipeWire's plugin; recording may need `plugins-bad`. The `.deb` asks for base and good. An AppImage has to carry them, and that, with WebKitGTK, makes it about 130 MB.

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
- **Windows:** the portable version is one file with everything in it. The first time, it unpacks its pages into `Kakueki Data`. It needs WebView2. [Microsoft says](https://learn.microsoft.com/microsoft-edge/webview2/concepts/distribution) it comes with Windows 11 and is on most Windows 10 computers, but not all. The installer downloads it if it's missing. The portable copy says what's needed.
- **Linux:** the AppImage is portable but about 130 MB. The `.deb` needs WebKitGTK 4.1, so Ubuntu 22.04 or Debian 12 at the oldest.

### 7. The rest of the server

Done here: status, sign-up, sign-in and out, recovery and new passwords, state, content, settings, reviews, writing, tap, "I already know this", stories, scenes, the shop, practice tests, export, voices, tts, the listening files, stroke data and the client's own files. A test sends 176 requests to Node and to Rust and compares the answers, then opens each one's data folder with the other.

What's left is under "What comes next".

## What comes next

A to D are done and joined. `server/src/lib.rs` passes any request it doesn't know to `admin.rs` and `downloads.rs`, and `Server::teach` swaps the course while it runs.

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

**Joining a server, and auto-sync (stage I).** `server/JOINING.md` and `server/SYNCING.md` on `claude/inside-core-e2ad02` have the rules, and both come with examples the Rust server can be tested with. I read them for anything Rust can't do and found nothing. Building them needs these first, in this order:

1. The branch with Express challenges, account removal and `moves.txt`, because sync saves all of them.
2. Stage F, because the device uses a server's customized lessons in place of its own, which takes the course parser while the app runs.
3. Then the server's half (`sync.js`, `join.js`, `carried.js`), the device's half (`follow.js`, `desk.js`), and `POST /api/carry` with `KakuekiJoin/1` in the user agent.

Worth watching: bodies of 40 MB, where the limit is smaller today; and "late answers", which must work out a card's memory to the same last digit as Node.

Left over from A to D, and not connected yet:

- The course is still made by `tools/course.mjs`. `course/` gives the same bytes, and stage F connects it, along with moving the progress of renamed items.
- Opening Kakueki to the home network, and the link for phones: the code is in `home.rs`, and stage G uses it. The owner's page says nothing about them until then.
- Updates from the owner's page.

## How it's built

- `server/` is a library with no window in it. `Server::answer` takes a request and gives a response, and `http.rs` is a thin layer that puts it on a port. Phones or a plain server program could use the same library.
- `device/` is what a page may know and ask about the computer, and the reminders. It's kept on Kakueki Lite's branch, and this is the same copy.
- `app/` is the window. `rules.rs` has its decisions, `carry.rs` the move from Electron, `may.rs` what its pages may ask, `ask.rs` its questions and `menu.rs` its menu.
- `program/` is Kakueki for servers, in one file. It has the owner's page, downloads and voice programs. Hosting settings and updates ([UPDATES.md](UPDATES.md)) are still to come.
- `pack/` puts the pages and the course inside a program, for `program/` and the portable Windows app.
- `lite/` is [Kakueki Lite](lite/README.md), a small window for someone's Kakueki server. It uses nothing from `server/` or `app/`.
- `device/` has permissions and lesson reminders, for both desktop apps.
- `tools/course.mjs` **is JavaScript.** It reads the course with the code Node uses and writes it to one JSON file at build time. No JavaScript from `server/` is in the app. This is a shortcut: lessons can't be changed in the app until the parser is moved.

**A random local port, not an address of our own.** The page is at `http://127.0.0.1:2xxxx`, like the Electron app, and the port is remembered because the browser keeps its data by address. Sign-in cookies, the offline copy and isolation all work there without changing the client. An address like `kakueki://` would hide the port from other programs on the computer, but cookies and service workers aren't dependable there in WebKit, and each system treats it differently. Other programs can reach the port, as they can today, and still have to sign in.

**Safety.** The page can't use any of the app's commands, and the tests try seven. Links open in the browser, other pages can't load inside the window, only the microphone is allowed, and a second start shows the first window.

**Licences.** All 482 crates in the lock file, for every system, allow use in an MPL-2.0 project: MIT, Apache-2.0, BSD, ISC, Zlib, Unicode-3.0, MPL-2.0 and similar. A release would have to list them.

## Build and run it

You need Rust 1.95, Node 24 and, on Linux, the packages named in `.github/workflows/rust-trial.yml`. From this folder:

```bash
npm ci
npm run course
npm run build
```

The finished files are then in `dist`, with the names people know. To run only the server: `cargo run -p kakueki-program`.

**Be careful on a computer where you use Kakueki.** A finished app opens your real progress. Test builds never do: they need a folder of their own.

The tests:

```bash
cargo test
cargo build -p kakueki-server -p kakueki-course --examples && cargo build -p kakueki-program && node --test test/*.test.js
cargo build --release -p kakueki --features drive,tauri/custom-protocol --target-dir target/drive
node test/smoke.mjs --app target/drive/release/kakueki
node test/inside.mjs --app target/drive/release/kakueki
```

`smoke.mjs` is a first visit. `inside.mjs` tries the menus, another server, restarting and restoring from the owner's page, permissions and reminders, moving from Electron, and things going wrong. On GitHub, `packaged.mjs` also opens the finished files as people get them, and `clean-linux.sh` installs the `.deb` over the released Electron version on a clean Ubuntu and Debian.

`test/deep.mjs` measures the voice, "Say this", the listening model and the screens, and `test/measure.mjs` measures start time and memory on a Mac. The `drive` feature is a way in for tests: it's muted, uses a pretend microphone, and is never in the real app.

## What other folders would need

One thing outside this folder was changed: in `client/core.js`, reading aloud now moves on by itself if the browser never says that a clip has ended (`test/reading.test.js`). Newer branches play the clip in a `start` function there. When they're merged, the `watch = setInterval(…)` part goes inside `start`, after `play()`. Anywhere earlier, the clip before could count as this one's end.

A real move would also need:

- `docs/DESKTOP.md`: the folders above, smaller downloads, WebView2 on Windows, no AppImage advice about Chromium's sandbox, and moving from the older version. "How it works", "Build it yourself" and the signing secrets need rewriting.
- The README and the release workflow, when Electron goes. Until then, the version in `rust/Cargo.toml` has to match `package.json`, and the build stops if it doesn't.
- `client/`: hide the server page's links when the server hasn't got those routes yet.

`client/speak.js` and two small bugs in the Node server are being fixed on another branch.
