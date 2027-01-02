# The desktop app

Kakueki as an ordinary app for Mac, Windows and Linux. Everything is inside it, so **you don't need a server**. There's no online account either. Once you have the voice, you can study without the internet.

On a phone or tablet? [Kakueki for iPhone, iPad and Android](MOBILE.md) has everything inside too.

1. [Pick your download](#1-pick-your-download)
2. [Open it the first time](#2-open-it-the-first-time)
3. [Where your progress is](#3-where-your-progress-is)
4. [Update](#4-update)
5. [Connect to a Kakueki server](#5-connect-to-a-kakueki-server)
6. [If something goes wrong](#6-if-something-goes-wrong)
7. [Build it yourself](#7-build-it-yourself)

## 1. Pick your download

Each system has two versions. The **installed** one is best for most people. The **portable** one installs nothing and keeps your progress in a folder beside it, so you can carry it on a USB stick.

| System | Installed | Portable |
|---|---|---|
| Mac with an M-series chip | `mac-apple-silicon.dmg` | `mac-apple-silicon-portable.zip` |
| Mac with an Intel chip | `mac-intel.dmg` | `mac-intel-portable.zip` |
| Windows 10 and 11 | `windows-x64-setup.exe` | `windows-x64-portable.exe` |
| Linux, most computers | `linux-x64.deb` | `linux-x64-portable.AppImage` |
| Linux on ARM | `linux-arm64.deb` | `linux-arm64-portable.AppImage` |

The Mac version needs macOS 13 or later. Every download is about 100 to 130 MB. The voice is a separate download of 380 MB, which the app fetches when you press **Get the voice**. The recordings belong to the makers of each voice, and anybody who gets the file has to follow [their terms](VOICES.md#what-the-voices-terms-say).

### Kakueki Lite for computers

**Only get this one if you have a Kakueki server.** It's a tiny app that opens your server in a window of its own. It has no lessons inside, and it can't do anything without a server.

| System | Installed | Portable |
|---|---|---|
| Mac with an M-series chip | `mac-apple-silicon.dmg` | `mac-apple-silicon-portable.zip` |
| Mac with an Intel chip | `mac-intel.dmg` | `mac-intel-portable.zip` |
| Windows 10 and 11 | `windows-x64-setup.exe` | `windows-x64-portable.exe` |
| Windows on ARM | `windows-arm64-setup.exe` | `windows-arm64-portable.exe` |
| Ubuntu, Debian and Mint | `linux-x64.deb` or `linux-arm64.deb` | |

Their names start with `Kakueki-Lite`. Open it the same way as Kakueki, then type your server's address.

## 2. Open it the first time

Kakueki is free and made by volunteers, and it doesn't have a paid certificate from Apple or Microsoft yet. So your computer will stop it once and ask if you trust it. That's normal for a small project, and you're right to think about it: only say yes if you got the file from Kakueki's own page.

**Mac.** Open the disk image and drag Kakueki into Applications. Open it, and your Mac says it can't check the app. Press **Done**. Then go to **System Settings**, **Privacy & Security**, scroll down and press **Open Anyway**. You do this once for each version, for the whole app.

For the portable version, unzip it, then drag Kakueki on its own to the folder or USB stick where you'd like to keep it. Do this before you open it. Your Mac runs a new download from a temporary place until you've moved it, and the app will remind you if that happens.

**Windows.** Open the file. If a blue window says "Windows protected your PC", press **More info**, then **Run anyway**. The installer doesn't need an administrator. The portable version unpacks itself each time, so it takes a little longer to open.

**Linux.** Install the `.deb` with your software app, or with:

```bash
sudo apt install ./Kakueki-*-linux-x64.deb
```

For the AppImage, allow it to run in its file properties, or with:

```bash
chmod +x Kakueki-*.AppImage
```

On Ubuntu 24.04 and later, choose the `.deb`. Ubuntu doesn't let AppImages use one of Chromium's safety features, the sandbox, so the portable version runs without it there.

### Your account

The app asks for a name and a password. They stay on your computer, and nobody else can see them. Write down the recovery code it gives you. There's no "forgot password" email, because there's nobody to send one.

### The microphone

The first time you use **Say this**, your computer asks if Kakueki may use the microphone. What you say stays on your computer. On a Mac you may be asked again after an update, until Kakueki has a certificate. If you said no by mistake, you can allow it in your computer's privacy settings.

## 3. Where your progress is

Choose **Open the folder with my progress** in the **Help** menu. It's in one of these places:

- Mac: `~/Library/Application Support/Kakueki`
- Windows: `%APPDATA%\Kakueki`
- Linux: `~/.config/Kakueki`
- Portable: a folder named `Kakueki Data`, next to the app. Move the two together.

Removing the app leaves this folder alone, so your progress is still there if you come back. To back it up, close Kakueki and copy the folder. You can also make backups inside the app, in **Settings**, **Manage Kakueki**, **Backups**.

**Moving from the server version.** Close both. Copy what's inside the server's `data` folder into the `data` folder inside the app's folder. Then sign in with the name and password you already have.

## 4. Update

The app never updates itself. Press **Check for updates** in **Settings**, **Manage Kakueki**, **Updates**, or choose **Look for a new version** in the **Help** menu. Download the new one and install it over the old one. For a portable copy, replace the app and leave `Kakueki Data` where it is.

## 5. Connect to a Kakueki server

This is optional. A [server](INSTALL.md) lets you share Kakueki with family, and see the same progress on all your devices. If you or someone you know runs one, choose **Connect to a Kakueki server…** in the **Kakueki** menu on a Mac, or the **File** menu elsewhere.

Progress on this computer and on a server are separate, and nothing is copied between them. To return, choose **Study on this computer** in the same menu. Your progress will be as you left it.

Use an `https://` address if you can. Over plain `http://`, the microphone and offline study won't work.

Other devices can't connect to this app. Your phone can have [its own Kakueki](MOBILE.md), with its own progress. To share one set of progress between them, [set up a server](INSTALL.md).

## 6. If something goes wrong

- **"Another program is using Kakueki's usual address."** Your progress is safe. You may need to sign in again until the other program is closed.
- **"Kakueki stopped unexpectedly."** Press **Try again**. If it keeps happening, [tell us](https://github.com/wittywilla/Kakueki/issues) and include the last lines it shows.
- **Something else is wrong, or a lesson has a mistake.** Choose **Report an issue** in **Settings**. It stays on your computer until you open **Manage Kakueki**, **Reports**, and choose **Post to GitHub**.
- **No sound.** Press **Get the voice** on the map or in Settings.

## 7. Build it yourself

You need [Node.js](https://nodejs.org/en/download) 22.13 or later. Everything stays in the `desktop` folder. The rest of Kakueki still needs no packages.

```bash
cd desktop && npm ci && npm start
```

`npm run build` makes the apps for the computer you're on, in `desktop/dist`. On Windows and on a Mac, keep the project in a folder with a short path, or the Windows installer can't be made.

Three sets of tests:

- `npm test` checks the app's decisions: ports, permissions, links and folders.
- `npm run test:inside` runs the real app and answers its questions itself.
- `npm run smoke -- --app <program>` tries a finished app. It makes an account, saves an answer, restarts and looks for it again. It's silent and uses a pretend microphone.

The **desktop** workflow on GitHub does all of this on Mac, Windows and Linux, and keeps the finished apps with the run. It never publishes a release.

### How it works

[Electron](https://www.electronjs.org) shows the window and brings its own Node, which runs the same server as every other Kakueki, unchanged, in a process of its own. The server answers only at `127.0.0.1`. It picks a port the first time and keeps it, because browsers store things by address. The page can't reach the computer: it's isolated and sandboxed, stays on Kakueki's own address, and may ask for the microphone and nothing else. Links open in your normal browser.

### Signing the Mac app

Without a certificate, the app gets an "ad-hoc" signature, which lets it run but doesn't tell Apple who made it. With an Apple Developer ID, the first-time step goes away. Add these secrets to the GitHub repository, then start the **desktop** workflow by hand:

| Secret | What it is |
|---|---|
| `MAC_CERTIFICATE` | The Developer ID Application certificate, a `.p12` file in base64 |
| `MAC_CERTIFICATE_PASSWORD` | Its password |
| `APPLE_API_KEY_P8` | The text of an App Store Connect API key, for notarizing |
| `APPLE_API_KEY_ID` | The key's ID |
| `APPLE_API_ISSUER` | The key's issuer ID |

They're never used for pull requests. This path hasn't been tried yet, because the project has no certificate.
