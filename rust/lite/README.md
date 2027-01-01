# Kakueki Lite for computers

A small app for Mac, Windows and Linux that opens a Kakueki server in a window of its own. There's no course, voice or server in it, so it needs a server. The full Kakueki app needs none. This is the same idea as Kakueki Lite on phones, and it shares their first screen (`mobile/shared`) and their rules about addresses.

## What it does

- **The first screen** says that Lite needs a server and the full app doesn't. You can type an address, look for `kakueki.local` on your network, or open the demo. The app remembers your choice.
- **Change server** is in the **Kakueki Lite** menu on a Mac and the **File** menu elsewhere, and in Kakueki's own Settings.
- **When the server can't be reached**, it says why, with **Try again**. If Kakueki kept a copy for studying offline, that opens instead.
- **Files** such as the recovery code go in Downloads, and the app says so. A Flatpak or Snap can't see Downloads, so there it asks where to put them.

## What needs https

| The server's address | Study | Microphone, offline study |
|---|---|---|
| `https://` | yes | yes |
| `http://localhost` or `http://127.0.0.1`, on this computer | yes | yes |
| `http://` on a home network or Tailscale | yes | no |
| `http://` on the internet | refused | |

These are the web engines' own rules for the microphone, and the app can't change them. On macOS 13, a Tailscale address made of numbers also needs https.

## What it may use

The app asks for each of these only when something needs it. Kakueki's setup and Settings show them in one place, on a server new enough to have that page.

| Permission | Why | When it asks |
|---|---|---|
| Home network | To open a server at home | A Mac asks the first time you connect to one. Windows and Linux don't ask. |
| Microphone | "Say this" listens while you speak | When you first use it. The app asks if this server may listen, and a Mac then asks if the app may. |
| Notifications | Reminders to study, if you turn them on | A Mac asks when you turn them on. Windows and Linux don't ask. |
| Downloads | To save files such as your recovery code | A Mac may ask when you save one. |

- It never uses the camera or your location.
- If you said no and change your mind, **Fix permissions** in Settings asks again wherever it can. A server can only bring up the microphone question a few times, so it can't pester you.
- **Reminders only appear while Kakueki Lite is running**, and not while its window is in front. They make no sound, and turn off when you change server.
- macOS doesn't tell an app if it may use the home network. So when a server at home can't be reached, the app says what to check, with a button to the right settings. It doesn't say that you refused.
- On Linux, the app can open the notification settings in GNOME and KDE. Other desktops, Flatpaks and Snaps have to be set by hand.

## Safety

The app trusts its own first screen and nothing else. A server's page might be anyone's.

- There are no Tauri commands at all. The first screen asks its questions through a script address that needs a key, and nothing answers there while a server is open.
- A server's page has `window.kakuekiDevice`, to read and ask for permissions, open their settings, set reminders, and say which day you studied so that day has no reminder. It can't call the app: it leaves a question, and the app reads it from the main frame and checks the address and every value. Pages in a frame have nothing to ask with. The words on a reminder are always the app's own. See `rust/device`.
- The window stays on its server. Links elsewhere open in the normal browser, `https` only, and not in floods.
- The page can use the microphone once you've allowed it for that server. The camera, your location and the web's own notifications are refused.
- A page can save only `.txt`, `.json`, `.csv` and `.db` files, only in Downloads, and never over another file. In a Flatpak or Snap you choose the place.
- A certificate the computer doesn't trust is refused, with no way past it.
- Its id is `app.kakueki.client`, and its data is never in the full app's folder:
  - Mac: `~/Library/Application Support/app.kakueki.client`, and WebKit's part in `~/Library/WebKit`
  - Windows: `%APPDATA%\app.kakueki.client`
  - Linux: `~/.local/share/app.kakueki.client`
  - Portable: `Kakueki Lite Data`, beside the app. A Mac still keeps sign-ins in its Library, so on another Mac you sign in again.

## Build it

You need Rust 1.95, Node 24 and, on Linux, the packages named in `.github/workflows/rust-lite.yml`. From the `rust` folder:

```bash
npm ci
```

```bash
node lite/tools/pack.mjs
```

The files are then in `rust/lite/out`, for the kind of computer you're on. On Linux this only builds the program.

## Test it

```bash
cargo test -p kakueki-lite
```

```bash
cargo test -p kakueki-device --features pretend
```

```bash
cargo build -p kakueki-lite --features drive,tauri/custom-protocol --target-dir target/drive
```

```bash
node lite/test/window.mjs --app target/drive/debug/kakueki-lite --shots lite/shots --demo
```

The window test starts temporary servers, some of them hostile, and works the real window. It's silent, and uses a pretend microphone and pretend permissions, so no real question or notification appears. `--voice <file>` also tries "Say this" with the recorded voice. The `drive` feature is the way in for tests, and it's never in the real app.

`node lite/tools/icon.mjs` draws the icons again, on a Mac.
