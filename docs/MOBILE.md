# The phone and tablet apps

There are two apps for iPhone, iPad and Android. **If you're not sure, get Kakueki.**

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

1. Open the [releases page](https://github.com/wittywilla/Kakueki/releases) and get the file for the app you want:
   - **Kakueki:** `Kakueki-<version>-android-test.apk`
   - **Kakueki Lite:** `Kakueki-Lite-<version>-android-test.apk`
2. Open it on your phone. Android asks whether to allow installs from that app, so say yes this once.

**Version 0.1.1-alpha came before the two apps.** Its Android file is called Kakueki, but it needs a server.

**Do you have that one already?** It has become Kakueki Lite. Install Kakueki Lite over it, and it keeps your server and settings. If Android refuses, remove the old app first, then connect again. Your progress is on your server either way. If you'd rather have everything inside, install Kakueki as well.

### iPhone and iPad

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

1. On the server computer, open **Settings > Manage this server > Connect**.
2. In Kakueki, choose **Settings > Connect to a server instead**. Kakueki Lite starts on this screen.
3. Scan the code on the server's page, or type the address below it. At home it looks like `192.168.1.20:4649`.
4. Sign in with your account on that server.

The app remembers your server. To change it, choose **Settings > Change server**, or press and hold the app's icon and choose **Change server**. The second way works even when the server doesn't.

**To stop using a server in Kakueki,** open the same screen and choose **Study on this device**. You'll see that button too if the server can't be reached. Your progress on the device will be as you left it.

**The first time on an iPhone or iPad,** iOS asks whether the app can find devices on your local network. It can't reach a server at home without that.

**An address that starts with http** works at home and over Tailscale, NetBird, ZeroTier or WireGuard. For anything on the open internet, the app insists on https. You'll also need https to record your voice while you're connected: see [Https at home](CONNECT.md#https-at-home).

**If you use Cloudflare Access**, the app can't show its sign-in page. Use your browser, or connect with Tailscale instead.

## Update

The apps don't update themselves. Get the new file from the [releases page](https://github.com/wittywilla/Kakueki/releases) and install it over the old one. On an iPhone or iPad, get the new version of the project, pack the course again for Kakueki, and press Run in Xcode.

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

Everything is in `mobile/`. The server and the web app don't depend on it.

**Pack the course first.** Kakueki carries it, so it can't be built without this. Run it again whenever the course or the app's pages change.

```sh
node mobile/tools/pack.mjs             # everything, with the voice
node mobile/tools/pack.mjs --no-voice  # small and quick, for testing
```

The big files are downloaded once, checked, and kept in `mobile/build/`. Kakueki Lite doesn't need any of this.

**Android** needs JDK 17 or later and the Android SDK.

```sh
cd mobile/android
./gradlew assembleFullGithubDebug      # Kakueki, for testing
./gradlew assembleLiteGithubDebug      # Kakueki Lite, for testing
./gradlew assembleFullGithubRelease assembleLiteGithubRelease   # unsigned, for signing later
./gradlew bundleLiteGoogleRelease                # Kakueki Lite for Google Play
./gradlew -PassetPack bundleFullGoogleRelease    # Kakueki for Google Play
```

`full` and `lite` are the two apps. `github` and `google` differ only in the store they name. The test files are called `app-full-github-debug.apk` and `app-lite-github-debug.apk`, and everything is under `mobile/android/app/build/outputs`.

**iPhone and iPad** need a Mac with Xcode 16 or later. The schemes are `Kakueki` and `KakuekiLite`.

```sh
cd mobile/ios
xcodebuild build -project Kakueki.xcodeproj -scheme Kakueki -destination 'generic/platform=iOS Simulator'
xcodebuild build -project Kakueki.xcodeproj -scheme KakuekiLite -destination 'generic/platform=iOS Simulator'
xcodebuild archive -project Kakueki.xcodeproj -scheme Kakueki -destination 'generic/platform=iOS' -archivePath Kakueki.xcarchive CODE_SIGNING_ALLOWED=NO
```

Run `npm test` in `mobile` for the rules both apps share. After changing the icon or Mike, run `npm run art` on a Mac to redraw the pictures. After changing an Android library, run `./gradlew --write-locks test lint assembleRelease`.

## Before the stores

Nothing is signed. These steps are for whoever publishes the apps.

**Every store**

- Decide whether to publish both apps. Each one needs its own listing. Lite's should say in its first line that it needs a server.
- Raise the version: `versionCode` and `versionName` in `mobile/android/app/build.gradle.kts`, and `CURRENT_PROJECT_VERSION` and `MARKETING_VERSION` in the Xcode project. Pack the course from that same version.
- Write a privacy page. It can say that we collect nothing. Kakueki keeps progress on the device. The device's own backup can include a copy, which goes to the person's own Google or Apple account and never to us. Say that plainly, with [how to turn it off](SECURITY.md#your-phones-own-backup). When someone connects to a server, either app talks only to the server they chose, or to kakueki.app for the demo.
- Tell the reviewers how to get in. **Kakueki** opens without a server or an account, so they can try all of it. For **Kakueki Lite**, point them to **Try the demo**, or lend them an account on a server.
- Check what Lite's **Get the full app** opens. It's our releases page for now. Stores may not like a button that leads to downloads somewhere else, so point it to Kakueki's page in the same store.
- Say that the app is free, and what any purchase is for. [Donations and app stores](DONATIONS.md#what-to-write-on-the-store-page) has wording for each store.
- Keep donation links out. The store versions already hide the buttons, and the same page says why. The links to our guides on GitHub can still lead to a page with a Sponsor button. Check that before you submit, and move those guides to kakueki.app if it's a problem.

**App Store**

- Join the Apple Developer Program, register `app.kakueki` and `app.kakueki.client`, and choose your team in Xcode. Then use **Product > Archive** for each scheme.
- Apple can refuse apps that only show a website ([guideline 4.2](https://developer.apple.com/app-store/review/guidelines/)). Kakueki has its whole course inside, so this is mostly a risk for Lite. Lite has its own first screen, code scanner, offline copy and file sharing, which helps.
- The privacy answers start from `PrivacyInfo.xcprivacy`, which says that nothing is collected or tracked. Answer **Data Not Collected** for both apps, if that's still true.

**Google Play**

- Create an upload key and keep it somewhere safe, outside this repository. Without it, nobody can update an app that's already installed.
- Google Play wants the `google` bundles (`.aab`).
- The app itself can be 200 MB at most there, and Kakueki is bigger. `-PassetPack` puts the voice and sound-by-sound listening in an asset pack, which Google Play installs together with the app. Check [Google's current limits](https://support.google.com/googleplay/android-developer/answer/9859372) before you upload.
- In the data safety form, neither app sends us anything. Kakueki's progress can be in [Android's own backup](https://developer.android.com/identity/data/autobackup), in the person's Google account, so check how Google wants that answered. Read its definitions again for Lite too, because it sends progress to the server each person chooses.
- The apps target Android 16 (API 36). From API 37, Android asks people before an app can reach their home network. Before raising `targetSdk`, add that permission and ask for it on the connect screen.

**GitHub Releases**

- Use the `github` APKs, signed with `apksigner`. There's no 200 MB limit, so Kakueki is one file with everything inside.
- Name them `Kakueki-<version>-android-test.apk` and `Kakueki-Lite-<version>-android-test.apk` while they're test versions.

## How they're made, and why

Each app is a small native shell around a web view: Swift for Apple, Kotlin for Android. We didn't use a framework such as Capacitor. Ours have to play one big voice file from the middle, switch between what's inside and a server, and keep their own rules about http, so we'd have had to write the important parts anyway. This way the iPhone apps have no outside code at all, and the Android apps have only Google's AndroidX and a code scanner.

[EDITIONS.md](../mobile/EDITIONS.md) is the agreement between the parts: what goes inside, how it's served, and what each app says.

- **One app, built two ways.** Kakueki and Kakueki Lite share all their code. Only Kakueki carries the course.
- **No server inside.** In Kakueki, a small stand-in answers the app's questions on the device, with the same code for reviews, progress and tests that a server uses. Nothing is fetched from the network for it.
- **The connect screen** is one page in `mobile/shared`, used by both apps on every system. It can ask the app to check an address, scan a code or open a server. The server's own pages can't do any of that. All they can do is ask to go back to this screen. Only the course inside the app can also ask to save a file.
- **One place at a time.** The web view stays on the course inside the app, or on the server you chose. Other links open in your browser. Only Kakueki's own pages can use the microphone, and nothing can use the camera except the scanner.
- **Plain http** is allowed only for home and private addresses. iOS enforces part of that itself (`NSAllowsLocalNetworking`). Android has no such setting, so the app checks every address. `mobile/test/addresses.json` tests the rule in both apps and in the page.
- **Certificates** are never skipped. Android trusts the ones you've installed yourself, which https at home needs, and iOS does the same once you've turned the certificate on in Settings.
- **Offline, when you use a server.** On Android, the web app's service worker does the job, and it needs https. Apple doesn't allow service workers in apps like this one, so the iPhone apps keep their own copy of Kakueki's files.
