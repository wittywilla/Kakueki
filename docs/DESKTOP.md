# The desktop app

Kakueki as an ordinary app for Mac, Windows and Linux. Everything is inside it, so **you don't need a server**. There's no online account either. Once you have the voice, you can study without the internet.

On Android? [That app](MOBILE.md) has everything inside too. On an iPhone or iPad, [use your web browser](IPHONE.md) for now.

1. [Pick your download](#1-pick-your-download)
2. [Open it the first time](#2-open-it-the-first-time)
3. [Where your progress is](#3-where-your-progress-is)
4. [Update](#4-update)
5. [Connect to a Kakueki server](#5-connect-to-a-kakueki-server)
6. [If something goes wrong](#6-if-something-goes-wrong)
7. [Build it yourself](#7-build-it-yourself)

## 1. Pick your download

[Download Kakueki](DOWNLOAD.md) says which file to get. This is the whole list.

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

The first time you use **Say this**, your computer asks if Kakueki may use the microphone. What you say stays on your computer. On a Mac you may be asked again after an update, until Kakueki has a certificate. If you said no by mistake, you can [allow it later](PERMISSIONS.md#change-your-mind).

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

- **Something else is wrong, or a lesson has a mistake.** Press the speech bubble at the top of the screen. [How reports work](GUIDE.md#report-a-problem).

Look for what you see in [Fix a problem](TROUBLESHOOTING.md).

### If you lose your password and your code

We can't look either of them up, because nobody else has them. Your progress is still on your computer, though, and you can make a new code yourself. It takes a few commands, so ask someone who's comfortable with a terminal if you aren't.

1. Close Kakueki.
2. Install [Node.js](https://nodejs.org/en/download), [download the server](DOWNLOAD.md#a-server), and unzip it.
3. Open a terminal in that folder and run this, with your own account name at the end. This one is for a Mac:

   ```bash
   DATA_DIR="$HOME/Library/Application Support/Kakueki/data" node scripts/reset-code.js "Your name"
   ```

   On Linux, the folder is `$HOME/.config/Kakueki/data`. In PowerShell on Windows:

   ```bash
   $env:DATA_DIR = "$env:APPDATA\Kakueki\data"; node scripts/reset-code.js "Your name"
   ```

4. Open Kakueki, choose **I forgot my password**, and enter the code.

**To start again instead,** close Kakueki and rename [the folder with your progress](#3-where-your-progress-is). Kakueki makes a new one. Keep the old folder, in case the code turns up.

## 7. Build it yourself

[Build the apps](BUILD.md#the-desktop-app) explains how, and how the app works inside.
