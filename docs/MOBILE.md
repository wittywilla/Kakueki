# The phone and tablet apps

There are two apps. **On Android, if you're not sure, get Kakueki.**

**On an iPhone or iPad, use your web browser for now.** We plan to release Kakueki officially on iPhone and iPad later. There's no date yet. For now, the best way is your own Kakueki server, opened in your web browser. [Here's how](IPHONE.md)

**Both apps can connect to a server. Only Kakueki Lite needs one.**

**Both are completely free,** with no ads and nothing locked. If you ever see a way to pay in either one, it's optional support for the developers, and it unlocks nothing.

| | **Kakueki** | **Kakueki Lite** |
|---|---|---|
| Needs a server? | No | **Yes** |
| Can connect to one? | Yes | Yes |
| Works offline? | Yes | After connecting once. On Android, the server needs https |
| Good for | Almost everyone | People who have a server, and want a small app for it |
| What's inside | The whole course, the voice, and sound-by-sound listening | Only the app. Everything else comes from the server |
| Size | About 520 MB | A few MB |
| Icon | Mike under a blue sky | Mike under a yellow sky |
| App id | `app.kakueki` | `app.kakueki.client` |

You can have both at once. On a computer, get [the desktop app](DESKTOP.md), which has everything inside too.

Both are early tests, and neither is in a store yet. Android has a download. On iPhone and iPad, you can install either one [with AltStore](ALTSTORE.md), or build it yourself on a Mac.

- [Install a test version](#install-a-test-version)
- [Start studying](#start-studying)
- [Keep your progress safe](#keep-your-progress-safe)
- [Connect to a server](#connect-to-a-server)
- [Update](#update)
- [What works where](#what-works-where)
- [Build the apps](#build-the-apps)
- [Before the stores](#before-the-stores)
- [How they're made, and why](#how-theyre-made-and-why)

## Install a test version

### Android

You need Android 8 or later.

1. Open [Kakueki's downloads](DOWNLOAD.md#android) and get the file for the app you want:
   - **Kakueki:** `Kakueki-<version>-android-test.apk`
   - **Kakueki Lite:** `Kakueki-Lite-<version>-android-test.apk`
2. Open it on your phone. Android asks whether to allow installs from that app, so say yes this once.

**Version 0.1.1-alpha came before the two apps.** Its Android file is called Kakueki, but it needs a server.

**Do you have that one already?** It has become Kakueki Lite. Install Kakueki Lite over it, and it keeps your server and settings. If Android refuses, remove the old app first, then connect again. Your progress is on your server either way. If you'd rather have everything inside, install Kakueki as well.

### iPhone and iPad

**Most people should [use the browser](IPHONE.md) instead.** This part is for people with a Mac who want to try the apps early. [AltStore](ALTSTORE.md) will be simpler, but it isn't ready yet.

The apps are built for iOS and iPadOS 15 and later. They haven't been tested on a real older device yet, so [tell us](https://github.com/wittywilla/Kakueki/issues) if something goes wrong on yours. Before 16.4, **Say this** uses a simpler check and can't show you which sound to fix.

**The easier way is [AltStore](ALTSTORE.md).** It installs Kakueki or Kakueki Lite from a file, with a free Apple Account.

To build the app yourself, you need a Mac with Xcode.

1. For Kakueki, pack the course first: run `node mobile/tools/pack.mjs` in the project folder. It downloads about 520 MB once. Kakueki Lite doesn't need this.
2. Open `mobile/ios/Kakueki.xcodeproj`.
3. Choose the **Kakueki** or **KakuekiLite** target, then **Signing & Capabilities**, and pick your own team. A free Apple account is enough, but the app stops opening after 7 days. Run it from Xcode again to carry on, and don't delete it, or your progress goes too.
4. Choose the scheme with the same name and your device at the top, and press Run.

## Start studying

**Kakueki** opens the course straight away. There's no account, no password and no set-up. [Your first ten minutes](GUIDE.md#your-first-ten-minutes) shows you around.

**Kakueki Lite** opens **Connect to your server**. If you don't have a server, get Kakueki instead, or choose **Try the demo** to look around.

## Keep your progress safe

**In Kakueki,** your progress is on your device, and **deleting the app deletes it from there**.

**Your phone or tablet's own backup includes it,** if you have that turned on. On Android, it comes back by itself the first time you open Kakueki on a new or reset phone. Android makes its backup about once a day at most, so the newest answers can be missing. [Accounts and security](SECURITY.md#your-phones-own-backup) says where the backup goes and how to turn it off.

**The sure way is to keep a copy yourself.** It works without a Google or Apple account, and you decide where it goes:

1. Open **Settings** and find **This app**.
2. Choose **Export my data**, and save the file somewhere else, such as your computer or cloud storage.

**To move to a new device,** or get your progress back, install Kakueki there and choose **Restore my data** in the same place. You see what's in the file first. It replaces the progress and settings on that device.

**From a server to this device:** Kakueki can also restore a file exported from a server. Your points are worked out again, and things you bought in the shop don't come along. The other way round, **Load progress** on a server adds what you've learned from an exported file, without your points, stamps or test results.

**In Kakueki Lite,** or when Kakueki is connected to a server, your progress is on the server, so your phone's backup doesn't include it. The server's owner [looks after the backups](SERVER.md#backups).

## Connect to a server

In Kakueki this is optional. A [server](INSTALL.md) lets you edit lessons, share Kakueki with family, and see the same progress on all your devices. **Progress on your device and on a server are separate.** Connecting doesn't copy or delete either one.

1. On the server computer, open **Settings > Manage this server > Devices**.
2. In Kakueki, choose **Settings > Connect to a server instead**. Kakueki Lite starts on this screen.
3. Scan the code on the server's page, or type the address below it. At home it looks like `192.168.1.20:4649`.
4. Sign in with your account on that server.

The app remembers your server. To change it, choose **Settings > Change server**, or press and hold the app's icon and choose **Change server**. The second way works even when the server doesn't.

**To stop using a server in Kakueki,** open the same screen and choose **Study on this device**. You'll see that button too if the server can't be reached. Your progress on the device will be as you left it.

**The first time on an iPhone or iPad,** iOS asks whether the app can find devices on your local network. It can't reach a server at home without that. [Everything Kakueki asks for](PERMISSIONS.md)

**An address that starts with http** works at home and over Tailscale, NetBird, ZeroTier or WireGuard. For anything on the open internet, the app insists on https. You'll also need https to record your voice while you're connected: see [Https at home](CONNECT.md#https-at-home).

**If you use Cloudflare Access**, the app can't show its sign-in page. Use your browser, or connect with Tailscale instead.

## Update

The apps don't update themselves. Get the new file from [Kakueki's downloads](DOWNLOAD.md#android) and install it over the old one. On an iPhone or iPad, get the new version of the project, pack the course again for Kakueki, and press Run in Xcode.

Your progress stays, but **export it first if you use Kakueki without a server**. Android won't install a signed version over a test one, for example, and then you have to delete the old app. Restore your file afterwards.

## What works where

| | Kakueki, on your device | Either app, with a server |
|---|---|---|
| Lessons, stories, manga and games | Yes | Yes |
| The voice | Yes, it's inside | If the owner has added it |
| Recording your voice for **Say this** | Yes | With https |
| Seeing which sound to fix | Yes, it's inside. iPhone and iPad need 16.4 or later | If the owner has added it, as a 138 MB download. iPhone and iPad need 16.4 or later |
| Studying offline | Yes | iPhone and iPad: yes. Android: with https |
| Same progress on several devices | No | Yes |
| Editing lessons | No | Yes, for the owner |
| Export my data | Yes | Yes |
| Part of your phone's own backup | Yes, if it's turned on | No. The server has its own backups |
| Restore my data | Yes | No. The owner can restore the server's backups |
| Report a problem | To Kakueki's developer, on GitHub | To the server's owner, or Kakueki's developer |
| Donate buttons | Android: shown in the GitHub version, hidden in the Google Play one. iPhone and iPad: hidden | The same |

To study offline with a server, open the app once while you're connected, and it keeps what it needs. Your answers go to the server the next time you connect.

## Build the apps

[Build the apps](BUILD.md#the-phone-and-tablet-apps) has the commands for Android, iPhone and iPad.

## Before the stores

[What to do before publishing them](BUILD.md#before-the-stores) is in the same guide.

## How they're made, and why

[Why each app is a small shell of its own](BUILD.md#how-the-phone-apps-are-made-and-why), and what keeps it safe, is there too.
